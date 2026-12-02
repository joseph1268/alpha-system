/**
 * @alphas/types — tipos do banco (gerados pelo Supabase CLI) e tipos de domínio.
 * Regenerar com: `pnpm db:types`
 */
export type { Database, Json, Tables, TablesInsert, TablesUpdate, Enums } from './database';
import type { Database, Tables, Enums } from './database';

export type Member = Tables<'members'>;
export type MemberPrivate = Tables<'members_private'>;
export type Profile = Tables<'profiles'>;
export type EvaluationCategory = Tables<'evaluation_categories'>;
export type ScoreLevel = Tables<'score_levels'>;
export type Evaluation = Tables<'evaluations'>;
export type EvaluationItem = Tables<'evaluation_items'>;
export type EvaluationComment = Tables<'evaluation_comments'>;
export type EvaluationCorrection = Tables<'evaluation_corrections'>;
export type EventCategory = Tables<'event_categories'>;
export type AgendaEvent = Tables<'events'>;
export type EventAttendance = Tables<'event_attendance'>;
export type Mission = Tables<'missions'>;
export type MissionAssignment = Tables<'mission_assignments'>;
export type Announcement = Tables<'announcements'>;
export type Achievement = Tables<'achievements'>;
export type MemberAchievement = Tables<'member_achievements'>;
export type AppNotification = Tables<'notifications'>;
export type AuditLog = Tables<'audit_logs'>;
export type UnitSettings = Tables<'unit_settings'>;

export type UserRole = Enums<'user_role'>;
export type MemberStatus = Enums<'member_status'>;
export type EvaluationStatus = Enums<'evaluation_status'>;
export type EventStatus = Enums<'event_status'>;
export type MissionType = Enums<'mission_type'>;
export type MissionStatus = Enums<'mission_status'>;
export type AssignmentStatus = Enums<'assignment_status'>;
export type AnnouncementCategory = Enums<'announcement_category'>;
export type AchievementRule = Enums<'achievement_rule'>;
export type RankingVisibility = Enums<'ranking_visibility'>;
export type CorrectionStatus = Enums<'correction_status'>;

/** Pontuações permitidas por categoria. */
export type Score = 0 | 20 | 40;

/** Linha do ranking (campos anuláveis corrigidos em relação ao tipo gerado). */
export interface RankingRow {
  position: number;
  member_id: string;
  full_name: string;
  photo_path: string | null;
  current_class: string;
  total_points: number;
  evaluations_count: number;
  average: number;
  percent: number;
  previous_average: number | null;
  evolution: number | null;
  is_self: boolean;
}

export interface WeeklySummaryRow {
  sunday_date: string;
  evaluated_count: number;
  average_score: number;
  total_points: number;
}

export interface CategoryAverageRow {
  category_id: string;
  category_key: string;
  category_name: string;
  position: number;
  average_score: number | null;
  items_count: number;
}

/** Item de avaliação como trafega entre UI e função save_evaluation. */
export interface EvaluationItemInput {
  category_id: string;
  score: Score | null;
  comment: string | null;
}

/** Avaliação com itens e comentários (formato de leitura). */
export interface EvaluationWithItems extends Evaluation {
  items: Array<{
    id: string;
    category_id: string;
    score: number | null;
    comment: string | null;
  }>;
}

export type SupabaseDatabase = Database;
