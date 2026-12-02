import { useState } from 'react';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { ROLE_LABELS } from '@alphas/shared';
import { useAuth } from '@/lib/auth';
import { env } from '@/lib/env';
import { setupPush, type PushSetup } from '@/lib/push';
import { supabase } from '@/lib/supabase';
import { Button, Card, Notice, Screen, T } from '@/components/ui';
import { PasswordChange } from '@/components/password-change';

const PUSH_TEXT: Record<PushSetup['status'], string> = {
  registered: 'Este aparelho está registrado para receber push quando o envio estiver ativo.',
  not_configured: 'Push ainda não configurado.',
  denied: 'Permissão de notificações negada nas configurações do aparelho.',
  unsupported: 'Push indisponível neste ambiente.',
  error: 'Não foi possível registrar o aparelho.',
};

export default function Account() {
  const { profile, signOut } = useAuth();
  const [done, setDone] = useState(false);
  const [push, setPush] = useState<PushSetup | null>(null);
  return (
    <Screen>
      <Card>
        <T variant="heading">{profile?.full_name}</T>
        <T variant="small">{profile ? ROLE_LABELS[profile.role] : ''}{profile?.username ? ` · usuário ${profile.username}` : ''}</T>
      </Card>
      <Card>
        <T variant="heading">Alterar senha</T>
        {done && <Notice>Senha alterada com sucesso.</Notice>}
        <PasswordChange submitLabel="Alterar senha" onDone={() => setDone(true)} />
      </Card>
      <Card>
        <T variant="heading">Notificações no celular</T>
        {push && <Notice tone={push.status === 'registered' ? 'info' : 'warning'}>{`${PUSH_TEXT[push.status]}${'reason' in push ? ` ${push.reason}` : ''}`}</Notice>}
        <Button variant="secondary" title="Verificar notificações" onPress={async () => profile && setPush(await setupPush(profile.id))} />
      </Card>
      <Card>
        <T variant="heading">Privacidade</T>
        <T variant="muted">Para corrigir dados, pedir uma cópia ou a eliminação do seu cadastro, fale com um líder da unidade.</T>
        {env.siteUrl ? <Button variant="ghost" title="Política de privacidade" onPress={() => WebBrowser.openBrowserAsync(`${env.siteUrl}/privacidade`)} /> : null}
      </Card>
      <Button variant="secondary" title="Sair de todos os aparelhos" onPress={async () => { await supabase.auth.signOut({ scope: 'global' }); await signOut(); router.replace('/login'); }} />
      <Button variant="danger" title="Sair" onPress={async () => { await signOut(); router.replace('/login'); }} />
    </Screen>
  );
}
