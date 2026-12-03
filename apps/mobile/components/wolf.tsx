import { Image } from 'react-native';
import { colors } from '@/lib/theme';

/** Marca compacta: rosto do lobo do brasão, com filete dourado. */
export function Wolf({ size = 96 }: { size?: number }) {
  return (
    <Image
      source={require('../assets/brand/lobo.png')}
      style={{ width: size, height: size, borderRadius: size * 0.22, borderWidth: 1, borderColor: colors.brand }}
      accessibilityLabel="Lobo da Unidade Alphas"
    />
  );
}

/** Brasão completo da unidade. */
export function Crest({ size = 280 }: { size?: number }) {
  return (
    <Image
      source={require('../assets/brand/brasao.png')}
      style={{ width: size, height: size }}
      accessibilityLabel="Brasão da Unidade Alphas: lobo sobre montanhas, com o lema Coragem, Fé, União e Serviço"
    />
  );
}
