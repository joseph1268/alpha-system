import { View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { EVENT_STATUS_LABELS, formatLongDate, formatTime, getEvent } from '@alphas/shared';
import { supabase } from '@/lib/supabase';
import { useData } from '@/lib/use-data';
import { colors } from '@/lib/theme';
import { Badge, Card, Loading, Notice, Screen, T } from '@/components/ui';

export default function EventDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: e, error, loading } = useData(() => getEvent(supabase, id), [id]);
  if (loading) return <Screen scroll={false}><Loading /></Screen>;
  if (error || !e) return <Screen><Notice tone="danger">{error ?? 'Evento não encontrado.'}</Notice></Screen>;
  const rows: Array<[string, string]> = [
    ['Data', formatLongDate(e.event_date)],
    ['Horário', `${formatTime(e.start_time)} às ${formatTime(e.end_time)}`],
    ['Local', e.location],
    ['Responsável', e.responsible],
    ['Descrição', e.description],
    ['Objetivo', e.objective],
    ['Materiais necessários', e.materials],
    ['Observações', e.notes],
  ];
  return (
    <Screen>
      <Stack.Screen options={{ title: e.title }} />
      {e.status === 'cancelled' && <Notice tone="danger">{`Evento cancelado. Motivo: ${e.cancel_reason ?? '—'}`}</Notice>}
      <Card accent={e.event_categories?.color ?? colors.brand}>
        <T variant="title">{e.title}</T>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <Badge label={e.event_categories?.name ?? ''} />
          <Badge tone={e.status === 'completed' ? 'success' : e.status === 'cancelled' ? 'danger' : 'info'} label={EVENT_STATUS_LABELS[e.status]} />
        </View>
        {rows.filter(([, v]) => v?.trim()).map(([k, v]) => (
          <View key={k} style={{ gap: 2, marginTop: 4 }}>
            <T variant="small">{k}</T>
            <T>{v}</T>
          </View>
        ))}
      </Card>
      <T variant="small">Criação e edição de eventos estão disponíveis no sistema web para líderes.</T>
    </Screen>
  );
}
