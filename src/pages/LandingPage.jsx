import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, MessageSquareText, Search, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import Logo from '../components/Logo';
import { api, fallbackImage, imageUrl } from '../services/api';

export default function LandingPage() {
  const [posts, setPosts] = useState([]);
  const [loadError, setLoadError] = useState('');
  useEffect(() => {
    let active = true;
    api.get('/posts')
      .then(({ data }) => { if (active) setPosts(data.posts.slice(0, 4)); })
      .catch((error) => { if (active) setLoadError(error.message || 'Published posts are temporarily unavailable.'); });
    return () => { active = false; };
  }, []);

  return (
    <div className="min-h-screen bg-canvas">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
        <Logo />
        <nav className="hidden items-center gap-8 text-sm font-semibold text-slate-600 md:flex">
          <Link to="/" className="text-primary">Home</Link>
          <Link to="/about" className="hover:text-primary">About</Link>
          <a href="#features" className="hover:text-primary">Features</a>
        </nav>
        <Link to="/login" className="btn-primary px-4 py-2.5 text-sm">Login</Link>
      </header>

      <main>
        <section className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-14 sm:px-8 lg:grid-cols-[1.05fr_.95fr] lg:py-20">
          <div>
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/10 bg-white px-3 py-2 text-xs font-bold text-primary shadow-sm">
              <ShieldCheck size={15} /> Campus-wide lost & found support
            </div>
            <h1 className="max-w-3xl text-5xl font-extrabold leading-[1.08] tracking-tight text-ink sm:text-6xl">
              Lost Something? <span className="text-primary">Find It Here!</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-slate-500">
              Report, discover, and recover lost belongings safely across your college community.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/login" className="btn-primary">Login <ArrowRight size={18} /></Link>
              <a href="#latest" className="btn-secondary">Explore Posts</a>
            </div>
            <div className="mt-9 flex gap-8 text-sm">
              <div><strong className="block text-xl text-ink">{posts.length ? `${posts.length}+` : '—'}</strong><span className="text-slate-400">Latest items</span></div>
              <div><strong className="block text-xl text-ink">Campus</strong><span className="text-slate-400">Community-wide</span></div>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-xl">
            <div className="absolute -inset-10 rounded-full bg-primary/10 blur-3xl" />
            <div className="relative rounded-[2rem] border border-white/80 bg-white/70 p-5 shadow-soft backdrop-blur-xl">
              <img className="h-[420px] w-full rounded-[1.5rem] object-cover" src="/campus-hero.svg" alt="Illustration of the campus community" onError={(event) => { event.currentTarget.src = fallbackImage; }} />
              <div className="absolute bottom-10 left-0 rounded-2xl border border-white bg-white p-4 shadow-soft">
                <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600"><CheckCircle2 /></span><div><b className="block text-sm">Campus community</b><span className="text-xs text-slate-400">Helping belongings find their way</span></div></div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-slate-100 bg-white py-16" id="features">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="text-center"><span className="text-sm font-bold text-primary">HOW IT WORKS</span><h2 className="mt-2 text-3xl font-bold">Simple, secure, and fast</h2></div>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {[
                [Search, 'Search & Filter', 'Browse published lost and found items by category or location.'],
                [MessageSquareText, 'Connect Safely', 'Send questions to the campus admin through a protected conversation.'],
                [CheckCircle2, 'Reclaim Your Item', 'Verify ownership and collect the item from the designated campus office.'],
              ].map(([Icon, title, text]) => (
                <div className="card p-6" key={title}><span className="grid h-12 w-12 place-items-center rounded-xl bg-lightPurple text-primary"><Icon /></span><h3 className="mt-5 font-bold">{title}</h3><p className="mt-2 text-sm leading-6 text-slate-500">{text}</p></div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8" id="latest">
          <div className="flex items-end justify-between"><div><span className="text-sm font-bold text-primary">RECENTLY UPDATED</span><h2 className="mt-2 text-3xl font-bold">Latest published items</h2></div><Link to="/login" className="hidden text-sm font-bold text-primary sm:block">Sign in to browse →</Link></div>
          {loadError && <p role="status" className="mt-6 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">{loadError}</p>}
          {posts.length ? <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {posts.map((post) => (
              <article className="card overflow-hidden" key={post.id}>
                <img src={imageUrl(post.imageUrl)} alt={post.itemName} onError={(event) => { event.currentTarget.src = fallbackImage; }} className="h-48 w-full object-cover" />
                <div className="p-5"><span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${post.postType === 'LOST' ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'}`}>{post.postType}</span><h3 className="mt-3 font-bold">{post.itemName}</h3><p className="mt-1 text-xs text-slate-400">{post.location} · {post.itemDate}</p></div>
              </article>
            ))}
          </div> : <div className="card mt-8 grid min-h-40 place-items-center p-8 text-center text-sm text-slate-500">No items have been published yet. Check back soon.</div>}
        </section>
      </main>

      <footer className="bg-darkPurple text-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <Logo light /><p className="text-sm text-white/60">CampusCare 360 · Serving the college community</p>
        </div>
      </footer>
    </div>
  );
}
