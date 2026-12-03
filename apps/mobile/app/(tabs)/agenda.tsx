import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { EVENT_STATUS_LABELS, formatLongDate, formatTime, listEvents, todayInSaoPaulo, type EventWithCategory } from '@alphas/shared';
import { supabase } from '@/lib/supabase';
import { useData } from '@/lib/use-data';
import { colors } from '@/lib/theme';
import { Badge, Card, Empty, Loading, Notice, Screen, T } from '@/components/ui';
import { Segmented } from '@/components/segmented';

type View_ = 'proximos' | 'concluidos' | 'cancelados';

export default function Agenda() {
  const [view, setView] = useState<View_>('proximos');
  const { data, error, loading, refreshing, reload } = useData(() =>
    view === 'proximos' ? listEvents(supabase, { start: todayInSaoPaulo(), status: 'scheduled' })
      : listEvents(supabase, { status: view === 'concluidos' ? 'completed' : 'cancelled', ascending: false, limit: 60 }), [view]);

  const groups = new Map<string, EventWithCategory[]>();
  for (const e of data ?? []) groups.set(e.event_date, [...(groups.get(e.event_date) ?? []), e]);

  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <Segmented value={view} onChange={setView} options={[{ key: 'proximos', label: 'Próximos' }, { key: 'concluidos', label: 'Concluídos' }, { key: 'cancelados', label: 'Cancelados' }]} />
      {loading ? <Loading /> : error ? <Notice tone="danger">{error}</Notice> : groups.size === 0 ? (
        <Card><Empty title="Nenhum evento aqui" /></Card>
      ) : [...groups.entries()].map(([day, list]) => (
        <View key={day} style={{ gap: 8 }}>
          <T variant="heading" style={{ textTransform: 'capitalize' }}>{formatLongDate(day)}</T>
          {list.map((e) => (
            <Card key={e.id} accent={e.event_categories?.color ?? colors.brand} onPress={() => router.push(`/evento/${e.id}`)}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <T variant="label" style={{ flex: 1, textDecorationLine: e.status === 'cancelled' ? 'line-through' : 'none' }}>{e.title}</T>
                {e.status !== 'scheduled' && <Badge tone={e.status === 'completed' ? 'success' : 'danger'} label={EVENT_STATUS_LABELS[e.status]} />}
              </View>
              <T variant="small">{formatTime(e.start_time)}–{formatTime(e.end_time)} · {e.location}</T>
              <T variant="small">{e.event_categories?.name}</T>
            </Card>
          ))}
        </View>
      ))}
    </Screen>
  );
}
