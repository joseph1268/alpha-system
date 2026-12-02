import { SvgXml } from 'react-native-svg';
import { WOLF_SVG } from '@alphas/shared';

// Filtros SVG têm suporte irregular no React Native: removemos o brilho dos olhos.
const XML = WOLF_SVG.replace(/<defs>.*?<\/defs>/s, '').replace(' filter="url(#aw-glow)"', '');

export function Wolf({ size = 96 }: { size?: number }) {
  return <SvgXml xml={XML} width={size} height={size} accessibilityLabel="Lobo alfa — ALPHAS SYSTEM" />;
}
