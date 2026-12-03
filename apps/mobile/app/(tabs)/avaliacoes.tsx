import { Pressable, ScrollView, View } from 'react-native';
import { useState } from 'react';
import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { MAX_WEEKLY_SCORE, formatDateBR, listEvaluations, listMembers, recentSundays, toPercent } from '@alphas/shared';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { useData } from '@/lib/use-data';
import { colors, fonts } from '@/lib/theme';
import { Badge, Card, Empty, Loading, Notice, Screen, T } from '@/components/ui';

export default function Evaluations() {
  const { isLeader } = useAuth();
  return isLeader ? <LeaderRoster /> : <MyEvaluations />;
}

function MyEvaluations() {
  const { profile } = useAuth();
  const { data, error, loading, refreshing, reload } = useData(
    () => listEvaluations(supabase, { memberId: profile?.member_id ?? '', status: 'finalized' }),
    [profile?.member_id],
  );
  if (loading) return <Screen scroll={false}><Loading /></Screen>;
  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      {error && <Notice tone="danger">{error}</Notice>}
      {data?.length === 0 && <Card><Empty title="Nenhuma avaliação ainda" description="Após cada domingo avaliado, o resultado aparece aqui." /></Card>}
      {data?.map((e) => (
        <Card key={e.id} onPress={() => router.push(`/avaliacao/${e.id}`)}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View>
              <T variant="label">Domingo {formatDateBR(e.sunday_date)}</T>
              <T variant="small">{toPercent(e.total_score).toLocaleString('pt-BR')}% de aproveitamento</T>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <T style={{ fontFamily: fonts.display, fontSize: 26 }}>{e.total_score}</T>
              <ChevronRight color={colors.mist} size={18} />
            </View>
          </View>
        </Card>
      ))}
    </Screen>
  );
}

function LeaderRoster() {
  const sundays = recentSundays(8);
  const [sunday, setSunday] = useState(sundays[0]!);
  const { data, error, loading, refreshing, reload } = useData(async () => {
    const [members, evals] = await Promise.all([
      listMembers(supabase, { status: 'active' }),
      listEvaluations(supabase, { start: sunday, end: sunday }),
    ]);
    return { members, byMember: new Map(evals.map((e) => [e.member_id, e])) };
  }, [sunday]);

  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {sundays.map((d) => (
          <Pressable key={d} onPress={() => setSunday(d)} accessibilityRole="button" accessibilityState={{ selected: d === sunday }}
            style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 6, borderWidth: 1, borderColor: d === sunday ? colors.brandLight : colors.metal, backgroundColor: d === sunday ? 'rgba(36,117,184,0.2)' : 'transparent' }}>
            <T variant="label">{formatDateBR(d).slice(0, 5)}</T>
          </Pressable>
        ))}
      </ScrollView>
      {loading ? <Loading /> : error ? <Notice tone="danger">{error}</Notice> : (
        <Card style={{ padding: 0, gap: 0 }}>
          {data!.members.length === 0 && <Empty title="Nenhum integrante ativo" />}
          {data!.members.map((m, i) => {
            const e = data!.byMember.get(m.id);
            return (
              <Pressable key={m.id} accessibilityRole="button"
                onPress={() => (e?.status === 'finalized' ? router.push(`/avaliacao/${e.id}`) : router.push(`/lancar/${m.id}?domingo=${sunday}`))}
                style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: colors.metal }}>
                <View style={{ flex: 1, gap: 4 }}>
                  <T variant="label">{m.full_name}</T>
                  {e?.status === 'finalized' ? <Badge tone="success" label={`Finalizada · ${e.total_score}/${MAX_WEEKLY_SCORE}`} />
                    : e ? <Badge tone="warning" label="Rascunho" /> : <Badge label="Pendente" />}
                </View>
                <ChevronRight color={colors.mist} size={18} />
              </Pressable>
            );
          })}
        </Card>
      )}
    </Screen>
  );
}
