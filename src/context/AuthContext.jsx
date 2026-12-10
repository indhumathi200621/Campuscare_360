import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { requireSupabaseConfig, supabase } from '../services/supabase';

const AuthContext = createContext(null);

async function loadProfile(authUser) {
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('id, name, role')
    .eq('id', authUser.id)
    .single();
  if (error) {
    throw new Error(error.code === 'PGRST116'
      ? 'Your account profile is missing. Run the Supabase schema SQL and make sure your profile was created.'
      : error.message);
  }
  return {
    id: profile.id,
    name: profile.name,
    email: authUser.email,
    role: profile.role,
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  const logout = useCallback(async () => {
    requireSupabaseConfig();
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) throw error;
    setUser(null);
    setAuthError('');
  }, []);

  useEffect(() => {
    let active = true;
    let revision = 0;
    setLoading(true);
    localStorage.removeItem('campuscare-token');
    localStorage.removeItem('campuscare-user');

    if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) {
      setAuthError('Supabase is not configured. Set its Vite environment variables and restart the frontend.');
      setLoading(false);
      return () => { active = false; };
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      const currentRevision = ++revision;
      if (!session) {
        setUser(null);
        setAuthError('');
        setLoading(false);
        return;
      }

      queueMicrotask(async () => {
        try {
          const profile = await loadProfile(session.user);
          if (active && currentRevision === revision) {
            setUser(profile);
            setAuthError('');
          }
        } catch (error) {
          if (active && currentRevision === revision) {
            setUser(null);
            setAuthError(error.message || 'Could not load your account profile.');
            if (event === 'SIGNED_IN') await supabase.auth.signOut({ scope: 'local' });
          }
        } finally {
          if (active && currentRevision === revision) setLoading(false);
        }
      });
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const login = async (email, password, selectedRole) => {
    if (!email.trim() || !password.trim()) throw new Error('Email and password are required.');
    if (!['student', 'staff', 'admin'].includes(selectedRole)) {
      throw new Error('Select a valid account role.');
    }
    requireSupabaseConfig();
    setAuthError('');
    const credentials = {
      email: email.trim(),
      password,
    };
    let { data, error } = await supabase.auth.signInWithPassword(credentials);

    if (error) {
      const authErrorMessage = error.message.toLowerCase();
      const invalidCredentials = error.code === 'invalid_credentials'
        || authErrorMessage.includes('invalid login credentials')
        || authErrorMessage.includes('invalid credentials')
        || authErrorMessage.includes('user not found');
      if (selectedRole === 'admin' || !invalidCredentials) {
        throw selectedRole === 'admin' && invalidCredentials
          ? new Error('Invalid admin email or password. Admin access is limited to existing admin accounts.')
          : error;
      }

      const signup = await supabase.auth.signUp({
        ...credentials,
        options: { data: { role: selectedRole } },
      });
      if (signup.error) {
        const signupErrorMessage = signup.error.message.toLowerCase();
        const alreadyRegistered = ['user_already_exists', 'email_exists'].includes(signup.error.code)
          || signupErrorMessage.includes('already registered')
          || signupErrorMessage.includes('already exists');
        if (alreadyRegistered) {
          throw new Error('This account already exists. Check the password and try again.');
        }
        throw signup.error;
      }
      if (!signup.data.user || !signup.data.session) {
        throw new Error('Could not start a session. If this is a new account, check your email to confirm it; if the account already exists, verify your password.');
      }
      data = signup.data;
    }

    if (!data.user || !data.session) {
      throw new Error('Supabase did not return an authenticated session. Check whether email confirmation is required.');
    }
    try {
      const profile = await loadProfile(data.user);
      if (profile.role !== selectedRole) {
        await supabase.auth.signOut({ scope: 'local' });
        setUser(null);
        throw new Error(`This account is registered as ${profile.role}. Select that role to sign in.`);
      }
      setUser(profile);
      setLoading(false);
      return profile;
    } catch (profileError) {
      await supabase.auth.signOut({ scope: 'local' });
      throw profileError;
    }
  };

  const value = useMemo(
    () => ({ user, loading, authError, login, logout }),
    [user, loading, authError, login, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
