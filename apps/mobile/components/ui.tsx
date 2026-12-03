import type { ReactNode } from 'react';
import {
  ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fonts, radius } from '@/lib/theme';

export function Screen({ children, refreshing, onRefresh, scroll = true, padded = true }: {
  children: ReactNode; refreshing?: boolean; onRefresh?: () => void; scroll?: boolean; padded?: boolean;
}) {
  const content = <View style={[padded && { padding: 16, gap: 16 }, { paddingBottom: 32 }]}>{children}</View>;
  return (
    <SafeAreaView edges={['left', 'right']} style={{ flex: 1, backgroundColor: colors.abyss }}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.brandLight} colors={[colors.brandLight]} /> : undefined}
        >
          {content}
        </ScrollView>
      ) : content}
    </SafeAreaView>
  );
}

export function T({ children, variant = 'body', style, numberOfLines }: {
  children: ReactNode; variant?: 'display' | 'title' | 'heading' | 'body' | 'muted' | 'small' | 'label'; style?: StyleProp<TextStyle>; numberOfLines?: number;
}) {
  return <Text numberOfLines={numberOfLines} style={[styles[variant], style]}>{children}</Text>;
}

export function Card({ children, style, onPress, accent }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; accent?: string }) {
  const body = (
    <View style={[styles.card, accent ? { borderLeftWidth: 3, borderLeftColor: accent } : null, style]}>{children}</View>
  );
  if (!onPress) return body;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })} accessibilityRole="button">
      {body}
    </Pressable>
  );
}

export function SectionTitle({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: -4 }}>
      <T variant="heading">{title}</T>
      {action}
    </View>
  );
}

export function Button({ title, onPress, variant = 'primary', loading, disabled, icon, style }: {
  title: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; loading?: boolean; disabled?: boolean; icon?: ReactNode; style?: StyleProp<ViewStyle>;
}) {
  const bg = variant === 'primary' ? colors.brand : variant === 'secondary' ? colors.graphite2 : variant === 'danger' ? colors.danger : 'transparent';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, borderColor: variant === 'secondary' ? colors.metal : 'transparent', opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={variant === 'primary' ? colors.abyss : colors.ice} /> : icon}
      <Text style={[styles.buttonText, variant === 'primary' && { color: colors.abyss }, variant === 'ghost' && { color: colors.brandLight }]}>{title}</Text>
    </Pressable>
  );
}

const TONES = {
  neutral: { bg: 'rgba(58,51,41,0.6)', fg: colors.ice },
  info: { bg: 'rgba(212,162,28,0.18)', fg: colors.brandLight },
  success: { bg: 'rgba(63,178,127,0.16)', fg: colors.success },
  warning: { bg: 'rgba(224,166,58,0.16)', fg: colors.warning },
  danger: { bg: 'rgba(229,96,91,0.16)', fg: colors.danger },
} as const;

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: keyof typeof TONES }) {
  return (
    <View style={{ backgroundColor: TONES[tone].bg, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, alignSelf: 'flex-start' }}>
      <Text style={{ color: TONES[tone].fg, fontSize: 11.5, fontFamily: fonts.medium }}>{label}</Text>
    </View>
  );
}

export function Stat({ label, value, hint, hintColor }: { label: string; value: string; hint?: string; hintColor?: string }) {
  return (
    <View style={{ flex: 1, minWidth: 140, padding: 14, gap: 2 }}>
      <T variant="small">{label}</T>
      <Text style={styles.statValue}>{value}</Text>
      {hint ? <T variant="small" style={hintColor ? { color: hintColor } : undefined}>{hint}</T> : null}
    </View>
  );
}

export function StatStrip({ children }: { children: ReactNode }) {
  return <View style={[styles.card, { padding: 0, flexDirection: 'row', flexWrap: 'wrap' }]}>{children}</View>;
}

export function Empty({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 32, paddingHorizontal: 16, gap: 6 }}>
      <T variant="heading" style={{ textAlign: 'center' }}>{title}</T>
      {description ? <T variant="muted" style={{ textAlign: 'center' }}>{description}</T> : null}
      {action}
    </View>
  );
}

export function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'danger' | 'warning' }) {
  const c = tone === 'danger' ? colors.danger : tone === 'warning' ? colors.warning : colors.brandLight;
  return (
    <View accessibilityRole={tone === 'danger' ? 'alert' : undefined} style={{ borderWidth: 1, borderColor: c + '66', backgroundColor: c + '14', borderRadius: radius.control, padding: 12 }}>
      {typeof children === 'string' ? <Text style={{ color: tone === 'info' ? colors.ice : c, fontFamily: fonts.body, fontSize: 13.5, lineHeight: 19 }}>{children}</Text> : children}
    </View>
  );
}

export function Loading() {
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 }}><ActivityIndicator color={colors.brandLight} size="large" /></View>;
}

export function ProgressBar({ value, max }: { value: number; max: number }) {
  return (
    <View style={{ height: 6, backgroundColor: colors.metal, borderRadius: 3, overflow: 'hidden' }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max, now: value }}>
      <View style={{ width: `${Math.min(100, (value / Math.max(max, 1)) * 100)}%`, height: '100%', backgroundColor: colors.brandLight, borderRadius: 3 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  display: { fontFamily: fonts.display, fontSize: 32, color: colors.ice, lineHeight: 34 },
  title: { fontFamily: fonts.display, fontSize: 24, color: colors.ice },
  heading: { fontFamily: fonts.displaySemi, fontSize: 19, color: colors.ice },
  body: { fontFamily: fonts.body, fontSize: 15, color: colors.ice, lineHeight: 21 },
  muted: { fontFamily: fonts.body, fontSize: 14, color: colors.mist, lineHeight: 20 },
  small: { fontFamily: fonts.body, fontSize: 12.5, color: colors.mist },
  label: { fontFamily: fonts.medium, fontSize: 13, color: colors.ice },
  card: { backgroundColor: colors.graphite, borderColor: colors.metal, borderWidth: 1, borderRadius: radius.panel, padding: 14, gap: 8 },
  button: { minHeight: 46, borderRadius: radius.control, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16 },
  buttonText: { color: colors.ice, fontFamily: fonts.semibold, fontSize: 15 },
  statValue: { fontFamily: fonts.display, fontSize: 28, color: colors.ice, fontVariant: ['tabular-nums'] },
});
