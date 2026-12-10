import { CircleUserRound, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function ProfilePage() {
  const { user } = useAuth();
  return (
    <div>
      <h1 className="page-title">Profile</h1>
      <div className="card mt-7 max-w-2xl p-6 sm:p-8">
        <div className="flex items-center gap-5"><span className="grid h-20 w-20 place-items-center rounded-full bg-gradient-to-br from-primary to-darkPurple text-2xl font-bold text-white">{user.name.charAt(0)}</span><div><h2 className="text-xl font-bold">{user.name}</h2><p className="mt-1 text-sm capitalize text-slate-400">{user.role} account</p></div></div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2"><div className="rounded-xl bg-slate-50 p-4"><p className="flex items-center gap-2 text-xs font-bold text-slate-400"><Mail size={15} /> Email</p><p className="mt-2 text-sm font-semibold">{user.email}</p></div><div className="rounded-xl bg-slate-50 p-4"><p className="flex items-center gap-2 text-xs font-bold text-slate-400"><ShieldCheck size={15} /> Role</p><p className="mt-2 text-sm font-semibold capitalize">{user.role}</p></div></div>
        <div className="mt-6 flex items-center gap-3 rounded-xl border border-primary/10 bg-lightPurple/50 p-4 text-sm text-slate-500"><CircleUserRound className="text-primary" size={20} /> Profile details are managed by the campus administration.</div>
      </div>
    </div>
  );
}
