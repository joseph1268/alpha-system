# Testes

Todos os testes que tocam o banco usam o **Supabase local** e se recusam a
rodar contra uma URL que não seja `127.0.0.1`/`localhost`. Eles **apagam os
dados locais** (`supabase db reset`).

```bash
pnpm db:start
```

## Unitários (`tests/unit`, Vitest)

```bash
pnpm test:unit
```

Pontuação (0/20/40, total máximo de 320, validação para finalizar), cálculo de
domingo e datas em America/Sao_Paulo e esquemas zod.

## Integração (`tests/integration`, Vitest + banco real)

```bash
pnpm test:integration
```

Criam usuários reais (líder, integrantes) e chamam a API como cada um, para
provar que as regras valem **no servidor**:

- `auth-permissions`: integrante não lê dados de outro, não lê `members_private`, não se promove a líder, não escreve em tabelas de líder; conta desativada perde acesso.
- `evaluations`: rascunho invisível ao integrante; finalizar exige as 8 categorias e comentários; avaliação finalizada imutável (até pela service_role); correção com motivo, versão e auditoria.
- `ranking`: ordenação e desempate; nenhum dado pessoal no retorno.
- `members`: cadastro, exportação e eliminação LGPD (com anonimização da auditoria).
- `agenda-missions-mural`: permissões e notificações (`push_status = not_configured` sem push ativo).
- `password`: troca da própria senha (regras de força, senha diferente da atual).

## E2E (`apps/web/e2e`, Playwright)

```bash
pnpm test:e2e
```

Requer `apps/web/.env.local` apontando para o banco local. O `global-setup`
recria o banco e cria dados **de teste** (“Líder E2E”, “Teste Alfa”…).

- `flows.spec.ts`: bloqueio sem login; líder cadastra integrante, cria acesso e finaliza avaliação; integrante troca a senha temporária e vê só os próprios dados; agenda, missão, mural e exportação de relatório em PDF/Excel; notificações sem falso envio de push.
- `responsive.spec.ts`: as principais telas em 390 px, 820 px e 1440 px, sem rolagem horizontal; as capturas vão para `docs/screenshots/`.

## Mobile

Verificado com `expo export` (Android/Hermes e web). O export web foi testado
com Playwright em viewport de celular, contra o banco local: login de
integrante e de líder, abas, lançamento e finalização de avaliação, conquistas
e notificações.

## Resultado da última execução

- `pnpm typecheck`: ok (5 pacotes)
- Unitários: 28/28
- Integração: 62/62, em 11 execuções completas seguidas. Uma execução anterior teve **uma** falha isolada em `evaluations.test.ts` (“avaliação finalizada não pode ser alterada diretamente”), que não se reproduziu depois, nem isoladamente nem nas execuções completas. Se voltar a ocorrer, investigue concorrência entre arquivos de teste que compartilham o banco local.
- E2E: 8/8
