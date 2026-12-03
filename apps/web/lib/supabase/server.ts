import 'server-only';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import type { Database } from '@alphas/types';
import { assertPublicEnv, publicEnv } from '@/lib/env';
import { unit } from '@/lib/unit';

/** Cliente no servidor com a sessão do usuário (cookies). RLS aplicada. */
export async function getServerClient() {
  assertPublicEnv();
  const cookieStore = await cookies();
  return createServerClient<Database>(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey, {
    // Tabelas da unidade desta publicação (mesma estrutura em todos os schemas)
    db: { schema: unit.schema as 'public' },
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Chamado a partir de Server Component: o proxy renova os cookies.
        }
      },
    },
  });
}
