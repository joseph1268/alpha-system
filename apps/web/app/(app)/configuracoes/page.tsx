import type { Metadata } from 'next';
import Link from 'next/link';
import { BellRing, FileClock, KeyRound, ListChecks, ShieldCheck, Users } from 'lucide-react';
import {
  NOTIFICATION_PUSH_LABELS, ROLE_LABELS, formatDateTimeBR, getSettings, isSyntheticEmail, listCategories, listScoreLevels,
} from '@alphas/shared';
import { requireUser } from '@/lib/auth';
import { PageHeader } from '@/components/ui/page-header';
import { Panel, PanelBody, PanelHeader } from '@/components/ui/panel';
import { Badge } from '@/components/ui/badge';
import { InfoNote } from '@/components/ui/states';
import { Table, Td, Th, Tr } from '@/components/ui/table';
import { PasswordForm } from '@/components/password-form';
import { cn } from '@/lib/utils';
import { CategoryEditor, LeaderAccountActions, NewLeaderDialog, ScoreLevelEditor, SignOutEverywhere, UnitSettingsForm } from './settings-forms';
import { unit } from '@/lib/unit';

export const metadata: Metadata = { title: 'Configurações' };

const LEADER_TABS = [
  { key: 'conta', label: 'Minha conta', icon: KeyRound },
  { key: 'unidade', label: 'Unidade', icon: ShieldCheck },
  { key: 'avaliacao', label: 'Critérios de avaliação', icon: ListChecks },
  { key: 'usuarios', label: 'Usuários', icon: Users },
  { key: 'notificacoes', label: 'Notificações', icon: BellRing },
  { key: 'auditoria', label: 'Auditoria', icon: FileClock },
] as const;

const AUDIT_ACTIONS: Record<string, string> = {
  insert: 'Criação', update: 'Alteração', delete: 'Exclusão', evaluation_correction: 'Correção de avaliação',
  export_member_data: 'Exportação de dados (LGPD)', erase_member: 'Eliminação de dados (LGPD)',
};
const AUDIT_TABLES: Record<string, string> = {
  members: 'Integrantes', members_private: 'Dados privados', evaluations: 'Avaliações', profiles: 'Usuários',
  unit_settings: 'Configurações', evaluation_categories: 'Categorias', score_levels: 'Pontuações', member_achievements: 'Conquistas',
  events: 'Agenda', missions: 'Missões', announcements: 'Mural',
};

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ aba?: string; pagina?: string }> }) {
  const sp = await searchParams;
  const { supabase, isLeader, profile, email } = await requireUser();
  const tabs = isLeader ? LEADER_TABS : LEADER_TABS.filter((t) => t.key === 'conta');
  const tab = tabs.find((t) => t.key === sp.aba)?.key ?? 'conta';

  return (
    <>
      <PageHeader title={isLeader ? 'Configurações' : 'Minha conta'} />
      {tabs.length > 1 && (
        <nav className="mb-6 flex gap-1 overflow-x-auto border-b border-metal/60" aria-label="Seções">
          {tabs.map((t) => (
            <Link key={t.key} href={`/configuracoes?aba=${t.key}`} aria-current={tab === t.key ? 'page' : undefined}
              className={cn('-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-[13.5px]', tab === t.key ? 'border-brand-light text-ice' : 'border-transparent text-mist hover:text-ice')}>
              <t.icon className="size-4" aria-hidden />{t.label}
            </Link>
          ))}
        </nav>
      )}

      {tab === 'conta' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Panel>
            <PanelHeader title="Seus dados de acesso" />
            <PanelBody className="flex flex-col gap-2 text-sm">
              <p><span className="text-mist">Nome:</span> {profile.full_name}</p>
              <p><span className="text-mist">Perfil:</span> {ROLE_LABELS[profile.role]}</p>
              {profile.username && <p><span className="text-mist">Usuário:</span> {profile.username}</p>}
              {email && !isSyntheticEmail(email) && <p><span className="text-mist">E-mail:</span> {email}</p>}
              <div className="mt-3 border-t border-metal/60 pt-4">
                <p className="mb-2 text-[13px] text-mist">Encerra o acesso em todos os aparelhos, inclusive este.</p>
                <SignOutEverywhere />
              </div>
            </PanelBody>
          </Panel>
          <Panel>
            <PanelHeader title="Alterar senha" description="Mínimo de 8 caracteres, com letras e números." />
            <PanelBody><PasswordForm submitLabel="Alterar senha" redirectAfter={false} /></PanelBody>
          </Panel>
          <Panel className="lg:col-span-2">
            <PanelHeader title="Privacidade e seus dados" icon={<ShieldCheck />} />
            <PanelBody className="flex flex-col gap-2 text-sm text-ice/90">
              <p>{`Seus dados pessoais são usados somente para a gestão da Unidade ${unit.unitName}, conforme a LGPD.`}</p>
              <p>Para corrigir dados, solicitar uma cópia ou pedir a eliminação do cadastro, fale com um líder da unidade. Todas as solicitações ficam registradas.</p>
              <p className="flex gap-4 pt-1">
                <Link href="/privacidade" className="text-brand-light hover:underline">Política de privacidade</Link>
                <Link href="/termos" className="text-brand-light hover:underline">Termos de uso</Link>
              </p>
            </PanelBody>
          </Panel>
        </div>
      )}

      {tab === 'unidade' && <UnitTab supabase={supabase} />}
      {tab === 'avaliacao' && <EvaluationTab supabase={supabase} />}
      {tab === 'usuarios' && <UsersTab supabase={supabase} selfId={profile.id} />}
      {tab === 'notificacoes' && <NotificationsTab supabase={supabase} />}
      {tab === 'auditoria' && <AuditTab supabase={supabase} page={Math.max(1, Number(sp.pagina) || 1)} />}
    </>
  );
}

