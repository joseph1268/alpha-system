import { View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { MAX_WEEKLY_SCORE, formatDateBR, getEvaluation, listCategories, toPercent } from '@alphas/shared';
import { supabase } from '@/lib/supabase';
import { useData } from '@/lib/use-data';
import { colors, fonts } from '@/lib/theme';
import { Badge, Card, Loading, Notice, ProgressBar, Screen, T } from '@/components/ui';

export default function EvaluationDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, loading, refreshing, reload } = useData(async () => {
    const [evaluation, cats] = await Promise.all([getEvaluation(supabase, id), listCategories(supabase, false)]);
    return { evaluation, cats };
  }, [id]);
  if (loading) return <Screen scroll={false}><Loading /></Screen>;
  if (error || !data?.evaluation) return <Screen><Notice tone="danger">{error ?? 'Avaliação não encontrada ou sem permissão.'}</Notice></Screen>;
  const e = data.evaluation;
  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <Stack.Screen options={{ title: `Domingo ${formatDateBR(e.sunday_date)}` }} />
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
          <T style={{ fontFamily: fonts.display, fontSize: 44 }}>{e.total_score}</T>
          <T variant="muted">/ {MAX_WEEKLY_SCORE} pontos · {toPercent(e.total_score).toLocaleString('pt-BR')}%</T>
        </View>
        <ProgressBar value={e.total_score} max={MAX_WEEKLY_SCORE} />
        {e.status !== 'finalized' && <Badge tone="warning" label="Rascunho (não conta no ranking)" />}
        {e.version > 1 && <T variant="small">Corrigida pelos líderes (versão {e.version}).</T>}
      </Card>
      {data.cats.map((c) => {
        const item = e.items.find((i) => i.category_id === c.id);
        if (!item) return null;
        const color = item.score === 40 ? colors.success : item.score === 20 ? colors.warning : colors.danger;
        return (
          <Card key={c.id} accent={color}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <T variant="label">{c.name}</T>
              <T style={{ fontFamily: fonts.display, fontSize: 22, color }}>{item.score ?? '—'}</T>
            </View>
            {item.comment ? <T variant="muted">{item.comment}</T> : null}
          </Card>
        );
      })}
    </Screen>
  );
}
