import 'server-only';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@alphas/types';
import { publicEnv } from '@/lib/env';
import { unit } from '@/lib/unit';

/**
 * Cliente ADMINISTRATIVO (service_role) — SOMENTE no servidor.
 * Usado exclusivamente para gestão de contas (Supabase Auth Admin API),
 * sempre APÓS verificar que o solicitante é líder (requireLeader).
 * O import 'server-only' impede que este módulo seja incluído no navegador.
 */
export function getAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY não configurada no servidor (gestão de contas indisponível).');
  }
  return createClient<Database>(publicEnv.supabaseUrl, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    db: { schema: unit.schema as 'public' },
  });
}

export function isAdminConfigured() {
  return !!process.env.SUPABASE_SERVICE_ROLE_KEY;
}
