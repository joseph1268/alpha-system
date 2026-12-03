import { Pressable, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Award, Bell, ChevronRight, LogOut, Megaphone, Target, UserRound, Users } from 'lucide-react-native';
import { MOTTO } from '@alphas/shared';
import { useAuth } from '@/lib/auth';
import { colors } from '@/lib/theme';
import { Card, Screen, T } from '@/components/ui';
import { Wolf } from '@/components/wolf';

export default function More() {
  const { isLeader, profile, signOut } = useAuth();
  const items: Array<{ href: Href; label: string; Icon: typeof Award }> = [
    { href: '/missoes', label: 'Missões', Icon: Target },
    { href: '/mural', label: 'Mural', Icon: Megaphone },
    { href: '/conquistas', label: 'Conquistas', Icon: Award },
    { href: '/notificacoes', label: 'Notificações', Icon: Bell },
    ...(isLeader ? [{ href: '/integrantes' as Href, label: 'Integrantes', Icon: Users }] : profile?.member_id ? [{ href: `/integrante/${profile.member_id}` as Href, label: 'Meu cadastro', Icon: UserRound }] : []),
    { href: '/conta', label: 'Minha conta', Icon: UserRound },
  ];
  return (
    <Screen>
      <Card style={{ padding: 0, gap: 0 }}>
        {items.map(({ href, label, Icon }, i) => (
          <Pressable key={label} onPress={() => router.push(href)} accessibilityRole="button"
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderTopWidth: i ? 1 : 0, borderTopColor: colors.metal }}>
            <Icon color={colors.brandLight} size={20} />
            <T style={{ flex: 1 }}>{label}</T>
            <ChevronRight color={colors.mist} size={18} />
          </Pressable>
        ))}
      </Card>
      <Pressable onPress={async () => { await signOut(); router.replace('/login'); }} accessibilityRole="button"
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 }}>
        <LogOut color={colors.danger} size={20} />
        <T style={{ color: colors.danger }}>Sair</T>
      </Pressable>
      <View style={{ alignItems: 'center', gap: 6, marginTop: 12 }}>
        <Wolf size={56} />
        <T variant="small" style={{ letterSpacing: 1 }}>{MOTTO}</T>
      </View>
    </Screen>
  );
}
