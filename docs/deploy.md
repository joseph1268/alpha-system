# Publicação (produção)

Nada abaixo foi executado: depende de contas da liderança. Os passos usam
Supabase Cloud e Vercel, mas qualquer hospedagem Node.js serve para o web.

## 1. Supabase

1. Crie um projeto em supabase.com (região São Paulo, `sa-east-1`, recomendada).
2. Aplique as migrations:

```bash
supabase link --project-ref SEU_PROJECT_REF
```

```bash
supabase db push
```

3. Em **Authentication › URL Configuration**:
   - Site URL: `https://seu-dominio`
   - Redirect URLs: `https://seu-dominio/auth/callback` e, para o app, `alphas://**`
4. Em **Authentication › Providers › Email**: deixe o cadastro público (*Enable signups*) **desativado**. Contas são criadas apenas por líderes.
5. **SMTP** (Authentication › SMTP Settings): configure um provedor próprio (ex.: Resend, SendGrid, o e-mail do clube). Sem isso, a recuperação de senha por e-mail usa o serviço de testes do Supabase, que tem limite de poucos e-mails por hora.
6. Opcional: habilite a extensão `pg_cron` e agende os lembretes de eventos:

```sql
select cron.schedule('alphas-lembretes', '0 * * * *', $$select public.generate_event_reminders()$$);
```

## 2. Primeiro líder

No seu computador, com um `.env` apontando para o projeto de produção
(`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SITE_URL=https://seu-dominio`):

```bash
pnpm bootstrap:leader --email lider@exemplo.com --name "Nome do Líder"
```

Envie o link impresso apenas ao próprio líder e apague o `.env` depois, se não
for mais necessário.

## 3. Web (Vercel)

- Root directory: `apps/web`. Framework: Next.js. O install roda na raiz do monorepo (pnpm).
- Variáveis de ambiente:

| Variável | Valor |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | chave anon/publishable |
| `NEXT_PUBLIC_SITE_URL` | `https://seu-dominio` |
| `NEXT_PUBLIC_LOGIN_DOMAIN` | `alphas.local` (não mude depois de criar contas) |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role. **Sem** prefixo `NEXT_PUBLIC_` |

## 4. Mobile (EAS)

```bash
cd apps/mobile && npx eas-cli init
```

Defina as variáveis `EXPO_PUBLIC_*` (Supabase de produção, `EXPO_PUBLIC_SITE_URL`
e `EXPO_PUBLIC_EAS_PROJECT_ID`) como *EAS environment variables* e gere os builds:

```bash
npx eas-cli build --platform android
```

Para push, siga [notificacoes-push.md](notificacoes-push.md).

## Unidades (Alphas e Leoas)

O mesmo código e o mesmo projeto Supabase atendem mais de uma unidade. Cada
unidade tem um site próprio na Vercel e um schema próprio no banco:

| Unidade | `NEXT_PUBLIC_UNIT` | Schema | Domínio de login | Buckets |
|---|---|---|---|---|
| Alphas | `alphas` (ou vazio) | `public` / `private` | `alphas.local` | `member-photos`, … |
| Leoas | `leoas` | `leoas` / `leoas_private` | `leoas.local` | `leoas-member-photos`, … |

- Textos, imagens e cores de cada unidade ficam em `packages/shared/src/units.ts`.
- Contas novas recebem `user_metadata.unit`, e o perfil é criado só no schema
  daquela unidade. Uma conta de uma unidade é recusada no site da outra.
- O mesmo e-mail só pode existir uma vez no banco. Quem lidera as duas unidades
  precisa de um e-mail para cada.

### Publicar o site de uma unidade

1. Na Vercel, crie um projeto a partir do mesmo repositório, com raiz `apps/web`.
   Use as mesmas variáveis do Supabase e acrescente `NEXT_PUBLIC_UNIT`,
   `NEXT_PUBLIC_LOGIN_DOMAIN` e `NEXT_PUBLIC_SITE_URL` da unidade.
2. No Supabase, em Authentication › URL Configuration, acrescente
   `https://<site-da-unidade>/auth/callback` às Redirect URLs.
3. Garanta que o schema da unidade está exposto na API (Settings › API ›
   Exposed schemas: `public, graphql_public, leoas`).
4. Crie a primeira liderança da unidade:

```bash
SITE_URL=https://<site-da-unidade> pnpm bootstrap:leader --unit leoas --email lider@exemplo.com --name "Nome"
```

### Mudanças no banco (toda migration nova)

O schema das Leoas foi gerado das migrations das Alphas
(`supabase/migrations/20261203000200_leoas_schema.sql`). A cada migration nova
das Alphas, gere a versão das Leoas com um número de versão maior e aplique as
duas:

```bash
node scripts/gen-unit-schema.mjs leoas 20270101000100_minha_mudanca.sql 20270101000101_leoas_minha_mudanca.sql
```

Para conferir o isolamento entre unidades, rode
`supabase/tests/leoas_isolation.sql` entre `begin;` e `rollback;`. Todas as
linhas devem vir com `ok = true`.

## Checklist pós-publicação

- [ ] Login do líder e troca de senha
- [ ] Criar um integrante e o acesso dele; entrar como integrante e trocar a senha temporária
- [ ] “Esqueci minha senha” chega por e-mail (SMTP)
- [ ] Exportar um relatório em PDF e Excel
- [ ] Revisar os textos de Privacidade e Termos
