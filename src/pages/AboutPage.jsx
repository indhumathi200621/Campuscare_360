import { HeartHandshake, ShieldCheck, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import Logo from '../components/Logo';

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-canvas">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8"><Logo /><Link to="/login" className="btn-primary px-4 py-2.5 text-sm">Login</Link></header>
      <main className="mx-auto max-w-5xl px-5 py-16 sm:px-8">
        <div className="text-center"><span className="text-sm font-bold text-primary">ABOUT US</span><h1 className="mt-3 text-4xl font-bold sm:text-5xl">One campus. One care network.</h1><p className="mx-auto mt-5 max-w-2xl text-lg leading-8 text-slate-500">CampusCare 360 helps students, staff, and administrators reunite belongings with their owners through a clear and secure process.</p></div>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {[ [ShieldCheck, 'Secure by role', 'Every account sees only the tools appropriate to its campus role.'], [Users, 'Built for campus', 'Designed around students, staff, admins, and shared college spaces.'], [HeartHandshake, 'Community-first', 'A respectful process that makes recovery simpler and safer.'] ].map(([Icon, title, text]) => (
            <div className="card p-6 text-center" key={title}><span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-lightPurple text-primary"><Icon /></span><h2 className="mt-5 font-bold">{title}</h2><p className="mt-2 text-sm leading-6 text-slate-500">{text}</p></div>
          ))}
        </div>
      </main>
    </div>
  );
}
