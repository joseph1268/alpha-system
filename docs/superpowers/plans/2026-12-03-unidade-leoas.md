# Unidade Leoas: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publicar o site da Unidade Leoas a partir do mesmo código e do mesmo
projeto Supabase do ALPHAS, com os dados das Leoas nos schemas `leoas` e
`leoas_private`, sem alterar dados, regras nem visual das Alphas.

**Architecture:** Um perfil de unidade em `packages/shared` concentra o que muda
por unidade (schema, domínio de login, buckets, textos, imagens, paleta). O web
lê `NEXT_PUBLIC_UNIT` e aponta os clientes Supabase para o schema da unidade. O
SQL das Leoas é gerado a partir das migrations existentes por um script
determinístico.

**Tech Stack:** Next.js 16, Supabase (Postgres 17, Auth, Storage, PostgREST),
Tailwind 4, Vitest, Vercel.

**Spec:** `docs/superpowers/specs/2026-12-03-unidade-leoas-design.md`

## Global Constraints

- O site das Alphas, sem `NEXT_PUBLIC_UNIT` ou com `NEXT_PUBLIC_UNIT=alphas`,
  deve ficar idêntico ao atual: textos, cores, imagens, schema `public` e
  domínio `alphas.local`.
- Os dados das Alphas (`public.*`, `private.*`) nunca são migrados, movidos
  nem renomeados.
- As Leoas usam o schema `leoas` (exposto na API) e `leoas_private` (não
  exposto), o domínio de login `leoas.local` e buckets com prefixo `leoas-`.
- A rota de criação de perfil é decidida por
  `raw_user_meta_data ->> 'unit'`, gravado na criação da conta: ausente ou
  `'alphas'` vai para Alphas, `'leoas'` vai para Leoas.
- Textos das Leoas:
  - nome do sistema: `LEOAS SYSTEM`; unidade: `Leoas`;
  - lema: `CORAGEM • FÉ • UNIÃO • SERVIÇO`;
  - títulos: "Entrar na unidade", "Painel das Leoas", "Agenda das Leoas",
    "Mural das Leoas";
  - conquista `leoa_pontual` / "Leoa Pontual";
  - nas frases, "alcateia" vira "unidade".
- Paleta das Leoas:
  - mesmas bases de preto e carvão das Alphas;
  - acento ouro `#C9952B` / `#E8B954`;
  - vinho `#6E1420` como cor de apoio;
  - carvão com subtom vinho: graphite `#16100F`, graphite-2 `#1F1615`,
    metal `#3D2A27`, metal-light `#5E4440`.
- Nenhum dado de teste pode permanecer em produção. Testes no banco rodam
  dentro de uma transação desfeita.

## Review Focus

1. Usuário das Alphas acessando `leoas.*` ou os buckets `leoas-*` (e o inverso) recebe zero linhas ou erro de permissão. Coberto na Task 2, Step 6.
2. Conta das Alphas tentando entrar no site das Leoas é recusada sem expor dados. Coberto na Task 3, Step 5.
3. Integrante criado no site das Leoas ganha perfil só em `leoas.profiles`, e nunca em `public.profiles`. Coberto na Task 2, Step 6.
4. Uma usuária que altera o próprio `user_metadata.unit` depois de criada não muda de unidade. Coberto na Task 2, Step 6.
5. O site das Alphas não muda visualmente. Coberto na Task 3, Step 6, por comparação de pixels.

---

### Task 1: Perfil de unidade

**Files:**
- Create: `packages/shared/src/units.ts`
- Modify: `packages/shared/src/index.ts` (exporta `units`)
- Modify: `packages/shared/src/scoring.ts:97-102` (`MOTIVATIONAL_MESSAGES` vem do perfil)
- Test: `tests/unit/units.test.ts`

