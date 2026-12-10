import { requireSupabaseConfig, supabase } from './supabase';

const imageBucket = 'post-images';

class SupabaseRequestError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = 'SupabaseRequestError';
    this.response = { status, data: { message } };
  }
}

function throwSupabaseError(error) {
  if (!error) return;
  const status = error.code === 'PGRST116' ? 404 : error.code === '42501' ? 403 : 400;
  throw new SupabaseRequestError(error.message || 'Supabase request failed.', status);
}

async function resultOf(query) {
  const result = await query;
  throwSupabaseError(result.error);
  return result.data;
}

async function currentSession() {
  requireSupabaseConfig();
  const { data, error } = await supabase.auth.getSession();
  throwSupabaseError(error);
  return data.session;
}

async function currentProfile() {
  const session = await currentSession();
  if (!session) return null;
  return resultOf(
    supabase.from('profiles').select('id, name, role').eq('id', session.user.id).single(),
  );
}

function mapPost(row) {
  return {
    id: row.id,
    itemName: row.item_name,
    category: row.category,
    postType: row.post_type,
    description: row.description,
    location: row.location,
    itemDate: row.item_date,
    imageUrl: row.image_url?.startsWith('http')
      ? row.image_url
      : supabase.storage.from(imageBucket).getPublicUrl(row.image_url || '').data.publicUrl,
    status: row.status,
    createdAt: row.created_at,
    createdBy: row.created_by_profile?.name,
  };
}

function mapComment(row) {
  return {
    id: row.id,
    postId: row.post_id,
    userId: row.user_id,
    commentText: row.comment_text,
    createdAt: row.created_at,
    name: row.commenter?.name,
    role: row.commenter?.role,
    itemName: row.post?.item_name,
  };
}

function mapMessage(row) {
  return {
    id: row.id,
    senderId: row.sender_id,
    senderName: row.sender?.name,
    senderRole: row.sender?.role,
    receiverId: row.receiver_id,
    receiverName: row.receiver?.name,
    receiverRole: row.receiver?.role,
    messageText: row.message_text,
    isRead: row.is_read,
    createdAt: row.created_at,
  };
}

function mapAnnouncement(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    createdAt: row.created_at,
    createdBy: row.author?.name,
  };
}

