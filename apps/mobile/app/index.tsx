import { Redirect } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { Loading, Screen } from '@/components/ui';

/** Direciona conforme a sessão: login → primeiro acesso → abas. */
export default function Index() {
  const { loading, session, profile } = useAuth();
  if (loading || (session && !profile)) return <Screen scroll={false}><Loading /></Screen>;
  if (!session) return <Redirect href="/login" />;
  if (profile?.must_change_password) return <Redirect href="/primeiro-acesso" />;
  return <Redirect href="/(tabs)" />;
}
