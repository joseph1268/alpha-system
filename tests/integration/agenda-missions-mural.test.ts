/** Agenda, missões, mural e notificações. */
import { beforeAll, describe, expect, it } from 'vitest';
import { addDays, todayInSaoPaulo } from '@alphas/shared';
import { admin, createLeader, createMember, resetDatabase, type Client } from './helpers';

let leader: Client;
let leaderId: string;
let member: Awaited<ReturnType<typeof createMember>>;
let other: Awaited<ReturnType<typeof createMember>>;
let categoryId: string;

const eventBase = () => ({
  title: 'Reunião da unidade',
  description: 'Reunião regular',
  event_date: addDays(todayInSaoPaulo(), 10),
  start_time: '09:00',
  end_time: '11:30',
  location: 'Igreja Central',
  category_id: categoryId,
  responsible: 'Líder Teste',
  objective: 'Planejamento',
  materials: 'Bíblia, caderno',
  notes: '',
  starts_at: new Date().toISOString(),
  ends_at: new Date().toISOString(),
});

beforeAll(async () => {
  await resetDatabase();
  const l = await createLeader();
  leader = l.client;
  leaderId = (await leader.auth.getUser()).data.user!.id;
  member = await createMember('Membro Agenda', { withAccount: true });
  other = await createMember('Outro Membro', { withAccount: true });
  categoryId = (await admin.from('event_categories').select('id').eq('key', 'reuniao_unidade').single()).data!.id;
});

describe('agenda', () => {
  it('possui as 10 categorias de eventos', async () => {
    const { data } = await member.client!.from('event_categories').select('name');
    expect(data).toHaveLength(10);
  });

  it('líder cria evento; horário é gravado no fuso de São Paulo', async () => {
    const { data, error } = await leader.from('events').insert(eventBase()).select().single();
    expect(error).toBeNull();
    // 09:00 em São Paulo (UTC-3) = 12:00 UTC
    expect(new Date(data!.starts_at).toISOString()).toBe(`${data!.event_date}T12:00:00.000Z`);
  });

  it('todos os membros visualizam a agenda e recebem aviso de novo evento', async () => {
    const { data } = await member.client!.from('events').select('title, location, materials, start_time');
    expect(data!.length).toBeGreaterThan(0);
    expect(data![0]!.materials).toBe('Bíblia, caderno');
    const { data: notes } = await member.client!.from('notifications').select('type, title').eq('type', 'event_created');
    expect(notes!.length).toBeGreaterThan(0);
  });

  it('membro não cria, edita nem exclui eventos', async () => {
    const ins = await member.client!.from('events').insert(eventBase());
    expect(ins.error).not.toBeNull();
    const { data: ev } = await admin.from('events').select('id, title').limit(1).single();
    await member.client!.from('events').update({ title: 'Alterado' }).eq('id', ev!.id);
    await member.client!.from('events').delete().eq('id', ev!.id);
    const { data: after } = await admin.from('events').select('title').eq('id', ev!.id).single();
    expect(after!.title).toBe(ev!.title);
  });

  it('valida horário de término e motivo de cancelamento', async () => {
    const bad = await leader.from('events').insert({ ...eventBase(), end_time: '08:00' });
    expect(bad.error).not.toBeNull();
    const { data: ev } = await leader.from('events').insert({ ...eventBase(), title: 'Acampamento' }).select().single();
    const noReason = await leader.from('events').update({ status: 'cancelled' }).eq('id', ev!.id);
    expect(noReason.error).not.toBeNull();
    const ok = await leader.from('events').update({ status: 'cancelled', cancel_reason: 'Chuva forte' }).eq('id', ev!.id);
    expect(ok.error).toBeNull();
    const { data: notes } = await member.client!.from('notifications').select('type').eq('type', 'event_cancelled');
    expect(notes).toHaveLength(1);
  });

  it('alteração de horário notifica e lembretes são gerados para eventos nas próximas 24h', async () => {
    const { data: ev } = await leader.from('events').insert({ ...eventBase(), title: 'Especialidade' }).select().single();
    const now = new Date();
    const sp = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now.getTime() + 3 * 3600e3));
    const hour = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hour12: false }).format(new Date(now.getTime() + 3 * 3600e3));
    const start = `${hour.padStart(2, '0')}:00`;
    const end = `${hour.padStart(2, '0')}:59`;
    await leader.from('events').update({ event_date: sp, start_time: start, end_time: end }).eq('id', ev!.id);
    const { data: upd } = await member.client!.from('notifications').select('type').eq('type', 'event_updated');
    expect(upd!.length).toBeGreaterThan(0);

    const memberCall = await member.client!.rpc('generate_event_reminders');
    expect(memberCall.error).not.toBeNull();
    const { data: count } = await leader.rpc('generate_event_reminders');
    expect(count).toBeGreaterThanOrEqual(1);
    const { data: again } = await leader.rpc('generate_event_reminders');
    expect(again).toBe(0); // não duplica
    const { data: rem } = await member.client!.from('notifications').select('type').eq('type', 'event_reminder');
    expect(rem!.length).toBeGreaterThanOrEqual(1);
  });

  it('presença: líder registra; membro vê apenas a própria', async () => {
    const { data: ev } = await leader.from('events').insert({ ...eventBase(), title: 'Ação comunitária' }).select().single();
    const { error } = await leader.from('event_attendance').insert([
      { event_id: ev!.id, member_id: member.member.id, present: true, recorded_by: leaderId },
      { event_id: ev!.id, member_id: other.member.id, present: false, recorded_by: leaderId },
    ]);
    expect(error).toBeNull();
    const { data } = await member.client!.from('event_attendance').select('member_id');
    expect(data!.map((d) => d.member_id)).toEqual([member.member.id]);
  });
});

