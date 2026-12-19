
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
            "audience_segments": {
                  Row: {
                    "description": string | null,"is_active": boolean,"label": string,"slug": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "description"?: string | null,"is_active"?: boolean,"label": string,"slug": string,"sort_order"?: number
                  }
                  Update: {
                    "description"?: string | null,"is_active"?: boolean,"label"?: string,"slug"?: string,"sort_order"?: number
                  }
                  Relationships: [

                  ]
                },"business_categories": {
                  Row: {
                    "is_active": boolean,"label": string,"policy_note": string | null,"review_level": string,"slug": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "is_active"?: boolean,"label": string,"policy_note"?: string | null,"review_level"?: string,"slug": string,"sort_order"?: number
                  }
                  Update: {
                    "is_active"?: boolean,"label"?: string,"policy_note"?: string | null,"review_level"?: string,"slug"?: string,"sort_order"?: number
                  }
                  Relationships: [

                  ]
                },"business_profiles": {
                  Row: {
                    "created_at": string,"description": string,"enquiry_method": Database["public"]['Enums']["contact_method"] | null,"enquiry_value": string | null,"id": string,"is_active": boolean,"is_sample": boolean,"location": string,"logo_url": string | null,"name": string,"owner_id": string,"primary_category": string,"products_services": string,"service_areas": (string)[],"subcategory": string | null,"updated_at": string,"website_url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description": string,"enquiry_method"?: Database["public"]['Enums']["contact_method"] | null,"enquiry_value"?: string | null,"id"?: string,"is_active"?: boolean,"is_sample"?: boolean,"location": string,"logo_url"?: string | null,"name": string,"owner_id": string,"primary_category": string,"products_services": string,"service_areas"?: (string)[],"subcategory"?: string | null,"updated_at"?: string,"website_url"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"description"?: string,"enquiry_method"?: Database["public"]['Enums']["contact_method"] | null,"enquiry_value"?: string | null,"id"?: string,"is_active"?: boolean,"is_sample"?: boolean,"location"?: string,"logo_url"?: string | null,"name"?: string,"owner_id"?: string,"primary_category"?: string,"products_services"?: string,"service_areas"?: (string)[],"subcategory"?: string | null,"updated_at"?: string,"website_url"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "business_profiles_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "business_profiles_primary_category_fkey"
      columns: ["primary_category"]
isOneToOne: false
      referencedRelation: "business_categories"
      referencedColumns: ["slug"]
    }
                  ]
                },"campaign_community_approvals": {
                  Row: {
                    "campaign_id": string,"community_id": string,"created_at": string,"decision_reason": string | null,"id": string,"relevance_reason": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "campaign_id": string,"community_id": string,"created_at"?: string,"decision_reason"?: string | null,"id"?: string,"relevance_reason"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "campaign_id"?: string,"community_id"?: string,"created_at"?: string,"decision_reason"?: string | null,"id"?: string,"relevance_reason"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "campaign_community_approvals_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "promotion_campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "campaign_community_approvals_community_id_fkey"
      columns: ["community_id"]
isOneToOne: false
      referencedRelation: "communities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "campaign_community_approvals_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"categories": {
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
                    "allow_name_external": boolean,"city": string,"cover_url": string | null,"created_at": string,"created_by": string | null,"description": string | null,"discovery_policy": Database["public"]['Enums']["discovery_policy"],"id": string,"invite_code": string,"is_sample": boolean,"join_approval": boolean,"kind": string,"locality": string | null,"name": string,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "allow_name_external"?: boolean,"city"?: string,"cover_url"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"discovery_policy"?: Database["public"]['Enums']["discovery_policy"],"id"?: string,"invite_code"?: string,"is_sample"?: boolean,"join_approval"?: boolean,"kind"?: string,"locality"?: string | null,"name": string,"slug": string
                  }
                  Update: {
                    "allow_name_external"?: boolean,"city"?: string,"cover_url"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"discovery_policy"?: Database["public"]['Enums']["discovery_policy"],"id"?: string,"invite_code"?: string,"is_sample"?: boolean,"join_approval"?: boolean,"kind"?: string,"locality"?: string | null,"name"?: string,"slug"?: string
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
                },"community_discovery_requests": {
                  Row: {
                    "category_slug": string,"collaboration_details": string | null,"created_at": string,"destination_community_id": string,"grant_expires_at": string | null,"id": string,"purpose": string,"requester_id": string,"requirement": string,"response_note": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"source_community_id": string,"status": Database["public"]['Enums']["discovery_request_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_slug": string,"collaboration_details"?: string | null,"created_at"?: string,"destination_community_id": string,"grant_expires_at"?: string | null,"id"?: string,"purpose": string,"requester_id": string,"requirement": string,"response_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"source_community_id": string,"status"?: Database["public"]['Enums']["discovery_request_status"],"updated_at"?: string
                  }
                  Update: {
                    "category_slug"?: string,"collaboration_details"?: string | null,"created_at"?: string,"destination_community_id"?: string,"grant_expires_at"?: string | null,"id"?: string,"purpose"?: string,"requester_id"?: string,"requirement"?: string,"response_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"source_community_id"?: string,"status"?: Database["public"]['Enums']["discovery_request_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "community_discovery_requests_category_slug_fkey"
      columns: ["category_slug"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["slug"]
    },{
      foreignKeyName: "community_discovery_requests_destination_community_id_fkey"
      columns: ["destination_community_id"]
isOneToOne: false
      referencedRelation: "communities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "community_discovery_requests_requester_id_fkey"
      columns: ["requester_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "community_discovery_requests_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "community_discovery_requests_source_community_id_fkey"
      columns: ["source_community_id"]
isOneToOne: false
      referencedRelation: "communities"
      referencedColumns: ["id"]
    }
                  ]
                },"community_join_requests": {
                  Row: {
                    "community_id": string,"created_at": string,"decided_at": string | null,"decided_by": string | null,"id": string,"note": string | null,"phone": string,"roster_entry_id": string | null,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "community_id": string,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"id"?: string,"note"?: string | null,"phone": string,"roster_entry_id"?: string | null,"status"?: string,"user_id": string
                  }
                  Update: {
                    "community_id"?: string,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"id"?: string,"note"?: string | null,"phone"?: string,"roster_entry_id"?: string | null,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "community_join_requests_community_id_fkey"
      columns: ["community_id"]
isOneToOne: false
      referencedRelation: "communities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "community_join_requests_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "community_join_requests_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"community_promotion_configs": {
                  Row: {
                    "allowed_categories": (string)[] | null,"community_id": string,"default_audience_segments": (string)[],"max_campaign_impressions_per_day": number,"max_impressions_per_day": number,"min_organic_gap": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "allowed_categories"?: (string)[] | null,"community_id": string,"default_audience_segments"?: (string)[],"max_campaign_impressions_per_day"?: number,"max_impressions_per_day"?: number,"min_organic_gap"?: number,"updated_at"?: string
                  }
                  Update: {
                    "allowed_categories"?: (string)[] | null,"community_id"?: string,"default_audience_segments"?: (string)[],"max_campaign_impressions_per_day"?: number,"max_impressions_per_day"?: number,"min_organic_gap"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "community_promotion_configs_community_id_fkey"
      columns: ["community_id"]
isOneToOne: true
      referencedRelation: "communities"
      referencedColumns: ["id"]
    }
                  ]
                },"connection_requests": {
                  Row: {
                    "context_community_id": string | null,"context_discovery_request_id": string | null,"context_offering_id": string | null,"context_reply_id": string | null,"context_request_id": string | null,"created_at": string,"from_user": string,"id": string,"is_simulated": boolean,"note": string | null,"removed_at": string | null,"removed_by": string | null,"responded_at": string | null,"scope": string,"status": Database["public"]['Enums']["connection_status"],"to_user": string
                  }
                  ComputedFields: never
                  Insert: {
                    "context_community_id"?: string | null,"context_discovery_request_id"?: string | null,"context_offering_id"?: string | null,"context_reply_id"?: string | null,"context_request_id"?: string | null,"created_at"?: string,"from_user": string,"id"?: string,"is_simulated"?: boolean,"note"?: string | null,"removed_at"?: string | null,"removed_by"?: string | null,"responded_at"?: string | null,"scope"?: string,"status"?: Database["public"]['Enums']["connection_status"],"to_user": string
                  }
                  Update: {
                    "context_community_id"?: string | null,"context_discovery_request_id"?: string | null,"context_offering_id"?: string | null,"context_reply_id"?: string | null,"context_request_id"?: string | null,"created_at"?: string,"from_user"?: string,"id"?: string,"is_simulated"?: boolean,"note"?: string | null,"removed_at"?: string | null,"removed_by"?: string | null,"responded_at"?: string | null,"scope"?: string,"status"?: Database["public"]['Enums']["connection_status"],"to_user"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "connection_requests_context_community_id_fkey"
      columns: ["context_community_id"]
isOneToOne: false
      referencedRelation: "communities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "connection_requests_context_discovery_request_id_fkey"
      columns: ["context_discovery_request_id"]
isOneToOne: false
      referencedRelation: "community_discovery_requests"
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
                },"member_campaign_dismissals": {
                  Row: {
                    "campaign_id": string,"created_at": string,"reason": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "campaign_id": string,"created_at"?: string,"reason": string,"user_id": string
                  }
                  Update: {
                    "campaign_id"?: string,"created_at"?: string,"reason"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "member_campaign_dismissals_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "promotion_campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "member_campaign_dismissals_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"member_promotion_preferences": {
                  Row: {
                    "promotions_enabled": boolean,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "promotions_enabled"?: boolean,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "promotions_enabled"?: boolean,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "member_promotion_preferences_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"memberships": {
                  Row: {
                    "community_id": string,"discoverable_externally": boolean,"joined_at": string,"preview_in_community_search": boolean,"role": Database["public"]['Enums']["membership_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "community_id": string,"discoverable_externally"?: boolean,"joined_at"?: string,"preview_in_community_search"?: boolean,"role"?: Database["public"]['Enums']["membership_role"],"user_id": string
                  }
                  Update: {
                    "community_id"?: string,"discoverable_externally"?: boolean,"joined_at"?: string,"preview_in_community_search"?: boolean,"role"?: Database["public"]['Enums']["membership_role"],"user_id"?: string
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
                },"moderation_actions": {
                  Row: {
                    "action": string,"actor_id": string | null,"community_id": string,"created_at": string,"id": number,"target_id": string,"target_type": Database["public"]['Enums']["report_target"]
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"community_id": string,"created_at"?: string,"id"?: never,"target_id": string,"target_type": Database["public"]['Enums']["report_target"]
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"community_id"?: string,"created_at"?: string,"id"?: never,"target_id"?: string,"target_type"?: Database["public"]['Enums']["report_target"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "moderation_actions_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "moderation_actions_community_id_fkey"
      columns: ["community_id"]
isOneToOne: false
      referencedRelation: "communities"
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
                },"promotion_campaigns": {
                  Row: {
                    "audience_segments": (string)[],"business_id": string,"created_at": string,"creative_url": string | null,"description": string,"destination_type": string,"destination_url": string,"end_date": string,"geo_targeting": (string)[],"headline": string,"id": string,"interest_tags": (string)[],"internal_name": string,"is_sample": boolean,"offer_text": string | null,"primary_category": string,"promoted_item": string,"requires_geo_match": boolean,"service_area": string | null,"start_date": string,"status": string,"subcategory": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "audience_segments"?: (string)[],"business_id": string,"created_at"?: string,"creative_url"?: string | null,"description": string,"destination_type": string,"destination_url": string,"end_date": string,"geo_targeting"?: (string)[],"headline": string,"id"?: string,"interest_tags"?: (string)[],"internal_name": string,"is_sample"?: boolean,"offer_text"?: string | null,"primary_category": string,"promoted_item": string,"requires_geo_match"?: boolean,"service_area"?: string | null,"start_date": string,"status"?: string,"subcategory"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "audience_segments"?: (string)[],"business_id"?: string,"created_at"?: string,"creative_url"?: string | null,"description"?: string,"destination_type"?: string,"destination_url"?: string,"end_date"?: string,"geo_targeting"?: (string)[],"headline"?: string,"id"?: string,"interest_tags"?: (string)[],"internal_name"?: string,"is_sample"?: boolean,"offer_text"?: string | null,"primary_category"?: string,"promoted_item"?: string,"requires_geo_match"?: boolean,"service_area"?: string | null,"start_date"?: string,"status"?: string,"subcategory"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "promotion_campaigns_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "business_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "promotion_campaigns_primary_category_fkey"
      columns: ["primary_category"]
isOneToOne: false
      referencedRelation: "business_categories"
      referencedColumns: ["slug"]
    }
                  ]
                },"promotion_clicks": {
                  Row: {
                    "campaign_id": string,"community_id": string,"created_at": string,"id": string,"is_demo": boolean,"viewer_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "campaign_id": string,"community_id": string,"created_at"?: string,"id"?: string,"is_demo"?: boolean,"viewer_id": string
                  }
                  Update: {
                    "campaign_id"?: string,"community_id"?: string,"created_at"?: string,"id"?: string,"is_demo"?: boolean,"viewer_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "promotion_clicks_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "promotion_campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "promotion_clicks_community_id_fkey"
      columns: ["community_id"]
isOneToOne: false
      referencedRelation: "communities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "promotion_clicks_viewer_id_fkey"
      columns: ["viewer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"promotion_impressions": {
                  Row: {
                    "campaign_id": string,"community_id": string,"created_at": string,"id": string,"impression_date": string,"is_demo": boolean,"viewer_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "campaign_id": string,"community_id": string,"created_at"?: string,"id"?: string,"impression_date"?: string,"is_demo"?: boolean,"viewer_id": string
                  }
                  Update: {
                    "campaign_id"?: string,"community_id"?: string,"created_at"?: string,"id"?: string,"impression_date"?: string,"is_demo"?: boolean,"viewer_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "promotion_impressions_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "promotion_campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "promotion_impressions_community_id_fkey"
      columns: ["community_id"]
isOneToOne: false
      referencedRelation: "communities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "promotion_impressions_viewer_id_fkey"
      columns: ["viewer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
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
                },"reports": {
                  Row: {
                    "community_id": string,"created_at": string,"details": string | null,"id": string,"reason": Database["public"]['Enums']["report_reason"],"reporter_id": string | null,"resolved_at": string | null,"resolved_by": string | null,"status": Database["public"]['Enums']["report_status"],"target_id": string,"target_type": Database["public"]['Enums']["report_target"]
                  }
                  ComputedFields: never
                  Insert: {
                    "community_id": string,"created_at"?: string,"details"?: string | null,"id"?: string,"reason": Database["public"]['Enums']["report_reason"],"reporter_id"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: Database["public"]['Enums']["report_status"],"target_id": string,"target_type": Database["public"]['Enums']["report_target"]
                  }
                  Update: {
                    "community_id"?: string,"created_at"?: string,"details"?: string | null,"id"?: string,"reason"?: Database["public"]['Enums']["report_reason"],"reporter_id"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: Database["public"]['Enums']["report_status"],"target_id"?: string,"target_type"?: Database["public"]['Enums']["report_target"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_community_id_fkey"
      columns: ["community_id"]
isOneToOne: false
      referencedRelation: "communities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "profiles"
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
"business_campaign_analytics":
{ Args: { "p_business": string }; Returns: {
              "approval_status": string,"campaign_id": string,"campaign_status": string,"clicks": number,"community_id": string,"community_name": string,"end_date": string,"headline": string,"impressions": number,"internal_name": string,"is_demo": boolean,"start_date": string
            }[]
                           },
"cancel_join_request":
{ Args: { "p_request": string }; Returns: undefined
                           },
"clear_community_roster":
{ Args: { "p_community": string }; Returns: number
                           },
"community_hidden_content":
{ Args: { "p_community": string }; Returns: {
              "author_name": string,"body": string,"content_id": string,"content_type": Database["public"]['Enums']["report_target"],"reply_kind": Database["public"]['Enums']["reply_kind"],"request_hidden": boolean,"request_id": string,"request_title": string
            }[]
                           },
"community_moderation_log":
{ Args: { "p_community": string }; Returns: {
              "action": string,"actor_name": string,"target_type": Database["public"]['Enums']["report_target"],"when_label": string
            }[]
                           },
"community_network_familiarity":
{ Args: { "p_request": string }; Returns: string
                           },
"community_promotion_reviews":
{ Args: { "p_community": string }; Returns: {
              "approval_id": string,"approval_status": string,"audience_segments": (string)[],"business_description": string,"business_id": string,"business_is_sample": boolean,"business_location": string,"business_logo_url": string,"business_name": string,"business_products_services": string,"business_service_areas": (string)[],"business_website_url": string,"campaign_id": string,"campaign_status": string,"category_label": string,"category_policy_note": string,"category_review_level": string,"creative_url": string,"decision_reason": string,"description": string,"destination_type": string,"destination_url": string,"end_date": string,"geo_targeting": (string)[],"headline": string,"interest_tags": (string)[],"internal_name": string,"offer_text": string,"primary_category": string,"promoted_item": string,"relevance_reason": string,"requires_geo_match": boolean,"reviewed_at": string,"service_area": string,"start_date": string,"subcategory": string
            }[]
                           },
"community_reports":
{ Args: { "p_community": string,"p_open"?: boolean }; Returns: {
              "closed_when": string,"details": string,"open_reports_on_target": number,"reason": Database["public"]['Enums']["report_reason"],"report_id": string,"reported_when": string,"status": Database["public"]['Enums']["report_status"],"target_excerpt": string,"target_hidden": boolean,"target_id": string,"target_person_id": string,"target_person_is_admin": boolean,"target_person_is_member": boolean,"target_person_name": string,"target_request_id": string,"target_title": string,"target_type": Database["public"]['Enums']["report_target"]
            }[]
                           },
"community_roster_summary":
{ Args: { "p_community": string }; Returns: {
              "entry_count": number,"last_import_at": string
            }[]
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
"count_pending_join_requests":
{ Args: { "p_community": string }; Returns: number
                           },
"create_community":
{ Args: { "p_city": string,"p_description": string,"p_kind": string,"p_locality": string,"p_name": string }; Returns: string
                           },
"create_guest_demo_community":
{ Args: { "p_city": string,"p_description": string,"p_kind": string,"p_locality": string,"p_name": string }; Returns: string
                           },
"delete_guest_demo_communities":
{ Args: Record<PropertyKey, never>; Returns: number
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
"discovery_match_available":
{ Args: { "p_request": string }; Returns: boolean
                           },
"eligible_home_promotions":
{ Args: { "p_community": string,"p_today"?: string }; Returns: {
              "business_id": string,"business_logo_url": string,"business_name": string,"campaign_id": string,"category_label": string,"category_slug": string,"creative_url": string,"description": string,"destination_type": string,"destination_url": string,"headline": string,"is_sample": boolean,"match_reason": string,"offer_text": string,"promoted_item": string,"service_area": string
            }[]
                           },
"eligible_sample_home_promotions":
{ Args: { "p_community": string,"p_today"?: string }; Returns: {
              "business_id": string,"business_logo_url": string,"business_name": string,"campaign_id": string,"category_label": string,"category_slug": string,"creative_url": string,"description": string,"destination_type": string,"destination_url": string,"headline": string,"is_sample": boolean,"match_reason": string,"offer_text": string,"promoted_item": string,"service_area": string
            }[]
                           },
"eligible_sample_search_promotions":
{ Args: { "p_community": string,"p_groups": (string)[] }; Returns: {
              "business_id": string,"business_logo_url": string,"business_name": string,"campaign_id": string,"category_label": string,"category_slug": string,"creative_url": string,"description": string,"destination_type": string,"destination_url": string,"headline": string,"is_sample": boolean,"match_reason": string,"offer_text": string,"promoted_item": string,"service_area": string
            }[]
                           },
"get_discovery_unlock_quote":
{ Args: { "p_request": string }; Returns: {
              "charged": boolean,"credit_balance": number,"match_available": boolean,"state": string,"unlock_price": number,"unlocked_until": string
            }[]
                           },
"get_unlocked_discovery_profiles":
{ Args: { "p_request": string }; Returns: {
              "avatar_url": string,"candidate_id": string,"display_name": string,"headline": string,"locality": string,"match_reason": string,"network_familiarity": string,"offering_id": string,"offering_kind": Database["public"]['Enums']["offering_kind"],"offering_label": string
            }[]
                           },
"helped_neighbours":
{ Args: { "p_user": string }; Returns: number
                           },
"import_community_roster":
{ Args: { "p_attest": boolean,"p_community": string,"p_rows": Json }; Returns: {
              "duplicate_count": number,"inserted_count": number,"invalid_count": number,"updated_count": number
            }[]
                           },
"invite_join_mode":
{ Args: { "p_code": string }; Returns: string
                           },
"join_community":
{ Args: { "p_code": string }; Returns: string
                           },
"list_community_discovery_requests":
{ Args: { "p_destination": string }; Returns: {
              "category_label": string,"category_slug": string,"collaboration_details": string,"created_at": string,"grant_expires_at": string,"purpose": string,"request_id": string,"requester_avatar_url": string,"requester_display_name": string,"requester_headline": string,"requester_locality": string,"requirement": string,"response_note": string,"status": Database["public"]['Enums']["discovery_request_status"]
            }[]
                           },
"list_community_roster":
{ Args: { "p_community": string,"p_search"?: string }; Returns: {
              "entry_id": string,"full_name": string,"is_member": boolean,"phone": string
            }[]
                           },
"list_discovery_destination_communities":
{ Args: { "p_source": string }; Returns: {
              "category": string,"community_id": string,"description": string,"kind": string,"locality": string,"name": string
            }[]
                           },
"list_join_requests":
{ Args: { "p_community": string }; Returns: {
              "avatar_url": string,"created_at": string,"decided_at": string,"display_name": string,"headline": string,"locality": string,"note": string,"phone_hint": string,"request_id": string,"roster_already_claimed": boolean,"roster_match": boolean,"roster_name": string,"status": string,"via_community_name": string,"via_discovery": boolean
            }[]
                           },
"my_community_discovery_requests":
{ Args: Record<PropertyKey, never>; Returns: {
              "category_label": string,"category_slug": string,"collaboration_details": string,"created_at": string,"destination_community_id": string,"destination_invite_code": string,"destination_name": string,"grant_expires_at": string,"purpose": string,"request_id": string,"requirement": string,"response_note": string,"status": Database["public"]['Enums']["discovery_request_status"]
            }[]
                           },
"my_join_requests":
{ Args: Record<PropertyKey, never>; Returns: {
              "community_id": string,"community_name": string,"created_at": string,"decided_at": string,"invite_code": string,"request_id": string,"status": string
            }[]
                           },
"my_promotion_impressions_today":
{ Args: { "p_today"?: string }; Returns: number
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
"record_promotion_click":
{ Args: { "p_campaign": string,"p_community": string }; Returns: string
                           },
"record_promotion_impression":
{ Args: { "p_campaign": string,"p_community": string,"p_today"?: string }; Returns: boolean
                           },
"record_sample_search_promotion_impression":
{ Args: { "p_campaign": string,"p_community": string,"p_groups": (string)[] }; Returns: boolean
                           },
"remove_connection":
{ Args: { "p_user": string }; Returns: Database["public"]['Enums']["connection_status"]
                           },
"remove_member":
{ Args: { "p_community": string,"p_user": string }; Returns: undefined
                           },
"remove_roster_entry":
{ Args: { "p_entry": string }; Returns: undefined
                           },
"report_content":
{ Args: { "p_community"?: string,"p_details"?: string,"p_reason": string,"p_target": string,"p_type": string }; Returns: undefined
                           },
"request_to_join":
{ Args: { "p_code": string,"p_note": string,"p_phone": string }; Returns: string
                           },
"resolve_report":
{ Args: { "p_dismiss"?: boolean,"p_report": string }; Returns: undefined
                           },
"respond_connection_request":
{ Args: { "p_accept": boolean,"p_request": string }; Returns: Database["public"]['Enums']["connection_status"]
                           },
"review_campaign_approval":
{ Args: { "p_approval": string,"p_decision": string,"p_reason"?: string }; Returns: string
                           },
"review_community_discovery_request":
{ Args: { "p_decision": string,"p_request": string,"p_response_note"?: string }; Returns: Database["public"]['Enums']["discovery_request_status"]
                           },
"review_join_request":
{ Args: { "p_decision": string,"p_request": string }; Returns: string
                           },
"revise_community_discovery_request":
{ Args: { "p_category_slug": string,"p_collaboration_details"?: string,"p_purpose": string,"p_request": string,"p_requirement": string }; Returns: string
                           },
"sample_community_directory":
{ Args: { "p_category"?: string,"p_query"?: string }; Returns: {
              "category": string,"community_id": string,"description": string,"invite_code": string,"locality": string,"member_count": number,"name": string,"slug": string
            }[]
                           },
"search_discovery_communities":
{ Args: { "p_query": string,"p_source": string }; Returns: {
              "category": string,"community_id": string,"description": string,"kind": string,"locality": string,"name": string,"relevance": string
            }[]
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
{ Args: { "p_community"?: string,"p_discovery_request"?: string,"p_note"?: string,"p_offering"?: string,"p_reply"?: string,"p_request"?: string,"p_to": string }; Returns: {
              "outcome": string,"request_id": string
            }[]
                           },
"set_content_hidden":
{ Args: { "p_hidden": boolean,"p_target": string,"p_type": string }; Returns: undefined
                           },
"submit_community_discovery_request":
{ Args: { "p_category_slug": string,"p_collaboration_details"?: string,"p_destination": string,"p_purpose": string,"p_requirement": string,"p_source": string }; Returns: string
                           },
"unblock_member":
{ Args: { "p_user": string }; Returns: undefined
                           },
"unlock_community_discovery_request":
{ Args: { "p_request": string }; Returns: {
              "charged": boolean,"credit_balance": number,"match_available": boolean,"state": string,"unlock_price": number,"unlocked_until": string
            }[]
                           },
"withdraw_connection_request":
{ Args: { "p_request": string }; Returns: Database["public"]['Enums']["connection_status"]
                           }
          }
          Enums: {
            "connection_status": "pending"|"accepted"|"declined"|"withdrawn"|"removed","contact_method": "whatsapp"|"phone"|"email","discovery_policy": "off"|"opted_in","discovery_request_status": "pending"|"approved_for_matching"|"invitation_offered"|"clarification_requested"|"rejected"|"expired"|"revoked","membership_role": "admin"|"member","offering_kind": "skill"|"service"|"product"|"interest","offering_visibility": "community"|"external"|"hidden","reply_kind": "answer"|"recommend"|"offer","report_reason": "spam"|"harassment"|"private_info"|"scam"|"inappropriate"|"other","report_status": "open"|"resolved"|"dismissed","report_target": "request"|"reply"|"profile","request_status": "open"|"solved"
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
            "connection_status": ["pending", "accepted", "declined", "withdrawn", "removed"],"contact_method": ["whatsapp", "phone", "email"],"discovery_policy": ["off", "opted_in"],"discovery_request_status": ["pending", "approved_for_matching", "invitation_offered", "clarification_requested", "rejected", "expired", "revoked"],"membership_role": ["admin", "member"],"offering_kind": ["skill", "service", "product", "interest"],"offering_visibility": ["community", "external", "hidden"],"reply_kind": ["answer", "recommend", "offer"],"report_reason": ["spam", "harassment", "private_info", "scam", "inappropriate", "other"],"report_status": ["open", "resolved", "dismissed"],"report_target": ["request", "reply", "profile"],"request_status": ["open", "solved"]
          }
        }
} as const