**Interfaces:**
- Produces:
  - `type UnitKey = 'alphas' | 'leoas'`;
  - `interface UnitProfile { key; appName; unitName; schema: 'public' | 'leoas'; loginDomain; buckets: { memberPhotos; announcementImages; achievementImages }; motto; copy: { loginTitle; dashboardTitle; agendaTitle; muralTitle; motivational: Record<PerformanceLevel,string> }; assets: { crest; mark; reportLogo; icon; appleIcon }; crestAlt; markAlt; palette: { abyss; graphite; graphite2; metal; metalLight; brand; brandHover; brandLight; ice; mist; accent2 } }`;
  - `getUnit(key?: string | null): UnitProfile`. Retorna `alphas` quando o valor é vazio e lança erro para chave desconhecida.
- O perfil `alphas` reproduz exatamente os valores atuais:
  - textos e lema atuais;
  - buckets `member-photos`, `announcement-images` e `achievement-images`;
  - imagens `/brand/alphas-brasao.webp`, `/brand/alphas-lobo.webp`,
    `/brand/logo-report.png`, `/brand/alphas-icon.png` e
    `/brand/alphas-apple-icon.png`.

- [ ] **Step 1:** Escrever `tests/unit/units.test.ts`:
  - `getUnit()` e `getUnit('alphas')` têm `schema` `'public'`, `loginDomain` `'alphas.local'` e `copy.loginTitle` `'Entrar na alcateia'`;
  - `getUnit('leoas')` tem `schema` `'leoas'`, `loginDomain` `'leoas.local'`, `buckets.memberPhotos` `'leoas-member-photos'` e `appName` `'LEOAS SYSTEM'`;
  - `getUnit('x')` lança erro;
  - nenhum texto do perfil `leoas` contém "alcateia", "lobo" ou "Alpha".
- [ ] **Step 2:** Rodar `pnpm test:unit`. Esperado: FAIL (módulo inexistente).
- [ ] **Step 3:** Implementar `units.ts` e trocar `MOTIVATIONAL_MESSAGES` por `motivationalMessages(unit)`. Ajustar quem usa.
- [ ] **Step 4:** Rodar `pnpm test:unit` e `pnpm typecheck`. Esperado: PASS.
- [ ] **Step 5:** Commit.

### Task 2: Banco das Leoas

**Files:**
- Create: `supabase/migrations/20261203000150_route_new_users_by_unit.sql`
- Create: `scripts/gen-unit-schema.mjs`
- Create, gerado: `supabase/migrations/20261203000200_leoas_schema.sql`
- Test: `tests/unit/gen-unit-schema.test.ts`

**Interfaces:**
- Produces:
  - `generateUnitSql(sources: {name: string; sql: string}[], unit: 'leoas'): string`, exportado de `scripts/gen-unit-schema.mjs`;
  - CLI `node scripts/gen-unit-schema.mjs leoas`, que grava o arquivo gerado.

- [ ] **Step 1:** Escrever a migration de roteamento. Ela recria `private.handle_new_user()` igual à atual, com uma única diferença no começo do corpo: `if coalesce(nullif(new.raw_user_meta_data ->> 'unit', ''), 'alphas') <> 'alphas' then return new; end if;`.
- [ ] **Step 2:** Escrever o teste do gerador em `tests/unit/gen-unit-schema.test.ts`. Ele roda o gerador sobre todos os arquivos de `supabase/migrations` anteriores a `20261203000200` e verifica que:
  - a saída não contém `public.` nem `private.` fora de `storage.`, `extensions.` e `auth.`;
  - contém `create schema if not exists leoas;` e `grant usage on schema leoas to anon, authenticated, service_role;`;
  - os gatilhos em `auth.users` se chamam `leoas_on_auth_user_created` e `leoas_on_auth_user_metadata_updated`;
  - as políticas de storage começam com `leoas_storage_` e citam só `leoas-member-photos`, `leoas-announcement-images` e `leoas-achievement-images`;
  - o job de cron se chama `leoas-event-reminders`;
  - a condição de roteamento virou `coalesce(nullif(new.raw_user_meta_data ->> 'unit', ''), '') <> 'leoas'`;
  - os textos `alcateia`, `Lobo Pontual` e `lobo_pontual` não aparecem.
