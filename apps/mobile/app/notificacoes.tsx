import { Pressable, View } from 'react-native';
import { getSettings, listNotifications, markAllNotificationsRead, markNotificationRead, relativeTimeBR } from '@alphas/shared';
import { supabase } from '@/lib/supabase';
import { useData } from '@/lib/use-data';
import { colors } from '@/lib/theme';
import { Button, Card, Empty, Loading, Notice, Screen, T } from '@/components/ui';

export default function NotificationsScreen() {
  const { data, error, loading, refreshing, reload } = useData(async () => {
    const [items, settings] = await Promise.all([listNotifications(supabase, 100), getSettings(supabase)]);
    return { items, pushEnabled: settings.push_enabled };
  });
  if (loading) return <Screen scroll={false}><Loading /></Screen>;
  const unread = data?.items.filter((n) => !n.read_at).length ?? 0;
  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      {error && <Notice tone="danger">{error}</Notice>}
      {data && !data.pushEnabled && <Notice>Estes avisos ficam disponíveis aqui no app. O envio de push para o celular ainda não foi configurado pela liderança, então nenhum push foi enviado.</Notice>}
      {unread > 0 && <Button variant="secondary" title={`Marcar ${unread} como lida(s)`} onPress={async () => { await markAllNotificationsRead(supabase); await reload(); }} />}
      {data?.items.length === 0 && <Card><Empty title="Nenhuma notificação" /></Card>}
      {data && data.items.length > 0 && (
        <Card style={{ padding: 0, gap: 0 }}>
          {data.items.map((n, i) => (
            <Pressable key={n.id} accessibilityRole="button" onPress={async () => { if (!n.read_at) { await markNotificationRead(supabase, n.id); await reload(); } }}
              style={{ flexDirection: 'row', gap: 10, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: colors.metal }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 6, backgroundColor: n.read_at ? 'transparent' : colors.brandLight }} />
              <View style={{ flex: 1, gap: 2 }}>
                <T variant="label" style={{ color: n.read_at ? colors.mist : colors.ice }}>{n.title}</T>
                {n.body ? <T variant="small">{n.body}</T> : null}
                <T variant="small" style={{ fontSize: 11 }}>{relativeTimeBR(n.created_at)}</T>
              </View>
            </Pressable>
          ))}
        </Card>
      )}
    </Screen>
  );
}
