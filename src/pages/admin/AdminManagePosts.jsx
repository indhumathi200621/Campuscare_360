import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import { api, fallbackImage, getApiError, imageUrl } from '../../services/api';

export default function AdminManagePosts() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const location = useLocation();
  const navigate = useNavigate();

  const loadPosts = async () => {
    const { data } = await api.get('/posts');
    setPosts(data.posts);
  };

  useEffect(() => {
    let active = true;
    api.get('/posts')
      .then(({ data }) => { if (active) setPosts(data.posts); })
      .catch((requestError) => { if (active) setError(getApiError(requestError, 'Could not load posts.')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const deletePost = async (post) => {
    if (!window.confirm(`Delete "${post.itemName}"? This cannot be undone.`)) return;
    setError('');
    try {
      await api.delete(`/posts/${post.id}`);
      await loadPosts();
    } catch (requestError) {
      setError(getApiError(requestError, 'Could not delete this post.'));
    }
  };

  const notice = location.state?.notice;
  return (
    <div>
      <div className="flex items-end justify-between"><div><p className="text-sm font-semibold text-primary">Post management</p><h1 className="page-title mt-1">All Posts</h1></div><Link to="/admin/posts/new" className="btn-primary"><Plus size={18} /> New Post</Link></div>
      {notice && <p role="status" className="mt-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">{notice}<button className="ml-3 font-bold underline" onClick={() => navigate(location.pathname, { replace: true, state: null })}>Dismiss</button></p>}
      {error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-600">{error}</p>}
      <div className="card mt-7 overflow-hidden"><div className="overflow-x-auto"><table className="w-full text-left"><thead className="border-b border-slate-100 text-xs uppercase text-slate-400"><tr><th className="px-5 py-4">Item</th><th className="px-5 py-4">Type</th><th className="px-5 py-4">Status</th><th className="px-5 py-4">Date</th><th className="px-5 py-4 text-right">Actions</th></tr></thead><tbody>
        {loading ? <tr><td className="px-5 py-8 text-center text-sm text-slate-500" colSpan="5">Loading posts…</td></tr>
          : posts.length ? posts.map((post) => <tr className="border-b border-slate-100 last:border-0" key={post.id}><td className="px-5 py-4"><div className="flex items-center gap-3"><img src={imageUrl(post.imageUrl)} alt="" onError={(event) => { event.currentTarget.src = fallbackImage; }} className="h-12 w-12 rounded-lg object-cover" /><div><p className="text-sm font-bold">{post.itemName}</p><p className="text-xs text-slate-400">{post.category}</p></div></div></td><td className="px-5 py-4"><span className={`text-xs font-bold ${post.postType === 'LOST' ? 'text-rose-600' : 'text-emerald-600'}`}>{post.postType}</span></td><td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${post.status === 'PUBLISHED' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-700'}`}>{post.status}</span></td><td className="px-5 py-4 text-sm text-slate-400">{post.itemDate}</td><td className="px-5 py-4"><div className="flex justify-end gap-2"><Link to={`/admin/posts/${post.id}/edit`} className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:border-primary hover:text-primary" aria-label={`Edit ${post.itemName}`}><Edit3 size={16} /></Link><button onClick={() => deletePost(post)} className="rounded-lg border border-slate-200 p-2 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-500" aria-label={`Delete ${post.itemName}`}><Trash2 size={16} /></button></div></td></tr>)
            : <tr><td className="px-5 py-10 text-center text-sm text-slate-500" colSpan="5">There are no posts yet. Create one to get started.</td></tr>}
      </tbody></table></div></div>
    </div>
  );
}
