import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell, Boxes, ChevronRight, CircleUserRound, LayoutDashboard, LogOut, Menu,
  Megaphone, MessageSquareText, PackageSearch, Plus, Settings, Users, X,
} from 'lucide-react';
import Logo from '../components/Logo';
import { useAuth } from '../context/AuthContext';

export default function DashboardLayout() {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const publicLinks = [
    { label: 'Dashboard', to: `/${user.role}/dashboard`, icon: LayoutDashboard },
    { label: 'All Posts', to: '/posts', icon: PackageSearch },
    { label: 'Lost Items', to: '/posts/lost', icon: Boxes },
    { label: 'Found Items', to: '/posts/found', icon: PackageSearch },
    { label: 'Comments', to: '/comments', icon: MessageSquareText },
    { label: 'Messages', to: '/messages', icon: Bell },
  ];

  const adminLinks = [
    { label: 'Manage Posts', to: '/admin/posts', icon: Boxes },
    { label: 'Create New Post', to: '/admin/posts/new', icon: Plus },
    { label: 'Students', to: '/admin/students', icon: Users },
    { label: 'Staff', to: '/admin/staff', icon: Users },
    { label: 'Comments', to: '/admin/comments', icon: MessageSquareText },
    { label: 'Messages', to: '/admin/messages', icon: Bell },
    { label: 'Announcements', to: '/admin/announcements', icon: Megaphone },
  ];

  const links = user.role === 'admin' ? [publicLinks[0], ...adminLinks] : publicLinks;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-canvas">
      <aside className={`fixed inset-y-0 left-0 z-50 w-72 border-r border-slate-100 bg-white px-4 py-5 transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center justify-between px-2">
          <Logo />
          <button className="rounded-lg p-2 lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X size={20} /></button>
        </div>

        <nav className="mt-8 space-y-1">
          {links.map(({ label, to, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setOpen(false)}
              className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold transition ${isActive ? 'bg-lightPurple text-primary' : 'text-slate-500 hover:bg-slate-50 hover:text-ink'}`}
            >
              <Icon size={19} />
              <span>{label}</span>
              <ChevronRight className="ml-auto opacity-40" size={16} />
            </NavLink>
          ))}
        </nav>

        <NavLink to="/profile" className="absolute bottom-24 left-4 right-4 flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold text-slate-500 hover:bg-slate-50">
          <CircleUserRound size={19} /> Profile
        </NavLink>
        <button onClick={handleLogout} className="absolute bottom-6 left-4 right-4 flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold text-rose-500 hover:bg-rose-50">
          <LogOut size={19} /> Logout
        </button>
      </aside>

      {open && <button className="fixed inset-0 z-40 bg-ink/20 backdrop-blur-sm lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu overlay" />}

      <div className="lg:pl-72">
        <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-slate-100 bg-white/90 px-4 backdrop-blur-xl sm:px-8">
          <button className="rounded-xl border border-slate-200 p-2.5 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
          <div className="ml-auto flex items-center gap-3">
            <button className="relative rounded-xl border border-slate-100 p-2.5 text-slate-500" aria-label="Notifications">
              <Bell size={19} /><span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
            </button>
            <NavLink to="/profile" className="flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-slate-50">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-primary to-darkPurple text-sm font-bold text-white">
                {user.name.charAt(0)}
              </span>
              <span className="hidden text-left sm:block">
                <span className="block text-sm font-bold text-ink">{user.name}</span>
                <span className="block text-xs capitalize text-slate-400">{user.role}</span>
              </span>
            </NavLink>
          </div>
        </header>
        <main className="p-4 sm:p-6 lg:p-8"><Outlet /></main>
      </div>
    </div>
  );
}
