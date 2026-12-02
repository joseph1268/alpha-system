-- =============================================================================
-- ALPHAS SYSTEM — Dados de referência (configuração, NÃO são dados fictícios)
-- Categorias oficiais, descrições de notas, categorias de eventos e catálogo
-- inicial de conquistas. Nenhum integrante, avaliação ou evento é criado aqui.
-- =============================================================================

insert into public.unit_settings (id) values (1) on conflict (id) do nothing;

insert into public.evaluation_categories (key, name, description, position) values
  ('pontualidade',       'Pontualidade',       'Chegada no horário combinado para a reunião.', 1),
  ('uniforme',           'Uniforme',           'Uso correto e completo do uniforme.', 2),
  ('espirito_equipe',    'Espírito de equipe', 'Colaboração, união e ajuda aos companheiros.', 3),
  ('devocao_pessoal',    'Devoção pessoal',    'Realização da devoção pessoal durante a semana.', 4),
  ('ano_biblico',        'Ano bíblico',        'Acompanhamento da leitura do Ano Bíblico.', 5),
  ('classe_regular',     'Classe regular',     'Participação e progresso na classe regular.', 6),
  ('disciplina',         'Disciplina',         'Comportamento, respeito e atenção às orientações.', 7),
  ('mensalidade',        'Mensalidade',        'Mensalidade do clube em dia.', 8)
on conflict (key) do nothing;

insert into public.score_levels (points, label, description) values
  (0,  'Não cumpriu',            'O requisito não foi cumprido nesta semana.'),
  (20, 'Cumpriu parcialmente',   'O requisito foi cumprido em parte.'),
  (40, 'Cumpriu totalmente',     'O requisito foi cumprido integralmente.')
on conflict (points) do nothing;

insert into public.event_categories (key, name, color, position) values
  ('reuniao_unidade',     'Reunião da unidade',    '#2475B8', 1),
  ('reuniao_clube',       'Reunião do clube',      '#60A5FA', 2),
  ('especialidades',      'Especialidades',        '#14B8A6', 3),
  ('classes',             'Classes',               '#22C55E', 4),
  ('acampamentos',        'Acampamentos',          '#84CC16', 5),
  ('atividades_espirituais','Atividades espirituais','#A78BFA', 6),
  ('acoes_comunitarias',  'Ações comunitárias',    '#F59E0B', 7),
  ('competicoes',         'Competições',           '#EF4444', 8),
  ('eventos_especiais',   'Eventos especiais',     '#EC4899', 9),
  ('outros',              'Outros',                '#94A3B8', 10)
on conflict (key) do nothing;

insert into public.achievements (key, name, description, criteria, icon, color, rule, rule_params) values
  ('lobo_pontual', 'Lobo Pontual',
   'Pontualidade exemplar: sempre presente na hora certa.',
   '4 avaliações finalizadas consecutivas com 40 pontos em Pontualidade.',
   'clock', '#60A5FA', 'category_streak', '{"category_key":"pontualidade","streak":4}'),
  ('espirito_equipe', 'Espírito de Equipe',
   'Colabora com a alcateia e fortalece a união da unidade.',
   '4 avaliações finalizadas consecutivas com 40 pontos em Espírito de equipe.',
   'users', '#22C55E', 'category_streak', '{"category_key":"espirito_equipe","streak":4}'),
  ('compromisso_total', 'Compromisso Total',
   'Cumpriu todos os requisitos da semana.',
   'Semana com pontuação máxima: 320 de 320 pontos.',
   'shield-check', '#F59E0B', 'perfect_week', '{}'),
  ('destaque_semana', 'Destaque da Semana',
   'Maior pontuação da unidade no domingo.',
   'Maior pontuação entre as avaliações finalizadas do domingo (empates também recebem).',
   'star', '#FACC15', 'weekly_top', '{}'),
  ('evolucao_constante', 'Evolução Constante',
   'Melhora contínua semana após semana.',
   '3 aumentos consecutivos de pontuação entre avaliações finalizadas.',
   'trending-up', '#14B8A6', 'improvement_streak', '{"streak":3}'),
  ('companheiro_exemplar', 'Companheiro Exemplar',
   'Reconhecimento dos líderes por atitude exemplar com os companheiros.',
   'Concedida manualmente pelos líderes.',
   'heart-handshake', '#EC4899', 'manual', '{}'),
  ('dedicacao_espiritual', 'Dedicação Espiritual',
   'Constância na devoção pessoal.',
   '4 avaliações finalizadas consecutivas com 40 pontos em Devoção pessoal.',
   'book-open', '#A78BFA', 'category_streak', '{"category_key":"devocao_pessoal","streak":4}'),
  ('disciplina_alphas', 'Disciplina Alphas',
   'Postura, respeito e disciplina dignos de um Alpha.',
   '4 avaliações finalizadas consecutivas com 40 pontos em Disciplina.',
   'medal', '#2475B8', 'category_streak', '{"category_key":"disciplina","streak":4}')
on conflict (key) do nothing;