function mapPostForm(formData) {
  const fields = {
    item_name: String(formData.get('itemName') || '').trim(),
    category: String(formData.get('category') || '').trim(),
    post_type: String(formData.get('postType') || '').trim(),
    description: String(formData.get('description') || '').trim(),
    location: String(formData.get('location') || '').trim(),
    item_date: String(formData.get('itemDate') || '').trim(),
    status: String(formData.get('status') || 'PUBLISHED').trim(),
  };
  const limits = { item_name: 160, category: 80, post_type: 8, description: 4000, location: 200, item_date: 10 };
  for (const [field, limit] of Object.entries(limits)) {
    if (!fields[field] || fields[field].length > limit) {
      throw new SupabaseRequestError(`${field.replaceAll('_', ' ')} is required and must be at most ${limit} characters.`);
    }
  }
  if (!['LOST', 'FOUND'].includes(fields.post_type)) throw new SupabaseRequestError('Post type must be LOST or FOUND.');
  if (!['DRAFT', 'PUBLISHED'].includes(fields.status)) throw new SupabaseRequestError('Post status must be DRAFT or PUBLISHED.');
  const parsedDate = new Date(`${fields.item_date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fields.item_date) || Number.isNaN(parsedDate.valueOf()) || parsedDate.toISOString().slice(0, 10) !== fields.item_date) {
    throw new SupabaseRequestError('Enter a valid item date.');
  }
  const file = formData.get('image');
  if (file instanceof File && file.size > 0) {
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      throw new SupabaseRequestError('Choose a JPEG, PNG, WebP, or GIF image.');
    }
    if (file.size > 5 * 1024 * 1024) throw new SupabaseRequestError('Image must be 5 MB or smaller.');
    fields.image = file;
  }
  return fields;
}

async function uploadImage(file, userId) {
  const extension = file.type === 'image/jpeg' ? 'jpg' : file.type.split('/')[1];
  const path = `${userId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from(imageBucket).upload(path, file, {
    contentType: file.type,
    cacheControl: '3600',
    upsert: false,
  });
  throwSupabaseError(error);
  return path;
}

function postSelect() {
  return '*';
}

function commentSelect() {
  return '*, commenter:profiles!comments_user_id_fkey(name, role), post:posts!comments_post_id_fkey(item_name)';
}

function messageSelect() {
  return '*, sender:profiles!messages_sender_id_fkey(name, role), receiver:profiles!messages_receiver_id_fkey(name, role)';
}

function announcementSelect() {
  return '*, author:profiles!announcements_created_by_fkey(name)';
}

async function getPosts(params = {}) {
  const profile = await currentProfile();
  let query = supabase.from('posts').select(postSelect()).order('created_at', { ascending: false });
  if (profile?.role !== 'admin') query = query.eq('status', 'PUBLISHED');
  if (params.type && ['LOST', 'FOUND'].includes(params.type)) query = query.eq('post_type', params.type);
  if (params.category && params.category !== 'ALL') query = query.eq('category', params.category);
  if (params.search) {
    const search = String(params.search).replace(/[(),%_\\]/g, ' ').trim().slice(0, 100);
    if (search) query = query.or(`item_name.ilike.%${search}%,location.ilike.%${search}%,category.ilike.%${search}%`);
  }
  return (await resultOf(query)).map(mapPost);
}

async function getMessages() {
  const rows = await resultOf(supabase.from('messages').select(messageSelect()).order('created_at', { ascending: true }));
  return rows.map(mapMessage);
}

async function savePost(id, formData) {
  const session = await currentSession();
  if (!session) throw new SupabaseRequestError('Please sign in again.', 401);
  const fields = mapPostForm(formData);
  let imagePath = null;
  let previousPath = null;
  if (id && fields.image) {
    const previous = await resultOf(supabase.from('posts').select('image_url').eq('id', id).single());
    previousPath = previous.image_url;
  }
  if (fields.image) {
    imagePath = await uploadImage(fields.image, session.user.id);
  } else if (id) {
    const previous = await resultOf(supabase.from('posts').select('image_url').eq('id', id).single());
    imagePath = previous.image_url;
  } else {
    throw new SupabaseRequestError('An item photo is required.');
  }

  const row = {
    item_name: fields.item_name,
    category: fields.category,
    post_type: fields.post_type,
    description: fields.description,
    location: fields.location,
    item_date: fields.item_date,
    image_url: imagePath,
    status: fields.status,
  };

  try {
    const query = id
      ? supabase.from('posts').update(row).eq('id', id).select(postSelect()).single()
      : supabase.from('posts').insert({ ...row, created_by: session.user.id }).select(postSelect()).single();
    const saved = mapPost(await resultOf(query));
    if (previousPath && fields.image) {
      const { error } = await supabase.storage.from(imageBucket).remove([previousPath]);
      if (error) console.warn('Post saved, but old image cleanup failed:', error.message);
    }
    return saved;
  } catch (error) {
    if (imagePath && fields.image) {
      const { error: cleanupError } = await supabase.storage.from(imageBucket).remove([imagePath]);
      if (cleanupError) console.warn('Could not remove the failed post image upload:', cleanupError.message);
    }
    throw error;
  }
}

async function get(path, config = {}) {
  requireSupabaseConfig();
  const params = config.params || {};
  const commentPath = path.match(/^\/posts\/([^/]+)\/comments$/);
  if (commentPath) {
    const rows = await resultOf(
      supabase.from('comments').select(commentSelect()).eq('post_id', commentPath[1]).order('created_at', { ascending: true }),
    );
    return { data: { comments: rows.map(mapComment) } };
  }
  const postPath = path.match(/^\/posts\/([^/]+)$/);
  if (postPath) {
    const row = await resultOf(supabase.from('posts').select(postSelect()).eq('id', postPath[1]).single());
    return { data: { post: mapPost(row) } };
  }
  if (path === '/posts') return { data: { posts: await getPosts(params) } };
  if (path === '/comments/mine') {
    const session = await currentSession();
    if (!session) throw new SupabaseRequestError('Authentication required.', 401);
    const rows = await resultOf(
      supabase.from('comments').select(commentSelect()).eq('user_id', session.user.id).order('created_at', { ascending: false }),
    );
    return { data: { comments: rows.map(mapComment) } };
  }
  if (path === '/admin/comments') {
    const rows = await resultOf(supabase.from('comments').select(commentSelect()).order('created_at', { ascending: false }));
    return { data: { comments: rows.map(mapComment) } };
  }
  if (path === '/messages') return { data: { messages: await getMessages() } };
  if (path === '/admin/announcements') {
    const rows = await resultOf(supabase.from('announcements').select(announcementSelect()).order('created_at', { ascending: false }));
    return { data: { announcements: rows.map(mapAnnouncement) } };
  }
  if (path === '/admin/users') {
    let query = supabase.from('profiles').select('id, name, role, created_at').neq('role', 'admin').order('created_at', { ascending: false });
    if (['student', 'staff'].includes(params.role)) query = query.eq('role', params.role);
    const rows = await resultOf(query);
    return { data: { users: rows.map((row) => ({ id: row.id, name: row.name, role: row.role, createdAt: row.created_at })) } };
  }
  if (path === '/admin/dashboard') {
    const session = await currentSession();
    if (!session) throw new SupabaseRequestError('Authentication required.', 401);
    const [students, staff, posts, lost, found, comments, unreadMessages, recentPosts, recentComments, recentMessages] = await Promise.all([
      supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'student'),
      supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'staff'),
      supabase.from('posts').select('id', { count: 'exact', head: true }),
      supabase.from('posts').select('id', { count: 'exact', head: true }).eq('post_type', 'LOST'),
      supabase.from('posts').select('id', { count: 'exact', head: true }).eq('post_type', 'FOUND'),
      supabase.from('comments').select('id', { count: 'exact', head: true }),
      supabase.from('messages').select('id', { count: 'exact', head: true }).eq('receiver_id', session.user.id).eq('is_read', false),
      supabase.from('posts').select(postSelect()).order('created_at', { ascending: false }).limit(5),
      supabase.from('comments').select(commentSelect()).order('created_at', { ascending: false }).limit(5),
      supabase.from('messages').select(messageSelect()).eq('receiver_id', session.user.id).order('created_at', { ascending: false }).limit(5),
    ]);
    for (const result of [students, staff, posts, lost, found, comments, unreadMessages]) throwSupabaseError(result.error);
    for (const result of [recentPosts, recentComments, recentMessages]) throwSupabaseError(result.error);
    return {
      data: {
        stats: {
          students: students.count || 0,
          staff: staff.count || 0,
          posts: posts.count || 0,
          lost: lost.count || 0,
          found: found.count || 0,
          comments: comments.count || 0,
          unread_messages: unreadMessages.count || 0,
        },
        recentPosts: recentPosts.data.map((row) => ({
          id: row.id,
          itemName: row.item_name,
          postType: row.post_type,
          createdAt: row.created_at,
        })),
        recentComments: recentComments.data.map(mapComment),
        recentMessages: recentMessages.data.map(mapMessage),
      },
    };
  }
  throw new SupabaseRequestError(`Unsupported data request: ${path}`, 404);
}

