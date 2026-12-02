// ALPHAS SYSTEM — envio de push (Expo Push Service).
//
// Processa notificações com push_status = 'pending' (só existem quando a
// liderança ativa unit_settings.push_enabled) e registra o resultado REAL:
// 'sent' quando a Expo aceita a mensagem, 'failed' com o motivo caso contrário.
// Nenhuma notificação é marcada como enviada sem resposta positiva do serviço.
//
// Segredos (Supabase › Edge Functions › Secrets) — nunca no repositório:
//   PUSH_CRON_SECRET   segredo exigido no cabeçalho Authorization
//   EXPO_ACCESS_TOKEN  opcional (se "Enhanced security" estiver ativo no Expo)
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são fornecidos pelo próprio Supabase.
//
// Agendamento: veja docs/notificacoes-push.md.
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';

const EXPO_URL = 'https://exp.host/--/api/v2/push/send';
const BATCH = 100;

Deno.serve(async (req) => {
  const secret = Deno.env.get('PUSH_CRON_SECRET');
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return new Response('Não autorizado', { status: 401 });
  }

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });

  const { data: pending, error } = await admin
    .from('notifications')
    .select('id, recipient_id, title, body, link')
    .eq('push_status', 'pending')
    .order('created_at')
    .limit(BATCH);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  if (!pending?.length) return Response.json({ processed: 0 });

  const recipients = [...new Set(pending.map((n) => n.recipient_id))];
  const { data: tokens } = await admin.from('push_tokens').select('profile_id, token').in('profile_id', recipients);
  const byProfile = new Map<string, string[]>();
  for (const t of tokens ?? []) byProfile.set(t.profile_id, [...(byProfile.get(t.profile_id) ?? []), t.token]);

  let sent = 0;
  let failed = 0;
  for (const n of pending) {
    const to = byProfile.get(n.recipient_id) ?? [];
    if (to.length === 0) {
      await admin.from('notifications').update({ push_status: 'failed', push_error: 'Nenhum aparelho registrado.' }).eq('id', n.id);
      failed++;
      continue;
    }
    try {
      const headers: Record<string, string> = { 'content-type': 'application/json', accept: 'application/json' };
      const token = Deno.env.get('EXPO_ACCESS_TOKEN');
      if (token) headers.authorization = `Bearer ${token}`;
      const res = await fetch(EXPO_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify(to.map((t) => ({ to: t, title: n.title, body: n.body, data: { link: n.link }, sound: 'default' }))),
      });
      const json = await res.json();
      const tickets: Array<{ status: string; message?: string; details?: { error?: string } }> = json?.data ?? [];
      const ok = res.ok && tickets.some((t) => t.status === 'ok');
      // Remove tokens que a Expo informa como inválidos.
      tickets.forEach((t, i) => {
        if (t.details?.error === 'DeviceNotRegistered') void admin.from('push_tokens').delete().eq('token', to[i]!);
      });
      await admin
        .from('notifications')
        .update(ok ? { push_status: 'sent', push_error: null } : { push_status: 'failed', push_error: tickets.find((t) => t.status !== 'ok')?.message ?? `HTTP ${res.status}` })
        .eq('id', n.id);
      ok ? sent++ : failed++;
    } catch (e) {
      await admin.from('notifications').update({ push_status: 'failed', push_error: String(e).slice(0, 300) }).eq('id', n.id);
      failed++;
    }
  }
  return Response.json({ processed: pending.length, sent, failed });
});
