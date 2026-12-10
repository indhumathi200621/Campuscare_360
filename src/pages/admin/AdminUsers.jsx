import { useEffect, useState } from 'react';
import { api, getApiError } from '../../services/api';

export default function AdminUsers({ role }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api.get('/admin/users', { params: { role } })
      .then(({ data }) => { if (active) setUsers(data.users); })
      .catch((requestError) => { if (active) setError(getApiError(requestError, 'Could not load accounts.')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [role]);

  return (
    <div><p className="text-sm font-semibold text-primary">Account directory</p><h1 className="page-title mt-1">Manage {role === 'student' ? 'Students' : 'Staff'}</h1>
      {error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-600">{error}</p>}
      <div className="card mt-7 overflow-x-auto"><table className="w-full text-left"><thead className="border-b border-slate-100 text-xs uppercase text-slate-400"><tr><th className="px-5 py-4">Name</th><th className="px-5 py-4">Role</th><th className="px-5 py-4">Joined</th></tr></thead><tbody>
        {loading ? <tr><td className="px-5 py-8 text-center text-sm text-slate-500" colSpan="3">Loading accounts…</td></tr>
          : users.length ? users.map((user) => <tr className="border-b border-slate-100 last:border-0" key={user.id}><td className="px-5 py-4"><div className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-full bg-lightPurple text-sm font-bold text-primary">{user.name.charAt(0)}</span><span className="text-sm font-bold">{user.name}</span></div></td><td className="px-5 py-4 text-sm capitalize text-slate-500">{user.role}</td><td className="px-5 py-4 text-sm text-slate-400">{new Date(user.createdAt).toLocaleDateString()}</td></tr>)
            : <tr><td className="px-5 py-10 text-center text-sm text-slate-500" colSpan="3">No {role} accounts found.</td></tr>}
      </tbody></table></div>
    </div>
  );
}