async function post(path, body) {
  requireSupabaseConfig();
  const commentPath = path.match(/^\/posts\/([^/]+)\/comments$/);
  if (commentPath) {
    const session = await currentSession();
    if (!session) throw new SupabaseRequestError('Authentication required.', 401);
    const commentText = typeof body.commentText === 'string' ? body.commentText.trim() : '';
    if (!commentText || commentText.length > 2000) throw new SupabaseRequestError('Comment is required and must be at most 2,000 characters.');
    const row = await resultOf(
      supabase.from('comments').insert({ post_id: commentPath[1], user_id: session.user.id, comment_text: commentText })
        .select(commentSelect()).single(),
    );
    return { data: { comment: mapComment(row) } };
  }
  if (path === '/posts') {
    if (!(body instanceof FormData)) throw new SupabaseRequestError('Post data must be submitted as a form with an image.');
    const post = await savePost(null, body);
    return { data: { message: 'Post created successfully.', post } };
  }
  if (path === '/messages') {
    const session = await currentSession();
    if (!session) throw new SupabaseRequestError('Authentication required.', 401);
    const messageText = typeof body.messageText === 'string' ? body.messageText.trim() : '';
    if (!messageText || messageText.length > 4000) throw new SupabaseRequestError('Message is required and must be at most 4,000 characters.');
    let receiverId = body.receiverId;
    if (!receiverId) {
      const admin = await resultOf(
        supabase.from('profiles').select('id').eq('role', 'admin').limit(1).single(),
      );
      receiverId = admin.id;
    }
    const row = await resultOf(
      supabase.from('messages').insert({
        sender_id: session.user.id,
        receiver_id: receiverId,
        message_text: messageText,
      }).select(messageSelect()).single(),
    );
    return { data: { message: mapMessage(row) } };
  }
  if (path === '/admin/announcements') {
    const session = await currentSession();
    if (!session) throw new SupabaseRequestError('Authentication required.', 401);
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    if (!title || title.length > 180 || !description || description.length > 4000) {
      throw new SupabaseRequestError('A title and description are required.');
    }
    const row = await resultOf(
      supabase.from('announcements').insert({ title, description, created_by: session.user.id })
        .select(announcementSelect()).single(),
    );
    return { data: { announcement: mapAnnouncement(row) } };
  }
  throw new SupabaseRequestError(`Unsupported data request: ${path}`, 404);
}

