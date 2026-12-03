import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Award, ClipboardPlus, Pencil, Phone, ShieldAlert } from 'lucide-react';
import {
  ALL_TIME_START, calculateAge, currentSunday, formatDateBR, getMember, getMemberPrivate, getRanking, listCategories,
  listEvaluations, listMemberAchievements, todayInSaoPaulo,
} from '@alphas/shared';
import { requireUser } from '@/lib/auth';
import { achievementImageUrls, memberPhotoUrls } from '@/lib/photos';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Panel, PanelBody, PanelHeader } from '@/components/ui/panel';
import { AchievementBadge } from '@/components/achievement-badge';
import { MemberDevelopment } from '@/components/member-development';
import { MemberAdminActions } from './member-admin-actions';
import { AccessPanel } from './access-panel';

export const metadata: Metadata = { title: 'Perfil do integrante' };

export default async function MemberProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireUser();
  const { supabase, isLeader } = session;
  // RLS: membros só conseguem ler o próprio cadastro.
  const member = await getMember(supabase, id).catch(() => null);
  if (!member) notFound();
  const isOwn = session.profile.member_id === member.id;

  const [categories, evaluations, achievements, ranking, priv, photos] = await Promise.all([
    listCategories(supabase),
    listEvaluations(supabase, { memberId: id, status: 'finalized' }),
    listMemberAchievements(supabase, id),
    getRanking(supabase, { start: ALL_TIME_START, end: todayInSaoPaulo() }).catch(() => []),
    isLeader ? getMemberPrivate(supabase, id) : Promise.resolve(null),
    memberPhotoUrls(supabase, [member.photo_path]),
  ]);
  const achImages = await achievementImageUrls(supabase, achievements.map((a) => (a.achievements as { image_path: string | null } | null)?.image_path));
  const position = ranking.find((r) => r.member_id === id)?.position ?? null;

  let account: { id: string; username: string | null; active: boolean; must_change_password: boolean } | null = null;
  if (isLeader) {
    const { data } = await supabase.from('profiles').select('id, username, active, must_change_password').eq('member_id', id).maybeSingle();
    account = data;
  }

  return (
    <>
      <div className="mb-6 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-5">
          <Avatar name={member.full_name} src={member.photo_path ? photos[member.photo_path] : null} size="xl" ring="ring-2 ring-brand/60" className="size-24 sm:size-32" />
          <div>
            {isLeader && <Link href="/integrantes" className="text-[13px] text-mist hover:text-brand-light">Integrantes</Link>}
            <h1 className="font-display text-3xl font-bold leading-tight sm:text-4xl">{member.full_name}</h1>
            <p className="mt-1 text-sm text-mist">
              {calculateAge(member.birth_date)} anos · Classe {member.current_class} · No clube desde {formatDateBR(member.entry_date)}
            </p>
            <div className="mt-2">
              <Badge tone={member.status === 'active' ? 'success' : 'neutral'}>{member.status === 'active' ? 'Ativo' : 'Inativo'}</Badge>
            </div>
          </div>
        </div>
        {isLeader && (
          <div className="flex flex-wrap gap-2">
            {member.status === 'active' && (
              <Button asChild><Link href={`/avaliacoes/lancar/${member.id}?domingo=${currentSunday()}`}><ClipboardPlus />Lançar avaliação</Link></Button>
            )}
            <Button asChild variant="secondary"><Link href={`/integrantes/${member.id}/editar`}><Pencil />Editar</Link></Button>
            <MemberAdminActions memberId={member.id} name={member.full_name} status={member.status} />
          </div>
        )}
      </div>

      <div className="grid gap-6 2xl:grid-cols-[1fr_340px]">
        <MemberDevelopment evaluations={evaluations} categories={categories} rankingPosition={position} isOwnView={isOwn} />

        <div className="flex flex-col gap-6">
          <Panel>
            <PanelHeader title="Conquistas" icon={<Award />} description={`${achievements.length} recebida(s)`} />
            <PanelBody>
              {achievements.length === 0 ? (
                <p className="text-sm text-mist">Nenhuma conquista ainda. Elas aparecem aqui conforme os critérios são alcançados.</p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {achievements.slice(0, 12).map((a) => {
                    const ach = a.achievements as { name: string; icon: string; color: string; image_path: string | null } | null;
                    return (
                      <li key={a.id} className="flex items-center gap-3">
                        <AchievementBadge icon={ach?.icon ?? 'award'} color={ach?.color ?? '#F0C24C'} imageUrl={ach?.image_path ? achImages[ach.image_path] : null} size={40} label={ach?.name ?? 'Conquista'} />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{ach?.name}</p>
                          <p className="text-[12px] text-mist">{formatDateBR(a.awarded_at.slice(0, 10))}{a.is_automatic ? ' · automática' : ''}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </PanelBody>
          </Panel>

          {isLeader && (
            <Panel>
              <PanelHeader title="Contato e responsáveis" icon={<Phone />} description="Visível somente para líderes." />
              <PanelBody>
                <dl className="grid gap-3 text-sm">
                  {[
                    ['Telefone', priv?.phone],
                    ['Responsável', priv?.guardian_name],
                    ['Telefone do responsável', priv?.guardian_phone],
                    ['Endereço', priv?.address],
                    ['Informações adicionais', priv?.additional_info],
                  ].map(([k, v]) => (
                    <div key={k as string}>
                      <dt className="text-[12px] text-mist">{k}</dt>
                      <dd className="whitespace-pre-line">{v || '—'}</dd>
                    </div>
                  ))}
                </dl>
              </PanelBody>
            </Panel>
          )}

          {isLeader && <AccessPanel memberId={member.id} memberName={member.full_name} memberActive={member.status === 'active'} account={account} />}

          {isLeader && (
            <p className="flex items-start gap-2 text-[12px] text-mist">
              <ShieldAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              Alterações neste cadastro ficam registradas no histórico de auditoria.
            </p>
          )}
        </div>
      </div>
    </>
  );
}
