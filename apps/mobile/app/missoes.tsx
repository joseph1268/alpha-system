import { View } from 'react-native';
import { ASSIGNMENT_STATUS_LABELS, MISSION_TYPE_LABELS, formatDateBR, listMissions } from '@alphas/shared';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { useData } from '@/lib/use-data';
import { Badge, Card, Empty, Loading, Notice, ProgressBar, Screen, T } from '@/components/ui';

export default function Missions() {
  const { isLeader } = useAuth();
  const { data, error, loading, refreshing, reload } = useData(() => listMissions(supabase, 'active'));
  if (loading) return <Screen scroll={false}><Loading /></Screen>;
  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      {error && <Notice tone="danger">{error}</Notice>}
      {data?.length === 0 && <Card><Empty title="Nenhuma missão em andamento" /></Card>}
      {data?.map((m) => {
        const mine = !isLeader ? m.mission_assignments[0] : undefined;
        const done = m.mission_assignments.filter((a) => a.status === 'completed').length;
        return (
          <Card key={m.id}>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              <Badge tone="info" label={MISSION_TYPE_LABELS[m.mission_type]} />
              {mine && <Badge tone={mine.status === 'completed' ? 'success' : mine.status === 'not_completed' ? 'danger' : 'neutral'} label={ASSIGNMENT_STATUS_LABELS[mine.status]} />}
            </View>
            <T variant="heading">{m.title}</T>
            <T variant="muted">{m.description}</T>
            <T variant="small">Critério: {m.completion_criteria}</T>
            <T variant="small">Prazo: {formatDateBR(m.due_date)} · Responsável: {m.responsible}{m.achievements ? ` · Conquista: ${m.achievements.name}` : ''}</T>
            {isLeader && m.mission_assignments.length > 0 && (
              <View style={{ gap: 4 }}>
                <T variant="small">Cumprida por {done}/{m.mission_assignments.length}</T>
                <ProgressBar value={done} max={m.mission_assignments.length} />
              </View>
            )}
          </Card>
        );
      })}
      {isLeader && <T variant="small">Para criar missões e confirmar conclusões, use o sistema web.</T>}
    </Screen>
  );
}
