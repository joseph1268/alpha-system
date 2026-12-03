import { Text, View } from 'react-native';
import { colors, fonts } from '@/lib/theme';

/** Colunas simples (série única, azul claro) com rótulo de valor no topo. */
export function Columns({ data, max, height = 140 }: { data: Array<{ label: string; value: number | null }>; max: number; height?: number }) {
  return (
    <View accessibilityRole="image" accessibilityLabel={`Gráfico: ${data.map((d) => `${d.label} ${d.value ?? 'sem dados'}`).join(', ')}`}>
      <View style={{ height, flexDirection: 'row', alignItems: 'flex-end', gap: 6, borderBottomWidth: 1, borderBottomColor: colors.metal }}>
        {data.map((d, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
            <Text style={{ color: colors.ice, fontSize: 10.5, fontFamily: fonts.medium, marginBottom: 2 }}>{d.value == null ? '–' : Math.round(d.value)}</Text>
            <View style={{ width: '70%', maxWidth: 28, height: `${d.value == null ? 0 : Math.max(2, (d.value / max) * 82)}%`, backgroundColor: colors.brandLight, borderTopLeftRadius: 4, borderTopRightRadius: 4 }} />
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
        {data.map((d, i) => <Text key={i} style={{ flex: 1, textAlign: 'center', color: colors.mist, fontSize: 10.5, fontFamily: fonts.body }}>{d.label}</Text>)}
      </View>
    </View>
  );
}

/** Barras horizontais de média por categoria (0–40). */
export function CategoryBars({ data, max = 40 }: { data: Array<{ name: string; value: number | null }>; max?: number }) {
  return (
    <View style={{ gap: 10 }}>
      {data.map((d) => (
        <View key={d.name} style={{ gap: 4 }} accessible accessibilityLabel={`${d.name}: ${d.value == null ? 'sem dados' : `${d.value} de ${max}`}`}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: colors.ice, fontFamily: fonts.body, fontSize: 13 }}>{d.name}</Text>
            <Text style={{ color: colors.ice, fontFamily: fonts.medium, fontSize: 13 }}>{d.value == null ? '—' : d.value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</Text>
          </View>
          <View style={{ height: 8, backgroundColor: colors.metal, borderRadius: 4, overflow: 'hidden' }}>
            <View style={{ height: '100%', width: `${d.value == null ? 0 : (d.value / max) * 100}%`, backgroundColor: colors.brandLight, opacity: d.value != null && d.value < max / 2 ? 0.55 : 1, borderRadius: 4 }} />
          </View>
        </View>
      ))}
    </View>
  );
}