type Supa = Awaited<ReturnType<typeof requireUser>>['supabase'];

async function UnitTab({ supabase }: { supabase: Supa }) {
  const [settings, leaders] = await Promise.all([
    getSettings(supabase),
    supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'leader').eq('active', true),
  ]);
  return (
    <Panel className="max-w-2xl">
      <PanelHeader title="Regras da unidade" />
      <PanelBody>
        <UnitSettingsForm
          visibility={settings.member_ranking_visibility}
          secondLeader={settings.correction_requires_second_leader}
          activeLeaders={leaders.count ?? 0}
        />
      </PanelBody>
    </Panel>
  );
}

async function EvaluationTab({ supabase }: { supabase: Supa }) {
  const [categories, levels] = await Promise.all([listCategories(supabase), listScoreLevels(supabase)]);
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
      <Panel>
        <PanelHeader title="Descrições das pontuações" description="Aparecem nos botões 0 / 20 / 40 da avaliação." />
        <PanelBody className="flex flex-col gap-4">
          {levels.map((l) => <ScoreLevelEditor key={l.points} level={l} />)}
        </PanelBody>
      </Panel>
      <Panel>
        <PanelHeader title="Categorias" description="Os nomes e descrições podem ser ajustados. As 8 categorias e seus pesos são fixos para manter o histórico comparável." />
        <PanelBody className="flex flex-col gap-3">
          {categories.map((c) => <CategoryEditor key={c.id} category={c} />)}
        </PanelBody>
      </Panel>
    </div>
  );
}

