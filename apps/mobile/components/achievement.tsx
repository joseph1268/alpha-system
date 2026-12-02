import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import {
  Award, BookOpen, Clock, Crown, Flame, HeartHandshake, Medal, Mountain, Shield, ShieldCheck, Star, Target, TrendingUp, Trophy, Users, Zap,
} from 'lucide-react-native';

const ICONS = {
  award: Award, 'book-open': BookOpen, clock: Clock, crown: Crown, flame: Flame, 'heart-handshake': HeartHandshake, medal: Medal,
  mountain: Mountain, shield: Shield, 'shield-check': ShieldCheck, star: Star, target: Target, 'trending-up': TrendingUp, trophy: Trophy, users: Users, zap: Zap,
} as const;

/** Insígnia em escudo (mesmo desenho do web). */
export function AchievementShield({ icon, color, size = 60, muted }: { icon: string; color: string; size?: number; muted?: boolean }) {
  const Icon = ICONS[icon as keyof typeof ICONS] ?? Award;
  return (
    <View style={{ width: size, height: size * 1.12, alignItems: 'center', justifyContent: 'center', opacity: muted ? 0.35 : 1 }}>
      <Svg viewBox="0 0 100 112" width={size} height={size * 1.12} style={{ position: 'absolute' }}>
        <Path d="M50 3 L93 18 V52 C93 80 74 99 50 109 C26 99 7 80 7 52 V18 Z" fill="#151B24" stroke={muted ? '#4A5768' : color} strokeWidth={4} />
        <Path d="M50 13 L84 25 V52 C84 74 69 89 50 97 C31 89 16 74 16 52 V25 Z" fill={muted ? '#4A5768' : color} fillOpacity={0.14} />
      </Svg>
      <View style={{ position: 'absolute', zIndex: 1 }}><Icon color={muted ? '#9AA7B8' : color} size={size * 0.42} /></View>
    </View>
  );
}
