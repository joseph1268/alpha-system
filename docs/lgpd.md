# LGPD: tratamento de dados pessoais

O sistema trata dados de crianças e adolescentes, então aplica o princípio da
**necessidade**: cada tela mostra só o que precisa. Este documento descreve o
que o software faz. A base legal, os prazos de retenção e o texto final das
páginas de Privacidade e Termos **devem ser definidos e revisados pela
diretoria do clube**: os textos em `/privacidade` e `/termos` são modelos.

## Dados tratados

| Categoria | Onde | Quem vê |
|---|---|---|
| Identificação na unidade (nome, apelido, foto, função) | `members` | Líderes; o próprio integrante; nome/foto no ranking e no mural |
| Dados pessoais (nascimento, telefone, endereço, responsáveis, contatos e observações de saúde) | `members_private` | **Somente líderes** |
| Avaliações, presenças, missões, conquistas | tabelas próprias | Líderes; o próprio integrante (avaliações só depois de finalizadas) |
| Conta de acesso (nome de usuário/e-mail, papel) | `auth.users`, `profiles` | Líderes; o próprio |
| Tokens de push do aparelho | `push_tokens` | Somente o próprio (e a função de envio) |
| Registro de auditoria | `audit_logs` | Somente líderes |

Ranking, mural, agenda e telas da unidade **nunca** exibem telefone, endereço,
responsáveis ou dados de saúde. Isso é garantido pelo banco (RLS e
`get_ranking`), não só pela interface, e verificado nos testes de integração.

## Direitos do titular

Na página de cada integrante (**Integrantes › nome do integrante**), o líder pode:

- **Exportar os dados** (acesso e portabilidade): `export_member_data` gera um JSON com cadastro, dados privados, avaliações, conquistas, missões e presenças. A exportação fica registrada na auditoria.
- **Corrigir** dados cadastrais, pela edição normal (auditada). Avaliações finalizadas são corrigidas só pelo fluxo de correção com motivo.
- **Desativar** o integrante: mantém o histórico e bloqueia o acesso.
- **Eliminar definitivamente**: `erase_member` exige um motivo/base legal, também exige digitar “EXCLUIR” para confirmar, apaga cadastro, dados privados, avaliações, conquistas, missões e presenças, remove a conta de acesso e a foto, e anonimiza os registros de auditoria relacionados. Fica apenas o registro de que a eliminação ocorreu. A operação é irreversível.

## Segurança

- Senhas são geridas pelo Supabase Auth (bcrypt). Senhas temporárias obrigam a troca no primeiro acesso.
- Toda tabela tem RLS e os buckets de imagem são privados (URL assinada).
- A chave service_role nunca vai para o navegador nem para o app.
- Alterações relevantes (cadastros, avaliações, correções, papéis, exportações, eliminações) são registradas em `audit_logs`, com autor, data, valores anteriores e novos e motivo. Os valores dos dados privados (`members_private`) não são copiados para a auditoria; fica apenas o registro de que foram alterados.
- Imagens enviadas são limitadas em tamanho (5 MB; 2 MB para conquistas) e tipo (JPEG/PNG/WebP; SVG também para conquistas).

## Pendências para a diretoria

1. Definir a base legal (ex.: consentimento dos responsáveis) e coletar o termo assinado.
2. Revisar e aprovar os textos de `/privacidade` e `/termos`.
3. Definir prazo de retenção para ex-integrantes e aplicar a eliminação quando vencer.
4. Indicar um encarregado (contato para solicitações de titulares).
