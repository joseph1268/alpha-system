import { useState } from 'react';
import { View } from 'react-native';
import { allTimePeriod, currentSunday, formatDateBR, getRanking, monthPeriod, todayInSaoPaulo, weekPeriod } from '@alphas/shared';
import { supabase } from '@/lib/supabase';
import { useData } from '@/lib/use-data';
import { colors, fonts } from '@/lib/theme';
import { Card, Empty, Loading, Notice, Screen, T } from '@/components/ui';
import { Segmented } from '@/components/segmented';

type Mode = 'semana' | 'mes' | 'geral';
const MEDAL = [colors.gold, colors.silver, colors.bronze];

export default function Ranking() {
  const [mode, setMode] = useState<Mode>('semana');
  const today = todayInSaoPaulo();
  const period = mode === 'semana' ? weekPeriod(currentSunday()) : mode === 'mes' ? monthPeriod(Number(today.slice(0, 4)), Number(today.slice(5, 7))) : allTimePeriod(today);
  const { data, error, loading, refreshing, reload } = useData(() => getRanking(supabase, period), [mode]);

  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <Segmented value={mode} onChange={setMode} options={[{ key: 'semana', label: 'Semanal' }, { key: 'mes', label: 'Mensal' }, { key: 'geral', label: 'Geral' }]} />
      <T variant="small">{period.label}</T>
      {loading ? <Loading /> : error ? <Notice tone="danger">{error}</Notice> : !data?.length ? (
        <Card><Empty title="Sem avaliações finalizadas no período" description="Avaliações pendentes não contam como zero." /></Card>
      ) : (
        <Card style={{ padding: 0, gap: 0 }}>
          {data.map((r, i) => (
            <View key={r.member_id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: colors.metal, backgroundColor: r.is_self ? 'rgba(36,117,184,0.12)' : undefined }}
              accessible accessibilityLabel={`${r.position}º lugar, ${r.full_name}, média ${r.average}`}>
              <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: r.position <= 3 ? MEDAL[r.position - 1] : colors.metal }}>
                <T style={{ fontFamily: fonts.display, fontSize: 17, color: r.position <= 3 ? MEDAL[r.position - 1] : colors.ice }}>{r.position}</T>
              </View>
              <View style={{ flex: 1 }}>
                <T variant="label">{r.full_name}{r.is_self ? ' (você)' : ''}</T>
                <T variant="small">{r.current_class} · {r.evaluations_count} avaliação(ões)</T>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <T style={{ fontFamily: fonts.display, fontSize: 22 }}>{r.average.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</T>
                {r.evolution != null && <T variant="small" style={{ color: r.evolution >= 0 ? colors.success : colors.warning }}>{r.evolution > 0 ? '+' : ''}{r.evolution.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</T>}
              </View>
            </View>
          ))}
        </Card>
      )}
      <Card>
        <T variant="label">Como funciona</T>
        <T variant="small">Classificação pela média das avaliações finalizadas no período. Empate: maior total de pontos. Domingos sem avaliação finalizada não contam como zero. Evolução compara com o período anterior.</T>
      </Card>
      <T variant="small">Atualizado em {formatDateBR(today)}.</T>
    </Screen>
  );
}
