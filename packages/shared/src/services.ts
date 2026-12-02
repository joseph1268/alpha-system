/**
 * Serviços de acesso a dados compartilhados entre web e mobile.
 * Recebem um cliente Supabase autenticado; a segurança é garantida pelo banco
 * (RLS + funções com verificação de papel). Nenhuma chave administrativa aqui.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  AgendaEvent,
  Database,
  EvaluationItemInput,
  EvaluationWithItems,
  Profile,
  RankingRow,
  TablesInsert,
  TablesUpdate,
  WeeklySummaryRow,
  CategoryAverageRow,
} from '@alphas/types';
import type { Period } from './dates';

export type AlphasClient = SupabaseClient<Database>;

export class ServiceError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
  ) {
    super(message);
    this.name = 'ServiceError';
  }
}

/** Converte erros do PostgREST/Postgres em mensagens amigáveis em português. */
export function friendlyError(error: { message?: string; code?: string } | null | undefined): string {
  if (!error) return 'Erro desconhecido.';
  const msg = error.message ?? '';
  switch (error.code) {
    case '42501':
      return msg.startsWith('Acesso') || msg.includes('líder') || msg.includes('Avalia') ? msg : 'Você não tem permissão para esta ação.';
    case '23505':
      return msg.includes('duplicate key') ? 'Registro duplicado: já existe um item com esses dados.' : msg;
    case '23514':
      return msg.includes('violates check constraint') ? 'Dados inválidos: verifique os campos informados.' : msg;
    case 'PGRST116':
      return 'Registro não encontrado ou sem permissão de acesso.';
    default:
      if (msg.includes('row-level security')) return 'Você não tem permissão para esta ação.';
      if (msg.includes('JWT')) return 'Sua sessão expirou. Entre novamente.';
      return msg || 'Não foi possível concluir a operação.';
  }
}

type Res<T> = { data: T; error: { message?: string; code?: string } | null };

/** Lança ServiceError amigável; retorna o dado (não nulo em caso de sucesso). */
function check<T>(res: Res<T>): NonNullable<T> {
  if (res.error) throw new ServiceError(friendlyError(res.error), res.error.code);
  return res.data as NonNullable<T>;
}

/** Variante para consultas que podem não retornar registro (maybeSingle). */
function checkMaybe<T>(res: Res<T>): T | null {
  if (res.error) throw new ServiceError(friendlyError(res.error), res.error.code);
  return res.data ?? null;
}

// ---------------------------------------------------------------------------
// Sessão / perfil
// ---------------------------------------------------------------------------
export async function getCurrentProfile(client: AlphasClient): Promise<Profile | null> {
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return null;
  const { data } = await client.from('profiles').select('*').eq('id', auth.user.id).maybeSingle();
  return data ?? null;
}

// ---------------------------------------------------------------------------
// Configurações e catálogos
// ---------------------------------------------------------------------------
export async function getSettings(client: AlphasClient) {
  return check(await client.from('unit_settings').select('*').eq('id', 1).single());
}

export async function updateSettings(client: AlphasClient, patch: TablesUpdate<'unit_settings'>) {
  return check(await client.from('unit_settings').update(patch).eq('id', 1).select().single());
}

export async function listCategories(client: AlphasClient, onlyActive = true) {
  let q = client.from('evaluation_categories').select('*').order('position');
  if (onlyActive) q = q.eq('active', true);
  return check(await q);
}

export async function updateCategory(
  client: AlphasClient,
  id: string,
  patch: Pick<TablesUpdate<'evaluation_categories'>, 'name' | 'description'>,
) {
  return check(await client.from('evaluation_categories').update(patch).eq('id', id).select().single());
}

export async function listScoreLevels(client: AlphasClient) {
  return check(await client.from('score_levels').select('*').order('points'));
}

export async function updateScoreLevel(
  client: AlphasClient,
  points: number,
  patch: Pick<TablesUpdate<'score_levels'>, 'label' | 'description'>,
) {
  return check(await client.from('score_levels').update(patch).eq('points', points).select().single());
}

// ---------------------------------------------------------------------------
// Integrantes
// ---------------------------------------------------------------------------
export interface MemberFilters {
  search?: string;
  status?: 'active' | 'inactive' | 'all';
}

