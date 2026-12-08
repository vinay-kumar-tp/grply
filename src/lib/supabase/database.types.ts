
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {

  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "categories": {
                  Row: {
                    "icon": string,"label": string,"slug": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "icon": string,"label": string,"slug": string,"sort_order": number
                  }
                  Update: {
                    "icon"?: string,"label"?: string,"slug"?: string,"sort_order"?: number
                  }
                  Relationships: [

                  ]
                },"communities": {
                  Row: {
                    "allow_name_external": boolean,"city": string,"cover_url": string | null,"created_at": string,"created_by": string | null,"description": string | null,"discovery_policy": Database["public"]['Enums']["discovery_policy"],"id": string,"invite_code": string,"is_sample": boolean,"kind": string,"locality": string | null,"name": string,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "allow_name_external"?: boolean,"city"?: string,"cover_url"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"discovery_policy"?: Database["public"]['Enums']["discovery_policy"],"id"?: string,"invite_code"?: string,"is_sample"?: boolean,"kind"?: string,"locality"?: string | null,"name": string,"slug": string
                  }
                  Update: {
                    "allow_name_external"?: boolean,"city"?: string,"cover_url"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"discovery_policy"?: Database["public"]['Enums']["discovery_policy"],"id"?: string,"invite_code"?: string,"is_sample"?: boolean,"kind"?: string,"locality"?: string | null,"name"?: string,"slug"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "communities_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"connection_requests": {
                  Row: {
                    "context_community_id": string | null,"context_offering_id": string | null,"context_reply_id": string | null,"context_request_id": string | null,"created_at": string,"from_user": string,"id": string,"is_simulated": boolean,"note": string | null,"removed_at": string | null,"removed_by": string | null,"responded_at": string | null,"scope": string,"status": Database["public"]['Enums']["connection_status"],"to_user": string
                  }
                  ComputedFields: never
                  Insert: {
                    "context_community_id"?: string | null,"context_offering_id"?: string | null,"context_reply_id"?: string | null,"context_request_id"?: string | null,"created_at"?: string,"from_user": string,"id"?: string,"is_simulated"?: boolean,"note"?: string | null,"removed_at"?: string | null,"removed_by"?: string | null,"responded_at"?: string | null,"scope"?: string,"status"?: Database["public"]['Enums']["connection_status"],"to_user": string
                  }
                  Update: {
                    "context_community_id"?: string | null,"context_offering_id"?: string | null,"context_reply_id"?: string | null,"context_request_id"?: string | null,"created_at"?: string,"from_user"?: string,"id"?: string,"is_simulated"?: boolean,"note"?: string | null,"removed_at"?: string | null,"removed_by"?: string | null,"responded_at"?: string | null,"scope"?: string,"status"?: Database["public"]['Enums']["connection_status"],"to_user"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "connection_requests_context_community_id_fkey"
      columns: ["context_community_id"]
isOneToOne: false
      referencedRelation: "communities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "connection_requests_context_offering_id_fkey"
      columns: ["context_offering_id"]
isOneToOne: false
      referencedRelation: "offerings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "connection_requests_context_reply_id_fkey"
      columns: ["context_reply_id"]
isOneToOne: false
      referencedRelation: "replies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "connection_requests_context_request_id_fkey"
      columns: ["context_request_id"]
isOneToOne: false
      referencedRelation: "requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "connection_requests_from_user_fkey"
      columns: ["from_user"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "connection_requests_removed_by_fkey"
      columns: ["removed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "connection_requests_to_user_fkey"
      columns: ["to_user"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"events": {
                  Row: {
                    "community_id": string | null,"created_at": string,"entity_id": string | null,"id": number,"is_demo": boolean,"name": string,"props": NonNullable<Json>,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "community_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"id"?: never,"is_demo"?: boolean,"name": string,"props"?: NonNullable<Json>,"user_id"?: string | null
                  }
                  Update: {
                    "community_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"id"?: never,"is_demo"?: boolean,"name"?: string,"props"?: NonNullable<Json>,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "events_community_id_fkey"
      columns: ["community_id"]
isOneToOne: false
      referencedRelation: "communities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"helpful_votes": {
                  Row: {
                    "created_at": string,"is_simulated": boolean,"reply_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"is_simulated"?: boolean,"reply_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"is_simulated"?: boolean,"reply_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "helpful_votes_reply_id_fkey"
      columns: ["reply_id"]
isOneToOne: false
      referencedRelation: "replies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "helpful_votes_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"member_blocks": {
                  Row: {
                    "blocked_id": string,"blocker_id": string,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked_id": string,"blocker_id": string,"created_at"?: string
                  }
                  Update: {
                    "blocked_id"?: string,"blocker_id"?: string,"created_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "member_blocks_blocked_id_fkey"
      columns: ["blocked_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "member_blocks_blocker_id_fkey"
      columns: ["blocker_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"memberships": {
                  Row: {
                    "community_id": string,"discoverable_externally": boolean,"joined_at": string,"role": Database["public"]['Enums']["membership_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "community_id": string,"discoverable_externally"?: boolean,"joined_at"?: string,"role"?: Database["public"]['Enums']["membership_role"],"user_id": string
                  }
                  Update: {
                    "community_id"?: string,"discoverable_externally"?: boolean,"joined_at"?: string,"role"?: Database["public"]['Enums']["membership_role"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "memberships_community_id_fkey"
      columns: ["community_id"]
isOneToOne: false
      referencedRelation: "communities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "memberships_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"offerings": {
                  Row: {
                    "category_slug": string | null,"created_at": string,"id": string,"is_active": boolean,"kind": Database["public"]['Enums']["offering_kind"],"label": string,"note": string | null,"search_vector": unknown,"service_area": string | null,"user_id": string,"visibility": Database["public"]['Enums']["offering_visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "category_slug"?: string | null,"created_at"?: string,"id"?: string,"is_active"?: boolean,"kind": Database["public"]['Enums']["offering_kind"],"label": string,"note"?: string | null,"search_vector"?: never,"service_area"?: string | null,"user_id": string,"visibility"?: Database["public"]['Enums']["offering_visibility"]
                  }
                  Update: {
                    "category_slug"?: string | null,"created_at"?: string,"id"?: string,"is_active"?: boolean,"kind"?: Database["public"]['Enums']["offering_kind"],"label"?: string,"note"?: string | null,"search_vector"?: never,"service_area"?: string | null,"user_id"?: string,"visibility"?: Database["public"]['Enums']["offering_visibility"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "offerings_category_slug_fkey"
      columns: ["category_slug"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["slug"]
    },{
      foreignKeyName: "offerings_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profile_contacts": {
                  Row: {
                    "method": Database["public"]['Enums']["contact_method"],"share_with_connections": boolean,"updated_at": string,"user_id": string,"value": string
                  }
                  ComputedFields: never
                  Insert: {
                    "method": Database["public"]['Enums']["contact_method"],"share_with_connections"?: boolean,"updated_at"?: string,"user_id": string,"value": string
                  }
                  Update: {
                    "method"?: Database["public"]['Enums']["contact_method"],"share_with_connections"?: boolean,"updated_at"?: string,"user_id"?: string,"value"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profile_contacts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"bio": string | null,"created_at": string,"discoverable": boolean,"display_name": string,"headline": string | null,"id": string,"locality": string | null,"onboarded_at": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"bio"?: string | null,"created_at"?: string,"discoverable"?: boolean,"display_name": string,"headline"?: string | null,"id": string,"locality"?: string | null,"onboarded_at"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "avatar_url"?: string | null,"bio"?: string | null,"created_at"?: string,"discoverable"?: boolean,"display_name"?: string,"headline"?: string | null,"id"?: string,"locality"?: string | null,"onboarded_at"?: string | null,"updated_at"?: string
                  }
                  Relationships: [

                  ]
                },"replies": {
                  Row: {
                    "author_id": string | null,"body": string,"created_at": string,"edited_at": string | null,"ext_area": string | null,"ext_name": string | null,"ext_trade": string | null,"id": string,"is_hidden": boolean,"is_simulated": boolean,"kind": Database["public"]['Enums']["reply_kind"],"offering_id": string | null,"recommended_user_id": string | null,"request_id": string,"search_vector": unknown
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"body": string,"created_at"?: string,"edited_at"?: string | null,"ext_area"?: string | null,"ext_name"?: string | null,"ext_trade"?: string | null,"id"?: string,"is_hidden"?: boolean,"is_simulated"?: boolean,"kind"?: Database["public"]['Enums']["reply_kind"],"offering_id"?: string | null,"recommended_user_id"?: string | null,"request_id": string,"search_vector"?: never
                  }
                  Update: {
                    "author_id"?: string | null,"body"?: string,"created_at"?: string,"edited_at"?: string | null,"ext_area"?: string | null,"ext_name"?: string | null,"ext_trade"?: string | null,"id"?: string,"is_hidden"?: boolean,"is_simulated"?: boolean,"kind"?: Database["public"]['Enums']["reply_kind"],"offering_id"?: string | null,"recommended_user_id"?: string | null,"request_id"?: string,"search_vector"?: never
                  }
                  Relationships: [
                    {
      foreignKeyName: "replies_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "replies_offering_id_fkey"
      columns: ["offering_id"]
isOneToOne: false
      referencedRelation: "offerings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "replies_recommended_user_id_fkey"
      columns: ["recommended_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "replies_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "requests"
      referencedColumns: ["id"]
    }
                  ]
                },"requests": {
                  Row: {
                    "author_id": string | null,"body": string | null,"category_slug": string,"community_id": string,"created_at": string,"edited_at": string | null,"id": string,"is_hidden": boolean,"search_vector": unknown,"solved_reply_id": string | null,"status": Database["public"]['Enums']["request_status"],"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"body"?: string | null,"category_slug"?: string,"community_id": string,"created_at"?: string,"edited_at"?: string | null,"id"?: string,"is_hidden"?: boolean,"search_vector"?: never,"solved_reply_id"?: string | null,"status"?: Database["public"]['Enums']["request_status"],"title": string,"updated_at"?: string
                  }
                  Update: {
                    "author_id"?: string | null,"body"?: string | null,"category_slug"?: string,"community_id"?: string,"created_at"?: string,"edited_at"?: string | null,"id"?: string,"is_hidden"?: boolean,"search_vector"?: never,"solved_reply_id"?: string | null,"status"?: Database["public"]['Enums']["request_status"],"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "requests_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requests_category_slug_fkey"
      columns: ["category_slug"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["slug"]
    },{
      foreignKeyName: "requests_community_id_fkey"
      columns: ["community_id"]
isOneToOne: false
      referencedRelation: "communities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requests_solved_reply_fk"
      columns: ["solved_reply_id","id"]
isOneToOne: false
      referencedRelation: "replies"
      referencedColumns: ["id","request_id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "block_member":
{ Args: { "p_user": string }; Returns: undefined
                           },
"connection_contacts":
{ Args: { "p_users": (string)[] }; Returns: {
              "method": Database["public"]['Enums']["contact_method"],"user_id": string,"value": string
            }[]
                           },
"connection_people":
{ Args: { "p_users": (string)[] }; Returns: {
              "avatar_url": string,"display_name": string,"user_id": string
            }[]
                           },
"demand_pulse":
{ Args: { "p_community": string,"p_days": number }; Returns: {
              "band": string,"category_label": string,"category_slug": string,"rank": number,"section": string
            }[]
                           },
"demo_sample_connection_request":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"demo_sample_connection_response":
{ Args: { "p_accept": boolean,"p_request": string }; Returns: Database["public"]['Enums']["connection_status"]
                           },
"demo_sample_helpful":
{ Args: { "p_reply": string }; Returns: boolean
                           },
"demo_sample_reply":
{ Args: { "p_request": string }; Returns: string
                           },
"helped_neighbours":
{ Args: { "p_user": string }; Returns: number
                           },
"join_community":
{ Args: { "p_code": string }; Returns: string
                           },
"preview_community":
{ Args: { "p_code": string }; Returns: {
              "city": string,"description": string,"is_sample": boolean,"kind": string,"locality": string,"member_count": number,"name": string
            }[]
                           },
"preview_request":
{ Args: { "p_request": string }; Returns: {
              "category_slug": string,"community_name": string,"is_sample": boolean
            }[]
                           },
"remove_connection":
{ Args: { "p_user": string }; Returns: Database["public"]['Enums']["connection_status"]
                           },
"respond_connection_request":
{ Args: { "p_accept": boolean,"p_request": string }; Returns: Database["public"]['Enums']["connection_status"]
                           },
"search_knowledge":
{ Args: { "p_community"?: string,"p_exclude"?: string,"p_groups": (string)[],"p_limit"?: number }; Returns: {
              "author_id": string,"body": string,"body_terms": (string)[],"category_slug": string,"community_id": string,"community_name": string,"created_at": string,"is_sample": boolean,"reply_author": string,"reply_body": string,"reply_count": number,"reply_id": string,"reply_is_solution": boolean,"reply_terms": (string)[],"request_id": string,"status": Database["public"]['Enums']["request_status"],"title": string,"title_terms": (string)[]
            }[]
                           },
"search_people":
{ Args: { "p_community"?: string,"p_groups": (string)[],"p_limit"?: number }; Returns: {
              "avatar_url": string,"bio_terms": (string)[],"community_ids": (string)[],"display_name": string,"headline": string,"headline_terms": (string)[],"is_sample": boolean,"locality": string,"name_terms": (string)[],"offering_id": string,"offering_kind": Database["public"]['Enums']["offering_kind"],"offering_label": string,"offering_note": string,"offering_terms": (string)[],"user_id": string
            }[]
                           },
"search_people_external":
{ Args: { "p_groups": (string)[],"p_limit"?: number }; Returns: {
              "avatar_url": string,"community_name": string,"display_name": string,"name_terms": (string)[],"offering_id": string,"offering_kind": Database["public"]['Enums']["offering_kind"],"offering_label": string,"offering_terms": (string)[],"other_offerings": (string)[],"user_id": string
            }[]
                           },
"send_connection_request":
{ Args: { "p_community"?: string,"p_note"?: string,"p_offering"?: string,"p_reply"?: string,"p_request"?: string,"p_to": string }; Returns: {
              "outcome": string,"request_id": string
            }[]
                           },
"unblock_member":
{ Args: { "p_user": string }; Returns: undefined
                           },
"withdraw_connection_request":
{ Args: { "p_request": string }; Returns: Database["public"]['Enums']["connection_status"]
                           }
          }
          Enums: {
            "connection_status": "pending"|"accepted"|"declined"|"withdrawn"|"removed","contact_method": "whatsapp"|"phone"|"email","discovery_policy": "off"|"opted_in","membership_role": "admin"|"member","offering_kind": "skill"|"service"|"product"|"interest","offering_visibility": "community"|"external"|"hidden","reply_kind": "answer"|"recommend"|"offer","request_status": "open"|"solved"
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
  "graphql_public": {
          Enums: {

          }
        },"public": {
          Enums: {
            "connection_status": ["pending", "accepted", "declined", "withdrawn", "removed"],"contact_method": ["whatsapp", "phone", "email"],"discovery_policy": ["off", "opted_in"],"membership_role": ["admin", "member"],"offering_kind": ["skill", "service", "product", "interest"],"offering_visibility": ["community", "external", "hidden"],"reply_kind": ["answer", "recommend", "offer"],"request_status": ["open", "solved"]
          }
        }
} as const
