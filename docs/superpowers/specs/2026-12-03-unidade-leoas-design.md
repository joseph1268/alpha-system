# Unidade Leoas: segundo sistema no mesmo banco

Status: rascunho para aprovação · 03/12/2026

## Intenção

O Clube de Desbravadores Esperança quer, para a **Unidade Leoas** (meninas),
um sistema com as mesmas funções do ALPHAS SYSTEM: integrantes, avaliações
dominicais, ranking, missões, agenda, mural, conquistas, notificações e
relatórios. Ele deve ter nome, linguagem e identidade visual próprios (o
brasão da leoa coroada).

Por que desse jeito:
- **Não arriscar o ALPHAS**, que já está em uso. Essa foi a maior
  preocupação do líder.
- **Nenhuma unidade enxerga dados da outra.**
- **Sem custo novo.** O plano grátis do Supabase não tem vaga para outro
  projeto: as duas vagas são do `alphas-system` e do Jaqueline Unhas, que
  não pode ser tocado.

## Objetivos

1. Um site das Leoas, separado, com endereço próprio na Vercel, usando o
   **mesmo projeto Supabase** (`xxkxuafltfcrutkzkpyj`).
2. Isolamento por estrutura. Os dados das Leoas ficam em schemas próprios
   do Postgres (`leoas` e `leoas_private`). O site das Leoas só usa esses
   schemas.
3. O ALPHAS continua funcionando exatamente como hoje: mesmas tabelas,
   mesmos dados, mesmas regras e mesmo visual.
4. Um código só no repositório. A unidade é escolhida por configuração na
   hora de publicar (`NEXT_PUBLIC_UNIT=alphas|leoas`).
5. A identidade das Leoas vem do brasão enviado: preto, ouro e vinho, com a
   leoa coroada.

## Fora do escopo (por ora)

- **App mobile das Leoas.** O app das Alphas ainda nem foi gerado no EAS.
  O código mobile fica preparado para a configuração por unidade, mas o
  build das Leoas é um passo futuro.
- Uma visão da diretoria com as duas unidades juntas.
- Uma pessoa com uma conta só nas duas unidades.

## O que não pode acontecer (anti-objetivos)

- Um usuário de uma unidade ler ou alterar qualquer dado da outra: tabelas,
  funções, fotos ou notificações.
- O site das Alphas mudar de comportamento ou de visual.
- Dados das Alphas serem migrados, renomeados ou movidos.

## Restrições

- Os logins (`auth.users`) são compartilhados pelas duas unidades. O mesmo
  e-mail só pode existir uma vez. Quem liderar as duas unidades precisa de
  dois e-mails.
- Integrantes entram com usuário, que vira o e-mail interno
  `usuario@<domínio>`. Cada unidade tem o próprio domínio de login
  (`alphas.local` e `leoas.local`), então nomes de usuário iguais não
  colidem.
- Plano grátis do Supabase: sem SMTP próprio, os e-mails de recuperação são
  limitados (já é assim hoje).
- O Supabase Auth tem uma única Site URL (a das Alphas). Os links das Leoas
  usam `redirectTo` explícito, e a URL das Leoas entra na lista de
  redirecionamentos permitidos.

## Alternativas consideradas

| | Como funciona | Prós | Contras |
|---|---|---|---|
| **A. Schema por unidade (escolhida)** | As Alphas ficam em `public`/`private`. As Leoas ganham `leoas`/`leoas_private`, gerados das mesmas migrations. | Não mexe nos dados nem nas regras das Alphas. O isolamento vem da estrutura. O código do app muda pouco: o cliente Supabase aponta para outro schema. | Cada migration futura precisa ser aplicada nos dois schemas, o que é resolvido com um script. Os gatilhos de `auth.users` passam a ser compartilhados. |
| B. Coluna `unit` em todas as tabelas | Uma tabela por entidade, filtrada pela unidade. | Um conjunto só de tabelas e funções. | Mexe em todo o ALPHAS que está no ar. Um filtro esquecido vaza dados. Exige migrar os dados das Alphas. |
| C. Outro projeto Supabase | Projeto separado em outra conta. | Isolamento total. | O líder preferiu manter um banco só. |

O líder escolheu a **A**.

## Desenho

### Banco

1. **Geração do schema das Leoas.** Um script lê as migrations de
   `supabase/migrations/` e gera a versão das Leoas, trocando
   `public.` por `leoas.` e `private.` por `leoas_private.`, além dos
   nomes de buckets, políticas, gatilhos e job do `pg_cron`. A saída é
   uma migration nova e versionada. Objetos globais não são duplicados:
   extensões e as políticas das Alphas em `storage.objects`. Os tipos
   enum ganham cópias no schema `leoas`.
2. **Mudança futura de banco.** Toda migration nova passa a ter a versão
   das Leoas, gerada pelo mesmo script. Isso vai documentado no
   `docs/deploy.md`.
