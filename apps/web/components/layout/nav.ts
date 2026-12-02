import type { LucideIcon } from 'lucide-react';
import {
  Award, BarChart3, CalendarDays, ClipboardCheck, FileText, LayoutDashboard, Megaphone, Settings, Target, Trophy, UserRound, Users,
} from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

/** Menu adaptado ao papel. A proteção real é feita no servidor e no banco. */
export function navFor(isLeader: boolean, memberId: string | null): NavItem[] {
  if (isLeader) {
    return [
      { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { href: '/integrantes', label: 'Integrantes', icon: Users },
      { href: '/avaliacoes', label: 'Avaliações', icon: ClipboardCheck },
      { href: '/ranking', label: 'Ranking', icon: Trophy },
      { href: '/agenda', label: 'Agenda', icon: CalendarDays },
      { href: '/missoes', label: 'Missões', icon: Target },
      { href: '/mural', label: 'Mural', icon: Megaphone },
      { href: '/conquistas', label: 'Conquistas', icon: Award },
      { href: '/relatorios', label: 'Relatórios', icon: FileText },
      { href: '/configuracoes', label: 'Configurações', icon: Settings },
    ];
  }
  return [
    { href: '/dashboard', label: 'Meu painel', icon: LayoutDashboard },
    ...(memberId ? [{ href: `/integrantes/${memberId}`, label: 'Meu cadastro', icon: UserRound }] : []),
    { href: '/avaliacoes', label: 'Minhas avaliações', icon: BarChart3 },
    { href: '/ranking', label: 'Ranking', icon: Trophy },
    { href: '/agenda', label: 'Agenda', icon: CalendarDays },
    { href: '/missoes', label: 'Missões', icon: Target },
    { href: '/mural', label: 'Mural', icon: Megaphone },
    { href: '/conquistas', label: 'Conquistas', icon: Award },
    { href: '/configuracoes', label: 'Minha conta', icon: Settings },
  ];
}