async function UsersTab({ supabase, selfId }: { supabase: Supa; selfId: string }) {
  const { data: profiles } = await supabase.from('profiles').select('id, full_name, role, username, active, must_change_password, member_id, created_at').order('full_name');
  const leaders = (profiles ?? []).filter((p) => p.role === 'leader');
  const members = (profiles ?? []).filter((p) => p.role === 'member');
  return (
    <div className="flex flex-col gap-5">
      <Panel>
        <PanelHeader title="Líderes" description="Líderes têm acesso administrativo completo à unidade." action={<NewLeaderDialog />} />
        <div className="overflow-x-auto">
          <Table>
            <thead><tr><Th>Nome</Th><Th>Situação</Th><Th>Desde</Th><Th className="text-right">Ações</Th></tr></thead>
            <tbody>
              {leaders.map((p) => (
                <Tr key={p.id}>
                  <Td className="font-medium">{p.full_name}{p.id === selfId && <span className="ml-2 text-[12px] text-mist">(você)</span>}</Td>
                  <Td><Badge tone={p.active ? 'success' : 'neutral'}>{p.active ? 'Ativo' : 'Desativado'}</Badge></Td>
                  <Td className="tabular">{formatDateTimeBR(p.created_at).slice(0, 10)}</Td>
                  <Td className="text-right">{p.id !== selfId && <LeaderAccountActions profileId={p.id} active={p.active} />}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </div>
      </Panel>
      <Panel>
        <PanelHeader title="Acessos de integrantes" description="Crie, redefina ou desative o acesso na página de cada integrante." />
        <div className="overflow-x-auto">
          <Table>
            <thead><tr><Th>Integrante</Th><Th>Usuário</Th><Th>Situação</Th><Th /></tr></thead>
            <tbody>
              {members.length === 0 ? (
                <tr><Td colSpan={4} className="py-8 text-center text-mist">Nenhum integrante com acesso ainda.</Td></tr>
              ) : members.map((p) => (
                <Tr key={p.id}>
                  <Td className="font-medium">{p.full_name}</Td>
                  <Td>{p.username}</Td>
                  <Td className="flex flex-wrap gap-1.5">
                    <Badge tone={p.active ? 'success' : 'neutral'}>{p.active ? 'Ativo' : 'Desativado'}</Badge>
                    {p.must_change_password && <Badge tone="warning">Senha temporária</Badge>}
                  </Td>
                  <Td className="text-right">{p.member_id && <Link href={`/integrantes/${p.member_id}`} className="text-[13px] text-brand-light hover:underline">Gerenciar</Link>}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </div>
      </Panel>
    </div>
  );
}

async function NotificationsTab({ supabase }: { supabase: Supa }) {
  const [settings, stats] = await Promise.all([
    getSettings(supabase),
    supabase.from('push_tokens').select('id', { count: 'exact', head: true }),
  ]);
  return (
    <Panel className="max-w-2xl">
      <PanelHeader title="Notificações" icon={<BellRing />} />
      <PanelBody className="flex flex-col gap-4 text-sm">
        <p>Avisos internos (sino no topo da tela) funcionam sempre: eventos criados, alterados ou cancelados, lembretes, avaliações finalizadas, correções, missões, conquistas e mural.</p>
        <div className="flex items-center gap-2">
          <span className="text-mist">Push no celular:</span>
          <Badge tone={settings.push_enabled ? 'success' : 'warning'}>{settings.push_enabled ? 'Habilitado' : NOTIFICATION_PUSH_LABELS.not_configured}</Badge>
        </div>
        <p className="text-mist">Aparelhos registrados pelo app: <span className="tabular text-ice">{stats.count ?? 0}</span></p>
        {!settings.push_enabled && (
          <InfoNote>
            O envio de push depende de configuração externa (Expo Push e a função de envio no Supabase). Enquanto isso não for feito, o sistema registra as notificações como “push não configurado” e não informa que foram enviadas. Veja <code>docs/notificacoes-push.md</code>.
          </InfoNote>
        )}
      </PanelBody>
    </Panel>
  );
}

async function AuditTab({ supabase, page }: { supabase: Supa; page: number }) {
  const size = 40;
  const { data: logs, count } = await supabase
    .from('audit_logs')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range((page - 1) * size, page * size - 1);
  const actorIds = [...new Set((logs ?? []).map((l) => l.actor_id).filter((x): x is string => !!x))];
  const { data: actors } = actorIds.length ? await supabase.from('profiles').select('id, full_name').in('id', actorIds) : { data: [] };
  const actorName = new Map((actors ?? []).map((a) => [a.id, a.full_name]));
  const pages = Math.max(1, Math.ceil((count ?? 0) / size));

  const changed = (o: unknown, n: unknown) => {
    if (!o || !n || typeof o !== 'object' || typeof n !== 'object') return '';
    const keys = Object.keys(n as object).filter((k) => !['updated_at', 'version'].includes(k) && JSON.stringify((o as Record<string, unknown>)[k]) !== JSON.stringify((n as Record<string, unknown>)[k]));
    return keys.join(', ');
  };

  return (
    <Panel>
      <PanelHeader title="Histórico de alterações" description="Registro imutável de ações administrativas. Dados pessoais alterados aparecem apenas pelo nome do campo." />
      <div className="overflow-x-auto">
        <Table>
          <thead><tr><Th>Data</Th><Th>Responsável</Th><Th>Ação</Th><Th>Área</Th><Th>Detalhes</Th></tr></thead>
          <tbody>
            {(logs ?? []).length === 0 ? (
              <tr><Td colSpan={5} className="py-8 text-center text-mist">Nenhum registro.</Td></tr>
            ) : (logs ?? []).map((l) => (
              <Tr key={l.id}>
                <Td className="whitespace-nowrap tabular">{formatDateTimeBR(l.created_at)}</Td>
                <Td>{l.actor_id ? actorName.get(l.actor_id) ?? 'Usuário removido' : 'Sistema'}</Td>
                <Td>{AUDIT_ACTIONS[l.action] ?? l.action}</Td>
                <Td>{AUDIT_TABLES[l.table_name] ?? l.table_name}</Td>
                <Td className="max-w-[360px] text-[12.5px] text-mist">
                  {l.reason && <p>Motivo: <span className="text-ice/90">{l.reason}</span></p>}
                  {l.action === 'update' && <p>Campos: {changed(l.old_data, l.new_data) || (Array.isArray((l.new_data as { changed_fields?: string[] })?.changed_fields) ? (l.new_data as { changed_fields: string[] }).changed_fields.join(', ') : '—')}</p>}
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-between border-t border-metal/60 px-5 py-3 text-[13px]">
          {page > 1 ? <Link className="text-brand-light" href={`/configuracoes?aba=auditoria&pagina=${page - 1}`}>Mais recentes</Link> : <span />}
          <span className="text-mist tabular">Página {page} de {pages}</span>
          {page < pages ? <Link className="text-brand-light" href={`/configuracoes?aba=auditoria&pagina=${page + 1}`}>Mais antigos</Link> : <span />}
        </div>
      )}
    </Panel>
  );
}
