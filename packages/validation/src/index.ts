/**
 * @alphas/validation — esquemas zod compartilhados (web, mobile e servidor).
 * Os mesmos limites são aplicados no banco por constraints/funções.
 */
import { z } from 'zod';
import {
  ALLOWED_IMAGE_TYPES,
  MAX_COMMENT_LENGTH,
  MAX_IMAGE_BYTES,
  MEMBER_CLASSES,
  MIN_COMMENT_LENGTH,
  USERNAME_RE,
  isISODate,
  isSunday,
  passwordIssues,
  todayInSaoPaulo,
} from '@alphas/shared';

const isoDate = (label: string) =>
  z.string({ error: `${label} é obrigatória.` }).refine(isISODate, `${label} inválida.`);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo de ${max} caracteres.`)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional();

const phone = z
  .string()
  .trim()
  .max(30)
  .refine((v) => v === '' || /^[\d\s()+-]{8,30}$/.test(v), 'Telefone inválido.')
  .transform((v) => (v === '' ? null : v))
  .nullable()
  .optional();

const timeHHMM = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Horário inválido (HH:MM).');

// ---------------------------------------------------------------------------
// Autenticação
// ---------------------------------------------------------------------------
export const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'Informe seu usuário ou e-mail.'),
  password: z.string().min(1, 'Informe sua senha.'),
});

export const passwordSchema = z.string().superRefine((value, ctx) => {
  const issues = passwordIssues(value);
  if (issues.length) ctx.addIssue({ code: 'custom', message: `A senha deve ${issues.join(', ')}.` });
});

export const changePasswordSchema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: 'As senhas não conferem.', path: ['confirm'] });

export const forgotPasswordSchema = z.object({
  email: z.email('Informe um e-mail válido.'),
});

export const createAccountSchema = z
  .object({
    role: z.enum(['leader', 'member']),
    full_name: z.string().trim().min(3, 'Informe o nome.').max(120),
    username: z
      .string()
      .trim()
      .toLowerCase()
      .regex(USERNAME_RE, 'Usuário: 3 a 40 caracteres (letras minúsculas, números, ponto, hífen).')
      .optional()
      .or(z.literal('').transform(() => undefined)),
    email: z.email('E-mail inválido.').optional().or(z.literal('').transform(() => undefined)),
    member_id: z.uuid().optional().or(z.literal('').transform(() => undefined)),
  })
  .superRefine((v, ctx) => {
    if (!v.username && !v.email) {
      ctx.addIssue({ code: 'custom', path: ['username'], message: 'Informe um usuário ou e-mail.' });
    }
    if (v.role === 'member' && !v.member_id) {
      ctx.addIssue({ code: 'custom', path: ['member_id'], message: 'Selecione o integrante vinculado.' });
    }
    if (v.role === 'leader' && !v.email) {
      ctx.addIssue({ code: 'custom', path: ['email'], message: 'Líderes devem ter e-mail (recuperação de senha).' });
    }
  });

// ---------------------------------------------------------------------------
// Integrantes
// ---------------------------------------------------------------------------
export const memberSchema = z
  .object({
    full_name: z.string().trim().min(3, 'Informe o nome completo.').max(120, 'Nome muito longo.'),
    birth_date: isoDate('Data de nascimento'),
    entry_date: isoDate('Data de entrada'),
    current_class: z.enum(MEMBER_CLASSES, { error: 'Selecione a classe.' }),
    status: z.enum(['active', 'inactive']).default('active'),
    phone,
    guardian_name: optionalText(120),
    guardian_phone: phone,
    address: optionalText(300),
    additional_info: optionalText(2000),
  })
  .superRefine((v, ctx) => {
    const today = todayInSaoPaulo();
    if (isISODate(v.birth_date) && v.birth_date > today) {
      ctx.addIssue({ code: 'custom', path: ['birth_date'], message: 'Data de nascimento no futuro.' });
    }
    if (isISODate(v.entry_date) && v.entry_date > today) {
      ctx.addIssue({ code: 'custom', path: ['entry_date'], message: 'Data de entrada no futuro.' });
    }
    if (isISODate(v.birth_date) && isISODate(v.entry_date) && v.entry_date < v.birth_date) {
      ctx.addIssue({ code: 'custom', path: ['entry_date'], message: 'Entrada anterior ao nascimento.' });
    }
  });
export type MemberFormValues = z.input<typeof memberSchema>;
export type MemberData = z.output<typeof memberSchema>;

export const imageFileSchema = z
  .custom<{ size: number; type: string }>((f) => !!f && typeof f === 'object' && 'size' in f && 'type' in f, 'Arquivo inválido.')
  .refine((f) => f.size <= MAX_IMAGE_BYTES, 'Imagem maior que 5 MB.')
  .refine((f) => (ALLOWED_IMAGE_TYPES as readonly string[]).includes(f.type), 'Use JPG, PNG ou WEBP.');

// ---------------------------------------------------------------------------
// Avaliações
// ---------------------------------------------------------------------------
export const scoreSchema = z.union([z.literal(0), z.literal(20), z.literal(40)]);

export const evaluationItemSchema = z.object({
  category_id: z.uuid(),
  score: scoreSchema.nullable(),
  comment: z
    .string()
    .trim()
    .max(MAX_COMMENT_LENGTH, `Comentário com no máximo ${MAX_COMMENT_LENGTH} caracteres.`)
    .nullable()
    .transform((v) => (v === '' ? null : v)),
});

export const evaluationDraftSchema = z.object({
  member_id: z.uuid(),
  sunday_date: z.string().refine(isSunday, 'Selecione um domingo.'),
  items: z.array(evaluationItemSchema).max(8),
});

export const evaluationFinalSchema = evaluationDraftSchema.extend({
  items: z
    .array(
      evaluationItemSchema.extend({
        score: scoreSchema,
        comment: z
          .string({ error: 'Comentário obrigatório.' })
          .trim()
          .min(MIN_COMMENT_LENGTH, `Comentário obrigatório (mín. ${MIN_COMMENT_LENGTH} caracteres).`)
          .max(MAX_COMMENT_LENGTH),
      }),
    )
    .length(8, 'Preencha as oito categorias.'),
});

export const correctionSchema = z.object({
  reason: z.string().trim().min(10, 'Explique o motivo da correção (mín. 10 caracteres).').max(1000),
});

// ---------------------------------------------------------------------------
// Agenda
// ---------------------------------------------------------------------------
export const eventSchema = z
  .object({
    title: z.string().trim().min(3, 'Informe o nome do evento.').max(120),
    description: z.string().trim().max(4000).default(''),
    event_date: isoDate('Data'),
    start_time: timeHHMM,
    end_time: timeHHMM,
    location: z.string().trim().min(2, 'Informe o local.').max(200),
    category_id: z.uuid('Selecione a categoria.'),
    responsible: z.string().trim().min(2, 'Informe o responsável.').max(120),
    objective: z.string().trim().max(2000).default(''),
    materials: z.string().trim().max(2000).default(''),
    notes: z.string().trim().max(2000).default(''),
  })
  .refine((v) => v.end_time > v.start_time, {
    message: 'O término deve ser após o início.',
    path: ['end_time'],
  });
export type EventFormValues = z.input<typeof eventSchema>;

export const cancelEventSchema = z.object({
  reason: z.string().trim().min(5, 'Informe o motivo do cancelamento.').max(500),
});

// ---------------------------------------------------------------------------
// Missões
// ---------------------------------------------------------------------------
export const missionSchema = z
  .object({
    title: z.string().trim().min(3, 'Informe o nome da missão.').max(120),
    description: z.string().trim().min(3, 'Descreva a missão.').max(4000),
    start_date: isoDate('Data de início'),
    due_date: isoDate('Prazo final'),
    responsible: z.string().trim().min(2, 'Informe o responsável.').max(120),
    mission_type: z.enum(['individual', 'collective']),
    completion_criteria: z.string().trim().min(3, 'Informe o critério de conclusão.').max(1000),
    achievement_id: z.uuid().nullable().optional().or(z.literal('').transform(() => null)),
    member_ids: z.array(z.uuid()).default([]),
  })
  .superRefine((v, ctx) => {
    if (v.due_date < v.start_date) {
      ctx.addIssue({ code: 'custom', path: ['due_date'], message: 'O prazo deve ser após o início.' });
    }
    if (v.mission_type === 'individual' && v.member_ids.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['member_ids'], message: 'Selecione ao menos um integrante.' });
    }
  });

// ---------------------------------------------------------------------------
// Mural
// ---------------------------------------------------------------------------
export const announcementSchema = z.object({
  title: z.string().trim().min(3, 'Informe o título.').max(140),
  body: z.string().trim().min(3, 'Escreva o texto.').max(6000),
  category: z.enum(['aviso', 'comunicado', 'foto', 'reuniao', 'lembrete', 'motivacional', 'atividade']),
  pinned: z.boolean().default(false),
});

// ---------------------------------------------------------------------------
// Conquistas
// ---------------------------------------------------------------------------
export const achievementSchema = z.object({
  key: z
    .string()
    .trim()
    .regex(/^[a-z0-9_]{3,40}$/, 'Identificador: letras minúsculas, números e _ (3 a 40).'),
  name: z.string().trim().min(3, 'Informe o nome.').max(60),
  description: z.string().trim().min(3, 'Informe a descrição.').max(500),
  criteria: z.string().trim().min(3, 'Informe o critério.').max(500),
  icon: z.string().trim().min(2).max(40).default('award'),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Cor inválida.').default('#60A5FA'),
  rule: z.enum(['manual', 'perfect_week', 'category_streak', 'weekly_top', 'improvement_streak', 'mission_completion']),
  rule_category_key: z.string().optional(),
  rule_streak: z.coerce.number().int().min(1).max(52).optional(),
  active: z.boolean().default(true),
});

export const grantAchievementSchema = z.object({
  member_id: z.uuid('Selecione o integrante.'),
  achievement_id: z.uuid('Selecione a conquista.'),
  note: optionalText(500),
});

// ---------------------------------------------------------------------------
// Configurações
// ---------------------------------------------------------------------------
export const settingsSchema = z.object({
  member_ranking_visibility: z.enum(['full', 'podium', 'self']),
  correction_requires_second_leader: z.boolean(),
});

export const scoreLevelSchema = z.object({
  points: z.union([z.literal(0), z.literal(20), z.literal(40)]),
  label: z.string().trim().min(2).max(60),
  description: z.string().trim().max(300),
});

export const categoryEditSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(300),
});

export const eraseMemberSchema = z.object({
  reason: z.string().trim().min(10, 'Informe o motivo/base legal (mín. 10 caracteres).').max(1000),
  confirmation: z.literal('EXCLUIR', { error: 'Digite EXCLUIR para confirmar.' }),
});

/** Converte erros do zod em { campo: mensagem }. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || '_form';
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export { z };
