import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import type { Profile } from '@alphas/types';
import { getCurrentProfile, loginIdentifierToEmail } from '@alphas/shared';
import { supabase } from './supabase';
import { env } from './env';

interface AuthState {
  loading: boolean;
  session: Session | null;
  profile: Profile | null;
  isLeader: boolean;
  signIn: (identifier: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

// Renova o token só com o app em primeiro plano (recomendação do Supabase para RN).
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  const loadProfile = useCallback(async (s: Session | null) => {
    if (!s) return setProfile(null);
    try {
      const p = await getCurrentProfile(supabase);
      if (p && !p.active) {
        await supabase.auth.signOut();
        setProfile(null);
        return;
      }
      setProfile(p);
    } catch {
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      await loadProfile(data.session);
      setLoading(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      void loadProfile(s);
    });
    return () => data.subscription.unsubscribe();
  }, [loadProfile]);

  const value = useMemo<AuthState>(() => ({
    loading,
    session,
    profile,
    isLeader: profile?.role === 'leader' && profile.active,
    async signIn(identifier, password) {
      const email = loginIdentifierToEmail(identifier, env.loginDomain);
      if (!email || !password) return 'Informe usuário e senha.';
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return /banned|inativ/i.test(error.message) ? 'Conta desativada. Fale com um líder.' : 'Usuário ou senha incorretos.';
      await loadProfile(data.session);
      return null;
    },
    async signOut() {
      await supabase.auth.signOut();
      setProfile(null);
    },
    async refreshProfile() {
      await loadProfile(session);
    },
  }), [loading, session, profile, loadProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth fora do AuthProvider');
  return ctx;
}
