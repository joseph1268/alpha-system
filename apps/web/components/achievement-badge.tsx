import {
  Award, BookOpen, Clock, Crown, Flame, HeartHandshake, Medal, Mountain, Shield, ShieldCheck, Star, Target, TrendingUp, Trophy, Users, Zap,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export const ACHIEVEMENT_ICONS: Record<string, LucideIcon> = {
  award: Award, 'book-open': BookOpen, clock: Clock, crown: Crown, flame: Flame, 'heart-handshake': HeartHandshake,
  medal: Medal, mountain: Mountain, shield: Shield, 'shield-check': ShieldCheck, star: Star, target: Target,
  'trending-up': TrendingUp, trophy: Trophy, users: Users, zap: Zap,
};

/** Insígnia em forma de escudo com ícone (ou imagem enviada pelos líderes). */
export function AchievementBadge({
  icon,
  color,
  imageUrl,
  size = 56,
  muted,
  label,
}: {
  icon: string;
  color: string;
  imageUrl?: string | null;
  size?: number;
  muted?: boolean;
  label: string;
}) {
  const Icon = ACHIEVEMENT_ICONS[icon] ?? Award;
  return (
    <span className={cn('relative inline-flex shrink-0 items-center justify-center', muted && 'opacity-35 grayscale')} style={{ width: size, height: size * 1.12 }} role="img" aria-label={label}>
      <svg viewBox="0 0 100 112" className="absolute inset-0 size-full" aria-hidden>
        <path d="M50 3 L93 18 V52 C93 80 74 99 50 109 C26 99 7 80 7 52 V18 Z" fill="#151B24" stroke={color} strokeWidth="4" />
        <path d="M50 13 L84 25 V52 C84 74 69 89 50 97 C31 89 16 74 16 52 V25 Z" fill={color} fillOpacity="0.14" />
      </svg>
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt="" className="relative size-[52%] rounded-full object-cover" />
      ) : (
        <Icon className="relative" style={{ color, width: size * 0.42, height: size * 0.42 }} aria-hidden />
      )}
    </span>
  );
}
