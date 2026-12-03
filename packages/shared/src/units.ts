/**
 * Perfis de unidade. O mesmo código atende mais de uma unidade do clube; cada
 * publicação escolhe a sua com NEXT_PUBLIC_UNIT. Os dados de cada unidade
 * ficam em um schema próprio do Postgres, no mesmo projeto Supabase.
 */
import type { PerformanceLevel } from './scoring';

export type UnitKey = 'alphas' | 'leoas';

export interface UnitPalette {
  abyss: string;
  graphite: string;
  graphite2: string;
  metal: string;
  metalLight: string;
  brand: string;
  brandHover: string;
  brandLight: string;
  ice: string;
  mist: string;
  /** Cor de apoio do cenário (céu e montanhas). */
  accent2: string;
}

export interface UnitProfile {
  key: UnitKey;
  appName: string;
  unitName: string;
  /** Schema do Postgres com as tabelas da unidade. */
  schema: 'public' | 'leoas';
  /** Domínio dos logins por nome de usuário (integrantes sem e-mail). */
  loginDomain: string;
  buckets: { memberPhotos: string; announcementImages: string; achievementImages: string };
  motto: string;
  copy: {
    loginTitle: string;
    dashboardTitle: string;
    agendaTitle: string;
    muralTitle: string;
    /** Complemento "da alcateia" / "da unidade" em frases curtas. */
    groupOf: string;
    achievementKeyExample: string;
    motivational: Record<PerformanceLevel, string>;
  };
  assets: { crest: string; mark: string; reportLogo: string; icon: string; appleIcon: string };
  crestAlt: string;
  markAlt: string;
  palette: UnitPalette;
}

const MOTTO = 'CORAGEM • FÉ • UNIÃO • SERVIÇO';

export const UNITS: Record<UnitKey, UnitProfile> = {
  alphas: {
    key: 'alphas',
    appName: 'ALPHAS SYSTEM',
    unitName: 'Alphas',
    schema: 'public',
    loginDomain: 'alphas.local',
    buckets: { memberPhotos: 'member-photos', announcementImages: 'announcement-images', achievementImages: 'achievement-images' },
    motto: MOTTO,
    copy: {
      loginTitle: 'Entrar na alcateia',
      dashboardTitle: 'Painel da alcateia',
      agendaTitle: 'Agenda da alcateia',
      muralTitle: 'Mural da alcateia',
      groupOf: 'da alcateia',
      achievementKeyExample: 'lobo_explorador',
      motivational: {
        excelente: 'Desempenho de verdadeiro Alpha! Continue liderando pelo exemplo.',
        muito_bom: 'Muito bem! Você está entre os que fortalecem a alcateia.',
        bom: 'Bom caminho! Pequenos ajustes vão levar você ainda mais longe.',
        em_desenvolvimento: 'Toda jornada começa com um passo. A alcateia caminha com você!',
      },
    },
    assets: {
      crest: '/brand/alphas-brasao.webp',
      mark: '/brand/alphas-lobo.webp',
      reportLogo: '/brand/logo-report.png',
      icon: '/brand/alphas-icon.png',
      appleIcon: '/brand/alphas-apple-icon.png',
    },
    crestAlt: 'Brasão da Unidade Alphas: lobo sobre montanhas, com o lema Coragem, Fé, União e Serviço',
    markAlt: 'ALPHAS SYSTEM',
    palette: {
      abyss: '#070605', graphite: '#14120E', graphite2: '#1C1914', metal: '#3A3329', metalLight: '#5C5346',
      brand: '#D4A21C', brandHover: '#E6B632', brandLight: '#F0C24C', ice: '#EEECE7', mist: '#A59D90', accent2: '#8A8378',
    },
  },
  leoas: {
    key: 'leoas',
    appName: 'LEOAS SYSTEM',
    unitName: 'Leoas',
    schema: 'leoas',
    loginDomain: 'leoas.local',
    buckets: {
      memberPhotos: 'leoas-member-photos',
      announcementImages: 'leoas-announcement-images',
      achievementImages: 'leoas-achievement-images',
    },
    motto: MOTTO,
    copy: {
      loginTitle: 'Entrar na unidade',
      dashboardTitle: 'Painel das Leoas',
      agendaTitle: 'Agenda das Leoas',
      muralTitle: 'Mural das Leoas',
      groupOf: 'da unidade',
      achievementKeyExample: 'leoa_exploradora',
      motivational: {
        excelente: 'Desempenho de verdadeira Leoa! Continue liderando pelo exemplo.',
        muito_bom: 'Muito bem! Você está entre as que fortalecem a unidade.',
        bom: 'Bom caminho! Pequenos ajustes vão levar você ainda mais longe.',
        em_desenvolvimento: 'Toda jornada começa com um passo. A unidade caminha com você!',
      },
    },
    assets: {
      crest: '/brand/leoas-brasao.webp',
      mark: '/brand/leoas-marca.webp',
      reportLogo: '/brand/leoas-report.png',
      icon: '/brand/leoas-icon.png',
      appleIcon: '/brand/leoas-apple-icon.png',
    },
    crestAlt: 'Brasão da Unidade Leoas: leoa coroada sobre o escudo, com as silhuetas das desbravadoras',
    markAlt: 'LEOAS SYSTEM',
    palette: {
      abyss: '#070605', graphite: '#16100F', graphite2: '#1F1615', metal: '#3D2A27', metalLight: '#5E4440',
      brand: '#C9952B', brandHover: '#DAA83A', brandLight: '#E8B954', ice: '#EFEAE4', mist: '#AD9F98', accent2: '#6E1420',
    },
  },
};

export function getUnit(key?: string | null): UnitProfile {
  const k = (key ?? '').trim() || 'alphas';
  if (!(k in UNITS)) throw new Error(`Unidade desconhecida: "${k}". Use alphas ou leoas em NEXT_PUBLIC_UNIT.`);
  return UNITS[k as UnitKey];
}

export interface PwaManifest {
  name: string;
  short_name: string;
  description: string;
  lang: string;
  start_url: string;
  scope: string;
  display: 'standalone';
  orientation: 'portrait';
  background_color: string;
  theme_color: string;
  icons: { src: string; sizes: string; type: 'image/png'; purpose?: 'any' | 'maskable' }[];
}

/** Manifesto do app instalável ("Adicionar à tela inicial") da unidade. */
export function pwaManifest(unit: UnitProfile): PwaManifest {
  const icon = (name: string) => `/brand/${unit.key}-${name}.png`;
  return {
    name: unit.appName,
    short_name: unit.unitName,
    description: `Gestão da Unidade ${unit.unitName} — Clube de Desbravadores Esperança.`,
    lang: 'pt-BR',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: unit.palette.abyss,
    theme_color: unit.palette.abyss,
    icons: [
      { src: icon('pwa-192'), sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: icon('pwa-512'), sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: icon('pwa-maskable'), sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
