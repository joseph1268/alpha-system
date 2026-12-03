import { Pressable, View } from 'react-native';
import { colors } from '@/lib/theme';
import { T } from './ui';

export function Segmented<K extends string>({ options, value, onChange }: { options: Array<{ key: K; label: string }>; value: K; onChange: (k: K) => void }) {
  return (
    <View style={{ flexDirection: 'row', borderWidth: 1, borderColor: colors.metal, borderRadius: 6, padding: 2 }} accessibilityRole="tablist">
      {options.map((o) => (
        <Pressable key={o.key} onPress={() => onChange(o.key)} accessibilityRole="tab" accessibilityState={{ selected: value === o.key }}
          style={{ flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 4, backgroundColor: value === o.key ? colors.brand : 'transparent' }}>
          <T variant="label" style={{ color: value === o.key ? colors.abyss : colors.mist }}>{o.label}</T>
        </Pressable>
      ))}
    </View>
  );
}
