import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Boxes, CheckCircle2, MessageSquareText, PackageSearch, Plus, UserCheck, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, fallbackImage, getApiError, imageUrl } from '../services/api';

export default function RoleDashboard({ role }) {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [posts, setPosts] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const requests = [
      api.get('/posts'),
      api.get('/admin/announcements'),
      role === 'admin'
        ? api.get('/admin/dashboard')
        : Promise.all([api.get('/comments/mine'), api.get('/messages')]),
    ];
    Promise.all(requests)
      .then(([postResponse, announcementResponse, roleResponse]) => {
        if (!active) return;
        setPosts(postResponse.data.posts);
        setAnnouncements(announcementResponse.data.announcements);
        if (role === 'admin') {
          setDashboard({ ...roleResponse.data, comments: [], messages: [] });
        } else {
          const [comments, messages] = roleResponse;
          setDashboard({
            stats: {
              published: postResponse.data.posts.length,
              lost: postResponse.data.posts.filter((post) => post.postType === 'LOST').length,
              found: postResponse.data.posts.filter((post) => post.postType === 'FOUND').length,
              comments: comments.data.comments.length,
              messages: messages.data.messages.length,
            },
            comments: comments.data.comments,
            messages: messages.data.messages,
          });
        }
      })
      .catch((requestError) => { if (active) setError(getApiError(requestError, 'Could not load dashboard data.')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [role]);

  const stats = role === 'admin'
    ? [
      [Users, 'Total Students', dashboard?.stats?.students, 'text-violet-600', 'bg-violet-50'],
      [UserCheck, 'Total Staff', dashboard?.stats?.staff, 'text-blue-600', 'bg-blue-50'],
      [Boxes, 'Total Posts', dashboard?.stats?.posts, 'text-amber-600', 'bg-amber-50'],
      [Boxes, 'Lost Items', dashboard?.stats?.lost, 'text-rose-600', 'bg-rose-50'],
      [CheckCircle2, 'Found Items', dashboard?.stats?.found, 'text-emerald-600', 'bg-emerald-50'],
      [MessageSquareText, 'Total Comments', dashboard?.stats?.comments, 'text-indigo-600', 'bg-indigo-50'],
      [MessageSquareText, 'Unread Messages', dashboard?.stats?.unread_messages, 'text-rose-600', 'bg-rose-50'],
    ]
    : [
      [PackageSearch, 'Published Posts', dashboard?.stats?.published, 'text-violet-600', 'bg-violet-50'],
      [Boxes, 'Lost Items', dashboard?.stats?.lost, 'text-rose-600', 'bg-rose-50'],
      [CheckCircle2, 'Found Items', dashboard?.stats?.found, 'text-emerald-600', 'bg-emerald-50'],
      [MessageSquareText, 'My Comments', dashboard?.stats?.comments, 'text-blue-600', 'bg-blue-50'],
    ];

  const recentPosts = role === 'admin' && dashboard?.recentPosts
    ? dashboard.recentPosts.map((item) => posts.find((post) => String(post.id) === String(item.id))).filter(Boolean)
    : posts.slice(0, 4);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-sm font-semibold text-primary">CampusCare 360</p><h1 className="page-title mt-1">Welcome back, {user.name.split(' ')[0]}</h1></div>
        {role === 'admin' && <Link to="/admin/posts/new" className="btn-primary"><Plus size={18} /> Create New Post</Link>}
      </div>
      {error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-600">{error}</p>}
      {loading ? <div className="card mt-7 p-8 text-center text-sm font-semibold text-slate-500">Loading dashboard…</div> : <>
        <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map(([Icon, label, value, iconColor, iconBg]) => (
            <div className="card p-5" key={label}><div className="flex items-center justify-between"><span className={`grid h-11 w-11 place-items-center rounded-xl ${iconBg} ${iconColor}`}><Icon size={21} /></span><span className="text-3xl font-extrabold">{value ?? 0}</span></div><p className="mt-4 text-sm font-semibold text-slate-500">{label}</p></div>
          ))}
        </div>
        <div className="mt-7 grid gap-6 xl:grid-cols-[1.6fr_.7fr]">
          <section className="card p-5 sm:p-6">
            <div className="flex items-center justify-between"><h2 className="font-bold">Recent Posts</h2><Link to={role === 'admin' ? '/admin/posts' : '/posts'} className="text-sm font-bold text-primary">View all</Link></div>
            <div className="mt-5 space-y-3">
              {recentPosts.length ? recentPosts.map((post) => (
                <Link to={`/posts/${post.id}`} key={post.id} className="flex items-center gap-4 rounded-xl border border-slate-100 p-3 transition hover:border-primary/20 hover:bg-lightPurple/40">
                  <img src={imageUrl(post.imageUrl)} alt="" onError={(event) => { event.currentTarget.src = fallbackImage; }} className="h-14 w-14 rounded-lg object-cover" />
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{post.itemName}</p><p className="mt-1 text-xs text-slate-400">{post.location} · {post.itemDate}</p></div>
                  <span className={`hidden rounded-full px-2.5 py-1 text-[11px] font-bold sm:block ${post.postType === 'LOST' ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'}`}>{post.postType}</span>
                </Link>
              )) : <p className="rounded-xl bg-slate-50 p-5 text-sm text-slate-500">No posts have been published yet.</p>}
            </div>
          </section>
          <section className="card p-5 sm:p-6">
            <h2 className="font-bold">Campus updates</h2>
            <div className="mt-5 space-y-4">
              {announcements.length ? announcements.slice(0, 4).map((announcement) => (
                <div className="border-b border-slate-100 pb-4 last:border-0" key={announcement.id}><p className="text-sm font-bold">{announcement.title}</p><p className="mt-1 text-xs leading-5 text-slate-400">{announcement.description}</p></div>
              )) : <p className="text-sm text-slate-400">No announcements at this time.</p>}
            </div>
          </section>
        </div>
        {role === 'admin' && <div className="mt-6 grid gap-6 xl:grid-cols-2">
          <section className="card p-5 sm:p-6">
            <div className="flex items-center justify-between"><h2 className="font-bold">Recent Comments</h2><Link to="/admin/comments" className="text-sm font-bold text-primary">Manage</Link></div>
            <div className="mt-4 space-y-3">
              {dashboard?.recentComments?.length ? dashboard.recentComments.map((comment) => (
                <Link to={`/posts/${comment.postId}`} key={comment.id} className="block rounded-xl border border-slate-100 p-3 hover:bg-slate-50"><p className="text-sm font-bold">{comment.name} <span className="font-normal capitalize text-slate-400">· {comment.role}</span></p><p className="mt-1 truncate text-sm text-slate-500">{comment.commentText}</p><p className="mt-1 text-xs text-primary">{comment.itemName}</p></Link>
              )) : <p className="text-sm text-slate-400">No comments yet.</p>}
            </div>
          </section>
          <section className="card p-5 sm:p-6">
            <div className="flex items-center justify-between"><h2 className="font-bold">Recent Messages</h2><Link to="/admin/messages" className="text-sm font-bold text-primary">Reply</Link></div>
            <div className="mt-4 space-y-3">
              {dashboard?.recentMessages?.length ? dashboard.recentMessages.map((message) => (
                <Link to="/admin/messages" key={message.id} className="block rounded-xl border border-slate-100 p-3 hover:bg-slate-50"><p className="text-sm font-bold">{message.senderName} <span className="font-normal capitalize text-slate-400">· {message.senderRole}</span></p><p className="mt-1 truncate text-sm text-slate-500">{message.messageText}</p><p className="mt-1 text-xs text-slate-400">{new Date(message.createdAt).toLocaleString()}</p></Link>
              )) : <p className="text-sm text-slate-400">No messages yet.</p>}
            </div>
          </section>
        </div>}
      </>}
    </div>
  );
}
