'use client';
import { createBrowserClient } from '@supabase/ssr';
import type { Database } from '@alphas/types';
import { publicEnv } from '@/lib/env';
import { unit } from '@/lib/unit';

let client: ReturnType<typeof createBrowserClient<Database>> | null = null;

/** Cliente do navegador: chave ANON + sessão do usuário (RLS aplicada). */
export function getBrowserClient() {
  client ??= createBrowserClient<Database>(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey, {
    db: { schema: unit.schema as 'public' },
  });
  return client;
}
