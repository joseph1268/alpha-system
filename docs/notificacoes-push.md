# Notificações push no celular

## Como funciona hoje (sem configuração)

Toda notificação (nova avaliação, missão, evento, mural, conquista, lembrete)
é gravada em `public.notifications` e aparece na tela **Notificações** do web e
do app. O campo `push_status` registra a situação do envio ao celular:

| `push_status` | Significado |
|---|---|
| `not_configured` | Push desativado em Configurações (padrão). **Nada foi enviado ao celular**, e a interface diz isso |
| `pending` | Push ativado; aguardando a função de envio |
| `sent` | Aceito pelo serviço de push da Expo |
| `failed` | Falhou; o motivo fica em `push_error` |

O sistema nunca mostra uma notificação como “enviada” se o serviço não estiver
configurado.

## Ativando o push

### 1. Projeto EAS e builds

1. `cd apps/mobile && npx eas-cli init`: cria o projeto e mostra o `projectId`.
2. Defina `EXPO_PUBLIC_EAS_PROJECT_ID` com esse id (no `.env` local e nas variáveis do EAS).
3. Android: configure as credenciais FCM no EAS (`npx eas-cli credentials`). iOS: conta Apple Developer (o EAS gera a chave APNs).
4. Gere um build (`npx eas-cli build`). O push **não funciona no Expo Go** para Android a partir do SDK 53; use um development build ou o build de produção.

Ao abrir o app logado, ele pede permissão e grava o token em `push_tokens`. Em
Configurações › Notificações, o líder vê quantos aparelhos estão registrados.

### 2. Função de envio `send-push`

O código está em `supabase/functions/send-push/index.ts`. Ela lê as
notificações `pending` em lotes de 100, envia pela API da Expo, marca cada uma
como `sent` ou `failed` e remove tokens inválidos (`DeviceNotRegistered`).

```bash
supabase secrets set PUSH_CRON_SECRET="$(openssl rand -hex 32)"
```

Opcional, se ativar “Enhanced push security” no projeto Expo:

```bash
supabase secrets set EXPO_ACCESS_TOKEN=seu-token-expo
```

```bash
supabase functions deploy send-push
```

A função exige o cabeçalho `Authorization: Bearer <PUSH_CRON_SECRET>` (o JWT do
Supabase não é verificado para ela; veja `supabase/config.toml`).

### 3. Agendamento

Com `pg_cron` e `pg_net` habilitados, rode no SQL Editor (substitua os valores;
guarde o segredo no Vault em vez de deixá-lo no texto do agendamento):

```sql
select vault.create_secret('<PUSH_CRON_SECRET>', 'push_cron_secret');

select cron.schedule('alphas-send-push', '* * * * *', $$
  select net.http_post(
    url := 'https://SEU_PROJECT_REF.supabase.co/functions/v1/send-push',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'push_cron_secret'),
      'Content-Type', 'application/json')
  );
$$);
```

### 4. Ligar no sistema

Só depois de os passos 1–3 funcionarem, ative o push no SQL Editor:

```sql
update public.unit_settings set push_enabled = true;
```

A partir daí, as novas notificações nascem como `pending` e são enviadas pela
função agendada, e **Configurações › Notificações** passa a mostrar
“Habilitado”. Não há botão para isso na interface de propósito: ligar o push
antes de a função estar publicada deixaria as notificações pendentes para
sempre. Para desligar, use `false`.

## Limitações conhecidas

- A função não foi executada neste ambiente de desenvolvimento (sem Deno nem projeto EAS). Teste em staging antes de ativar.
- Notificações criadas enquanto o push estava desativado continuam `not_configured` e não são reenviadas.