export async function listMembers(client: AlphasClient, filters: MemberFilters = {}) {
  let q = client.from('members').select('*').order('full_name');
  if (filters.status && filters.status !== 'all') q = q.eq('status', filters.status);
  if (filters.search?.trim()) q = q.ilike('full_name', `%${filters.search.trim().replace(/[%_]/g, '')}%`);
  return check(await q);
}

export async function getMember(client: AlphasClient, id: string) {
  return checkMaybe(await client.from('members').select('*').eq('id', id).maybeSingle());
}

/** Dados privados (somente líderes — RLS retorna vazio para membros). */
export async function getMemberPrivate(client: AlphasClient, id: string) {
  return checkMaybe(await client.from('members_private').select('*').eq('member_id', id).maybeSingle());
}

export async function createMember(
  client: AlphasClient,
  base: TablesInsert<'members'>,
  priv: Omit<TablesInsert<'members_private'>, 'member_id'>,
) {
  const member = check(await client.from('members').insert(base).select().single());
  check(await client.from('members_private').insert({ ...priv, member_id: member.id }));
  return member;
}

export async function updateMember(
  client: AlphasClient,
  id: string,
  base: TablesUpdate<'members'>,
  priv?: Omit<TablesInsert<'members_private'>, 'member_id'>,
) {
  const member = check(await client.from('members').update(base).eq('id', id).select().single());
  if (priv) {
    check(await client.from('members_private').upsert({ ...priv, member_id: id }));
  }
  return member;
}

export async function setMemberStatus(client: AlphasClient, id: string, status: 'active' | 'inactive') {
  return check(await client.from('members').update({ status }).eq('id', id).select().single());
}

// ---------------------------------------------------------------------------
// Avaliações
// ---------------------------------------------------------------------------
const EVALUATION_SELECT =
  '*, evaluation_items(id, category_id, score, evaluation_comments(comment))' as const;

type RawEvaluation = Database['public']['Tables']['evaluations']['Row'] & {
  evaluation_items: Array<{
    id: string;
    category_id: string;
    score: number | null;
    evaluation_comments: { comment: string } | Array<{ comment: string }> | null;
  }>;
};

function normalizeEvaluation(raw: RawEvaluation): EvaluationWithItems {
  const { evaluation_items, ...rest } = raw;
  return {
    ...rest,
    items: (evaluation_items ?? []).map((i) => {
      const c = Array.isArray(i.evaluation_comments) ? i.evaluation_comments[0] : i.evaluation_comments;
      return { id: i.id, category_id: i.category_id, score: i.score, comment: c?.comment ?? null };
    }),
  };
}

export async function getEvaluation(client: AlphasClient, id: string): Promise<EvaluationWithItems | null> {
  const data = checkMaybe(await client.from('evaluations').select(EVALUATION_SELECT).eq('id', id).maybeSingle());
  return data ? normalizeEvaluation(data as unknown as RawEvaluation) : null;
}

export async function findEvaluation(
  client: AlphasClient,
  memberId: string,
  sunday: string,
): Promise<EvaluationWithItems | null> {
  const data = checkMaybe(
    await client
      .from('evaluations')
      .select(EVALUATION_SELECT)
      .eq('member_id', memberId)
      .eq('sunday_date', sunday)
      .maybeSingle(),
  );
  return data ? normalizeEvaluation(data as unknown as RawEvaluation) : null;
}

export async function listEvaluations(
  client: AlphasClient,
  opts: { start?: string; end?: string; memberId?: string; memberIds?: string[]; status?: 'draft' | 'finalized' } = {},
): Promise<EvaluationWithItems[]> {
  let q = client.from('evaluations').select(EVALUATION_SELECT).order('sunday_date', { ascending: false });
  if (opts.start) q = q.gte('sunday_date', opts.start);
  if (opts.end) q = q.lte('sunday_date', opts.end);
  if (opts.memberId) q = q.eq('member_id', opts.memberId);
  if (opts.memberIds?.length) q = q.in('member_id', opts.memberIds);
  if (opts.status) q = q.eq('status', opts.status);
  const data = check(await q);
  return (data as unknown as RawEvaluation[]).map(normalizeEvaluation);
}