3. **Perfil de quem ganha conta.** Hoje, `private.handle_new_user` cria um
   perfil em `public.profiles` para *todo* usuário novo. Esse é o único
   ajuste que toca as Alphas:
   - a conta indica a unidade num campo definido na criação, `unit`;
   - o gatilho das Alphas cria o perfil só quando a unidade é `alphas` ou
     não foi informada, que é o comportamento de hoje;
   - o gatilho das Leoas cria o perfil em `leoas.profiles` só quando a
     unidade é `leoas`;
   - o mesmo vale para o gatilho que sincroniza `app_metadata`.

   Atenção para quem constrói: o comentário em
   `20261202000200_functions_triggers.sql` diz que o GoTrue grava o
   `app_metadata` num UPDATE posterior à criação. Antes de escolher o
   campo, verifique em que momento cada metadado está disponível. Ou use
   o domínio do e-mail interno (`@leoas.local`) para integrantes, junto
   com um campo definido na criação para líderes. A unidade não pode ser
   alterável pelo próprio usuário.
4. **Fotos.** As Leoas têm buckets próprios (`leoas-member-photos`,
   `leoas-announcement-images`, `leoas-achievement-images`), com políticas
   baseadas em `leoas.is_active_user()` e `leoas.is_leader()`. As políticas
   das Alphas já exigem perfil em `public.profiles`, então usuárias das
   Leoas não leem os buckets das Alphas.
5. **API.** O schema `leoas` é adicionado aos schemas expostos do PostgREST
   no projeto. `leoas_private` não é exposto, assim como `private` hoje.
6. **Dados iniciais das Leoas.** Mesmas 8 categorias de avaliação, níveis
   de nota e categorias de evento das Alphas. As conquistas e os textos
   ganham vocabulário próprio (veja Linguagem). A liderança pode editar
   tudo depois, em Configurações.
7. **Lembretes.** Um segundo job do `pg_cron` chama
   `leoas.generate_event_reminders()`.
8. **Push** (função `send-push`). Ela passa a receber o schema, para
   atender as duas unidades quando o app das Leoas existir.

### Web (`apps/web`)

- `NEXT_PUBLIC_UNIT` escolhe um perfil de unidade, definido em
  `packages/shared`, com:
  - nome da unidade, schema, domínio de login e prefixo dos buckets;
  - lema e vocabulário (os textos hoje fixos: "Entrar na alcateia",
    "Painel da alcateia", "Agenda da alcateia", "Mural da alcateia" e as
    frases de desempenho em `scoring.ts`);
  - imagens (brasão, marca compacta, favicon, logo de relatório) e paleta.
- Os clientes Supabase (`lib/supabase/server.ts`, `client.ts`, `admin.ts`)
  usam `db: { schema }` do perfil da unidade. O tipo `Database` ganha o
  schema `leoas` como alias de `public`.
- As ações de conta (`app/actions/accounts.ts`) e o
  `scripts/bootstrap-leader.mjs` gravam a unidade na conta criada e usam o
  domínio de login da unidade.
- Ao entrar, se a conta não tiver perfil no schema da unidade do site, o
  login é recusado: "Esta conta não pertence à Unidade Leoas".
- A paleta vira variáveis por unidade (`data-unit` no `<html>`). As Alphas
  mantêm exatamente os valores atuais.
- Favicon e ícones passam a ser definidos por unidade, via metadata, e não
  mais por arquivo fixo em `app/`.

### Identidade das Leoas

- Base preta, acento **ouro** (botões e destaques) e **vinho** como cor de
  apoio (fundo do escudo, cenário com montanhas avermelhadas).
- Brasão completo na tela de acesso e nos relatórios. A marca compacta é o
  rosto da leoa coroada, recortado do brasão.
- O cenário noturno ganha tons de vinho no lugar do cinza.
- Tipografia igual à das Alphas.

### Publicação

- Novo projeto na Vercel a partir do mesmo repositório (raiz `apps/web`),
  com `NEXT_PUBLIC_UNIT=leoas`, o mesmo Supabase URL e as mesmas chaves,
  `NEXT_PUBLIC_LOGIN_DOMAIN=leoas.local` e `NEXT_PUBLIC_SITE_URL` com o
  endereço das Leoas.
- Supabase Auth: adicionar `https://<leoas>/auth/callback` aos
  redirecionamentos permitidos.
- Criar a primeira líder das Leoas com o script de bootstrap, informando a
  unidade.
- Liberar o endereço do site das Leoas na rede desta sessão, para
  verificação.

### Verificação (critério de pronto)

- Testes unitários e typecheck passando.
- Testes de isolamento, rodados contra o banco dentro de uma transação
  desfeita ao final, sem deixar dados:
  - um líder das Alphas não lê nem escreve nada em `leoas.*` nem nos
    buckets das Leoas;
  - uma líder das Leoas não lê nem escreve nada em `public.*` nem nos
    buckets das Alphas;
  - conta das Alphas recusada no site das Leoas, e vice-versa;
  - avaliação, ranking e notificação funcionando nas Leoas.
- Comparação de tela do site das Alphas antes e depois (login e termos):
  sem diferença visual.
- Prints do site das Leoas publicado.

## Decisões do líder

- Banco único, sites separados (abordagem A).
- Brasão das Leoas: a imagem enviada em 03/12/2026.

## Decisões minhas (podem ser corrigidas)

- O app mobile das Leoas fica para depois.
- As categorias de avaliação e as notas começam iguais às das Alphas.
- Ouro como cor dos botões nas duas unidades, com o vinho distinguindo as
  Leoas.
- Endereço das Leoas: o nome que a Vercel atribuir ao projeto `leoas`.
  Pode ganhar domínio próprio depois.

## Em aberto, para o líder

Veja a mensagem que acompanha este documento.
