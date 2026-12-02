/** Rótulos em português para enums do banco. */

export const ROLE_LABELS = { leader: 'Líder', member: 'Membro' } as const;

export const MEMBER_STATUS_LABELS = { active: 'Ativo', inactive: 'Inativo' } as const;

export const EVALUATION_STATUS_LABELS = { draft: 'Rascunho', finalized: 'Finalizada' } as const;

export const CORRECTION_STATUS_LABELS = {
  pending: 'Aguardando aprovação',
  approved: 'Aprovada',
  rejected: 'Rejeitada',
  cancelled: 'Cancelada',
} as const;

export const EVENT_STATUS_LABELS = {
  scheduled: 'Agendado',
  completed: 'Concluído',
  cancelled: 'Cancelado',
} as const;

export const MISSION_TYPE_LABELS = { individual: 'Individual', collective: 'Coletiva' } as const;

export const MISSION_STATUS_LABELS = {
  active: 'Em andamento',
  completed: 'Encerrada',
  cancelled: 'Cancelada',
} as const;

export const ASSIGNMENT_STATUS_LABELS = {
  pending: 'Em andamento',
  completed: 'Cumprida',
  not_completed: 'Não cumprida',
} as const;

export const ANNOUNCEMENT_CATEGORY_LABELS = {
  aviso: 'Aviso',
  comunicado: 'Comunicado',
  foto: 'Fotos',
  reuniao: 'Reunião',
  lembrete: 'Lembrete',
  motivacional: 'Motivacional',
  atividade: 'Atividade',
} as const;

export const ACHIEVEMENT_RULE_LABELS = {
  manual: 'Manual (concedida por líder)',
  perfect_week: 'Automática: semana perfeita (320 pontos)',
  category_streak: 'Automática: sequência de nota máxima em categoria',
  weekly_top: 'Automática: maior pontuação do domingo',
  improvement_streak: 'Automática: aumentos consecutivos de pontuação',
  mission_completion: 'Automática: conclusão de missão vinculada',
} as const;

export const RANKING_VISIBILITY_LABELS = {
  full: 'Ranking completo visível aos membros',
  podium: 'Membros veem o pódio (top 3) e a própria posição',
  self: 'Membros veem apenas a própria posição',
} as const;

export const NOTIFICATION_PUSH_LABELS = {
  not_configured: 'Push não configurado',
  pending: 'Push na fila',
  sent: 'Push enviado',
  failed: 'Falha no push',
} as const;

export function labelOf<T extends Record<string, string>>(map: T, key: string | null | undefined): string {
  if (!key) return '—';
  return (map as Record<string, string>)[key] ?? key;
}
