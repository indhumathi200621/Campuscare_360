import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, MapPin, Send } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api, fallbackImage, getApiError, imageUrl } from '../services/api';

export default function ItemDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [post, setPost] = useState(null);
  const [comment, setComment] = useState('');
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    Promise.all([api.get(`/posts/${id}`), api.get(`/posts/${id}/comments`)])
      .then(([postResponse, commentsResponse]) => {
        if (!active) return;
        setPost(postResponse.data.post);
        setComments(commentsResponse.data.comments);
      })
      .catch((requestError) => { if (active) setError(getApiError(requestError, 'Could not load this post.')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  const addComment = async (event) => {
    event.preventDefault();
    if (!comment.trim()) return;
    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      const { data } = await api.post(`/posts/${id}/comments`, { commentText: comment.trim() });
      setComments((items) => [...items, data.comment]);
      setComment('');
      setNotice('Comment added.');
    } catch (requestError) {
      setError(getApiError(requestError, 'Could not add comment.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="card p-8 text-center text-sm font-semibold text-slate-500">Loading post…</div>;
  if (!post) return <div><p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-600">{error || 'Post not found.'}</p><Link to="/posts" className="btn-secondary mt-4">Back to posts</Link></div>;

  return (
    <div>
      <Link to="/posts" className="inline-flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-primary"><ArrowLeft size={17} /> Back to posts</Link>
      {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-600">{error}</p>}
      {notice && <p role="status" className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">{notice}</p>}
      <div className="mt-5 grid gap-6 xl:grid-cols-[1fr_.75fr]">
        <article className="card overflow-hidden"><img src={imageUrl(post.imageUrl)} alt={post.itemName} onError={(event) => { event.currentTarget.src = fallbackImage; }} className="h-[420px] w-full object-cover" /><div className="p-6"><div className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-3 py-1.5 text-xs font-bold ${post.postType === 'LOST' ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'}`}>{post.postType}</span><span className="rounded-full bg-lightPurple px-3 py-1.5 text-xs font-bold text-primary">{post.category}</span></div><h1 className="mt-4 text-3xl font-bold">{post.itemName}</h1><p className="mt-4 leading-7 text-slate-500">{post.description}</p><div className="mt-6 grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2"><p className="flex items-center gap-2 text-sm text-slate-500"><MapPin size={18} className="text-primary" /> {post.location}</p><p className="flex items-center gap-2 text-sm text-slate-500"><CalendarDays size={18} className="text-primary" /> {post.itemDate}</p></div></div></article>
        <aside className="card h-fit p-5">
          <h2 className="font-bold">Comments</h2>
          <div className="mt-5 space-y-4">
            {comments.length ? comments.map((item) => <div className="rounded-xl bg-slate-50 p-4" key={item.id}><div className="flex items-center gap-2"><span className="grid h-8 w-8 place-items-center rounded-full bg-primary text-xs font-bold text-white">{item.name.charAt(0)}</span><div><p className="text-sm font-bold">{item.name}</p><p className="text-[11px] capitalize text-slate-400">{item.role} · {new Date(item.createdAt).toLocaleString()}</p></div></div><p className="mt-3 text-sm leading-6 text-slate-600">{item.commentText}</p></div>)
              : <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No comments yet.</p>}
          </div>
          {['student', 'staff'].includes(user.role) && <form onSubmit={addComment} className="mt-5">
            <textarea maxLength={2000} className="field min-h-24 resize-none" placeholder="Write a comment..." value={comment} onChange={(event) => setComment(event.target.value)} />
            <button disabled={submitting} className="btn-primary mt-3 w-full disabled:opacity-60" type="submit"><Send size={17} /> {submitting ? 'Sending…' : 'Add Comment'}</button>
          </form>}
          <Link to="/messages" className="btn-secondary mt-3 w-full">Message Admin</Link>
        </aside>
      </div>
    </div>
  );
}
