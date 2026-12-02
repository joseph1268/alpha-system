# Arquitetura e segurança

## Visão geral

```
 Web (Next.js)  ─┐                      ┌─ Postgres (RLS em todas as tabelas)
                 ├── Supabase (HTTPS) ──┼─ Auth (JWT; papel em app_metadata)
 Mobile (Expo)  ─┘                      ├─ Storage (buckets privados, URLs assinadas)
                                        └─ Edge Function send-push (opcional)
```

- **Fonte da verdade das regras = banco.** Toda operação sensível (salvar/finalizar avaliação, pedir e revisar correção, atribuir missão, eliminar integrante, trocar senha) é uma função `SECURITY DEFINER` que verifica o papel (`private.require_leader()` / `is_leader()`), e as tabelas são protegidas por RLS. Esconder botões na interface é só conveniência: um integrante que chame a API diretamente recebe erro (coberto pelos testes de integração).
- **Web**: server components leem com a sessão do usuário (cookie, `@supabase/ssr`); escritas passam por *server actions* validadas com zod (`@alphas/validation`). A service_role só é usada em `apps/web/lib/supabase/admin.ts` (marcado `server-only`) para criar/remover contas no Auth.
- **Mobile**: usa a mesma API com a chave anon e a sessão do usuário (SecureStore). As mesmas funções RPC e regras RLS valem.
- **Fuso horário**: todo cálculo de “domingo da semana”, “hoje” e lembretes usa `America/Sao_Paulo` (`public.sp_today()` no banco, `@alphas/shared/dates` no app).
- **Identificadores**: todas as chaves primárias são UUID.

## Papéis

| Papel | Onde fica | O que pode |
|---|---|---|
| `leader` | `auth.users.app_metadata.role` (sincronizado em `profiles.role` por gatilho) | Administração completa: integrantes, avaliações, agenda, missões, mural, conquistas, relatórios, configurações, auditoria |
| `member` | idem, com `profiles.member_id` ligado ao cadastro | Ver os **próprios** dados: avaliações finalizadas, conquistas, missões atribuídas, presenças, notificações; agenda, mural e ranking da unidade |

O `app_metadata` só pode ser alterado com a service_role, então o usuário não consegue promover a si mesmo. Contas desativadas (`profiles.active = false`) perdem acesso em `is_active_user()`.

**Login sem e-mail**: integrantes entram com nome de usuário, convertido internamente para `usuario@alphas.local` (`NEXT_PUBLIC_LOGIN_DOMAIN`). Esse domínio não recebe e-mail; a redefinição de senha é feita pelo líder.

## Modelo de dados (schema `public`)

| Tabela | Conteúdo |
|---|---|
| `unit_settings` | Nome da unidade, lema, configurações gerais, `push_enabled` (sem botão na interface; veja notificacoes-push.md) |
| `profiles` | Conta de acesso (1:1 com `auth.users`): nome, papel, ativo, `must_change_password`, `member_id` |
| `members` | Cadastro do integrante visível à unidade (nome, apelido, foto, função, ativo) |
| `members_private` | **Dados pessoais sensíveis**: nascimento, telefone, endereço, responsáveis, observações de saúde. Somente líderes |
| `evaluation_categories` | As 8 categorias da avaliação (nome, descrição, ordem, ativa) |
| `score_levels` | Rótulos dos níveis 0/20/40 |
| `evaluations` | Uma por integrante por domingo; `draft` ou `finalized`; `total_score` (máx. 320) e versão |
| `evaluation_items` / `evaluation_comments` | Nota e comentário obrigatório por categoria |
| `evaluation_corrections` | Pedidos de correção (motivo, valores anteriores e novos, revisor) |
| `events`, `event_categories`, `event_attendance` | Agenda e presença |
| `missions`, `mission_assignments` | Missões (individuais ou coletivas) e cumprimento |
| `announcements` | Mural |
| `achievements`, `member_achievements` | Catálogo de conquistas (automáticas por regra ou manuais) e concessões |
| `notifications`, `push_tokens` | Notificações internas e tokens de push dos aparelhos |
| `audit_logs` | Auditoria: quem, quando, o quê, valores antigos/novos, motivo |

### Regras de integridade importantes

- **Avaliação finalizada é imutável.** Um gatilho bloqueia `UPDATE/DELETE` direto em avaliações finalizadas e seus itens, inclusive pela service_role. A única alteração possível é a correção auditada (`request_evaluation_correction` / `review_evaluation_correction`), que exige motivo, incrementa a versão e grava os valores anteriores. O bloqueio é liberado só dentro dessas funções, por uma flag de transação (`alphas.allow_correction`).
- **Finalizar exige as 8 categorias** com nota 0/20/40 e comentário de no mínimo `MIN_COMMENT_LENGTH` caracteres (validado no app e de novo em `save_evaluation`).
- **Conquistas automáticas** são concedidas por gatilho ao finalizar avaliações (ex.: nota máxima, sequências); não podem ser removidas manualmente.
- **Ranking** (`get_ranking`) devolve apenas nome de exibição, foto e pontuação: nunca telefone, endereço ou responsáveis.

## Matriz de permissões (RLS)

| Tabela | Líder | Integrante |
|---|---|---|
| `unit_settings`, `evaluation_categories`, `score_levels`, `event_categories` | ler e alterar | ler |
| `profiles` | ler e alterar | ler o próprio |
| `members` | ler, criar, alterar | ler o próprio |
| `members_private` | tudo | **nada** |
| `evaluations` e itens/comentários | ler (escrita só via RPC) | ler as **próprias finalizadas** |
| `evaluation_corrections` | ler (escrita via RPC) | pedido via RPC |
| `events` | ler, criar, alterar | ler |
| `event_attendance` | tudo | ler a própria |
| `missions` | ler, criar, alterar | ler as atribuídas a ele |
| `mission_assignments` | ler, remover pendentes (status via RPC) | ler as próprias |
| `announcements` | tudo | ler |
| `achievements` | ler, criar, alterar | ler |
| `member_achievements` | ler; conceder/revogar manuais | ler as próprias |
| `notifications` | as próprias | as próprias (ler, marcar como lida, excluir) |
| `push_tokens` | os próprios | os próprios |
| `audit_logs` | ler | nada |
| Storage (`member-photos`, `announcement-images`, `achievement-images`) | ler e gravar | ler |

A migration de políticas habilita RLS em todas as tabelas do schema `public` e revoga todo acesso do papel `anon`. Os buckets são privados; as imagens são servidas por URL assinada.

## Funções principais (RPC)

`save_evaluation`, `delete_evaluation_draft`, `request_evaluation_correction`, `review_evaluation_correction`, `get_ranking`, `get_unit_weekly_summary`, `get_unit_category_averages`, `assign_mission`, `set_mission_assignment_status`, `generate_event_reminders`, `export_member_data`, `erase_member`, `change_own_password`, `current_member_id`, `is_leader`, `is_active_user`, `sp_today`.

## Relatórios

`apps/web/lib/reports.ts` monta os 8 relatórios no servidor, com a sessão do líder (sujeitos à RLS): avaliação semanal, avaliação mensal, histórico individual, ranking, evolução da unidade, desempenho por categoria, participação nas atividades e histórico de conquistas. A exportação é feita no navegador: PDF (jsPDF + autotable, com logotipo e cabeçalho ALPHAS), Excel (exceljs) e impressão (CSS `@media print`).
