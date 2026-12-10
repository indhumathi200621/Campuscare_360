import { useEffect, useState } from 'react';
import { Megaphone, Plus } from 'lucide-react';
import { api, getApiError } from '../../services/api';

export default function AnnouncementsPage() {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [announcements, setAnnouncements] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    api.get('/admin/announcements')
      .then(({ data }) => { if (active) setAnnouncements(data.announcements); })
      .catch((requestError) => { if (active) setError(getApiError(requestError, 'Could not load announcements.')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const add = async (event) => {
    event.preventDefault();
    if (!title.trim() || !description.trim()) {
      setError('Enter an announcement title and description.');
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const { data } = await api.post('/admin/announcements', { title: title.trim(), description: description.trim() });
      setAnnouncements((items) => [data.announcement, ...items]);
      setTitle('');
      setDescription('');
      setNotice('Announcement published.');
    } catch (requestError) {
      setError(getApiError(requestError, 'Could not publish the announcement.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div><h1 className="page-title">Announcements</h1>
      {error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-600">{error}</p>}
      {notice && <p role="status" className="mt-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">{notice}</p>}
      <div className="mt-7 grid gap-6 lg:grid-cols-[380px_1fr]">
        <form onSubmit={add} className="card h-fit p-5"><h2 className="flex items-center gap-2 font-bold"><Plus size={18} className="text-primary" /> New Announcement</h2><label className="mt-5 block text-sm font-bold" htmlFor="announcement-title">Title</label><input id="announcement-title" maxLength={180} className="field mt-2" value={title} onChange={(event) => setTitle(event.target.value)} /><label className="mt-4 block text-sm font-bold" htmlFor="announcement-description">Description</label><textarea id="announcement-description" maxLength={4000} className="field mt-2 min-h-28 resize-none" value={description} onChange={(event) => setDescription(event.target.value)} /><button className="btn-primary mt-4 w-full disabled:opacity-60" type="submit" disabled={saving}><Megaphone size={17} /> {saving ? 'Publishing…' : 'Publish'}</button></form>
        <div className="space-y-4">{loading ? <div className="card p-8 text-center text-sm text-slate-500">Loading announcements…</div>
          : announcements.length ? announcements.map((item) => <article className="card p-5" key={item.id}><div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-lightPurple text-primary"><Megaphone size={18} /></span><div><h2 className="font-bold">{item.title}</h2><p className="mt-2 text-sm leading-6 text-slate-500">{item.description}</p><p className="mt-3 text-xs text-slate-400">{item.createdBy} · {new Date(item.createdAt).toLocaleString()}</p></div></div></article>)
            : <div className="card p-8 text-center text-sm text-slate-500">No announcements yet.</div>}</div>
      </div>
    </div>
  );
}