- [ ] **Step 3:** Rodar `pnpm test:unit`. Esperado: FAIL.
- [ ] **Step 4:** Implementar o gerador:
  - preâmbulo: `create schema leoas`; grants de usage e de tabelas, sequências e funções iguais aos padrão do Supabase em `public`; `alter default privileges in schema leoas` para anon, authenticated e service_role;
  - trocas regex `\bpublic\.` → `leoas.` e `\bprivate\.` → `leoas_private.`, com `create schema if not exists private` → `leoas_private`;
  - substituições literais: os nomes acima e o texto do lema padrão em `unit_settings`;
  - remoção do `insert into storage.buckets` duplicado, trocando os ids de bucket.

  Gerar o arquivo com a CLI.
- [ ] **Step 5:** Rodar `pnpm test:unit`. Esperado: PASS.
- [ ] **Step 6:** Aplicar em produção:
  - as migrations `…150` e `…200`, pela API de gerenciamento;
  - registrar as duas em `supabase_migrations.schema_migrations`;
  - expor `leoas` com `PATCH /v1/projects/{ref}/postgrest` (`db_schema: "public,graphql_public,leoas"`).

  Em seguida, rodar o SQL de isolamento numa transação desfeita (`begin … ` sem commit), que:
  - insere 2 usuários em `auth.users`: um sem `unit` e um com `unit: leoas`;
  - verifica que cada um tem perfil só no próprio schema;
  - com `set local role authenticated` e o `request.jwt.claims` de cada um, verifica que o outro schema e os buckets da outra unidade retornam 0 linhas ou erro de permissão;
  - altera o `raw_user_meta_data.unit` da usuária das Leoas para `alphas` e verifica que nenhum perfil novo aparece em `public.profiles`.

  Esperado: todas as verificações verdadeiras. Depois, conferir que as contagens de `public.members`, `public.profiles` e `auth.users` não mudaram.
- [ ] **Step 7:** Commit.

### Task 3: Web configurado por unidade

**Files:**
- Create: `apps/web/lib/unit.ts` (`export const unit = getUnit(process.env.NEXT_PUBLIC_UNIT)`)
- Modify: `apps/web/lib/supabase/{server,client,admin}.ts` (`db: { schema: unit.schema as 'public' }`)
- Modify: `apps/web/lib/env.ts` (`loginDomain` vem do perfil quando a env não define)
- Modify: `apps/web/app/layout.tsx` (`<html data-unit>`, título, `themeColor`, `icons` de `unit.assets`)
- Delete: `apps/web/app/icon.png` e `apps/web/app/apple-icon.png` (movidos para `public/brand/alphas-icon.png` e `alphas-apple-icon.png`)
- Modify: `apps/web/app/globals.css` (bloco `:root[data-unit="leoas"]` com a paleta das Leoas)
- Modify: `components/brand/wolf-logo.tsx`, `components/brand/forest-scene.tsx` (cores por variável CSS), `components/charts.tsx` (cores de `unit.palette`) e as páginas com "alcateia" (`login`, `dashboard`, `agenda`, `mural`), `app-shell`, `relatorios/*`, `(legal)/*`, `(auth)/layout`
- Modify: `apps/web/app/actions/accounts.ts` (`user_metadata.unit = unit.key` nas duas criações), `lib/photos.ts` e as ações com `STORAGE_BUCKETS` (usam `unit.buckets`)
- Modify: `apps/web/app/actions/auth.ts:27-29`. Sem perfil no schema, a mensagem passa a ser "Esta conta não pertence à Unidade {unitName} ou está desativada."