async function put(path, body) {
  requireSupabaseConfig();
  const postPath = path.match(/^\/posts\/([^/]+)$/);
  if (postPath) {
    if (!(body instanceof FormData)) throw new SupabaseRequestError('Post data must be submitted as a form.');
    const post = await savePost(postPath[1], body);
    return { data: { message: 'Post updated successfully.', post } };
  }
  const readPath = path.match(/^\/messages\/([^/]+)\/read$/);
  if (readPath) {
    const row = await resultOf(
      supabase.from('messages').update({ is_read: true }).eq('id', readPath[1])
        .select('id, is_read').single(),
    );
    return { data: { message: { id: row.id, isRead: row.is_read } } };
  }
  throw new SupabaseRequestError(`Unsupported data request: ${path}`, 404);
}

async function remove(path) {
  requireSupabaseConfig();
  const postPath = path.match(/^\/posts\/([^/]+)$/);
  if (postPath) {
    const row = await resultOf(
      supabase.from('posts').delete().eq('id', postPath[1]).select('id, image_url').single(),
    );
    if (row.image_url) {
      const { error } = await supabase.storage.from(imageBucket).remove([row.image_url]);
      if (error) console.warn('Post deleted, but image cleanup failed:', error.message);
    }
    return { data: { message: 'Post deleted successfully.' } };
  }
  const commentPath = path.match(/^\/comments\/([^/]+)$/);
  if (commentPath) {
    await resultOf(supabase.from('comments').delete().eq('id', commentPath[1]).select('id').single());
    return { data: { message: 'Comment deleted successfully.' } };
  }
  throw new SupabaseRequestError(`Unsupported data request: ${path}`, 404);
}

export const api = { get, post, put, delete: remove };

export function getApiError(error, fallback = 'Something went wrong. Please try again.') {
  if (error.response?.status >= 500) {
    return error.response.data?.message || 'Supabase could not complete the request. Check the project and database configuration.';
  }
  return error.response?.data?.message || error.message || fallback;
}

export function imageUrl(path) {
  if (!path) return '/item-placeholder.svg';
  if (/^https?:\/\//i.test(path) || path.startsWith('data:') || path.startsWith('blob:')) return path;
  return supabase.storage.from(imageBucket).getPublicUrl(path).data.publicUrl;
}

export const fallbackImage = '/item-placeholder.svg';
