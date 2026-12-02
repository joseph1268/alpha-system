import { router } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { Button, Card, Screen, T } from '@/components/ui';
import { PasswordChange } from '@/components/password-change';

export default function FirstAccess() {
  const { refreshProfile, signOut, profile } = useAuth();
  return (
    <Screen>
      <Card>
        <T variant="title">Crie sua senha</T>
        <T variant="muted">Olá, {profile?.full_name?.split(' ')[0] ?? 'Alpha'}! Por segurança, troque a senha temporária recebida dos líderes por uma senha só sua.</T>
        <PasswordChange submitLabel="Criar minha senha" onDone={async () => { await refreshProfile(); router.replace('/(tabs)'); }} />
      </Card>
      <Button variant="ghost" title="Sair" onPress={async () => { await signOut(); router.replace('/login'); }} />
    </Screen>
  );
}