- [ ] **Step 1:** Antes de mudar qualquer coisa, tirar prints de referência das Alphas em `/login` e `/termos` (build local, 1280×800, deviceScaleFactor 1).
- [ ] **Step 2:** Fazer as mudanças acima.
- [ ] **Step 3:** Rodar `pnpm typecheck` e `pnpm test:unit`. Esperado: PASS.
- [ ] **Step 4:** Rodar `grep -rnE "alcateia|Alphas|ALPHAS|lobo" apps/web/app apps/web/components`. Esperado: só ocorrências dentro de `packages/shared/src/units.ts` ou comentários.
- [ ] **Step 5:** Build local com `NEXT_PUBLIC_UNIT=leoas`. Entrar com uma conta das Alphas criada só para o teste:
  - criá-la com a API admin e uma senha aleatória;
  - esperado: mensagem de recusa e nenhum cookie de sessão restante;
  - apagar a conta logo depois.
- [ ] **Step 6:** Build local das Alphas e prints de `/login` e `/termos`. Comparar com os do Step 1 usando PIL (`ImageChops.difference(...).getbbox()`). Esperado: `None`.
- [ ] **Step 7:** Commit.

### Task 4: Identidade visual das Leoas

**Files:**
- Create: `apps/web/public/brand/leoas-brasao.webp` (1024, brasão completo), `leoas-marca.webp` (256, rosto da leoa com coroa recortado do brasão), `leoas-report.png` (256), `leoas-icon.png` (192, cantos arredondados) e `leoas-apple-icon.png` (180), todos a partir da imagem enviada pelo líder
- Modify: `packages/shared/src/units.ts` (`assets` e `palette` das Leoas)

- [ ] **Step 1:** Gerar os recortes. Conferir a marca a 32 e 40 px: rosto e coroa precisam ser reconhecíveis.
- [ ] **Step 2:** Build local com `NEXT_PUBLIC_UNIT=leoas` e prints de `/login` (desktop e iPhone 13) e de `/termos`. Revisar: bordas do brasão fundidas ao cenário, contraste do botão (texto escuro sobre ouro) e nenhum azul ou cinza-lobo residual.
- [ ] **Step 3:** Commit.

### Task 5: Bootstrap e documentação

**Files:**
- Modify: `scripts/bootstrap-leader.mjs` (aceita `--unit leoas`: usa `db.schema`, grava `user_metadata.unit` e usa o `SITE_URL` informado)
- Modify: `docs/deploy.md` (seção "Unidades": publicar outra unidade, gerar o SQL dela e regerar a cada migration nova)

- [ ] **Step 1:** Rodar `node scripts/bootstrap-leader.mjs --unit x`. Esperado: erro "Unidade desconhecida".
- [ ] **Step 2:** Implementar e documentar.
- [ ] **Step 3:** Commit.

### Task 6: Publicação das Leoas

- [ ] **Step 1:** Criar o projeto `leoas` na Vercel pela API:
  - mesmo repositório, raiz `apps/web`, framework Next.js;
  - variáveis: `NEXT_PUBLIC_UNIT=leoas`, `NEXT_PUBLIC_LOGIN_DOMAIN=leoas.local`, `NEXT_PUBLIC_SITE_URL`, a URL e as chaves anon e service_role do Supabase, iguais às das Alphas;
  - `ssoProtection` em `prod_deployment_urls_and_all_previews`.
- [ ] **Step 2:** Adicionar `https://<leoas>/auth/callback` ao `uri_allow_list` do Auth, mantendo as entradas atuais.
- [ ] **Step 3:** Deploy de produção a partir do branch. Esperado: `READY`.
- [ ] **Step 4:** Liberar o domínio das Leoas na rede da sessão e tirar prints do site publicado. Conferir também que o site das Alphas segue igual.
- [ ] **Step 5:** Quando o líder informar nome e e-mail, criar a primeira líder das Leoas com o bootstrap.