describe('missões', () => {
  it('missão coletiva é atribuída a todos os ativos; membro vê as suas', async () => {
    const { data: mission } = await leader.from('missions').insert({
      title: 'Devoção diária', description: 'Fazer devoção todos os dias', start_date: todayInSaoPaulo(),
      due_date: addDays(todayInSaoPaulo(), 7), responsible: 'Líder', mission_type: 'collective',
      completion_criteria: 'Relato no domingo', created_by: leaderId,
    }).select().single();
    const { data: n } = await leader.rpc('assign_mission', { p_mission_id: mission!.id });
    expect(n).toBe(2);
    const { data: mine } = await member.client!.from('missions').select('title, mission_assignments(member_id)');
    expect(mine).toHaveLength(1);
    expect(mine![0]!.mission_assignments).toHaveLength(1); // não vê atribuições de outros
    const { data: notes } = await member.client!.from('notifications').select('type').eq('type', 'mission_assigned');
    expect(notes).toHaveLength(1);
  });

  it('missão individual só é vista pelo integrante atribuído', async () => {
    const { data: mission } = await leader.from('missions').insert({
      title: 'Estudar Salmo 23', description: 'Ler e memorizar', start_date: todayInSaoPaulo(),
      due_date: addDays(todayInSaoPaulo(), 7), responsible: 'Líder', mission_type: 'individual',
      completion_criteria: 'Recitar', created_by: leaderId,
    }).select().single();
    const noMembers = await leader.rpc('assign_mission', { p_mission_id: mission!.id });
    expect(noMembers.error).not.toBeNull();
    await leader.rpc('assign_mission', { p_mission_id: mission!.id, p_member_ids: [other.member.id] });
    const { data: mine } = await member.client!.from('missions').select('id').eq('id', mission!.id);
    expect(mine).toHaveLength(0);
    const { data: theirs } = await other.client!.from('missions').select('id').eq('id', mission!.id);
    expect(theirs).toHaveLength(1);
  });

  it('líder valida cumprimento e concede conquista vinculada; membro não altera status', async () => {
    const { data: ach } = await admin.from('achievements').select('id').eq('key', 'companheiro_exemplar').single();
    const { data: mission } = await leader.from('missions').insert({
      title: 'Ajudar um companheiro', description: 'Ajudar alguém da unidade', start_date: todayInSaoPaulo(),
      due_date: addDays(todayInSaoPaulo(), 7), responsible: 'Líder', mission_type: 'individual',
      completion_criteria: 'Confirmado pelo líder', achievement_id: ach!.id, created_by: leaderId,
    }).select().single();
    await leader.rpc('assign_mission', { p_mission_id: mission!.id, p_member_ids: [member.member.id] });
    const { data: asg } = await admin.from('mission_assignments').select('id').eq('mission_id', mission!.id).single();

    const self = await member.client!.rpc('set_mission_assignment_status', { p_assignment_id: asg!.id, p_status: 'completed' });
    expect(self.error).not.toBeNull();
    const direct = await member.client!.from('mission_assignments').update({ status: 'completed' }).eq('id', asg!.id);
    expect(direct.error).not.toBeNull();

    const { error } = await leader.rpc('set_mission_assignment_status', { p_assignment_id: asg!.id, p_status: 'completed', p_note: 'Ajudou o Lucas' });
    expect(error).toBeNull();
    const { data: awarded } = await member.client!.from('member_achievements').select('reference_key');
    expect(awarded!.map((a) => a.reference_key)).toContain(`mission:${mission!.id}`);
  });
});

describe('mural', () => {
  it('somente líderes publicam, editam e excluem; todos leem', async () => {
    const { data: post, error } = await leader.from('announcements').insert({
      title: 'Uniforme completo', body: 'Domingo é dia de uniforme de gala.', category: 'aviso',
      author_id: leaderId, author_name: 'Líder Teste',
    }).select().single();
    expect(error).toBeNull();
    const { data: read } = await member.client!.from('announcements').select('title');
    expect(read!.map((r) => r.title)).toContain('Uniforme completo');

    const ins = await member.client!.from('announcements').insert({ title: 'Hack', body: 'Teste', category: 'aviso', author_id: member.userId!, author_name: 'x' });
    expect(ins.error).not.toBeNull();
    await member.client!.from('announcements').delete().eq('id', post!.id);
    expect((await admin.from('announcements').select('id').eq('id', post!.id)).data).toHaveLength(1);

    // líder não pode publicar em nome de outro
    const spoof = await leader.from('announcements').insert({ title: 'Falso', body: 'Texto', category: 'aviso', author_id: member.userId!, author_name: 'x' });
    expect(spoof.error).not.toBeNull();

    expect((await leader.from('announcements').delete().eq('id', post!.id)).error).toBeNull();
  });
});

describe('notificações', () => {
  it('membro marca as próprias como lidas, mas não altera conteúdo nem vê as de outros', async () => {
    const { data: mine } = await member.client!.from('notifications').select('*').limit(1).single();
    const { error } = await member.client!.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', mine!.id);
    expect(error).toBeNull();
    const tamper = await member.client!.from('notifications').update({ title: 'Alterado' } as never).eq('id', mine!.id);
    expect(tamper.error).not.toBeNull();
    const { data: all } = await member.client!.from('notifications').select('recipient_id');
    expect(new Set(all!.map((n) => n.recipient_id)).size).toBe(1);
    const forge = await member.client!.from('notifications').insert({ recipient_id: other.userId!, type: 'x', title: 'Falsa' });
    expect(forge.error).not.toBeNull();
  });

  it('push nunca é marcado como enviado sem serviço configurado', async () => {
    const { data } = await admin.from('notifications').select('push_status');
    expect(data!.every((n) => n.push_status === 'not_configured')).toBe(true);
  });
});
