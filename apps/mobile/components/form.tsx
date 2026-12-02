import type { ReactNode } from 'react';
import { Text, View, type TextStyle } from 'react-native';
import { colors, fonts, radius } from '@/lib/theme';

export const inputStyle: TextStyle = {
  minHeight: 46,
  borderWidth: 1,
  borderColor: colors.metal,
  borderRadius: radius.control,
  backgroundColor: 'rgba(8,11,16,0.6)',
  color: colors.ice,
  paddingHorizontal: 12,
  fontFamily: fonts.body,
  fontSize: 15,
};

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: colors.ice, fontFamily: fonts.medium, fontSize: 13 }}>{label}</Text>
      {children}
      {error ? <Text accessibilityRole="alert" style={{ color: colors.danger, fontFamily: fonts.body, fontSize: 12.5 }}>{error}</Text>
        : hint ? <Text style={{ color: colors.mist, fontFamily: fonts.body, fontSize: 12 }}>{hint}</Text> : null}
    </View>
  );
}