export async function saveEvaluation(
  client: AlphasClient,
  input: { memberId: string; sunday: string; items: EvaluationItemInput[]; finalize: boolean },
): Promise<string> {
  return check(
    await client.rpc('save_evaluation', {
      p_member_id: input.memberId,
      p_sunday: input.sunday,
      p_items: input.items as unknown as Database['public']['Functions']['save_evaluation']['Args']['p_items'],
      p_finalize: input.finalize,
    }),
  );
}

export async function deleteEvaluationDraft(client: AlphasClient, id: string) {
  check(await client.rpc('delete_evaluation_draft', { p_evaluation_id: id }));
}

export async function requestCorrection(
  client: AlphasClient,
  input: { evaluationId: string; items: EvaluationItemInput[]; reason: string },
): Promise<{ id: string; status: 'pending' | 'approved' }> {
  const res = check(
    await client.rpc('request_evaluation_correction', {
      p_evaluation_id: input.evaluationId,
      p_items: input.items as unknown as Database['public']['Functions']['save_evaluation']['Args']['p_items'],
      p_reason: input.reason,
    }),
  );
  return res as unknown as { id: string; status: 'pending' | 'approved' };
}

export async function reviewCorrection(client: AlphasClient, id: string, approve: boolean, note?: string) {
  check(await client.rpc('review_evaluation_correction', { p_correction_id: id, p_approve: approve, p_note: note }));
}

export async function listCorrections(client: AlphasClient, status?: 'pending' | 'approved' | 'rejected') {
  let q = client
    .from('evaluation_corrections')
    .select('*, evaluations(sunday_date, total_score, member_id, members(full_name))')
    .order('created_at', { ascending: false });
  if (status) q = q.eq('status', status);
  return check(await q);
}

// ---------------------------------------------------------------------------
// Ranking e agregados
// ---------------------------------------------------------------------------
export async function getRanking(
  client: AlphasClient,
  period: Pick<Period, 'start' | 'end'>,
  onlyComplete = false,
): Promise<RankingRow[]> {
  const data = check(
    await client.rpc('get_ranking', { p_start: period.start, p_end: period.end, p_only_complete: onlyComplete }),
  );
  return (data ?? []).map((r) => ({
    ...r,
    average: Number(r.average),
    percent: Number(r.percent),
    previous_average: r.previous_average === null ? null : Number(r.previous_average),
    evolution: r.evolution === null ? null : Number(r.evolution),
  })) as RankingRow[];
}

export async function getUnitWeeklySummary(client: AlphasClient, start: string, end: string): Promise<WeeklySummaryRow[]> {
  const data = check(await client.rpc('get_unit_weekly_summary', { p_start: start, p_end: end }));
  return (data ?? []).map((r) => ({ ...r, average_score: Number(r.average_score) }));
}

export async function getUnitCategoryAverages(
  client: AlphasClient,
  start: string,
  end: string,
): Promise<CategoryAverageRow[]> {
  const data = check(await client.rpc('get_unit_category_averages', { p_start: start, p_end: end }));
  return (data ?? []).map((r) => ({
    ...r,
    average_score: r.average_score === null ? null : Number(r.average_score),
  })) as CategoryAverageRow[];
}

// ---------------------------------------------------------------------------
// Agenda
// ---------------------------------------------------------------------------
export async function listEventCategories(client: AlphasClient) {
  return check(await client.from('event_categories').select('*').order('position'));
}

export type EventWithCategory = AgendaEvent & {
  event_categories: { name: string; color: string; key: string } | null;
};

export async function listEvents(
  client: AlphasClient,
  opts: { start?: string; end?: string; status?: AgendaEvent['status'] | AgendaEvent['status'][]; limit?: number; ascending?: boolean } = {},
): Promise<EventWithCategory[]> {
  let q = client
    .from('events')
    .select('*, event_categories(name, color, key)')
    .order('event_date', { ascending: opts.ascending ?? true })
    .order('start_time', { ascending: opts.ascending ?? true });
  if (opts.start) q = q.gte('event_date', opts.start);
  if (opts.end) q = q.lte('event_date', opts.end);
  if (opts.status) q = Array.isArray(opts.status) ? q.in('status', opts.status) : q.eq('status', opts.status);
  if (opts.limit) q = q.limit(opts.limit);
  return check(await q) as unknown as EventWithCategory[];
}

