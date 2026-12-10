import { useEffect, useState } from 'react';
import { Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import Logo from '../components/Logo';
import { useAuth } from '../context/AuthContext';
import { getApiError } from '../services/api';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRole, setSelectedRole] = useState('student');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { login, authError } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (authError) setError(authError);
  }, [authError]);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password, selectedRole);
      navigate(location.state?.from || `/${user.role}/dashboard`, { replace: true });
    } catch (loginError) {
      setError(getApiError(loginError, 'Could not sign in. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1fr]">
      <div className="relative hidden overflow-hidden bg-darkPurple p-12 text-white lg:flex lg:flex-col">
        <Logo light />
        <div className="my-auto">
          <span className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold">WELCOME BACK</span>
          <h1 className="mt-5 max-w-lg text-5xl font-bold leading-tight">Your campus belongings deserve to be found.</h1>
          <p className="mt-5 max-w-md text-lg leading-8 text-white/65">Sign in to report, recover, and stay connected with the lost-and-found team.</p>
        </div>
        <p className="text-sm text-white/50">© 2026 CampusCare 360</p>
      </div>
      <div className="flex items-center justify-center bg-canvas px-5 py-10">
        <form onSubmit={submit} autoComplete="off" className="w-full max-w-md rounded-3xl border border-white bg-white p-6 shadow-soft sm:p-8">
          <div className="lg:hidden"><Logo /></div>
          <h2 className="mt-8 text-3xl font-bold text-ink">Sign in</h2>
          <p className="mt-2 text-sm text-slate-500">Students and staff can create an account by signing in. Admin access is for existing accounts only.</p>
          {error && <p className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-600">{error}</p>}
          <div className="mt-7">
            <label className="mb-2 block text-sm font-bold" htmlFor="role">Account type</label>
            <select id="role" className="field" value={selectedRole} onChange={(event) => {
              setSelectedRole(event.target.value);
              setEmail('');
              setPassword('');
            }}>
              <option value="student">Student</option>
              <option value="staff">Staff</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div className="mt-4">
            <label className="mb-2 block text-sm font-bold" htmlFor="email">Email</label>
            <div className="relative"><Mail className="absolute left-4 top-3.5 text-slate-400" size={18} /><input id="email" type="email" autoComplete="off" className="field pl-11" placeholder="Enter your email" value={email} onChange={(event) => setEmail(event.target.value)} /></div>
          </div>
          <div className="mt-4">
            <label className="mb-2 block text-sm font-bold" htmlFor="password">Password</label>
            <div className="relative"><LockKeyhole className="absolute left-4 top-3.5 text-slate-400" size={18} /><input id="password" type={showPassword ? 'text' : 'password'} autoComplete="off" className="field pl-11 pr-11" placeholder="Enter your password" value={password} onChange={(event) => setPassword(event.target.value)} /><button type="button" className="absolute right-3 top-3 text-slate-400" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={19} /> : <Eye size={19} />}</button></div>
          </div>
          <button type="submit" disabled={submitting} className="btn-primary mt-6 w-full disabled:cursor-wait disabled:opacity-60">{submitting ? 'Signing in…' : 'Login'}</button>
          <p className="mt-5 text-center text-sm text-slate-400">{selectedRole === 'admin' ? 'Admin accounts must already exist and be assigned the admin role.' : 'New student and staff accounts are created automatically when you continue.'}</p>
          <Link to="/" className="mt-4 block text-center text-sm font-bold text-primary">Back to homepage</Link>
        </form>
      </div>
    </div>
  );
}
