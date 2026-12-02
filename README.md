# ALPHAS SYSTEM 🐺

**UMA ALCATEIA. UM PROPÓSITO. UMA SÓ UNIDADE.**

Sistema de gestão da **Unidade Alphas** do Clube de Desbravadores Esperança:
integrantes, avaliação semanal, ranking, agenda, missões, mural, conquistas,
notificações e relatórios (PDF/Excel/impressão). Há uma aplicação web
(Next.js) e um app mobile (Expo), ambos sobre o mesmo backend Supabase
(Postgres + Auth + Storage + RLS).

> Todo dado exibido em desenvolvimento ou nos testes é criado por scripts de
> teste e identificado como tal (“Teste Alfa”, “Líder E2E”…). O sistema não
> vem com dados de demonstração nem com contas pré-criadas.

## Estrutura

```
apps/
  web/        Next.js 16 (App Router, React 19, Tailwind 4) — painel do líder e do integrante
  mobile/     Expo SDK 58 (expo-router) — app Android/iOS (também roda na web)
packages/
  types/      Tipos do domínio + tipos gerados do banco (database.ts)
  validation/ Esquemas zod compartilhados (formulários e server actions)
  shared/     Regras de pontuação, datas (America/Sao_Paulo), marca, serviços Supabase
supabase/
  migrations/ Esquema, funções, RLS, storage e dados de referência
  functions/  send-push (opcional — envio de push via Expo)
  config.toml Supabase local
scripts/      bootstrap-leader.mjs — cadastro seguro do primeiro líder
tests/        unit/ e integration/ (Vitest, banco local)
docs/         Documentação técnica e capturas de tela
```

## Pré-requisitos

- Node.js ≥ 20.18 e pnpm 10 (`corepack enable`)
- Docker + [Supabase CLI](https://supabase.com/docs/guides/cli) (para o banco local)
- Para o app mobile no aparelho: Expo Go ou um development build

## Como rodar localmente

```bash
pnpm install
```

```bash
pnpm db:start
```

O comando imprime a `API URL`, a `anon key` e a `service_role key` **locais**.
Copie os arquivos de exemplo e preencha com esses valores:

```bash
cp .env.example .env
```

```bash
cp apps/web/.env.example apps/web/.env.local
```

```bash
cp apps/mobile/.env.example apps/mobile/.env
```

| Arquivo | Conteúdo | Observação |
|---|---|---|
| `.env` | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SITE_URL` | Só para scripts da raiz |
| `apps/web/.env.local` | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_LOGIN_DOMAIN`, `SUPABASE_SERVICE_ROLE_KEY` | A service_role é lida **somente** em server actions (`server-only`) |
| `apps/mobile/.env` | `EXPO_PUBLIC_*` | Apenas chaves públicas; nunca a service_role |

Nenhum `.env` é versionado. As migrations são aplicadas automaticamente pelo
`db:start` (use `pnpm db:reset` para recriar o banco do zero).

### Primeiro líder administrador

Não existe senha fixa nem conta administrativa pública. O primeiro líder é
criado por um script que roda com a service_role **no seu terminal**:

```bash
pnpm bootstrap:leader --email lider@exemplo.com --name "Nome do Líder"
```

O script recusa executar se já houver um líder ativo e imprime um **link de uso
único (1 h)** para o próprio líder definir sua senha. Os demais líderes e as
contas dos integrantes são criados dentro do sistema (Configurações › Usuários
e Integrantes › Criar acesso), sempre com senha temporária que deve ser trocada
no primeiro acesso.

### Web

```bash
pnpm dev
```

Acesse http://localhost:3000. Líderes entram com e-mail; integrantes entram com
o **nome de usuário** criado pelo líder.

### Mobile

```bash
pnpm mobile
```

No aparelho físico, `EXPO_PUBLIC_SUPABASE_URL` deve usar o IP da sua máquina na
rede local (ex.: `http://192.168.0.10:54321`), não `127.0.0.1`.

## Testes

| Comando | O que cobre |
|---|---|
| `pnpm typecheck` | TypeScript em todos os pacotes e apps |
| `pnpm test:unit` | Pontuação (0/20/40, máx. 320), datas em America/Sao_Paulo, validações (28 testes) |
| `pnpm test:integration` | Banco local real: RLS por papel, imutabilidade de avaliações finalizadas, correções auditadas, ranking sem dados pessoais, LGPD, troca de senha (62 testes) |
| `pnpm test:e2e` | Playwright: fluxos líder → integrante, exportação PDF/Excel, notificações sem falso push, ausência de rolagem horizontal em celular/tablet/desktop (8 testes) |

Os testes de integração e E2E **apagam o banco local** (`db reset`) e se
recusam a rodar contra uma URL que não seja local. Detalhes em
[docs/testes.md](docs/testes.md).

## Documentação

- [docs/arquitetura.md](docs/arquitetura.md): módulos, modelo de dados, papéis e regras de segurança (RLS)
- [docs/lgpd.md](docs/lgpd.md): dados pessoais tratados, direitos do titular, auditoria
- [docs/deploy.md](docs/deploy.md): publicação (Supabase Cloud + Vercel + EAS), SMTP e URLs de redirecionamento
- [docs/notificacoes-push.md](docs/notificacoes-push.md): como ativar o push no celular
- [docs/testes.md](docs/testes.md): estratégia e execução dos testes
- [docs/screenshots/](docs/screenshots/): telas em celular, tablet e desktop

## O que depende de configuração externa

O sistema funciona por completo com o Supabase local. Em produção, os itens
abaixo **não estão configurados** e precisam ser feitos pela liderança:

1. **Projeto Supabase** (produção): criar o projeto e aplicar as migrations (`supabase db push`). Veja [docs/deploy.md](docs/deploy.md).
2. **SMTP**: sem SMTP próprio, o e-mail de “Esqueci minha senha” usa o serviço de testes do Supabase, que tem limite baixo. Integrantes sem e-mail redefinem a senha pelo líder.
3. **Hospedagem web** (ex.: Vercel) com as variáveis de ambiente.
4. **Push no celular**: projeto EAS, publicação da função `send-push` e agendamento. Até lá, as notificações aparecem **dentro** do sistema e o push fica marcado como “não configurado”; nada é apresentado como enviado. Veja [docs/notificacoes-push.md](docs/notificacoes-push.md).
5. **Textos legais**: as páginas de Privacidade e Termos são modelos e devem ser revisados pela liderança/diretoria do clube antes do uso real.
