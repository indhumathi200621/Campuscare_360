import { useEffect, useMemo, useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, fallbackImage, getApiError, imageUrl } from '../services/api';

export default function PostsPage({ initialFilter = 'ALL' }) {
  const [query, setQuery] = useState('');
  const [type, setType] = useState(initialFilter);
  const [category, setCategory] = useState('ALL');
  const [sort, setSort] = useState('NEWEST');
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api.get('/posts', { params: { type, category: category === 'ALL' ? undefined : category, search: query || undefined } })
      .then(({ data }) => { if (active) setPosts(data.posts); })
      .catch((requestError) => { if (active) setError(getApiError(requestError, 'Could not load posts.')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [type, category, query]);

  useEffect(() => setType(initialFilter), [initialFilter]);

  const sortedPosts = useMemo(
    () => [...posts].sort((a, b) => sort === 'NEWEST' ? b.itemDate.localeCompare(a.itemDate) : a.itemDate.localeCompare(b.itemDate)),
    [posts, sort],
  );

  return (
    <div>
      <div><p className="text-sm font-semibold text-primary">Campus listings</p><h1 className="page-title mt-1">Lost & Found Posts</h1></div>
      <div className="mt-7 grid gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm lg:grid-cols-[1fr_180px_180px_150px]">
        <div className="relative"><Search className="absolute left-4 top-3.5 text-slate-400" size={18} /><input className="field pl-11" placeholder="Search items or locations" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
        <select className="field" value={category} onChange={(event) => setCategory(event.target.value)}><option value="ALL">All categories</option><option>Electronics</option><option>Documents</option><option>Accessories</option><option>Books</option><option>Clothing</option><option>Other</option></select>
        <select className="field" value={type} onChange={(event) => setType(event.target.value)}><option value="ALL">All types</option><option value="LOST">Lost</option><option value="FOUND">Found</option></select>
        <select className="field" value={sort} onChange={(event) => setSort(event.target.value)}><option value="NEWEST">Newest first</option><option value="OLDEST">Oldest first</option></select>
      </div>
      {error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-600">{error}</p>}
      {loading ? <div className="card mt-6 p-8 text-center text-sm font-semibold text-slate-500">Loading posts…</div>
        : sortedPosts.length ? (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {sortedPosts.map((post) => (
              <article className="card overflow-hidden" key={post.id}>
                <div className="relative"><img src={imageUrl(post.imageUrl)} alt={post.itemName} onError={(event) => { event.currentTarget.src = fallbackImage; }} className="h-52 w-full object-cover" /><span className={`absolute left-4 top-4 rounded-full px-3 py-1.5 text-xs font-bold shadow-sm ${post.postType === 'LOST' ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'}`}>{post.postType}</span></div>
                <div className="p-5"><p className="text-xs font-bold text-primary">{post.category}</p><h2 className="mt-2 text-lg font-bold">{post.itemName}</h2><p className="mt-3 flex items-center gap-2 text-sm text-slate-400"><MapPin size={16} /> {post.location}</p><div className="mt-5 flex items-center justify-between"><span className="text-xs text-slate-400">{post.itemDate}</span><Link to={`/posts/${post.id}`} className="rounded-xl bg-lightPurple px-4 py-2 text-sm font-bold text-primary hover:bg-primary hover:text-white">View Details</Link></div></div>
              </article>
            ))}
          </div>
        ) : (
          <div className="card mt-6 grid min-h-64 place-items-center p-8 text-center"><div><Search className="mx-auto text-slate-300" size={42} /><h2 className="mt-4 font-bold">No posts found</h2><p className="mt-2 text-sm text-slate-400">Try changing your search or filters.</p></div></div>
        )}
    </div>
  );
}
