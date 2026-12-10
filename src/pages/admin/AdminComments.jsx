import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { api, getApiError } from '../../services/api';

export default function AdminComments() {
  const [comments, setComments] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadComments = async () => {
    const { data } = await api.get('/admin/comments');
    setComments(data.comments);
  };

  useEffect(() => {
    let active = true;
    api.get('/admin/comments')
      .then(({ data }) => { if (active) setComments(data.comments); })
      .catch((requestError) => { if (active) setError(getApiError(requestError, 'Could not load comments.')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const deleteComment = async (comment) => {
    if (!window.confirm(`Delete this comment by ${comment.name}?`)) return;
    setError('');
    try {
      await api.delete(`/comments/${comment.id}`);
      await loadComments();
    } catch (requestError) {
      setError(getApiError(requestError, 'Could not delete the comment.'));
    }
  };

  return (
    <div><p className="text-sm font-semibold text-primary">Moderation</p><h1 className="page-title mt-1">Manage Comments</h1>
      {error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-600">{error}</p>}
      <div className="mt-7 grid gap-4">{loading ? <div className="card p-8 text-center text-sm text-slate-500">Loading comments…</div>
        : comments.length ? comments.map((comment) => <div className="card flex items-start gap-4 p-5" key={comment.id}><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-white">{comment.name.charAt(0)}</span><div className="min-w-0 flex-1"><p className="text-sm font-bold">{comment.name} <span className="ml-1 rounded-full bg-slate-100 px-2 py-1 text-[10px] capitalize text-slate-500">{comment.role}</span></p><Link to={`/posts/${comment.postId}`} className="mt-1 block text-xs text-primary">{comment.itemName}</Link><p className="mt-3 text-sm text-slate-600">{comment.commentText}</p><p className="mt-2 text-xs text-slate-400">{new Date(comment.createdAt).toLocaleString()}</p></div><button onClick={() => deleteComment(comment)} className="rounded-lg border border-slate-200 p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-500" aria-label={`Delete comment by ${comment.name}`}><Trash2 size={16} /></button></div>)
          : <div className="card p-8 text-center text-sm text-slate-500">No comments have been submitted.</div>}</div>
    </div>
  );
}
