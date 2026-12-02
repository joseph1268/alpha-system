import { Image, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import {
  MAX_WEEKLY_SCORE, STORAGE_BUCKETS, buildMemberDashboard, calculateAge, formatDateBR, getMember, listCategories, listEvaluations, signedUrls,
} from '@alphas/shared';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { useData } from '@/lib/use-data';
import { colors, fonts } from '@/lib/theme';
import { Button, Card, Loading, Notice, Screen, Stat, StatStrip, T } from '@/components/ui';
import { CategoryBars, Columns } from '@/components/charts';

export default function MemberProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { isLeader } = useAuth();
  const { data, error, loading, refreshing, reload } = useData(async () => {
    const [member, cats, evals] = await Promise.all([getMember(supabase, id), listCategories(supabase), listEvaluations(supabase, { memberId: id, status: 'finalized' })]);
    const photo = member?.photo_path ? (await signedUrls(supabase, STORAGE_BUCKETS.memberPhotos, [member.photo_path]))[member.photo_path] : undefined;
    return { member, stats: buildMemberDashboard(evals, cats), photo };
  }, [id]);
  if (loading) return <Screen scroll={false}><Loading /></Screen>;
  if (error || !data?.member) return <Screen><Notice tone="danger">{error ?? 'Integrante não encontrado ou sem permissão.'}</Notice></Screen>;
  const { member: m, stats: s } = data;
  const fmt = (n: number | null) => (n == null ? '—' : n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }));
  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <Stack.Screen options={{ title: m.full_name.split(' ')[0] }} />
      <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
        <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.metal, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
          {data.photo ? <Image source={{ uri: data.photo }} style={{ width: 72, height: 72 }} accessibilityLabel={`Foto de ${m.full_name}`} />
            : <T style={{ fontFamily: fonts.display, fontSize: 26 }}>{m.full_name.split(' ').map((p) => p[0]).slice(0, 2).join('')}</T>}
        </View>
        <View style={{ flex: 1 }}>
          <T variant="title">{m.full_name}</T>
          <T variant="small">{m.current_class} · {calculateAge(m.birth_date)} anos · desde {formatDateBR(m.entry_date)}</T>
        </View>
      </View>
      <StatStrip>
        <Stat label="Média" value={fmt(s.average)} hint={`de ${MAX_WEEKLY_SCORE}`} />
        <Stat label="Avaliações" value={String(s.count)} />
        <Stat label="Acumulado" value={s.accumulated.toLocaleString('pt-BR')} />
      </StatStrip>
      {s.count > 0 && (
        <>
          <Card>
            <T variant="heading">Evolução</T>
            <Columns max={MAX_WEEKLY_SCORE} data={s.weekly.slice(-8).map((p) => ({ label: formatDateBR(p.key).slice(0, 5), value: p.average }))} />
          </Card>
          <Card>
            <T variant="heading">Por categoria</T>
            <CategoryBars data={s.categories.map((c) => ({ name: c.name, value: c.average }))} />
          </Card>
        </>
      )}
      {isLeader && m.status === 'active' && <Button title="Lançar avaliação do domingo" onPress={() => router.push(`/lancar/${m.id}`)} />}
    </Screen>
  );
}
