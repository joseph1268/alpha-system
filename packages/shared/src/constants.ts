/** Identidade e constantes de negócio do ALPHAS SYSTEM. */

export const APP_NAME = 'ALPHAS SYSTEM';
export const CLUB_NAME = 'Clube de Desbravadores Esperança';
export const UNIT_NAME = 'Alphas';
export const MOTTO = 'UMA ALCATEIA. UM PROPÓSITO. UMA SÓ UNIDADE.';
export const TIME_ZONE = 'America/Sao_Paulo';

export const BRAND_COLORS = {
  black: '#080B10',
  graphite: '#151B24',
  metal: '#303B49',
  steel: '#2475B8',
  sky: '#60A5FA',
  ice: '#F1F5F9',
} as const;

/** Notas permitidas em cada categoria. */
export const SCORE_OPTIONS = [0, 20, 40] as const;
export const MAX_SCORE_PER_CATEGORY = 40;
export const CATEGORY_COUNT = 8;
export const MAX_WEEKLY_SCORE = MAX_SCORE_PER_CATEGORY * CATEGORY_COUNT; // 320
export const MIN_COMMENT_LENGTH = 5;
export const MAX_COMMENT_LENGTH = 1000;

/** Chaves das 8 categorias obrigatórias (ordem oficial). */
export const EVALUATION_CATEGORY_KEYS = [
  'pontualidade',
  'uniforme',
  'espirito_equipe',
  'devocao_pessoal',
  'ano_biblico',
  'classe_regular',
  'disciplina',
  'mensalidade',
] as const;
export type EvaluationCategoryKey = (typeof EVALUATION_CATEGORY_KEYS)[number];

export const MEMBER_CLASSES = [
  'Amigo',
  'Companheiro',
  'Pesquisador',
  'Pioneiro',
  'Excursionista',
  'Guia',
  'Amigo da Natureza',
  'Companheiro de Excursionismo',
  'Pesquisador de Campo e Bosque',
  'Pioneiro de Novas Fronteiras',
  'Excursionista na Mata',
  'Guia de Exploração',
  'Não definida',
] as const;
export type MemberClass = (typeof MEMBER_CLASSES)[number];

/** Domínio usado para logins por nome de usuário (integrantes sem e-mail). */
export const DEFAULT_LOGIN_DOMAIN = 'alphas.local';

export const STORAGE_BUCKETS = {
  memberPhotos: 'member-photos',
  announcementImages: 'announcement-images',
  achievementImages: 'achievement-images',
} as const;

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