export async function getEvent(client: AlphasClient, id: string): Promise<EventWithCategory | null> {
  return checkMaybe(
    await client.from('events').select('*, event_categories(name, color, key)').eq('id', id).maybeSingle(),
  ) as unknown as EventWithCategory | null;
}

type EventInput = Omit<TablesInsert<'events'>, 'starts_at' | 'ends_at'>;

export async function createEvent(client: AlphasClient, input: EventInput) {
  // starts_at/ends_at são calculados por gatilho; valores provisórios exigidos pelo tipo.
  const placeholder = new Date().toISOString();
  return check(
    await client
      .from('events')
      .insert({ ...input, starts_at: placeholder, ends_at: placeholder })
      .select()
      .single(),
  );
}

export async function updateEvent(client: AlphasClient, id: string, patch: TablesUpdate<'events'>) {
  return check(await client.from('events').update(patch).eq('id', id).select().single());
}

export async function setEventStatus(
  client: AlphasClient,
  id: string,
  status: AgendaEvent['status'],
  cancelReason?: string,
) {
  return check(
    await client
      .from('events')
      .update({ status, cancel_reason: status === 'cancelled' ? (cancelReason ?? null) : null })
      .eq('id', id)
      .select()
      .single(),
  );
}

export async function getEventAttendance(client: AlphasClient, eventId: string) {
  return check(await client.from('event_attendance').select('*').eq('event_id', eventId));
}

export async function saveEventAttendance(
  client: AlphasClient,
  eventId: string,
  rows: Array<{ member_id: string; present: boolean; note?: string | null }>,
  recordedBy: string,
) {
  if (rows.length === 0) return;
  check(
    await client.from('event_attendance').upsert(
      rows.map((r) => ({ event_id: eventId, member_id: r.member_id, present: r.present, note: r.note ?? null, recorded_by: recordedBy })),
    ),
  );
}

// ---------------------------------------------------------------------------
// Missões
// ---------------------------------------------------------------------------
export async function listMissions(client: AlphasClient, status?: 'active' | 'completed' | 'cancelled') {
  let q = client
    .from('missions')
    .select('*, mission_assignments(id, member_id, status, verified_at, note), achievements(name)')
    .order('due_date', { ascending: true });
  if (status) q = q.eq('status', status);
  return check(await q);
}

export async function getMission(client: AlphasClient, id: string) {
  return checkMaybe(
    await client
      .from('missions')
      .select('*, mission_assignments(id, member_id, status, verified_at, note), achievements(name, icon, color)')
      .eq('id', id)
      .maybeSingle(),
  );
}

export async function createMission(
  client: AlphasClient,
  input: TablesInsert<'missions'>,
  memberIds: string[] | null,
) {
  const mission = check(await client.from('missions').insert(input).select().single());
  check(await client.rpc('assign_mission', { p_mission_id: mission.id, p_member_ids: memberIds ?? undefined }));
  return mission;
}

export async function updateMission(client: AlphasClient, id: string, patch: TablesUpdate<'missions'>) {
  return check(await client.from('missions').update(patch).eq('id', id).select().single());
}

export async function assignMission(client: AlphasClient, missionId: string, memberIds: string[] | null) {
  return check(await client.rpc('assign_mission', { p_mission_id: missionId, p_member_ids: memberIds ?? undefined }));
}

export async function setAssignmentStatus(
  client: AlphasClient,
  assignmentId: string,
  status: 'pending' | 'completed' | 'not_completed',
  note?: string,
) {
  check(await client.rpc('set_mission_assignment_status', { p_assignment_id: assignmentId, p_status: status, p_note: note }));
}

// ---------------------------------------------------------------------------
// Mural
// ---------------------------------------------------------------------------
export async function listAnnouncements(client: AlphasClient, limit = 50) {
  return check(
    await client
      .from('announcements')
      .select('*')
      .order('pinned', { ascending: false })
      .order('published_at', { ascending: false })
      .limit(limit),
  );
}

