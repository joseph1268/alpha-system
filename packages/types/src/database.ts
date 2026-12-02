
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "achievements": {
                  Row: {
                    "active": boolean,"color": string,"created_at": string,"criteria": string,"description": string,"icon": string,"id": string,"image_path": string | null,"key": string,"name": string,"rule": Database["public"]['Enums']["achievement_rule"],"rule_params": NonNullable<Json>,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"color"?: string,"created_at"?: string,"criteria": string,"description": string,"icon"?: string,"id"?: string,"image_path"?: string | null,"key": string,"name": string,"rule"?: Database["public"]['Enums']["achievement_rule"],"rule_params"?: NonNullable<Json>,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"color"?: string,"created_at"?: string,"criteria"?: string,"description"?: string,"icon"?: string,"id"?: string,"image_path"?: string | null,"key"?: string,"name"?: string,"rule"?: Database["public"]['Enums']["achievement_rule"],"rule_params"?: NonNullable<Json>,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"announcements": {
                  Row: {
                    "author_id": string | null,"author_name": string,"body": string,"category": Database["public"]['Enums']["announcement_category"],"created_at": string,"id": string,"image_path": string | null,"pinned": boolean,"published_at": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"author_name": string,"body": string,"category"?: Database["public"]['Enums']["announcement_category"],"created_at"?: string,"id"?: string,"image_path"?: string | null,"pinned"?: boolean,"published_at"?: string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "author_id"?: string | null,"author_name"?: string,"body"?: string,"category"?: Database["public"]['Enums']["announcement_category"],"created_at"?: string,"id"?: string,"image_path"?: string | null,"pinned"?: boolean,"published_at"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"id": string,"new_data": Json | null,"old_data": Json | null,"reason": string | null,"record_id": string | null,"table_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"id"?: string,"new_data"?: Json | null,"old_data"?: Json | null,"reason"?: string | null,"record_id"?: string | null,"table_name": string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"id"?: string,"new_data"?: Json | null,"old_data"?: Json | null,"reason"?: string | null,"record_id"?: string | null,"table_name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"evaluation_categories": {
                  Row: {
                    "active": boolean,"description": string,"id": string,"key": string,"name": string,"position": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"description"?: string,"id"?: string,"key": string,"name": string,"position": number,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"description"?: string,"id"?: string,"key"?: string,"name"?: string,"position"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"evaluation_comments": {
                  Row: {
                    "author_id": string | null,"comment": string,"created_at": string,"evaluation_item_id": string,"id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"comment": string,"created_at"?: string,"evaluation_item_id": string,"id"?: string,"updated_at"?: string
                  }
                  Update: {
                    "author_id"?: string | null,"comment"?: string,"created_at"?: string,"evaluation_item_id"?: string,"id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "evaluation_comments_evaluation_item_id_fkey"
      columns: ["evaluation_item_id"]
isOneToOne: true
      referencedRelation: "evaluation_items"
      referencedColumns: ["id"]
    }
                  ]
                },"evaluation_corrections": {
                  Row: {
                    "created_at": string,"evaluation_id": string,"id": string,"previous_items": Json | null,"proposed_items": NonNullable<Json>,"reason": string,"requested_by": string | null,"review_note": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"status": Database["public"]['Enums']["correction_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"evaluation_id": string,"id"?: string,"previous_items"?: Json | null,"proposed_items": NonNullable<Json>,"reason": string,"requested_by"?: string | null,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: Database["public"]['Enums']["correction_status"]
                  }
                  Update: {
                    "created_at"?: string,"evaluation_id"?: string,"id"?: string,"previous_items"?: Json | null,"proposed_items"?: NonNullable<Json>,"reason"?: string,"requested_by"?: string | null,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: Database["public"]['Enums']["correction_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "evaluation_corrections_evaluation_id_fkey"
      columns: ["evaluation_id"]
isOneToOne: false
      referencedRelation: "evaluations"
      referencedColumns: ["id"]
    }
                  ]
                },"evaluation_items": {
                  Row: {
                    "category_id": string,"evaluation_id": string,"id": string,"score": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"evaluation_id": string,"id"?: string,"score"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "category_id"?: string,"evaluation_id"?: string,"id"?: string,"score"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "evaluation_items_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "evaluation_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "evaluation_items_evaluation_id_fkey"
      columns: ["evaluation_id"]
isOneToOne: false
      referencedRelation: "evaluations"
      referencedColumns: ["id"]
    }
                  ]
                },"evaluations": {
                  Row: {
                    "created_at": string,"evaluator_id": string | null,"finalized_at": string | null,"finalized_by": string | null,"id": string,"member_id": string,"status": Database["public"]['Enums']["evaluation_status"],"sunday_date": string,"total_score": number,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"evaluator_id"?: string | null,"finalized_at"?: string | null,"finalized_by"?: string | null,"id"?: string,"member_id": string,"status"?: Database["public"]['Enums']["evaluation_status"],"sunday_date": string,"total_score"?: number,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "created_at"?: string,"evaluator_id"?: string | null,"finalized_at"?: string | null,"finalized_by"?: string | null,"id"?: string,"member_id"?: string,"status"?: Database["public"]['Enums']["evaluation_status"],"sunday_date"?: string,"total_score"?: number,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "evaluations_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"event_attendance": {
                  Row: {
                    "event_id": string,"member_id": string,"note": string | null,"present": boolean,"recorded_at": string,"recorded_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "event_id": string,"member_id": string,"note"?: string | null,"present": boolean,"recorded_at"?: string,"recorded_by"?: string | null
                  }
                  Update: {
                    "event_id"?: string,"member_id"?: string,"note"?: string | null,"present"?: boolean,"recorded_at"?: string,"recorded_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_attendance_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_attendance_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"event_categories": {
                  Row: {
                    "color": string,"id": string,"key": string,"name": string,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "color"?: string,"id"?: string,"key": string,"name": string,"position"?: number
                  }
                  Update: {
                    "color"?: string,"id"?: string,"key"?: string,"name"?: string,"position"?: number
                  }
                  Relationships: [
                    
                  ]
                },"events": {
                  Row: {
                    "cancel_reason": string | null,"category_id": string,"created_at": string,"created_by": string | null,"description": string,"end_time": string,"ends_at": string,"event_date": string,"id": string,"location": string,"materials": string,"notes": string,"objective": string,"reminder_sent_at": string | null,"responsible": string,"start_time": string,"starts_at": string,"status": Database["public"]['Enums']["event_status"],"title": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cancel_reason"?: string | null,"category_id": string,"created_at"?: string,"created_by"?: string | null,"description"?: string,"end_time": string,"ends_at": string,"event_date": string,"id"?: string,"location": string,"materials"?: string,"notes"?: string,"objective"?: string,"reminder_sent_at"?: string | null,"responsible": string,"start_time": string,"starts_at": string,"status"?: Database["public"]['Enums']["event_status"],"title": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "cancel_reason"?: string | null,"category_id"?: string,"created_at"?: string,"created_by"?: string | null,"description"?: string,"end_time"?: string,"ends_at"?: string,"event_date"?: string,"id"?: string,"location"?: string,"materials"?: string,"notes"?: string,"objective"?: string,"reminder_sent_at"?: string | null,"responsible"?: string,"start_time"?: string,"starts_at"?: string,"status"?: Database["public"]['Enums']["event_status"],"title"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "events_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "event_categories"
      referencedColumns: ["id"]
    }
                  ]
                },"member_achievements": {
                  Row: {
                    "achievement_id": string,"awarded_at": string,"awarded_by": string | null,"id": string,"is_automatic": boolean,"member_id": string,"note": string | null,"reference_date": string | null,"reference_key": string
                  }
                  ComputedFields: never
                  Insert: {
                    "achievement_id": string,"awarded_at"?: string,"awarded_by"?: string | null,"id"?: string,"is_automatic"?: boolean,"member_id": string,"note"?: string | null,"reference_date"?: string | null,"reference_key"?: string
                  }
                  Update: {
                    "achievement_id"?: string,"awarded_at"?: string,"awarded_by"?: string | null,"id"?: string,"is_automatic"?: boolean,"member_id"?: string,"note"?: string | null,"reference_date"?: string | null,"reference_key"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "member_achievements_achievement_id_fkey"
      columns: ["achievement_id"]
isOneToOne: false
      referencedRelation: "achievements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "member_achievements_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"members": {
                  Row: {
                    "birth_date": string,"created_at": string,"created_by": string | null,"current_class": string,"entry_date": string,"full_name": string,"id": string,"inactivated_at": string | null,"photo_path": string | null,"status": Database["public"]['Enums']["member_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "birth_date": string,"created_at"?: string,"created_by"?: string | null,"current_class": string,"entry_date": string,"full_name": string,"id"?: string,"inactivated_at"?: string | null,"photo_path"?: string | null,"status"?: Database["public"]['Enums']["member_status"],"updated_at"?: string
                  }
                  Update: {
                    "birth_date"?: string,"created_at"?: string,"created_by"?: string | null,"current_class"?: string,"entry_date"?: string,"full_name"?: string,"id"?: string,"inactivated_at"?: string | null,"photo_path"?: string | null,"status"?: Database["public"]['Enums']["member_status"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"members_private": {
                  Row: {
                    "additional_info": string | null,"address": string | null,"guardian_name": string | null,"guardian_phone": string | null,"member_id": string,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "additional_info"?: string | null,"address"?: string | null,"guardian_name"?: string | null,"guardian_phone"?: string | null,"member_id": string,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "additional_info"?: string | null,"address"?: string | null,"guardian_name"?: string | null,"guardian_phone"?: string | null,"member_id"?: string,"phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "members_private_member_id_fkey"
      columns: ["member_id"]
isOneToOne: true
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"mission_assignments": {
                  Row: {
                    "created_at": string,"id": string,"member_id": string,"mission_id": string,"note": string | null,"status": Database["public"]['Enums']["assignment_status"],"verified_at": string | null,"verified_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"member_id": string,"mission_id": string,"note"?: string | null,"status"?: Database["public"]['Enums']["assignment_status"],"verified_at"?: string | null,"verified_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"member_id"?: string,"mission_id"?: string,"note"?: string | null,"status"?: Database["public"]['Enums']["assignment_status"],"verified_at"?: string | null,"verified_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "mission_assignments_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "mission_assignments_mission_id_fkey"
      columns: ["mission_id"]
isOneToOne: false
      referencedRelation: "missions"
      referencedColumns: ["id"]
    }
                  ]
                },"missions": {
                  Row: {
                    "achievement_id": string | null,"completion_criteria": string,"created_at": string,"created_by": string | null,"description": string,"due_date": string,"id": string,"mission_type": Database["public"]['Enums']["mission_type"],"responsible": string,"start_date": string,"status": Database["public"]['Enums']["mission_status"],"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "achievement_id"?: string | null,"completion_criteria": string,"created_at"?: string,"created_by"?: string | null,"description": string,"due_date": string,"id"?: string,"mission_type": Database["public"]['Enums']["mission_type"],"responsible": string,"start_date": string,"status"?: Database["public"]['Enums']["mission_status"],"title": string,"updated_at"?: string
                  }
                  Update: {
                    "achievement_id"?: string | null,"completion_criteria"?: string,"created_at"?: string,"created_by"?: string | null,"description"?: string,"due_date"?: string,"id"?: string,"mission_type"?: Database["public"]['Enums']["mission_type"],"responsible"?: string,"start_date"?: string,"status"?: Database["public"]['Enums']["mission_status"],"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "missions_achievement_id_fkey"
      columns: ["achievement_id"]
isOneToOne: false
      referencedRelation: "achievements"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "body": string,"created_at": string,"id": string,"link": string | null,"push_error": string | null,"push_status": Database["public"]['Enums']["push_status"],"read_at": string | null,"recipient_id": string,"title": string,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"created_at"?: string,"id"?: string,"link"?: string | null,"push_error"?: string | null,"push_status"?: Database["public"]['Enums']["push_status"],"read_at"?: string | null,"recipient_id": string,"title": string,"type": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"id"?: string,"link"?: string | null,"push_error"?: string | null,"push_status"?: Database["public"]['Enums']["push_status"],"read_at"?: string | null,"recipient_id"?: string,"title"?: string,"type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_recipient_id_fkey"
      columns: ["recipient_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "active": boolean,"created_at": string,"full_name": string,"id": string,"member_id": string | null,"must_change_password": boolean,"role": Database["public"]['Enums']["user_role"],"updated_at": string,"username": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"full_name": string,"id": string,"member_id"?: string | null,"must_change_password"?: boolean,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string,"username"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"full_name"?: string,"id"?: string,"member_id"?: string | null,"must_change_password"?: boolean,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string,"username"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_member_id_fkey"
      columns: ["member_id"]
isOneToOne: true
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"push_tokens": {
                  Row: {
                    "created_at": string,"id": string,"last_seen_at": string,"platform": string,"profile_id": string,"token": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"last_seen_at"?: string,"platform": string,"profile_id": string,"token": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"last_seen_at"?: string,"platform"?: string,"profile_id"?: string,"token"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_tokens_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"score_levels": {
                  Row: {
                    "description": string,"label": string,"points": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "description"?: string,"label": string,"points": number,"updated_at"?: string
                  }
                  Update: {
                    "description"?: string,"label"?: string,"points"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"unit_settings": {
                  Row: {
                    "club_name": string,"correction_requires_second_leader": boolean,"id": number,"member_ranking_visibility": Database["public"]['Enums']["ranking_visibility"],"motto": string,"push_enabled": boolean,"unit_name": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "club_name"?: string,"correction_requires_second_leader"?: boolean,"id"?: number,"member_ranking_visibility"?: Database["public"]['Enums']["ranking_visibility"],"motto"?: string,"push_enabled"?: boolean,"unit_name"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "club_name"?: string,"correction_requires_second_leader"?: boolean,"id"?: number,"member_ranking_visibility"?: Database["public"]['Enums']["ranking_visibility"],"motto"?: string,"push_enabled"?: boolean,"unit_name"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "assign_mission":
{ Args: { "p_member_ids"?: (string)[],"p_mission_id": string }; Returns: number
                           },
"change_own_password":
{ Args: { "p_new_password": string }; Returns: undefined
                           },
"current_member_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"delete_evaluation_draft":
{ Args: { "p_evaluation_id": string }; Returns: undefined
                           },
"erase_member":
{ Args: { "p_member_id": string,"p_reason": string }; Returns: Json
                           },
"export_member_data":
{ Args: { "p_member_id": string }; Returns: Json
                           },
"generate_event_reminders":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"get_ranking":
{ Args: { "p_end": string,"p_only_complete"?: boolean,"p_start": string }; Returns: {
              "average": number,"current_class": string,"evaluations_count": number,"evolution": number,"full_name": string,"is_self": boolean,"member_id": string,"percent": number,"photo_path": string,"position": number,"previous_average": number,"total_points": number
            }[]
                           },
"get_unit_category_averages":
{ Args: { "p_end": string,"p_start": string }; Returns: {
              "average_score": number,"category_id": string,"category_key": string,"category_name": string,"items_count": number,"position": number
            }[]
                           },
"get_unit_weekly_summary":
{ Args: { "p_end": string,"p_start": string }; Returns: {
              "average_score": number,"evaluated_count": number,"sunday_date": string,"total_points": number
            }[]
                           },
"is_active_user":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_leader":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"request_evaluation_correction":
{ Args: { "p_evaluation_id": string,"p_items": Json,"p_reason": string }; Returns: Json
                           },
"review_evaluation_correction":
{ Args: { "p_approve": boolean,"p_correction_id": string,"p_note"?: string }; Returns: undefined
                           },
"save_evaluation":
{ Args: { "p_finalize"?: boolean,"p_items": Json,"p_member_id": string,"p_sunday": string }; Returns: string
                           },
"set_mission_assignment_status":
{ Args: { "p_assignment_id": string,"p_note"?: string,"p_status": Database["public"]['Enums']["assignment_status"] }; Returns: undefined
                           },
"sp_today":
{ Args: Record<PropertyKey, never>; Returns: string
                           }
          }
          Enums: {
            "achievement_rule": "manual"|"perfect_week"|"category_streak"|"weekly_top"|"improvement_streak"|"mission_completion","announcement_category": "aviso"|"comunicado"|"foto"|"reuniao"|"lembrete"|"motivacional"|"atividade","assignment_status": "pending"|"completed"|"not_completed","correction_status": "pending"|"approved"|"rejected"|"cancelled","evaluation_status": "draft"|"finalized","event_status": "scheduled"|"completed"|"cancelled","member_status": "active"|"inactive","mission_status": "active"|"completed"|"cancelled","mission_type": "individual"|"collective","push_status": "not_configured"|"pending"|"sent"|"failed","ranking_visibility": "full"|"podium"|"self","user_role": "leader"|"member"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "achievement_rule": ["manual", "perfect_week", "category_streak", "weekly_top", "improvement_streak", "mission_completion"],"announcement_category": ["aviso", "comunicado", "foto", "reuniao", "lembrete", "motivacional", "atividade"],"assignment_status": ["pending", "completed", "not_completed"],"correction_status": ["pending", "approved", "rejected", "cancelled"],"evaluation_status": ["draft", "finalized"],"event_status": ["scheduled", "completed", "cancelled"],"member_status": ["active", "inactive"],"mission_status": ["active", "completed", "cancelled"],"mission_type": ["individual", "collective"],"push_status": ["not_configured", "pending", "sent", "failed"],"ranking_visibility": ["full", "podium", "self"],"user_role": ["leader", "member"]
          }
        }
} as const
