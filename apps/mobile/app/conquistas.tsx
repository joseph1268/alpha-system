import { View } from 'react-native';
import { formatDateBR, listAchievements, listMemberAchievements } from '@alphas/shared';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { useData } from '@/lib/use-data';
import { colors } from '@/lib/theme';
import { Card, Loading, Notice, Screen, T } from '@/components/ui';
import { AchievementShield } from '@/components/achievement';

export default function Achievements() {
  const { profile, isLeader } = useAuth();
  const { data, error, loading, refreshing, reload } = useData(async () => {
    const [catalog, earned] = await Promise.all([
      listAchievements(supabase, true),
      listMemberAchievements(supabase, isLeader ? undefined : (profile?.member_id ?? undefined)),
    ]);
    return { catalog, earned };
  }, [profile?.member_id]);
  if (loading) return <Screen scroll={false}><Loading /></Screen>;
  if (error || !data) return <Screen><Notice tone="danger">{error ?? 'Erro.'}</Notice></Screen>;

  if (isLeader) {
    return (
      <Screen refreshing={refreshing} onRefresh={reload}>
        <T variant="muted">Concessões recentes</T>
        {data.earned.slice(0, 40).map((e) => (
          <Card key={e.id}>
            <T variant="label">{e.members?.full_name} — {e.achievements?.name}</T>
            <T variant="small">{formatDateBR(e.reference_date ?? e.awarded_at.slice(0, 10))} · {e.is_automatic ? 'Automática' : 'Manual'}</T>
          </Card>
        ))}
      </Screen>
    );
  }
  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <T variant="muted">{data.earned.length} conquista(s) recebida(s).</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {data.catalog.map((a) => {
          const mine = data.earned.filter((e) => e.achievement_id === a.id);
          return (
            <Card key={a.id} style={{ width: '47%', alignItems: 'center' }}>
              <AchievementShield icon={a.icon} color={a.color} muted={mine.length === 0} />
              <T variant="label" style={{ textAlign: 'center' }}>{a.name}</T>
              <T variant="small" style={{ textAlign: 'center' }}>{a.criteria}</T>
              <T variant="small" style={{ color: mine.length ? colors.success : colors.metalLight }}>
                {mine.length ? `${mine.length > 1 ? `${mine.length}× · ` : ''}${formatDateBR(mine[0]!.reference_date ?? mine[0]!.awarded_at.slice(0, 10))}` : 'Ainda não conquistada'}
              </T>
            </Card>
          );
        })}
      </View>
    </Screen>
  );
}
