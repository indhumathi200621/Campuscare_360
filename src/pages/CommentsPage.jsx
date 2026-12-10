import { useEffect, useState } from 'react';
import { MessageSquareText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, getApiError } from '../services/api';

export default function CommentsPage() {
  const [comments, setComments] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    api.get('/comments/mine')
      .then(({ data }) => { if (active) setComments(data.comments); })
      .catch((requestError) => { if (active) setError(getApiError(requestError, 'Could not load your comments.')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <div>
      <h1 className="page-title">My Comments</h1>
      {error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-600">{error}</p>}
      {loading ? <div className="card mt-7 p-8 text-center text-sm text-slate-500">Loading comments…</div>
        : comments.length ? <div className="mt-7 grid gap-4">
          {comments.map((comment) => (
            <Link to={`/posts/${comment.postId}`} className="card flex gap-4 p-5" key={comment.id}>
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-lightPurple text-primary"><MessageSquareText size={20} /></span>
              <div><p className="font-bold">{comment.itemName}</p><p className="mt-2 text-sm text-slate-500">{comment.commentText}</p><p className="mt-2 text-xs text-slate-400">{new Date(comment.createdAt).toLocaleString()}</p></div>
            </Link>
          ))}
        </div> : <div className="card mt-7 p-8 text-center text-sm text-slate-500">You have not commented on any posts yet.</div>}
    </div>
  );
}
