/** Variáveis públicas (EXPO_PUBLIC_*). Nenhuma credencial administrativa no app. */
export const env = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
  loginDomain: process.env.EXPO_PUBLIC_LOGIN_DOMAIN || 'alphas.local',
  siteUrl: process.env.EXPO_PUBLIC_SITE_URL ?? '',
  easProjectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID ?? '',
};

export const isConfigured = Boolean(env.supabaseUrl && env.supabaseAnonKey);
