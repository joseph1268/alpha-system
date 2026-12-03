import { useEffect } from 'react';
import { Redirect, Tabs, router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { CalendarDays, ClipboardCheck, House, Menu, Trophy } from 'lucide-react-native';
import { useAuth } from '@/lib/auth';
import { setupPush } from '@/lib/push';
import { colors, fonts } from '@/lib/theme';
import { Loading, Screen } from '@/components/ui';

export default function TabsLayout() {
  const { loading, session, profile, isLeader } = useAuth();

  useEffect(() => {
    if (profile?.id) void setupPush(profile.id);
    // Toque em uma notificação: abre a tela correspondente quando houver link interno.
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const link = r.notification.request.content.data?.link;
      if (typeof link === 'string' && link.startsWith('/')) router.push('/notificacoes');
    });
    return () => sub.remove();
  }, [profile?.id]);

  if (loading) return <Screen scroll={false}><Loading /></Screen>;
  if (!session) return <Redirect href="/login" />;
  if (!profile) return <Screen scroll={false}><Loading /></Screen>;
  if (profile.must_change_password) return <Redirect href="/primeiro-acesso" />;

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.graphite },
        headerTintColor: colors.ice,
        headerTitleStyle: { fontFamily: fonts.displaySemi, fontSize: 20 },
        tabBarStyle: { backgroundColor: colors.graphite, borderTopColor: colors.metal },
        tabBarActiveTintColor: colors.brandLight,
        tabBarInactiveTintColor: colors.mist,
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 14 },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: colors.abyss },
      }}
    >
      <Tabs.Screen name="index" options={{ title: isLeader ? 'Painel' : 'Meu painel', tabBarLabel: 'Início', tabBarIcon: ({ color, size }) => <House color={color} size={size} /> }} />
      <Tabs.Screen name="avaliacoes" options={{ title: isLeader ? 'Avaliações' : 'Minhas avaliações', tabBarLabel: 'Avaliações', tabBarIcon: ({ color, size }) => <ClipboardCheck color={color} size={size} /> }} />
      <Tabs.Screen name="agenda" options={{ title: 'Agenda', tabBarIcon: ({ color, size }) => <CalendarDays color={color} size={size} /> }} />
      <Tabs.Screen name="ranking" options={{ title: 'Ranking Alphas', tabBarLabel: 'Ranking', tabBarIcon: ({ color, size }) => <Trophy color={color} size={size} /> }} />
      <Tabs.Screen name="mais" options={{ title: 'Mais', tabBarIcon: ({ color, size }) => <Menu color={color} size={size} /> }} />
    </Tabs>
  );
}