export async function createAnnouncement(client: AlphasClient, input: TablesInsert<'announcements'>) {
  return check(await client.from('announcements').insert(input).select().single());
}

export async function updateAnnouncement(client: AlphasClient, id: string, patch: TablesUpdate<'announcements'>) {
  return check(await client.from('announcements').update(patch).eq('id', id).select().single());
}

export async function deleteAnnouncement(client: AlphasClient, id: string) {
  check(await client.from('announcements').delete().eq('id', id));
}

// ---------------------------------------------------------------------------
// Conquistas
// ---------------------------------------------------------------------------
export async function listAchievements(client: AlphasClient, onlyActive = false) {
  let q = client.from('achievements').select('*').order('name');
  if (onlyActive) q = q.eq('active', true);
  return check(await q);
}

export async function createAchievement(client: AlphasClient, input: TablesInsert<'achievements'>) {
  return check(await client.from('achievements').insert(input).select().single());
}

export async function updateAchievement(client: AlphasClient, id: string, patch: TablesUpdate<'achievements'>) {
  return check(await client.from('achievements').update(patch).eq('id', id).select().single());
}

export async function listMemberAchievements(client: AlphasClient, memberId?: string) {
  let q = client
    .from('member_achievements')
    .select('*, achievements(name, description, icon, color, image_path, criteria), members(full_name)')
    .order('awarded_at', { ascending: false });
  if (memberId) q = q.eq('member_id', memberId);
  return check(await q);
}

export async function grantAchievement(
  client: AlphasClient,
  input: { memberId: string; achievementId: string; note?: string | null; grantedBy: string },
) {
  return check(
    await client
      .from('member_achievements')
      .insert({
        member_id: input.memberId,
        achievement_id: input.achievementId,
        note: input.note ?? null,
        awarded_by: input.grantedBy,
        is_automatic: false,
        reference_date: null,
      })
      .select()
      .single(),
  );
}

export async function revokeAchievement(client: AlphasClient, memberAchievementId: string) {
  check(await client.from('member_achievements').delete().eq('id', memberAchievementId));
}

// ---------------------------------------------------------------------------
// Notificações
// ---------------------------------------------------------------------------
export async function listNotifications(client: AlphasClient, limit = 30) {
  return check(await client.from('notifications').select('*').order('created_at', { ascending: false }).limit(limit));
}

export async function countUnreadNotifications(client: AlphasClient): Promise<number> {
  const { count, error } = await client
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .is('read_at', null);
  if (error) throw new ServiceError(friendlyError(error), error.code);
  return count ?? 0;
}

export async function markNotificationRead(client: AlphasClient, id: string) {
  check(await client.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id));
}

export async function markAllNotificationsRead(client: AlphasClient) {
  check(await client.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null));
}

export async function registerPushToken(
  client: AlphasClient,
  profileId: string,
  token: string,
  platform: 'ios' | 'android' | 'web',
) {
  check(
    await client
      .from('push_tokens')
      .upsert({ profile_id: profileId, token, platform, last_seen_at: new Date().toISOString() }, { onConflict: 'token' }),
  );
}

// ---------------------------------------------------------------------------
// Storage (URLs assinadas — buckets privados)
// ---------------------------------------------------------------------------
export async function signedUrls(
  client: AlphasClient,
  bucket: string,
  paths: ReadonlyArray<string | null | undefined>,
  expiresIn = 3600,
): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter((p): p is string => !!p))];
  if (unique.length === 0) return {};
  const { data, error } = await client.storage.from(bucket).createSignedUrls(unique, expiresIn);
  if (error || !data) return {};
  const out: Record<string, string> = {};
  for (const row of data) if (row.path && row.signedUrl) out[row.path] = row.signedUrl;
  return out;
}

// ---------------------------------------------------------------------------
// Conta
// ---------------------------------------------------------------------------
/** Troca a própria senha e encerra a exigência de troca no primeiro acesso. */
export async function changeOwnPassword(client: AlphasClient, newPassword: string) {
  check(await client.rpc('change_own_password', { p_new_password: newPassword }));
}
