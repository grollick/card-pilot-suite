export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      ab_test_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          session_id: string | null
          test_id: string
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          session_id?: string | null
          test_id: string
          variant_id: string
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          session_id?: string | null
          test_id?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ab_test_events_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "ab_tests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ab_test_events_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "ab_test_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      ab_test_variants: {
        Row: {
          clicks: number
          created_at: string
          cta_text: string | null
          headline: string | null
          hero_visual_url: string | null
          id: string
          signups: number
          subheadline: string | null
          test_id: string
          variant_key: string
          views: number
          weight: number
        }
        ComputedFields: never
        Insert: {
          clicks?: number
          created_at?: string
          cta_text?: string | null
          headline?: string | null
          hero_visual_url?: string | null
          id?: string
          signups?: number
          subheadline?: string | null
          test_id: string
          variant_key: string
          views?: number
          weight?: number
        }
        Update: {
          clicks?: number
          created_at?: string
          cta_text?: string | null
          headline?: string | null
          hero_visual_url?: string | null
          id?: string
          signups?: number
          subheadline?: string | null
          test_id?: string
          variant_key?: string
          views?: number
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "ab_test_variants_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "ab_tests"
            referencedColumns: ["id"]
          },
        ]
      }
      ab_tests: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          page: string
          section: string
          status: string
          updated_at: string
          winner_variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          page?: string
          section?: string
          status?: string
          updated_at?: string
          winner_variant_id?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          page?: string
          section?: string
          status?: string
          updated_at?: string
          winner_variant_id?: string | null
        }
        Relationships: []
      }
      ai_assistant_suggestions: {
        Row: {
          ai_response: Json | null
          booking_id: string | null
          business_id: string
          created_at: string
          description: string | null
          id: string
          lead_id: string | null
          priority: string
          status: string
          suggestion_type: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_response?: Json | null
          booking_id?: string | null
          business_id: string
          created_at?: string
          description?: string | null
          id?: string
          lead_id?: string | null
          priority?: string
          status?: string
          suggestion_type: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_response?: Json | null
          booking_id?: string | null
          business_id?: string
          created_at?: string
          description?: string | null
          id?: string
          lead_id?: string | null
          priority?: string
          status?: string
          suggestion_type?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_assistant_suggestions_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "business_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_assistant_suggestions_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "copilot_booking_context"
            referencedColumns: ["booking_id"]
          },
          {
            foreignKeyName: "ai_assistant_suggestions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "ai_roi_metrics"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_assistant_suggestions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_ai_entitlements"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_assistant_suggestions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_pipeline_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_assistant_suggestions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_plan_status"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_assistant_suggestions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_assistant_suggestions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_dashboard_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_assistant_suggestions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_profile_context"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_assistant_suggestions_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "business_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_assistant_suggestions_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "copilot_lead_context"
            referencedColumns: ["lead_id"]
          },
        ]
      }
      ai_automation_settings: {
        Row: {
          auto_follow_up_enabled: boolean | null
          auto_follow_up_sms_enabled: boolean | null
          auto_reply_enabled: boolean | null
          booking_reminder_sms_enabled: boolean | null
          business_hours_only: boolean | null
          business_id: string
          created_at: string | null
          high_intent_only: boolean | null
          reply_tone: string | null
          review_before_send: boolean | null
          sms_enabled: boolean | null
          sms_review_before_send: boolean | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          auto_follow_up_enabled?: boolean | null
          auto_follow_up_sms_enabled?: boolean | null
          auto_reply_enabled?: boolean | null
          booking_reminder_sms_enabled?: boolean | null
          business_hours_only?: boolean | null
          business_id: string
          created_at?: string | null
          high_intent_only?: boolean | null
          reply_tone?: string | null
          review_before_send?: boolean | null
          sms_enabled?: boolean | null
          sms_review_before_send?: boolean | null
          updated_at?: string | null
        }
        Update: {
          auto_follow_up_enabled?: boolean | null
          auto_follow_up_sms_enabled?: boolean | null
          auto_reply_enabled?: boolean | null
          booking_reminder_sms_enabled?: boolean | null
          business_hours_only?: boolean | null
          business_id?: string
          created_at?: string | null
          high_intent_only?: boolean | null
          reply_tone?: string | null
          review_before_send?: boolean | null
          sms_enabled?: boolean | null
          sms_review_before_send?: boolean | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_automation_settings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "ai_roi_metrics"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_automation_settings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "business_ai_entitlements"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_automation_settings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "business_pipeline_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_automation_settings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "business_plan_status"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_automation_settings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_automation_settings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "copilot_dashboard_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_automation_settings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "copilot_profile_context"
            referencedColumns: ["business_id"]
          },
        ]
      }
      ai_credit_purchases: {
        Row: {
          amount_paid: number
          created_at: string
          credits_purchased: number
          credits_remaining: number
          expires_at: string | null
          id: string
          purchase_type: string
          stripe_payment_intent_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_paid?: number
          created_at?: string
          credits_purchased?: number
          credits_remaining?: number
          expires_at?: string | null
          id?: string
          purchase_type?: string
          stripe_payment_intent_id?: string | null
          user_id: string
        }
        Update: {
          amount_paid?: number
          created_at?: string
          credits_purchased?: number
          credits_remaining?: number
          expires_at?: string | null
          id?: string
          purchase_type?: string
          stripe_payment_intent_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      ai_lead_scores: {
        Row: {
          business_id: string
          created_at: string | null
          explanation: string | null
          id: string
          label: string
          lead_id: string
          recommended_action: string | null
          score: number
          scoring_factors: Json | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string | null
          explanation?: string | null
          id?: string
          label: string
          lead_id: string
          recommended_action?: string | null
          score: number
          scoring_factors?: Json | null
          updated_at?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string | null
          explanation?: string | null
          id?: string
          label?: string
          lead_id?: string
          recommended_action?: string | null
          score?: number
          scoring_factors?: Json | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_lead_scores_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "ai_roi_metrics"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_lead_scores_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_ai_entitlements"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_lead_scores_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_pipeline_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_lead_scores_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_plan_status"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_lead_scores_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_lead_scores_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_dashboard_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_lead_scores_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_profile_context"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_lead_scores_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: true
            referencedRelation: "business_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_lead_scores_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: true
            referencedRelation: "copilot_lead_context"
            referencedColumns: ["lead_id"]
          },
        ]
      }
      ai_message_events: {
        Row: {
          booking_id: string | null
          business_id: string
          created_at: string | null
          generated_content: string
          id: string
          lead_id: string | null
          message_type: string
          was_auto_sent: boolean | null
          was_user_edited: boolean | null
        }
        ComputedFields: never
        Insert: {
          booking_id?: string | null
          business_id: string
          created_at?: string | null
          generated_content: string
          id?: string
          lead_id?: string | null
          message_type: string
          was_auto_sent?: boolean | null
          was_user_edited?: boolean | null
        }
        Update: {
          booking_id?: string | null
          business_id?: string
          created_at?: string | null
          generated_content?: string
          id?: string
          lead_id?: string | null
          message_type?: string
          was_auto_sent?: boolean | null
          was_user_edited?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_message_events_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "business_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_message_events_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "copilot_booking_context"
            referencedColumns: ["booking_id"]
          },
          {
            foreignKeyName: "ai_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "ai_roi_metrics"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_ai_entitlements"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_pipeline_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_plan_status"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_dashboard_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_profile_context"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_message_events_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "business_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_message_events_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "copilot_lead_context"
            referencedColumns: ["lead_id"]
          },
        ]
      }
      ai_plan_limits: {
        Row: {
          advanced_growth_enabled: boolean
          created_at: string
          follow_up_enabled: boolean
          monthly_ai_generations: number
          plan_id: string
          plan_tier: string | null
          profile_rewrite_enabled: boolean
          receptionist_conversations: number
        }
        ComputedFields: never
        Insert: {
          advanced_growth_enabled?: boolean
          created_at?: string
          follow_up_enabled?: boolean
          monthly_ai_generations?: number
          plan_id: string
          plan_tier?: string | null
          profile_rewrite_enabled?: boolean
          receptionist_conversations?: number
        }
        Update: {
          advanced_growth_enabled?: boolean
          created_at?: string
          follow_up_enabled?: boolean
          monthly_ai_generations?: number
          plan_id?: string
          plan_tier?: string | null
          profile_rewrite_enabled?: boolean
          receptionist_conversations?: number
        }
        Relationships: [
          {
            foreignKeyName: "ai_plan_limits_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: true
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_usage: {
        Row: {
          created_at: string
          id: string
          month_key: string
          request_count: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          month_key: string
          request_count?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          month_key?: string
          request_count?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_usage_events: {
        Row: {
          business_id: string | null
          created_at: string
          credits_used: number
          entity_id: string | null
          entity_type: string | null
          feature_key: string
          id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          business_id?: string | null
          created_at?: string
          credits_used?: number
          entity_id?: string | null
          entity_type?: string | null
          feature_key: string
          id?: string
          user_id?: string | null
        }
        Update: {
          business_id?: string | null
          created_at?: string
          credits_used?: number
          entity_id?: string | null
          entity_type?: string | null
          feature_key?: string
          id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_usage_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "ai_roi_metrics"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_usage_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_ai_entitlements"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_usage_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_pipeline_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_usage_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_plan_status"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_usage_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_usage_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_dashboard_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_usage_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_profile_context"
            referencedColumns: ["business_id"]
          },
        ]
      }
      analytics_events: {
        Row: {
          created_at: string
          event_type: Database["public"]["Enums"]["analytics_event_type"]
          handle: string
          id: string
          lead_id: string | null
          meta_json: Json | null
          org_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: Database["public"]["Enums"]["analytics_event_type"]
          handle: string
          id?: string
          lead_id?: string | null
          meta_json?: Json | null
          org_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          event_type?: Database["public"]["Enums"]["analytics_event_type"]
          handle?: string
          id?: string
          lead_id?: string | null
          meta_json?: Json | null
          org_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "analytics_events_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analytics_events_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      app_developer_profiles: {
        Row: {
          business_name: string
          commission_rate: number
          contact_email: string
          created_at: string
          id: string
          stripe_connect_id: string | null
          stripe_onboarded: boolean
          total_payouts: number
          total_revenue: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          business_name?: string
          commission_rate?: number
          contact_email?: string
          created_at?: string
          id?: string
          stripe_connect_id?: string | null
          stripe_onboarded?: boolean
          total_payouts?: number
          total_revenue?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          business_name?: string
          commission_rate?: number
          contact_email?: string
          created_at?: string
          id?: string
          stripe_connect_id?: string | null
          stripe_onboarded?: boolean
          total_payouts?: number
          total_revenue?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      app_purchases: {
        Row: {
          amount_cents: number
          app_id: string
          created_at: string
          currency: string
          developer_id: string | null
          developer_payout_cents: number
          id: string
          platform_fee_cents: number
          purchase_type: string
          status: string
          stripe_checkout_session_id: string | null
          stripe_payment_intent_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          app_id: string
          created_at?: string
          currency?: string
          developer_id?: string | null
          developer_payout_cents?: number
          id?: string
          platform_fee_cents?: number
          purchase_type?: string
          status?: string
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          app_id?: string
          created_at?: string
          currency?: string
          developer_id?: string | null
          developer_payout_cents?: number
          id?: string
          platform_fee_cents?: number
          purchase_type?: string
          status?: string
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "app_purchases_app_id_fkey"
            columns: ["app_id"]
            isOneToOne: false
            referencedRelation: "marketplace_apps"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "app_purchases_developer_id_fkey"
            columns: ["developer_id"]
            isOneToOne: false
            referencedRelation: "app_developer_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      app_reviews: {
        Row: {
          app_id: string
          created_at: string
          id: string
          rating: number
          review_text: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          app_id: string
          created_at?: string
          id?: string
          rating: number
          review_text?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          app_id?: string
          created_at?: string
          id?: string
          rating?: number
          review_text?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "app_reviews_app_id_fkey"
            columns: ["app_id"]
            isOneToOne: false
            referencedRelation: "marketplace_apps"
            referencedColumns: ["id"]
          },
        ]
      }
      auto_campaigns: {
        Row: {
          campaign_type: string
          content_types: string[]
          created_at: string
          frequency: string
          id: string
          name: string
          next_post_at: string | null
          org_id: string | null
          posts_generated: number
          posts_per_week: number
          profession: string | null
          settings_json: NonNullable<Json>
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          campaign_type?: string
          content_types?: string[]
          created_at?: string
          frequency?: string
          id?: string
          name: string
          next_post_at?: string | null
          org_id?: string | null
          posts_generated?: number
          posts_per_week?: number
          profession?: string | null
          settings_json?: NonNullable<Json>
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          campaign_type?: string
          content_types?: string[]
          created_at?: string
          frequency?: string
          id?: string
          name?: string
          next_post_at?: string | null
          org_id?: string | null
          posts_generated?: number
          posts_per_week?: number
          profession?: string | null
          settings_json?: NonNullable<Json>
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "auto_campaigns_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_rules: {
        Row: {
          action_config: NonNullable<Json>
          action_type: string
          created_at: string
          enabled: boolean
          id: string
          org_id: string | null
          trigger_config: NonNullable<Json>
          trigger_type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_config?: NonNullable<Json>
          action_type: string
          created_at?: string
          enabled?: boolean
          id?: string
          org_id?: string | null
          trigger_config?: NonNullable<Json>
          trigger_type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          action_config?: NonNullable<Json>
          action_type?: string
          created_at?: string
          enabled?: boolean
          id?: string
          org_id?: string | null
          trigger_config?: NonNullable<Json>
          trigger_type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_rules_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_runs: {
        Row: {
          automation_id: string
          booking_id: string | null
          contact_id: string | null
          created_at: string
          executed_at: string | null
          id: string
          meta_data: Json | null
          scheduled_for: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          automation_id: string
          booking_id?: string | null
          contact_id?: string | null
          created_at?: string
          executed_at?: string | null
          id?: string
          meta_data?: Json | null
          scheduled_for?: string
          status?: string
          user_id: string
        }
        Update: {
          automation_id?: string
          booking_id?: string | null
          contact_id?: string | null
          created_at?: string
          executed_at?: string | null
          id?: string
          meta_data?: Json | null
          scheduled_for?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_runs_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "automation_rules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_runs_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_runs_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      autopilot_log: {
        Row: {
          action_type: string
          created_at: string
          description: string | null
          id: string
          meta_json: Json | null
          status: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          created_at?: string
          description?: string | null
          id?: string
          meta_json?: Json | null
          status?: string
          title: string
          user_id: string
        }
        Update: {
          action_type?: string
          created_at?: string
          description?: string | null
          id?: string
          meta_json?: Json | null
          status?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      autopilot_settings: {
        Row: {
          approval_mode: string
          created_at: string
          enabled: boolean
          estimate_reminders: boolean
          id: string
          lead_followup: boolean
          promotions: boolean
          review_requests: boolean
          social_posts: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approval_mode?: string
          created_at?: string
          enabled?: boolean
          estimate_reminders?: boolean
          id?: string
          lead_followup?: boolean
          promotions?: boolean
          review_requests?: boolean
          social_posts?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          approval_mode?: string
          created_at?: string
          enabled?: boolean
          estimate_reminders?: boolean
          id?: string
          lead_followup?: boolean
          promotions?: boolean
          review_requests?: boolean
          social_posts?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      availability_rules: {
        Row: {
          buffer_min: number
          created_at: string
          day_of_week: number
          end_time: string
          id: string
          org_id: string | null
          start_time: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          buffer_min?: number
          created_at?: string
          day_of_week: number
          end_time: string
          id?: string
          org_id?: string | null
          start_time: string
          user_id: string
        }
        Update: {
          buffer_min?: number
          created_at?: string
          day_of_week?: number
          end_time?: string
          id?: string
          org_id?: string | null
          start_time?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "availability_rules_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      beta_access: {
        Row: {
          created_at: string
          created_by_admin: string | null
          expiry_date: string
          granted_plan: string
          id: string
          is_active: boolean
          notes: string | null
          start_date: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by_admin?: string | null
          expiry_date: string
          granted_plan?: string
          id?: string
          is_active?: boolean
          notes?: string | null
          start_date?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by_admin?: string | null
          expiry_date?: string
          granted_plan?: string
          id?: string
          is_active?: boolean
          notes?: string | null
          start_date?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      beta_feedback: {
        Row: {
          admin_notes: string | null
          created_at: string
          device_type: string | null
          feature_tag: string | null
          feedback_type: Database["public"]["Enums"]["feedback_type"]
          id: string
          message: string
          meta_json: Json | null
          page_url: string | null
          screenshot_url: string | null
          status: Database["public"]["Enums"]["feedback_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          created_at?: string
          device_type?: string | null
          feature_tag?: string | null
          feedback_type?: Database["public"]["Enums"]["feedback_type"]
          id?: string
          message: string
          meta_json?: Json | null
          page_url?: string | null
          screenshot_url?: string | null
          status?: Database["public"]["Enums"]["feedback_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_notes?: string | null
          created_at?: string
          device_type?: string | null
          feature_tag?: string | null
          feedback_type?: Database["public"]["Enums"]["feedback_type"]
          id?: string
          message?: string
          meta_json?: Json | null
          page_url?: string | null
          screenshot_url?: string | null
          status?: Database["public"]["Enums"]["feedback_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      booking_services: {
        Row: {
          active: boolean
          created_at: string
          deposit_mode: string | null
          deposit_value: number | null
          description: string | null
          duration_min: number
          id: string
          name: string
          org_id: string | null
          price: number | null
          reminder_message: string | null
          reminder_months: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          deposit_mode?: string | null
          deposit_value?: number | null
          description?: string | null
          duration_min?: number
          id?: string
          name: string
          org_id?: string | null
          price?: number | null
          reminder_message?: string | null
          reminder_months?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          deposit_mode?: string | null
          deposit_value?: number | null
          description?: string | null
          duration_min?: number
          id?: string
          name?: string
          org_id?: string | null
          price?: number | null
          reminder_message?: string | null
          reminder_months?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_services_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          created_at: string
          customer_confirm_hash: string | null
          customer_confirmed_at: string | null
          customer_email: string | null
          customer_name: string
          customer_phone: string | null
          deposit_amount: number | null
          deposit_invoice_id: string | null
          deposit_received_at: string | null
          deposit_reminded_at: string | null
          deposit_status: string | null
          end_datetime: string
          from_customer: boolean
          id: string
          internal_notes: string | null
          lead_id: string | null
          notes: string | null
          org_id: string | null
          reminder_followup_id: string | null
          service_id: string | null
          start_datetime: string
          status: Database["public"]["Enums"]["booking_status"]
          timezone: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_confirm_hash?: string | null
          customer_confirmed_at?: string | null
          customer_email?: string | null
          customer_name: string
          customer_phone?: string | null
          deposit_amount?: number | null
          deposit_invoice_id?: string | null
          deposit_received_at?: string | null
          deposit_reminded_at?: string | null
          deposit_status?: string | null
          end_datetime: string
          from_customer?: boolean
          id?: string
          internal_notes?: string | null
          lead_id?: string | null
          notes?: string | null
          org_id?: string | null
          reminder_followup_id?: string | null
          service_id?: string | null
          start_datetime: string
          status?: Database["public"]["Enums"]["booking_status"]
          timezone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          customer_confirm_hash?: string | null
          customer_confirmed_at?: string | null
          customer_email?: string | null
          customer_name?: string
          customer_phone?: string | null
          deposit_amount?: number | null
          deposit_invoice_id?: string | null
          deposit_received_at?: string | null
          deposit_reminded_at?: string | null
          deposit_status?: string | null
          end_datetime?: string
          from_customer?: boolean
          id?: string
          internal_notes?: string | null
          lead_id?: string | null
          notes?: string | null
          org_id?: string | null
          reminder_followup_id?: string | null
          service_id?: string | null
          start_datetime?: string
          status?: Database["public"]["Enums"]["booking_status"]
          timezone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_deposit_invoice_id_fkey"
            columns: ["deposit_invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_reminder_followup_id_fkey"
            columns: ["reminder_followup_id"]
            isOneToOne: false
            referencedRelation: "scheduled_followups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "booking_services"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_kits: {
        Row: {
          created_at: string
          font_family: string | null
          id: string
          logo_url: string | null
          org_id: string | null
          primary_color: string | null
          secondary_color: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          font_family?: string | null
          id?: string
          logo_url?: string | null
          org_id?: string | null
          primary_color?: string | null
          secondary_color?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          font_family?: string | null
          id?: string
          logo_url?: string | null
          org_id?: string | null
          primary_color?: string | null
          secondary_color?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "brand_kits_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_logos: {
        Row: {
          clean_url: string | null
          created_at: string
          dark_url: string | null
          has_background: boolean
          ink: string | null
          original_url: string
          updated_at: string
          use_clean: boolean
          use_dark: boolean
          use_white: boolean
          user_id: string
          white_url: string | null
          brand_logo_main: string | null
        }
        ComputedFields: "brand_logo_main"
        Insert: {
          clean_url?: string | null
          created_at?: string
          dark_url?: string | null
          has_background?: boolean
          ink?: string | null
          original_url: string
          updated_at?: string
          use_clean?: boolean
          use_dark?: boolean
          use_white?: boolean
          user_id: string
          white_url?: string | null
        }
        Update: {
          clean_url?: string | null
          created_at?: string
          dark_url?: string | null
          has_background?: boolean
          ink?: string | null
          original_url?: string
          updated_at?: string
          use_clean?: boolean
          use_dark?: boolean
          use_white?: boolean
          user_id?: string
          white_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "brand_logos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "client_safe_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brand_logos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bug_issues: {
        Row: {
          created_at: string
          description: string | null
          feature_tag: string | null
          feedback_ids: string[] | null
          frequency_score: number
          id: string
          impact_score: number
          priority_level: Database["public"]["Enums"]["priority_level"]
          priority_score: number | null
          report_count: number
          resolved_at: string | null
          revenue_risk_score: number
          roadmap_status: Database["public"]["Enums"]["roadmap_status"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          feature_tag?: string | null
          feedback_ids?: string[] | null
          frequency_score?: number
          id?: string
          impact_score?: number
          priority_level?: Database["public"]["Enums"]["priority_level"]
          priority_score?: never
          report_count?: number
          resolved_at?: string | null
          revenue_risk_score?: number
          roadmap_status?: Database["public"]["Enums"]["roadmap_status"]
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          feature_tag?: string | null
          feedback_ids?: string[] | null
          frequency_score?: number
          id?: string
          impact_score?: number
          priority_level?: Database["public"]["Enums"]["priority_level"]
          priority_score?: never
          report_count?: number
          resolved_at?: string | null
          revenue_risk_score?: number
          roadmap_status?: Database["public"]["Enums"]["roadmap_status"]
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      business_bookings: {
        Row: {
          booking_date: string
          booking_time: string | null
          business_id: string
          created_at: string | null
          customer_email: string | null
          customer_name: string
          customer_phone: string | null
          id: string
          lead_id: string | null
          notes: string | null
          service_id: string | null
          source: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          booking_date: string
          booking_time?: string | null
          business_id: string
          created_at?: string | null
          customer_email?: string | null
          customer_name: string
          customer_phone?: string | null
          id?: string
          lead_id?: string | null
          notes?: string | null
          service_id?: string | null
          source?: string | null
          status?: string | null
        }
        Update: {
          booking_date?: string
          booking_time?: string | null
          business_id?: string
          created_at?: string | null
          customer_email?: string | null
          customer_name?: string
          customer_phone?: string | null
          id?: string
          lead_id?: string | null
          notes?: string | null
          service_id?: string | null
          source?: string | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_bookings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "ai_roi_metrics"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_bookings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_ai_entitlements"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_bookings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_pipeline_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_bookings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_plan_status"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_bookings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_bookings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_dashboard_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_bookings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_profile_context"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_bookings_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "business_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_bookings_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "copilot_lead_context"
            referencedColumns: ["lead_id"]
          },
          {
            foreignKeyName: "business_bookings_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      business_categories: {
        Row: {
          business_id: string
          category_key: string
          created_at: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          category_key: string
          created_at?: string | null
          id?: string
        }
        Update: {
          business_id?: string
          category_key?: string
          created_at?: string | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_categories_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "ai_roi_metrics"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_categories_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_ai_entitlements"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_categories_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_pipeline_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_categories_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_plan_status"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_categories_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_categories_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_dashboard_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_categories_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_profile_context"
            referencedColumns: ["business_id"]
          },
        ]
      }
      business_leads: {
        Row: {
          business_id: string
          created_at: string | null
          email: string | null
          full_name: string
          id: string
          message: string | null
          phone: string | null
          service_id: string | null
          source: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string | null
          email?: string | null
          full_name: string
          id?: string
          message?: string | null
          phone?: string | null
          service_id?: string | null
          source?: string | null
          status?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string | null
          email?: string | null
          full_name?: string
          id?: string
          message?: string | null
          phone?: string | null
          service_id?: string | null
          source?: string | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_leads_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "ai_roi_metrics"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_leads_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_ai_entitlements"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_leads_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_pipeline_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_leads_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_plan_status"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_leads_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_leads_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_dashboard_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_leads_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_profile_context"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_leads_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      business_notifications: {
        Row: {
          action_label: string | null
          body: string | null
          business_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string | null
          id: string
          is_read: boolean
          link: string | null
          source_key: string | null
          title: string
          type: string
          urgency: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action_label?: string | null
          body?: string | null
          business_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          is_read?: boolean
          link?: string | null
          source_key?: string | null
          title: string
          type: string
          urgency?: string
          user_id?: string | null
        }
        Update: {
          action_label?: string | null
          body?: string | null
          business_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          is_read?: boolean
          link?: string | null
          source_key?: string | null
          title?: string
          type?: string
          urgency?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_notifications_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "ai_roi_metrics"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_notifications_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_ai_entitlements"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_notifications_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_pipeline_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_notifications_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_plan_status"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_notifications_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_notifications_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_dashboard_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_notifications_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_profile_context"
            referencedColumns: ["business_id"]
          },
        ]
      }
      business_profiles: {
        Row: {
          bio: string | null
          booking_enabled: boolean | null
          business_id: string
          created_at: string | null
          cta_primary_text: string | null
          cta_secondary_text: string | null
          custom_domain: string | null
          headline: string | null
          id: string
          lead_form_enabled: boolean | null
          marketplace_enabled: boolean | null
          subheadline: string | null
          theme_color: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          booking_enabled?: boolean | null
          business_id: string
          created_at?: string | null
          cta_primary_text?: string | null
          cta_secondary_text?: string | null
          custom_domain?: string | null
          headline?: string | null
          id?: string
          lead_form_enabled?: boolean | null
          marketplace_enabled?: boolean | null
          subheadline?: string | null
          theme_color?: string | null
          updated_at?: string | null
        }
        Update: {
          bio?: string | null
          booking_enabled?: boolean | null
          business_id?: string
          created_at?: string | null
          cta_primary_text?: string | null
          cta_secondary_text?: string | null
          custom_domain?: string | null
          headline?: string | null
          id?: string
          lead_form_enabled?: boolean | null
          marketplace_enabled?: boolean | null
          subheadline?: string | null
          theme_color?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_profiles_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "ai_roi_metrics"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_profiles_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "business_ai_entitlements"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_profiles_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "business_pipeline_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_profiles_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "business_plan_status"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_profiles_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_profiles_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "copilot_dashboard_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_profiles_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "copilot_profile_context"
            referencedColumns: ["business_id"]
          },
        ]
      }
      business_reviews: {
        Row: {
          booking_id: string | null
          business_id: string
          created_at: string | null
          id: string
          is_approved: boolean | null
          rating: number
          review_text: string | null
          reviewer_name: string
          source: string | null
        }
        ComputedFields: never
        Insert: {
          booking_id?: string | null
          business_id: string
          created_at?: string | null
          id?: string
          is_approved?: boolean | null
          rating: number
          review_text?: string | null
          reviewer_name: string
          source?: string | null
        }
        Update: {
          booking_id?: string | null
          business_id?: string
          created_at?: string | null
          id?: string
          is_approved?: boolean | null
          rating?: number
          review_text?: string | null
          reviewer_name?: string
          source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_reviews_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "business_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_reviews_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "copilot_booking_context"
            referencedColumns: ["booking_id"]
          },
          {
            foreignKeyName: "business_reviews_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "ai_roi_metrics"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_reviews_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_ai_entitlements"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_reviews_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_pipeline_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_reviews_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_plan_status"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_reviews_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_reviews_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_dashboard_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_reviews_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_profile_context"
            referencedColumns: ["business_id"]
          },
        ]
      }
      business_subscriptions: {
        Row: {
          billing_cycle: string | null
          business_id: string
          created_at: string | null
          expires_at: string | null
          id: string
          plan_id: string
          started_at: string | null
          status: string | null
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
        }
        ComputedFields: never
        Insert: {
          billing_cycle?: string | null
          business_id: string
          created_at?: string | null
          expires_at?: string | null
          id?: string
          plan_id: string
          started_at?: string | null
          status?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
        }
        Update: {
          billing_cycle?: string | null
          business_id?: string
          created_at?: string | null
          expires_at?: string | null
          id?: string
          plan_id?: string
          started_at?: string | null
          status?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_subscriptions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "ai_roi_metrics"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_subscriptions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_ai_entitlements"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_subscriptions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_pipeline_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_subscriptions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_plan_status"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_subscriptions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_subscriptions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_dashboard_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_subscriptions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_profile_context"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      businesses: {
        Row: {
          business_name: string
          country: string | null
          cover_image_url: string | null
          created_at: string | null
          description: string | null
          email: string | null
          id: string
          is_active: boolean | null
          is_demo: boolean
          is_marketplace_visible: boolean | null
          latitude: number | null
          location_city: string | null
          location_region: string | null
          logo_url: string | null
          longitude: number | null
          owner_user_id: string
          phone: string | null
          slug: string
          updated_at: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          business_name: string
          country?: string | null
          cover_image_url?: string | null
          created_at?: string | null
          description?: string | null
          email?: string | null
          id?: string
          is_active?: boolean | null
          is_demo?: boolean
          is_marketplace_visible?: boolean | null
          latitude?: number | null
          location_city?: string | null
          location_region?: string | null
          logo_url?: string | null
          longitude?: number | null
          owner_user_id: string
          phone?: string | null
          slug: string
          updated_at?: string | null
          website?: string | null
        }
        Update: {
          business_name?: string
          country?: string | null
          cover_image_url?: string | null
          created_at?: string | null
          description?: string | null
          email?: string | null
          id?: string
          is_active?: boolean | null
          is_demo?: boolean
          is_marketplace_visible?: boolean | null
          latitude?: number | null
          location_city?: string | null
          location_region?: string | null
          logo_url?: string | null
          longitude?: number | null
          owner_user_id?: string
          phone?: string | null
          slug?: string
          updated_at?: string | null
          website?: string | null
        }
        Relationships: []
      }
      campaign_emails: {
        Row: {
          campaign_id: string
          created_at: string
          id: string
          lead_id: string
          scheduled_at: string | null
          sent_at: string | null
          status: Database["public"]["Enums"]["campaign_email_status"]
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          created_at?: string
          id?: string
          lead_id: string
          scheduled_at?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["campaign_email_status"]
        }
        Update: {
          campaign_id?: string
          created_at?: string
          id?: string
          lead_id?: string
          scheduled_at?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["campaign_email_status"]
        }
        Relationships: [
          {
            foreignKeyName: "campaign_emails_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_emails_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      campaigns: {
        Row: {
          created_at: string
          id: string
          name: string
          org_id: string | null
          status: Database["public"]["Enums"]["campaign_status"]
          template_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          org_id?: string | null
          status?: Database["public"]["Enums"]["campaign_status"]
          template_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          org_id?: string | null
          status?: Database["public"]["Enums"]["campaign_status"]
          template_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaigns_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaigns_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "email_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      cards: {
        Row: {
          company: string | null
          created_at: string
          id: string
          is_primary: boolean
          is_team_card: boolean
          label: string | null
          org_id: string | null
          profession_id: string | null
          published_at: string | null
          sections_json: NonNullable<Json>
          slug: string | null
          status: Database["public"]["Enums"]["card_status"]
          team_member_id: string | null
          theme_json: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company?: string | null
          created_at?: string
          id?: string
          is_primary?: boolean
          is_team_card?: boolean
          label?: string | null
          org_id?: string | null
          profession_id?: string | null
          published_at?: string | null
          sections_json?: NonNullable<Json>
          slug?: string | null
          status?: Database["public"]["Enums"]["card_status"]
          team_member_id?: string | null
          theme_json?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          company?: string | null
          created_at?: string
          id?: string
          is_primary?: boolean
          is_team_card?: boolean
          label?: string | null
          org_id?: string | null
          profession_id?: string | null
          published_at?: string | null
          sections_json?: NonNullable<Json>
          slug?: string | null
          status?: Database["public"]["Enums"]["card_status"]
          team_member_id?: string | null
          theme_json?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cards_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cards_profession_id_fkey"
            columns: ["profession_id"]
            isOneToOne: false
            referencedRelation: "professions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cards_team_member_id_fkey"
            columns: ["team_member_id"]
            isOneToOne: false
            referencedRelation: "client_safe_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cards_team_member_id_fkey"
            columns: ["team_member_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      client_portal_messages: {
        Row: {
          created_at: string
          id: string
          lead_id: string
          message: string
          read_at: string | null
          sender: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lead_id: string
          message: string
          read_at?: string | null
          sender?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          lead_id?: string
          message?: string
          read_at?: string | null
          sender?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_portal_messages_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      client_portal_tokens: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          lead_id: string
          token: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          id?: string
          lead_id: string
          token?: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          lead_id?: string
          token?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_portal_tokens_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      client_profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          id: string
          name: string | null
          phone: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          id?: string
          name?: string | null
          phone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          id?: string
          name?: string | null
          phone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      contact_activities: {
        Row: {
          activity_type: string
          created_at: string
          created_by_user_id: string | null
          description: string | null
          id: string
          lead_id: string
          occurred_at: string
          org_id: string | null
          related_id: string | null
          sender_unconfirmed: boolean
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity_type: string
          created_at?: string
          created_by_user_id?: string | null
          description?: string | null
          id?: string
          lead_id: string
          occurred_at?: string
          org_id?: string | null
          related_id?: string | null
          sender_unconfirmed?: boolean
          title: string
          user_id: string
        }
        Update: {
          activity_type?: string
          created_at?: string
          created_by_user_id?: string | null
          description?: string | null
          id?: string
          lead_id?: string
          occurred_at?: string
          org_id?: string | null
          related_id?: string | null
          sender_unconfirmed?: boolean
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_activities_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_activities_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_tags: {
        Row: {
          created_at: string
          lead_id: string
          tag_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          lead_id: string
          tag_id: string
        }
        Update: {
          created_at?: string
          lead_id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_tags_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id"]
          },
        ]
      }
      copilot_auto_reply_settings: {
        Row: {
          auto_follow_up_enabled: boolean
          auto_reply_enabled: boolean
          auto_reply_scope: string
          business_hours_end: string
          business_hours_only: boolean
          business_hours_start: string
          business_id: string
          created_at: string
          id: string
          min_lead_score: number | null
          reply_tone: string
          review_before_send: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auto_follow_up_enabled?: boolean
          auto_reply_enabled?: boolean
          auto_reply_scope?: string
          business_hours_end?: string
          business_hours_only?: boolean
          business_hours_start?: string
          business_id: string
          created_at?: string
          id?: string
          min_lead_score?: number | null
          reply_tone?: string
          review_before_send?: boolean
          updated_at?: string
        }
        Update: {
          auto_follow_up_enabled?: boolean
          auto_reply_enabled?: boolean
          auto_reply_scope?: string
          business_hours_end?: string
          business_hours_only?: boolean
          business_hours_start?: string
          business_id?: string
          created_at?: string
          id?: string
          min_lead_score?: number | null
          reply_tone?: string
          review_before_send?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "copilot_auto_reply_settings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "ai_roi_metrics"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "copilot_auto_reply_settings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "business_ai_entitlements"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "copilot_auto_reply_settings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "business_pipeline_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "copilot_auto_reply_settings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "business_plan_status"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "copilot_auto_reply_settings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "copilot_auto_reply_settings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "copilot_dashboard_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "copilot_auto_reply_settings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "copilot_profile_context"
            referencedColumns: ["business_id"]
          },
        ]
      }
      copilot_reply_log: {
        Row: {
          booking_id: string | null
          business_id: string
          created_at: string
          generated_content: string
          id: string
          lead_id: string | null
          message_type: string
          sent_at: string | null
          was_auto_sent: boolean
          was_user_edited: boolean
        }
        ComputedFields: never
        Insert: {
          booking_id?: string | null
          business_id: string
          created_at?: string
          generated_content: string
          id?: string
          lead_id?: string | null
          message_type?: string
          sent_at?: string | null
          was_auto_sent?: boolean
          was_user_edited?: boolean
        }
        Update: {
          booking_id?: string | null
          business_id?: string
          created_at?: string
          generated_content?: string
          id?: string
          lead_id?: string | null
          message_type?: string
          sent_at?: string | null
          was_auto_sent?: boolean
          was_user_edited?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "copilot_reply_log_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "business_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "copilot_reply_log_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "copilot_booking_context"
            referencedColumns: ["booking_id"]
          },
          {
            foreignKeyName: "copilot_reply_log_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "ai_roi_metrics"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "copilot_reply_log_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_ai_entitlements"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "copilot_reply_log_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_pipeline_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "copilot_reply_log_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_plan_status"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "copilot_reply_log_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "copilot_reply_log_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_dashboard_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "copilot_reply_log_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_profile_context"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "copilot_reply_log_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "business_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "copilot_reply_log_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "copilot_lead_context"
            referencedColumns: ["lead_id"]
          },
        ]
      }
      custom_palettes: {
        Row: {
          created_at: string
          id: string
          name: string
          palette: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          palette?: NonNullable<Json>
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          palette?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      customer_referral_codes: {
        Row: {
          code: string
          created_at: string
          id: string
          lead_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          lead_id: string
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          lead_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_referral_codes_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_referrals: {
        Row: {
          code_id: string
          created_at: string
          friend_rewarded_at: string | null
          id: string
          referred_lead_id: string
          referrer_lead_id: string
          referrer_rewarded_at: string | null
          reward_text: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code_id: string
          created_at?: string
          friend_rewarded_at?: string | null
          id?: string
          referred_lead_id: string
          referrer_lead_id: string
          referrer_rewarded_at?: string | null
          reward_text: string
          user_id: string
        }
        Update: {
          code_id?: string
          created_at?: string
          friend_rewarded_at?: string | null
          id?: string
          referred_lead_id?: string
          referrer_lead_id?: string
          referrer_rewarded_at?: string | null
          reward_text?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_referrals_code_id_fkey"
            columns: ["code_id"]
            isOneToOne: false
            referencedRelation: "customer_referral_codes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_referrals_referred_lead_id_fkey"
            columns: ["referred_lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_referrals_referrer_lead_id_fkey"
            columns: ["referrer_lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_waitlist: {
        Row: {
          area: string
          created_at: string
          email: string
          id: string
          trade: string
        }
        ComputedFields: never
        Insert: {
          area: string
          created_at?: string
          email: string
          id?: string
          trade: string
        }
        Update: {
          area?: string
          created_at?: string
          email?: string
          id?: string
          trade?: string
        }
        Relationships: []
      }
      daily_metrics: {
        Row: {
          bookings_count: number
          card_views: number
          created_at: string
          estimates_sent: number
          id: string
          jobs_completed: number
          leads_count: number
          metric_date: string
          org_id: string | null
          qr_scans: number
          referrals_count: number
          revenue: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bookings_count?: number
          card_views?: number
          created_at?: string
          estimates_sent?: number
          id?: string
          jobs_completed?: number
          leads_count?: number
          metric_date?: string
          org_id?: string | null
          qr_scans?: number
          referrals_count?: number
          revenue?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          bookings_count?: number
          card_views?: number
          created_at?: string
          estimates_sent?: number
          id?: string
          jobs_completed?: number
          leads_count?: number
          metric_date?: string
          org_id?: string | null
          qr_scans?: number
          referrals_count?: number
          revenue?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_metrics_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_notes: {
        Row: {
          content: string
          created_at: string
          id: string
          is_completed: boolean
          note_date: string
          note_type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          is_completed?: boolean
          note_date?: string
          note_type?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          is_completed?: boolean
          note_date?: string
          note_type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      email_confirmation_tokens: {
        Row: {
          created_at: string
          email: string
          expires_at: string
          id: string
          token_hash: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          expires_at: string
          id?: string
          token_hash: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          token_hash?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_confirmation_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "client_safe_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_confirmation_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_sequence_enrollments: {
        Row: {
          cancel_reason: string | null
          cancelled_at: string | null
          completed_at: string | null
          created_at: string
          current_step: number
          enrolled_at: string
          id: string
          last_email_at: string | null
          sequence_id: string
          status: Database["public"]["Enums"]["enrollment_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          completed_at?: string | null
          created_at?: string
          current_step?: number
          enrolled_at?: string
          id?: string
          last_email_at?: string | null
          sequence_id: string
          status?: Database["public"]["Enums"]["enrollment_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          completed_at?: string | null
          created_at?: string
          current_step?: number
          enrolled_at?: string
          id?: string
          last_email_at?: string | null
          sequence_id?: string
          status?: Database["public"]["Enums"]["enrollment_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_sequence_enrollments_sequence_id_fkey"
            columns: ["sequence_id"]
            isOneToOne: false
            referencedRelation: "email_sequences"
            referencedColumns: ["id"]
          },
        ]
      }
      email_sequence_events: {
        Row: {
          created_at: string
          enrollment_id: string
          event_type: string
          id: string
          meta_data: Json | null
          step_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enrollment_id: string
          event_type: string
          id?: string
          meta_data?: Json | null
          step_id?: string | null
        }
        Update: {
          created_at?: string
          enrollment_id?: string
          event_type?: string
          id?: string
          meta_data?: Json | null
          step_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "email_sequence_events_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "email_sequence_enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_sequence_events_step_id_fkey"
            columns: ["step_id"]
            isOneToOne: false
            referencedRelation: "email_sequence_steps"
            referencedColumns: ["id"]
          },
        ]
      }
      email_sequence_steps: {
        Row: {
          body: string
          created_at: string
          delay_hours: number
          enabled: boolean
          id: string
          sequence_id: string
          step_number: number
          stop_conditions: NonNullable<Json>
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          delay_hours?: number
          enabled?: boolean
          id?: string
          sequence_id: string
          step_number?: number
          stop_conditions?: NonNullable<Json>
          subject: string
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          delay_hours?: number
          enabled?: boolean
          id?: string
          sequence_id?: string
          step_number?: number
          stop_conditions?: NonNullable<Json>
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_sequence_steps_sequence_id_fkey"
            columns: ["sequence_id"]
            isOneToOne: false
            referencedRelation: "email_sequences"
            referencedColumns: ["id"]
          },
        ]
      }
      email_sequences: {
        Row: {
          created_at: string
          description: string | null
          id: string
          max_emails_per_day: number
          name: string
          status: Database["public"]["Enums"]["sequence_status"]
          trigger_config: NonNullable<Json>
          trigger_type: Database["public"]["Enums"]["sequence_trigger"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          max_emails_per_day?: number
          name: string
          status?: Database["public"]["Enums"]["sequence_status"]
          trigger_config?: NonNullable<Json>
          trigger_type?: Database["public"]["Enums"]["sequence_trigger"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          max_emails_per_day?: number
          name?: string
          status?: Database["public"]["Enums"]["sequence_status"]
          trigger_config?: NonNullable<Json>
          trigger_type?: Database["public"]["Enums"]["sequence_trigger"]
          updated_at?: string
        }
        Relationships: []
      }
      email_templates: {
        Row: {
          body: string
          created_at: string
          id: string
          name: string
          org_id: string | null
          subject: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          name: string
          org_id?: string | null
          subject: string
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          name?: string
          org_id?: string | null
          subject?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_templates_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      estimate_duty_log: {
        Row: {
          created_at: string
          event_type: string
          id: string
          lead_id: string | null
          response_time_minutes: number | null
          user_id: string
          was_on_duty: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type?: string
          id?: string
          lead_id?: string | null
          response_time_minutes?: number | null
          user_id: string
          was_on_duty?: boolean
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          lead_id?: string | null
          response_time_minutes?: number | null
          user_id?: string
          was_on_duty?: boolean
        }
        Relationships: []
      }
      estimate_duty_services: {
        Row: {
          created_at: string
          id: string
          service_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          service_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          service_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "estimate_duty_services_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "booking_services"
            referencedColumns: ["id"]
          },
        ]
      }
      estimate_duty_status: {
        Row: {
          accepted_leads_count: number
          auto_off_after_hours: number | null
          auto_off_outside_hours: boolean
          available_until: string | null
          avg_response_minutes: number | null
          completed_estimates_count: number
          created_at: string
          duty_type: string
          id: string
          is_on_duty: boolean
          last_response_at: string | null
          lat: number | null
          leads_received: number
          lng: number | null
          max_leads: number | null
          missed_leads_count: number
          service_radius_km: number | null
          service_types: string[] | null
          updated_at: string
          user_id: string
          went_on_duty_at: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_leads_count?: number
          auto_off_after_hours?: number | null
          auto_off_outside_hours?: boolean
          available_until?: string | null
          avg_response_minutes?: number | null
          completed_estimates_count?: number
          created_at?: string
          duty_type?: string
          id?: string
          is_on_duty?: boolean
          last_response_at?: string | null
          lat?: number | null
          leads_received?: number
          lng?: number | null
          max_leads?: number | null
          missed_leads_count?: number
          service_radius_km?: number | null
          service_types?: string[] | null
          updated_at?: string
          user_id: string
          went_on_duty_at?: string | null
        }
        Update: {
          accepted_leads_count?: number
          auto_off_after_hours?: number | null
          auto_off_outside_hours?: boolean
          available_until?: string | null
          avg_response_minutes?: number | null
          completed_estimates_count?: number
          created_at?: string
          duty_type?: string
          id?: string
          is_on_duty?: boolean
          last_response_at?: string | null
          lat?: number | null
          leads_received?: number
          lng?: number | null
          max_leads?: number | null
          missed_leads_count?: number
          service_radius_km?: number | null
          service_types?: string[] | null
          updated_at?: string
          user_id?: string
          went_on_duty_at?: string | null
        }
        Relationships: []
      }
      estimate_line_items: {
        Row: {
          calc_depth: number
          calc_length: number
          calc_mode: string
          calc_width: number
          created_at: string
          description: string | null
          estimate_id: string
          id: string
          is_optional: boolean
          labor_hours: number | null
          labor_rate: number | null
          line_total: number
          markup_percent: number | null
          material_cost: number | null
          quantity: number
          section_id: string | null
          sort_order: number
          tax_percent: number | null
          title: string
          unit: string | null
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          calc_depth?: number
          calc_length?: number
          calc_mode?: string
          calc_width?: number
          created_at?: string
          description?: string | null
          estimate_id: string
          id?: string
          is_optional?: boolean
          labor_hours?: number | null
          labor_rate?: number | null
          line_total?: number
          markup_percent?: number | null
          material_cost?: number | null
          quantity?: number
          section_id?: string | null
          sort_order?: number
          tax_percent?: number | null
          title: string
          unit?: string | null
          unit_price?: number
        }
        Update: {
          calc_depth?: number
          calc_length?: number
          calc_mode?: string
          calc_width?: number
          created_at?: string
          description?: string | null
          estimate_id?: string
          id?: string
          is_optional?: boolean
          labor_hours?: number | null
          labor_rate?: number | null
          line_total?: number
          markup_percent?: number | null
          material_cost?: number | null
          quantity?: number
          section_id?: string | null
          sort_order?: number
          tax_percent?: number | null
          title?: string
          unit?: string | null
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "estimate_line_items_estimate_id_fkey"
            columns: ["estimate_id"]
            isOneToOne: false
            referencedRelation: "estimates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estimate_line_items_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "estimate_sections"
            referencedColumns: ["id"]
          },
        ]
      }
      estimate_matches: {
        Row: {
          created_at: string
          estimate_request_id: string
          id: string
          lead_id: string | null
          match_score: number
          notified_at: string | null
          priority_rank: number
          responded_at: string | null
          response_deadline_at: string | null
          status: string
          updated_at: string
          user_id: string
          was_notified: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estimate_request_id: string
          id?: string
          lead_id?: string | null
          match_score?: number
          notified_at?: string | null
          priority_rank?: number
          responded_at?: string | null
          response_deadline_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
          was_notified?: boolean
        }
        Update: {
          created_at?: string
          estimate_request_id?: string
          id?: string
          lead_id?: string | null
          match_score?: number
          notified_at?: string | null
          priority_rank?: number
          responded_at?: string | null
          response_deadline_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          was_notified?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "estimate_matches_estimate_request_id_fkey"
            columns: ["estimate_request_id"]
            isOneToOne: false
            referencedRelation: "estimate_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      estimate_photos: {
        Row: {
          caption: string | null
          created_at: string
          estimate_id: string
          file_name: string
          file_path: string
          id: string
          line_item_id: string | null
          sort_order: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          created_at?: string
          estimate_id: string
          file_name: string
          file_path: string
          id?: string
          line_item_id?: string | null
          sort_order?: number | null
          user_id: string
        }
        Update: {
          caption?: string | null
          created_at?: string
          estimate_id?: string
          file_name?: string
          file_path?: string
          id?: string
          line_item_id?: string | null
          sort_order?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "estimate_photos_estimate_id_fkey"
            columns: ["estimate_id"]
            isOneToOne: false
            referencedRelation: "estimates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estimate_photos_line_item_id_fkey"
            columns: ["line_item_id"]
            isOneToOne: false
            referencedRelation: "estimate_line_items"
            referencedColumns: ["id"]
          },
        ]
      }
      estimate_presets: {
        Row: {
          created_at: string
          id: string
          name: string
          preset_type: string
          sort_order: number
          user_id: string
          value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          preset_type: string
          sort_order?: number
          user_id: string
          value?: number
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          preset_type?: string
          sort_order?: number
          user_id?: string
          value?: number
        }
        Relationships: []
      }
      estimate_requests: {
        Row: {
          budget: string | null
          category: string | null
          city: string | null
          created_at: string
          id: string
          lead_quality_score: number | null
          location: string | null
          profession: string | null
          request_details: string | null
          requester_email: string | null
          requester_name: string
          requester_phone: string | null
          service_needed: string | null
          source: string
          status: string
          timeline: string | null
          tracking_token: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          budget?: string | null
          category?: string | null
          city?: string | null
          created_at?: string
          id?: string
          lead_quality_score?: number | null
          location?: string | null
          profession?: string | null
          request_details?: string | null
          requester_email?: string | null
          requester_name: string
          requester_phone?: string | null
          service_needed?: string | null
          source?: string
          status?: string
          timeline?: string | null
          tracking_token?: string | null
          updated_at?: string
        }
        Update: {
          budget?: string | null
          category?: string | null
          city?: string | null
          created_at?: string
          id?: string
          lead_quality_score?: number | null
          location?: string | null
          profession?: string | null
          request_details?: string | null
          requester_email?: string | null
          requester_name?: string
          requester_phone?: string | null
          service_needed?: string | null
          source?: string
          status?: string
          timeline?: string | null
          tracking_token?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      estimate_sections: {
        Row: {
          created_at: string
          estimate_id: string
          id: string
          name: string
          notes: string | null
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estimate_id: string
          id?: string
          name: string
          notes?: string | null
          sort_order?: number
        }
        Update: {
          created_at?: string
          estimate_id?: string
          id?: string
          name?: string
          notes?: string | null
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "estimate_sections_estimate_id_fkey"
            columns: ["estimate_id"]
            isOneToOne: false
            referencedRelation: "estimates"
            referencedColumns: ["id"]
          },
        ]
      }
      estimate_templates: {
        Row: {
          created_at: string
          default_job_type: string
          id: string
          name: string
          sections_json: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_job_type?: string
          id?: string
          name: string
          sections_json?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          default_job_type?: string
          id?: string
          name?: string
          sections_json?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      estimates: {
        Row: {
          approved_at: string | null
          booking_id: string | null
          converted_booking_id: string | null
          created_at: string
          declined_at: string | null
          deposit_amount: number
          deposit_percent: number
          discount_amount: number
          discount_percent: number
          estimate_number: string
          expiry_date: string | null
          grand_total: number
          id: string
          internal_notes: string | null
          issue_date: string
          job_address: string | null
          job_type: string | null
          labor_total: number
          lead_id: string | null
          markup_total: number
          material_total: number
          notes: string | null
          org_id: string | null
          response_name: string | null
          response_note: string | null
          scope_of_work: string | null
          sent_at: string | null
          share_token: string | null
          status: Database["public"]["Enums"]["estimate_status"]
          subtotal: number
          tax_total: number
          template_key: string | null
          terms_conditions: string | null
          updated_at: string
          user_id: string
          viewed_at: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          booking_id?: string | null
          converted_booking_id?: string | null
          created_at?: string
          declined_at?: string | null
          deposit_amount?: number
          deposit_percent?: number
          discount_amount?: number
          discount_percent?: number
          estimate_number: string
          expiry_date?: string | null
          grand_total?: number
          id?: string
          internal_notes?: string | null
          issue_date?: string
          job_address?: string | null
          job_type?: string | null
          labor_total?: number
          lead_id?: string | null
          markup_total?: number
          material_total?: number
          notes?: string | null
          org_id?: string | null
          response_name?: string | null
          response_note?: string | null
          scope_of_work?: string | null
          sent_at?: string | null
          share_token?: string | null
          status?: Database["public"]["Enums"]["estimate_status"]
          subtotal?: number
          tax_total?: number
          template_key?: string | null
          terms_conditions?: string | null
          updated_at?: string
          user_id: string
          viewed_at?: string | null
        }
        Update: {
          approved_at?: string | null
          booking_id?: string | null
          converted_booking_id?: string | null
          created_at?: string
          declined_at?: string | null
          deposit_amount?: number
          deposit_percent?: number
          discount_amount?: number
          discount_percent?: number
          estimate_number?: string
          expiry_date?: string | null
          grand_total?: number
          id?: string
          internal_notes?: string | null
          issue_date?: string
          job_address?: string | null
          job_type?: string | null
          labor_total?: number
          lead_id?: string | null
          markup_total?: number
          material_total?: number
          notes?: string | null
          org_id?: string | null
          response_name?: string | null
          response_note?: string | null
          scope_of_work?: string | null
          sent_at?: string | null
          share_token?: string | null
          status?: Database["public"]["Enums"]["estimate_status"]
          subtotal?: number
          tax_total?: number
          template_key?: string | null
          terms_conditions?: string | null
          updated_at?: string
          user_id?: string
          viewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "estimates_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estimates_converted_booking_id_fkey"
            columns: ["converted_booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estimates_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estimates_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number
          category: string
          created_at: string
          date: string
          description: string
          id: string
          is_billable: boolean
          job_id: string | null
          notes: string | null
          org_id: string | null
          receipt_url: string | null
          updated_at: string
          user_id: string
          vendor: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number
          category?: string
          created_at?: string
          date?: string
          description: string
          id?: string
          is_billable?: boolean
          job_id?: string | null
          notes?: string | null
          org_id?: string | null
          receipt_url?: string | null
          updated_at?: string
          user_id: string
          vendor?: string | null
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          date?: string
          description?: string
          id?: string
          is_billable?: boolean
          job_id?: string | null
          notes?: string | null
          org_id?: string | null
          receipt_url?: string | null
          updated_at?: string
          user_id?: string
          vendor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expenses_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      first_lead_guarantee: {
        Row: {
          activated_at: string
          created_at: string
          deadline_at: string
          first_lead_at: string | null
          first_response_at: string | null
          id: string
          matched_request_id: string | null
          status: string
          test_lead_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string
          created_at?: string
          deadline_at?: string
          first_lead_at?: string | null
          first_response_at?: string | null
          id?: string
          matched_request_id?: string | null
          status?: string
          test_lead_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          activated_at?: string
          created_at?: string
          deadline_at?: string
          first_lead_at?: string | null
          first_response_at?: string | null
          id?: string
          matched_request_id?: string | null
          status?: string
          test_lead_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      followup_steps: {
        Row: {
          body: string
          created_at: string
          delay_minutes: number
          enabled: boolean
          id: string
          step_number: number
          subject: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          delay_minutes?: number
          enabled?: boolean
          id?: string
          step_number?: number
          subject?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          delay_minutes?: number
          enabled?: boolean
          id?: string
          step_number?: number
          subject?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      followup_variants: {
        Row: {
          body: string
          created_at: string
          id: string
          step_id: string
          subject: string
          updated_at: string
          variant_key: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          step_id: string
          subject: string
          updated_at?: string
          variant_key: string
          weight?: number
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          step_id?: string
          subject?: string
          updated_at?: string
          variant_key?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "followup_variants_step_id_fkey"
            columns: ["step_id"]
            isOneToOne: false
            referencedRelation: "followup_steps"
            referencedColumns: ["id"]
          },
        ]
      }
      google_business_sync: {
        Row: {
          business_name: string | null
          created_at: string
          id: string
          last_synced_at: string | null
          org_id: string | null
          place_id: string | null
          status: string
          sync_info: boolean
          sync_photos: boolean
          sync_reviews: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          business_name?: string | null
          created_at?: string
          id?: string
          last_synced_at?: string | null
          org_id?: string | null
          place_id?: string | null
          status?: string
          sync_info?: boolean
          sync_photos?: boolean
          sync_reviews?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          business_name?: string | null
          created_at?: string
          id?: string
          last_synced_at?: string | null
          org_id?: string | null
          place_id?: string | null
          status?: string
          sync_info?: boolean
          sync_photos?: boolean
          sync_reviews?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "google_business_sync_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      growth_automation_log: {
        Row: {
          action_type: string
          created_at: string
          id: string
          result_json: Json | null
          status: string
          target_contact_id: string | null
          target_user_id: string | null
          workflow_id: string | null
        }
        ComputedFields: never
        Insert: {
          action_type: string
          created_at?: string
          id?: string
          result_json?: Json | null
          status?: string
          target_contact_id?: string | null
          target_user_id?: string | null
          workflow_id?: string | null
        }
        Update: {
          action_type?: string
          created_at?: string
          id?: string
          result_json?: Json | null
          status?: string
          target_contact_id?: string | null
          target_user_id?: string | null
          workflow_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "growth_automation_log_target_contact_id_fkey"
            columns: ["target_contact_id"]
            isOneToOne: false
            referencedRelation: "outreach_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "growth_automation_log_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "growth_automation_workflows"
            referencedColumns: ["id"]
          },
        ]
      }
      growth_automation_workflows: {
        Row: {
          action_config: NonNullable<Json>
          created_at: string
          created_by: string
          id: string
          name: string
          stats_json: NonNullable<Json>
          status: string
          trigger_config: NonNullable<Json>
          updated_at: string
          workflow_type: string
        }
        ComputedFields: never
        Insert: {
          action_config?: NonNullable<Json>
          created_at?: string
          created_by: string
          id?: string
          name: string
          stats_json?: NonNullable<Json>
          status?: string
          trigger_config?: NonNullable<Json>
          updated_at?: string
          workflow_type?: string
        }
        Update: {
          action_config?: NonNullable<Json>
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          stats_json?: NonNullable<Json>
          status?: string
          trigger_config?: NonNullable<Json>
          updated_at?: string
          workflow_type?: string
        }
        Relationships: []
      }
      installed_apps: {
        Row: {
          app_id: string
          config: Json | null
          enabled: boolean
          id: string
          installed_at: string
          org_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          app_id: string
          config?: Json | null
          enabled?: boolean
          id?: string
          installed_at?: string
          org_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          app_id?: string
          config?: Json | null
          enabled?: boolean
          id?: string
          installed_at?: string
          org_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "installed_apps_app_id_fkey"
            columns: ["app_id"]
            isOneToOne: false
            referencedRelation: "marketplace_apps"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "installed_apps_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      interview_insights: {
        Row: {
          action_status: string
          category: string
          created_at: string
          id: string
          insight_text: string
          interview_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_status?: string
          category: string
          created_at?: string
          id?: string
          insight_text: string
          interview_id: string
          updated_at?: string
        }
        Update: {
          action_status?: string
          category?: string
          created_at?: string
          id?: string
          insight_text?: string
          interview_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "interview_insights_interview_id_fkey"
            columns: ["interview_id"]
            isOneToOne: false
            referencedRelation: "user_interviews"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_line_items: {
        Row: {
          created_at: string
          description: string | null
          id: string
          invoice_id: string
          line_total: number
          quantity: number
          sort_order: number
          title: string
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          invoice_id: string
          line_total?: number
          quantity?: number
          sort_order?: number
          title: string
          unit_price?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          invoice_id?: string
          line_total?: number
          quantity?: number
          sort_order?: number
          title?: string
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_line_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          invoice_id: string
          notes: string | null
          paid_at: string
          payment_method: string
          payment_reference: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          id?: string
          invoice_id: string
          notes?: string | null
          paid_at?: string
          payment_method?: string
          payment_reference?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          invoice_id?: string
          notes?: string | null
          paid_at?: string
          payment_method?: string
          payment_reference?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoice_payments_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          amount_paid: number
          created_at: string
          customer_reported_at: string | null
          customer_reported_method: string | null
          customer_reported_note: string | null
          customer_reported_reference: string | null
          discount_amount: number
          due_date: string | null
          estimate_id: string | null
          grand_total: number
          id: string
          invoice_number: string
          issue_date: string
          job_id: string | null
          last_reminder_at: string | null
          lead_id: string | null
          notes: string | null
          org_id: string | null
          paid_at: string | null
          payment_method: string | null
          payment_reference: string | null
          payment_token: string | null
          reminder_count: number
          sent_at: string | null
          status: Database["public"]["Enums"]["invoice_status"]
          stripe_payment_intent_id: string | null
          subtotal: number
          tax_percent: number
          tax_total: number
          terms: string | null
          updated_at: string
          user_id: string
          viewed_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount_paid?: number
          created_at?: string
          customer_reported_at?: string | null
          customer_reported_method?: string | null
          customer_reported_note?: string | null
          customer_reported_reference?: string | null
          discount_amount?: number
          due_date?: string | null
          estimate_id?: string | null
          grand_total?: number
          id?: string
          invoice_number: string
          issue_date?: string
          job_id?: string | null
          last_reminder_at?: string | null
          lead_id?: string | null
          notes?: string | null
          org_id?: string | null
          paid_at?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          payment_token?: string | null
          reminder_count?: number
          sent_at?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          stripe_payment_intent_id?: string | null
          subtotal?: number
          tax_percent?: number
          tax_total?: number
          terms?: string | null
          updated_at?: string
          user_id: string
          viewed_at?: string | null
        }
        Update: {
          amount_paid?: number
          created_at?: string
          customer_reported_at?: string | null
          customer_reported_method?: string | null
          customer_reported_note?: string | null
          customer_reported_reference?: string | null
          discount_amount?: number
          due_date?: string | null
          estimate_id?: string | null
          grand_total?: number
          id?: string
          invoice_number?: string
          issue_date?: string
          job_id?: string | null
          last_reminder_at?: string | null
          lead_id?: string | null
          notes?: string | null
          org_id?: string | null
          paid_at?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          payment_token?: string | null
          reminder_count?: number
          sent_at?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          stripe_payment_intent_id?: string | null
          subtotal?: number
          tax_percent?: number
          tax_total?: number
          terms?: string | null
          updated_at?: string
          user_id?: string
          viewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_estimate_id_fkey"
            columns: ["estimate_id"]
            isOneToOne: false
            referencedRelation: "estimates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      job_materials: {
        Row: {
          created_at: string
          id: string
          job_id: string
          name: string
          notes: string | null
          quantity: number
          unit_cost: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          job_id: string
          name: string
          notes?: string | null
          quantity?: number
          unit_cost?: number
        }
        Update: {
          created_at?: string
          id?: string
          job_id?: string
          name?: string
          notes?: string | null
          quantity?: number
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "job_materials_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      job_photos: {
        Row: {
          caption: string | null
          category: string
          created_at: string
          id: string
          job_id: string
          photo_url: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          category?: string
          created_at?: string
          id?: string
          job_id: string
          photo_url: string
          user_id: string
        }
        Update: {
          caption?: string | null
          category?: string
          created_at?: string
          id?: string
          job_id?: string
          photo_url?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_photos_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      job_request_responses: {
        Row: {
          availability: string | null
          created_at: string
          estimate_request_id: string
          id: string
          message: string
          price_estimate: number | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          availability?: string | null
          created_at?: string
          estimate_request_id: string
          id?: string
          message?: string
          price_estimate?: number | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          availability?: string | null
          created_at?: string
          estimate_request_id?: string
          id?: string
          message?: string
          price_estimate?: number | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_request_responses_estimate_request_id_fkey"
            columns: ["estimate_request_id"]
            isOneToOne: false
            referencedRelation: "estimate_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      job_tasks: {
        Row: {
          assigned_to_user_id: string | null
          created_at: string
          due_date: string | null
          id: string
          job_id: string
          notes: string | null
          sort_order: number
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          assigned_to_user_id?: string | null
          created_at?: string
          due_date?: string | null
          id?: string
          job_id: string
          notes?: string | null
          sort_order?: number
          status?: string
          title: string
        }
        Update: {
          assigned_to_user_id?: string | null
          created_at?: string
          due_date?: string | null
          id?: string
          job_id?: string
          notes?: string | null
          sort_order?: number
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_tasks_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          actual_end: string | null
          actual_start: string | null
          booking_id: string | null
          created_at: string
          estimate_id: string | null
          id: string
          internal_notes: string | null
          job_address: string | null
          job_number: string
          job_type: string | null
          lead_id: string | null
          notes: string | null
          org_id: string | null
          scheduled_end: string | null
          scheduled_start: string | null
          signature_name: string | null
          signature_url: string | null
          signed_at: string | null
          status: Database["public"]["Enums"]["job_status"]
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actual_end?: string | null
          actual_start?: string | null
          booking_id?: string | null
          created_at?: string
          estimate_id?: string | null
          id?: string
          internal_notes?: string | null
          job_address?: string | null
          job_number: string
          job_type?: string | null
          lead_id?: string | null
          notes?: string | null
          org_id?: string | null
          scheduled_end?: string | null
          scheduled_start?: string | null
          signature_name?: string | null
          signature_url?: string | null
          signed_at?: string | null
          status?: Database["public"]["Enums"]["job_status"]
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          actual_end?: string | null
          actual_start?: string | null
          booking_id?: string | null
          created_at?: string
          estimate_id?: string | null
          id?: string
          internal_notes?: string | null
          job_address?: string | null
          job_number?: string
          job_type?: string | null
          lead_id?: string | null
          notes?: string | null
          org_id?: string | null
          scheduled_end?: string | null
          scheduled_start?: string | null
          signature_name?: string | null
          signature_url?: string | null
          signed_at?: string | null
          status?: Database["public"]["Enums"]["job_status"]
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "jobs_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_estimate_id_fkey"
            columns: ["estimate_id"]
            isOneToOne: false
            referencedRelation: "estimates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      landing_page_content: {
        Row: {
          created_at: string
          id: string
          is_published: boolean
          page_description: string | null
          page_key: string
          page_title: string
          sections_json: NonNullable<Json>
          settings_json: NonNullable<Json>
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_published?: boolean
          page_description?: string | null
          page_key: string
          page_title?: string
          sections_json?: NonNullable<Json>
          settings_json?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          is_published?: boolean
          page_description?: string | null
          page_key?: string
          page_title?: string
          sections_json?: NonNullable<Json>
          settings_json?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      lead_assignment_settings: {
        Row: {
          assignment_mode: string
          created_at: string
          fallback_to_owner: boolean
          filter_by_availability: boolean
          id: string
          match_by_location: boolean
          match_by_services: boolean
          org_id: string | null
          recovery_enabled: boolean
          recovery_mode: string
          round_robin_index: number
          timeout_minutes: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assignment_mode?: string
          created_at?: string
          fallback_to_owner?: boolean
          filter_by_availability?: boolean
          id?: string
          match_by_location?: boolean
          match_by_services?: boolean
          org_id?: string | null
          recovery_enabled?: boolean
          recovery_mode?: string
          round_robin_index?: number
          timeout_minutes?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          assignment_mode?: string
          created_at?: string
          fallback_to_owner?: boolean
          filter_by_availability?: boolean
          id?: string
          match_by_location?: boolean
          match_by_services?: boolean
          org_id?: string | null
          recovery_enabled?: boolean
          recovery_mode?: string
          round_robin_index?: number
          timeout_minutes?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_assignment_settings_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_assignments: {
        Row: {
          assigned_by: string | null
          assigned_to: string
          assignment_mode: string
          created_at: string
          id: string
          lead_id: string
          missed_at: string | null
          org_id: string | null
          reassigned_from: string | null
          recovery_status: string
          responded_at: string | null
          status: string
          timeout_minutes: number
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string | null
          assigned_to: string
          assignment_mode?: string
          created_at?: string
          id?: string
          lead_id: string
          missed_at?: string | null
          org_id?: string | null
          reassigned_from?: string | null
          recovery_status?: string
          responded_at?: string | null
          status?: string
          timeout_minutes?: number
        }
        Update: {
          assigned_by?: string | null
          assigned_to?: string
          assignment_mode?: string
          created_at?: string
          id?: string
          lead_id?: string
          missed_at?: string | null
          org_id?: string | null
          reassigned_from?: string | null
          recovery_status?: string
          responded_at?: string | null
          status?: string
          timeout_minutes?: number
        }
        Relationships: [
          {
            foreignKeyName: "lead_assignments_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_assignments_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_routing_log: {
        Row: {
          converted_at: string | null
          created_at: string
          delivered_at: string
          id: string
          lead_id: string | null
          lead_quality_score: number
          quote_request_id: string | null
          reminder_1h_sent: boolean
          reminder_24h_sent: boolean
          responded_at: string | null
          status: string
          user_id: string
          viewed_at: string | null
        }
        ComputedFields: never
        Insert: {
          converted_at?: string | null
          created_at?: string
          delivered_at?: string
          id?: string
          lead_id?: string | null
          lead_quality_score?: number
          quote_request_id?: string | null
          reminder_1h_sent?: boolean
          reminder_24h_sent?: boolean
          responded_at?: string | null
          status?: string
          user_id: string
          viewed_at?: string | null
        }
        Update: {
          converted_at?: string | null
          created_at?: string
          delivered_at?: string
          id?: string
          lead_id?: string | null
          lead_quality_score?: number
          quote_request_id?: string | null
          reminder_1h_sent?: boolean
          reminder_24h_sent?: boolean
          responded_at?: string | null
          status?: string
          user_id?: string
          viewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lead_routing_log_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_routing_log_quote_request_id_fkey"
            columns: ["quote_request_id"]
            isOneToOne: false
            referencedRelation: "marketplace_quote_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_scores: {
        Row: {
          business_id: string
          created_at: string
          explanation: string | null
          id: string
          label: string
          lead_id: string
          recommended_action: string | null
          score: number
          scoring_factors: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          explanation?: string | null
          id?: string
          label?: string
          lead_id: string
          recommended_action?: string | null
          score?: number
          scoring_factors?: Json | null
          updated_at?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          explanation?: string | null
          id?: string
          label?: string
          lead_id?: string
          recommended_action?: string | null
          score?: number
          scoring_factors?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_scores_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "ai_roi_metrics"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "lead_scores_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_ai_entitlements"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "lead_scores_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_pipeline_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "lead_scores_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_plan_status"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "lead_scores_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_scores_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_dashboard_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "lead_scores_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_profile_context"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "lead_scores_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: true
            referencedRelation: "business_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_scores_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: true
            referencedRelation: "copilot_lead_context"
            referencedColumns: ["lead_id"]
          },
        ]
      }
      leads: {
        Row: {
          address: string | null
          assigned_to_user_id: string | null
          company: string | null
          contact_type: Database["public"]["Enums"]["contact_type"]
          created_at: string
          custom_fields_json: NonNullable<Json>
          email: string | null
          from_customer: boolean | null
          id: string
          last_activity_at: string | null
          lead_score: number
          lifecycle_stage: string
          name: string
          next_activity_at: string | null
          notes: string | null
          org_id: string | null
          phone: string | null
          preferred_contact_method: string | null
          preferred_language: string | null
          reminder_consent_at: string | null
          reminder_consent_source: string | null
          source: Database["public"]["Enums"]["lead_source"]
          stage_id: string | null
          status: string
          tags: string[] | null
          timezone: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          assigned_to_user_id?: string | null
          company?: string | null
          contact_type?: Database["public"]["Enums"]["contact_type"]
          created_at?: string
          custom_fields_json?: NonNullable<Json>
          email?: string | null
          from_customer?: boolean | null
          id?: string
          last_activity_at?: string | null
          lead_score?: number
          lifecycle_stage?: string
          name: string
          next_activity_at?: string | null
          notes?: string | null
          org_id?: string | null
          phone?: string | null
          preferred_contact_method?: string | null
          preferred_language?: string | null
          reminder_consent_at?: string | null
          reminder_consent_source?: string | null
          source?: Database["public"]["Enums"]["lead_source"]
          stage_id?: string | null
          status?: string
          tags?: string[] | null
          timezone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string | null
          assigned_to_user_id?: string | null
          company?: string | null
          contact_type?: Database["public"]["Enums"]["contact_type"]
          created_at?: string
          custom_fields_json?: NonNullable<Json>
          email?: string | null
          from_customer?: boolean | null
          id?: string
          last_activity_at?: string | null
          lead_score?: number
          lifecycle_stage?: string
          name?: string
          next_activity_at?: string | null
          notes?: string | null
          org_id?: string | null
          phone?: string | null
          preferred_contact_method?: string | null
          preferred_language?: string | null
          reminder_consent_at?: string | null
          reminder_consent_source?: string | null
          source?: Database["public"]["Enums"]["lead_source"]
          stage_id?: string | null
          status?: string
          tags?: string[] | null
          timezone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "leads_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      loyalty_cards: {
        Row: {
          client_email: string | null
          client_name: string
          client_phone: string | null
          created_at: string
          id: string
          lead_id: string | null
          program_id: string
          redeemed_at: string | null
          reward_redeemed: boolean
          stamps_collected: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_email?: string | null
          client_name: string
          client_phone?: string | null
          created_at?: string
          id?: string
          lead_id?: string | null
          program_id: string
          redeemed_at?: string | null
          reward_redeemed?: boolean
          stamps_collected?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          client_email?: string | null
          client_name?: string
          client_phone?: string | null
          created_at?: string
          id?: string
          lead_id?: string | null
          program_id?: string
          redeemed_at?: string | null
          reward_redeemed?: boolean
          stamps_collected?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "loyalty_cards_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loyalty_cards_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "loyalty_programs"
            referencedColumns: ["id"]
          },
        ]
      }
      loyalty_programs: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          reward_description: string
          stamps_required: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          reward_description?: string
          stamps_required?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          reward_description?: string
          stamps_required?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      loyalty_stamps: {
        Row: {
          card_id: string
          id: string
          notes: string | null
          stamped_at: string
          stamped_by: string | null
        }
        ComputedFields: never
        Insert: {
          card_id: string
          id?: string
          notes?: string | null
          stamped_at?: string
          stamped_by?: string | null
        }
        Update: {
          card_id?: string
          id?: string
          notes?: string | null
          stamped_at?: string
          stamped_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "loyalty_stamps_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "loyalty_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_apps: {
        Row: {
          avg_rating: number
          category: Database["public"]["Enums"]["app_category"]
          config_schema: Json | null
          created_at: string
          description: string
          developer_name: string
          developer_profile_id: string | null
          features: string[] | null
          icon_url: string | null
          id: string
          install_count: number
          is_featured: boolean
          is_published: boolean
          long_description: string | null
          name: string
          permissions: string[] | null
          price_amount: number | null
          pricing_type: Database["public"]["Enums"]["app_pricing_type"]
          screenshot_urls: string[] | null
          slug: string
          updated_at: string
          webhook_url: string | null
        }
        ComputedFields: never
        Insert: {
          avg_rating?: number
          category?: Database["public"]["Enums"]["app_category"]
          config_schema?: Json | null
          created_at?: string
          description: string
          developer_name?: string
          developer_profile_id?: string | null
          features?: string[] | null
          icon_url?: string | null
          id?: string
          install_count?: number
          is_featured?: boolean
          is_published?: boolean
          long_description?: string | null
          name: string
          permissions?: string[] | null
          price_amount?: number | null
          pricing_type?: Database["public"]["Enums"]["app_pricing_type"]
          screenshot_urls?: string[] | null
          slug: string
          updated_at?: string
          webhook_url?: string | null
        }
        Update: {
          avg_rating?: number
          category?: Database["public"]["Enums"]["app_category"]
          config_schema?: Json | null
          created_at?: string
          description?: string
          developer_name?: string
          developer_profile_id?: string | null
          features?: string[] | null
          icon_url?: string | null
          id?: string
          install_count?: number
          is_featured?: boolean
          is_published?: boolean
          long_description?: string | null
          name?: string
          permissions?: string[] | null
          price_amount?: number | null
          pricing_type?: Database["public"]["Enums"]["app_pricing_type"]
          screenshot_urls?: string[] | null
          slug?: string
          updated_at?: string
          webhook_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_apps_developer_profile_id_fkey"
            columns: ["developer_profile_id"]
            isOneToOne: false
            referencedRelation: "app_developer_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_lead_credits: {
        Row: {
          amount: number
          billed: boolean
          created_at: string
          id: string
          lead_id: string | null
          source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          billed?: boolean
          created_at?: string
          id?: string
          lead_id?: string | null
          source?: string
          user_id: string
        }
        Update: {
          amount?: number
          billed?: boolean
          created_at?: string
          id?: string
          lead_id?: string | null
          source?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_lead_credits_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_metrics: {
        Row: {
          avg_rating: number | null
          booking_count_30d: number | null
          business_id: string
          lead_count_30d: number | null
          marketplace_score: number | null
          profile_completeness_score: number | null
          response_score: number | null
          review_count: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          avg_rating?: number | null
          booking_count_30d?: number | null
          business_id: string
          lead_count_30d?: number | null
          marketplace_score?: number | null
          profile_completeness_score?: number | null
          response_score?: number | null
          review_count?: number | null
          updated_at?: string | null
        }
        Update: {
          avg_rating?: number | null
          booking_count_30d?: number | null
          business_id?: string
          lead_count_30d?: number | null
          marketplace_score?: number | null
          profile_completeness_score?: number | null
          response_score?: number | null
          review_count?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_metrics_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "ai_roi_metrics"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "marketplace_metrics_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "business_ai_entitlements"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "marketplace_metrics_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "business_pipeline_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "marketplace_metrics_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "business_plan_status"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "marketplace_metrics_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_metrics_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "copilot_dashboard_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "marketplace_metrics_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "copilot_profile_context"
            referencedColumns: ["business_id"]
          },
        ]
      }
      marketplace_quote_requests: {
        Row: {
          budget: string | null
          created_at: string
          customer_email: string | null
          customer_name: string
          customer_phone: string | null
          id: string
          lead_quality_score: number
          location: string | null
          notes: string | null
          profession: string | null
          service_needed: string | null
          timeline: string | null
        }
        ComputedFields: never
        Insert: {
          budget?: string | null
          created_at?: string
          customer_email?: string | null
          customer_name: string
          customer_phone?: string | null
          id?: string
          lead_quality_score?: number
          location?: string | null
          notes?: string | null
          profession?: string | null
          service_needed?: string | null
          timeline?: string | null
        }
        Update: {
          budget?: string | null
          created_at?: string
          customer_email?: string | null
          customer_name?: string
          customer_phone?: string | null
          id?: string
          lead_quality_score?: number
          location?: string | null
          notes?: string | null
          profession?: string | null
          service_needed?: string | null
          timeline?: string | null
        }
        Relationships: []
      }
      neighborhood_boosts: {
        Row: {
          bookings_count: number
          created_at: string
          duration_days: number
          expires_at: string
          id: string
          leads_count: number
          org_id: string | null
          radius_km: number
          started_at: string
          status: string
          target_city: string | null
          target_postal_code: string | null
          updated_at: string
          user_id: string
          views_count: number
        }
        ComputedFields: never
        Insert: {
          bookings_count?: number
          created_at?: string
          duration_days?: number
          expires_at: string
          id?: string
          leads_count?: number
          org_id?: string | null
          radius_km?: number
          started_at?: string
          status?: string
          target_city?: string | null
          target_postal_code?: string | null
          updated_at?: string
          user_id: string
          views_count?: number
        }
        Update: {
          bookings_count?: number
          created_at?: string
          duration_days?: number
          expires_at?: string
          id?: string
          leads_count?: number
          org_id?: string | null
          radius_km?: number
          started_at?: string
          status?: string
          target_city?: string | null
          target_postal_code?: string | null
          updated_at?: string
          user_id?: string
          views_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "neighborhood_boosts_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          id: string
          invited_by: string | null
          joined_at: string
          org_id: string
          role: Database["public"]["Enums"]["org_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          invited_by?: string | null
          joined_at?: string
          org_id: string
          role?: Database["public"]["Enums"]["org_role"]
          user_id: string
        }
        Update: {
          id?: string
          invited_by?: string | null
          joined_at?: string
          org_id?: string
          role?: Database["public"]["Enums"]["org_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          brand_color: string | null
          created_at: string
          created_by: string
          custom_domain: string | null
          custom_email_from: string | null
          id: string
          logo_url: string | null
          name: string
          powered_by_text: string | null
          slug: string
          updated_at: string
          white_label_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          brand_color?: string | null
          created_at?: string
          created_by: string
          custom_domain?: string | null
          custom_email_from?: string | null
          id?: string
          logo_url?: string | null
          name: string
          powered_by_text?: string | null
          slug: string
          updated_at?: string
          white_label_enabled?: boolean
        }
        Update: {
          brand_color?: string | null
          created_at?: string
          created_by?: string
          custom_domain?: string | null
          custom_email_from?: string | null
          id?: string
          logo_url?: string | null
          name?: string
          powered_by_text?: string | null
          slug?: string
          updated_at?: string
          white_label_enabled?: boolean
        }
        Relationships: []
      }
      outreach_contacts: {
        Row: {
          business: string | null
          city: string | null
          created_at: string
          created_by: string
          email: string | null
          flagged_for_handoff: boolean | null
          followup_count: number | null
          handoff_reason: string | null
          id: string
          last_contact_at: string | null
          name: string
          next_followup_at: string | null
          notes: string | null
          phone: string | null
          profession: string | null
          source: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business?: string | null
          city?: string | null
          created_at?: string
          created_by: string
          email?: string | null
          flagged_for_handoff?: boolean | null
          followup_count?: number | null
          handoff_reason?: string | null
          id?: string
          last_contact_at?: string | null
          name: string
          next_followup_at?: string | null
          notes?: string | null
          phone?: string | null
          profession?: string | null
          source?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          business?: string | null
          city?: string | null
          created_at?: string
          created_by?: string
          email?: string | null
          flagged_for_handoff?: boolean | null
          followup_count?: number | null
          handoff_reason?: string | null
          id?: string
          last_contact_at?: string | null
          name?: string
          next_followup_at?: string | null
          notes?: string | null
          phone?: string | null
          profession?: string | null
          source?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      pipeline_stages: {
        Row: {
          created_at: string
          id: string
          is_lost: boolean
          is_won: boolean
          name: string
          org_id: string | null
          sort_order: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_lost?: boolean
          is_won?: boolean
          name: string
          org_id?: string | null
          sort_order?: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_lost?: boolean
          is_won?: boolean
          name?: string
          org_id?: string | null
          sort_order?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pipeline_stages_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_limits: {
        Row: {
          branding_removed: boolean | null
          created_at: string | null
          featured_enabled: boolean | null
          max_bookings_per_month: number | null
          max_service_areas: number | null
          max_services: number | null
          plan_id: string
        }
        ComputedFields: never
        Insert: {
          branding_removed?: boolean | null
          created_at?: string | null
          featured_enabled?: boolean | null
          max_bookings_per_month?: number | null
          max_service_areas?: number | null
          max_services?: number | null
          plan_id: string
        }
        Update: {
          branding_removed?: boolean | null
          created_at?: string | null
          featured_enabled?: boolean | null
          max_bookings_per_month?: number | null
          max_service_areas?: number | null
          max_services?: number | null
          plan_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_limits_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: true
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_subscriptions: {
        Row: {
          activated_at: string | null
          admin_note: string | null
          created_at: string
          ended_at: string | null
          id: string
          paypal_plan_id: string | null
          paypal_subscription_id: string
          plan_key: string
          previous_plan: string | null
          price_usd: number | null
          product: string
          status: string
          user_id: string
          verified: boolean
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          admin_note?: string | null
          created_at?: string
          ended_at?: string | null
          id?: string
          paypal_plan_id?: string | null
          paypal_subscription_id: string
          plan_key: string
          previous_plan?: string | null
          price_usd?: number | null
          product: string
          status?: string
          user_id: string
          verified?: boolean
        }
        Update: {
          activated_at?: string | null
          admin_note?: string | null
          created_at?: string
          ended_at?: string | null
          id?: string
          paypal_plan_id?: string | null
          paypal_subscription_id?: string
          plan_key?: string
          previous_plan?: string | null
          price_usd?: number | null
          product?: string
          status?: string
          user_id?: string
          verified?: boolean
        }
        Relationships: []
      }
      professions: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          default_booking_services: NonNullable<Json>
          default_card_sections: NonNullable<Json>
          default_email_templates: NonNullable<Json>
          default_pipeline_stages: NonNullable<Json>
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          created_by?: string | null
          default_booking_services?: NonNullable<Json>
          default_card_sections?: NonNullable<Json>
          default_email_templates?: NonNullable<Json>
          default_pipeline_stages?: NonNullable<Json>
          id?: string
          name: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string | null
          default_booking_services?: NonNullable<Json>
          default_card_sections?: NonNullable<Json>
          default_email_templates?: NonNullable<Json>
          default_pipeline_stages?: NonNullable<Json>
          id?: string
          name?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          abuse_flags: string[] | null
          ai_personality: string
          available_for_work: boolean
          avatar_url: string | null
          avg_response_minutes: number | null
          bio: string | null
          city: string | null
          company: string | null
          created_at: string
          current_org_id: string | null
          customer_referral_settings: Json | null
          daily_report_enabled: boolean
          deposit_settings: NonNullable<Json>
          email: string | null
          email_changed_at: string | null
          email_confirmed_at: string | null
          featured: boolean
          featured_until: string | null
          followup_body: string | null
          followup_delay_minutes: number
          followup_enabled: boolean
          followup_subject: string | null
          handle: string | null
          id: string
          is_demo: boolean
          is_suspended: boolean
          marketplace_categories: string[] | null
          marketplace_enabled: boolean
          name: string | null
          onboarding_completed: boolean
          paypal_me_url: string | null
          phone: string | null
          plan: string
          primary_cta: string | null
          profession_id: string | null
          referral_code: string | null
          referred_by: string | null
          review_settings: NonNullable<Json>
          service_area: string | null
          signup_source: string | null
          signup_utm_campaign: string | null
          signup_utm_medium: string | null
          stripe_payment_link: string | null
          style_pack: string | null
          suspended_reason: string | null
          tour_completed: boolean
          trust_level: string
          trust_score: number
          trust_signals: NonNullable<Json>
          updated_at: string
          verification_level: Database["public"]["Enums"]["verification_level"]
        }
        ComputedFields: never
        Insert: {
          abuse_flags?: string[] | null
          ai_personality?: string
          available_for_work?: boolean
          avatar_url?: string | null
          avg_response_minutes?: number | null
          bio?: string | null
          city?: string | null
          company?: string | null
          created_at?: string
          current_org_id?: string | null
          customer_referral_settings?: Json | null
          daily_report_enabled?: boolean
          deposit_settings?: NonNullable<Json>
          email?: string | null
          email_changed_at?: string | null
          email_confirmed_at?: string | null
          featured?: boolean
          featured_until?: string | null
          followup_body?: string | null
          followup_delay_minutes?: number
          followup_enabled?: boolean
          followup_subject?: string | null
          handle?: string | null
          id: string
          is_demo?: boolean
          is_suspended?: boolean
          marketplace_categories?: string[] | null
          marketplace_enabled?: boolean
          name?: string | null
          onboarding_completed?: boolean
          paypal_me_url?: string | null
          phone?: string | null
          plan?: string
          primary_cta?: string | null
          profession_id?: string | null
          referral_code?: string | null
          referred_by?: string | null
          review_settings?: NonNullable<Json>
          service_area?: string | null
          signup_source?: string | null
          signup_utm_campaign?: string | null
          signup_utm_medium?: string | null
          stripe_payment_link?: string | null
          style_pack?: string | null
          suspended_reason?: string | null
          tour_completed?: boolean
          trust_level?: string
          trust_score?: number
          trust_signals?: NonNullable<Json>
          updated_at?: string
          verification_level?: Database["public"]["Enums"]["verification_level"]
        }
        Update: {
          abuse_flags?: string[] | null
          ai_personality?: string
          available_for_work?: boolean
          avatar_url?: string | null
          avg_response_minutes?: number | null
          bio?: string | null
          city?: string | null
          company?: string | null
          created_at?: string
          current_org_id?: string | null
          customer_referral_settings?: Json | null
          daily_report_enabled?: boolean
          deposit_settings?: NonNullable<Json>
          email?: string | null
          email_changed_at?: string | null
          email_confirmed_at?: string | null
          featured?: boolean
          featured_until?: string | null
          followup_body?: string | null
          followup_delay_minutes?: number
          followup_enabled?: boolean
          followup_subject?: string | null
          handle?: string | null
          id?: string
          is_demo?: boolean
          is_suspended?: boolean
          marketplace_categories?: string[] | null
          marketplace_enabled?: boolean
          name?: string | null
          onboarding_completed?: boolean
          paypal_me_url?: string | null
          phone?: string | null
          plan?: string
          primary_cta?: string | null
          profession_id?: string | null
          referral_code?: string | null
          referred_by?: string | null
          review_settings?: NonNullable<Json>
          service_area?: string | null
          signup_source?: string | null
          signup_utm_campaign?: string | null
          signup_utm_medium?: string | null
          stripe_payment_link?: string | null
          style_pack?: string | null
          suspended_reason?: string | null
          tour_completed?: boolean
          trust_level?: string
          trust_score?: number
          trust_signals?: NonNullable<Json>
          updated_at?: string
          verification_level?: Database["public"]["Enums"]["verification_level"]
        }
        Relationships: [
          {
            foreignKeyName: "profiles_current_org_id_fkey"
            columns: ["current_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_profession_id_fkey"
            columns: ["profession_id"]
            isOneToOne: false
            referencedRelation: "professions"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          after_image_url: string | null
          before_image_url: string | null
          created_at: string
          description: string | null
          id: string
          is_public: boolean
          location: string | null
          org_id: string | null
          services_used: string[] | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          after_image_url?: string | null
          before_image_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_public?: boolean
          location?: string | null
          org_id?: string | null
          services_used?: string[] | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          after_image_url?: string | null
          before_image_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_public?: boolean
          location?: string | null
          org_id?: string | null
          services_used?: string[] | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      promotions: {
        Row: {
          active: boolean
          badge_text: string | null
          created_at: string
          description: string | null
          discount_text: string | null
          expires_at: string | null
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          badge_text?: string | null
          created_at?: string
          description?: string | null
          discount_text?: string | null
          expires_at?: string | null
          id?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          badge_text?: string | null
          created_at?: string
          description?: string | null
          discount_text?: string | null
          expires_at?: string | null
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      push_broadcasts: {
        Row: {
          audience: NonNullable<Json>
          body: string
          created_at: string
          created_by: string
          id: string
          image_url: string | null
          link: string
          scheduled_for: string | null
          sent_at: string | null
          status: string
          target_count: number
          title: string
        }
        ComputedFields: never
        Insert: {
          audience: NonNullable<Json>
          body: string
          created_at?: string
          created_by: string
          id?: string
          image_url?: string | null
          link?: string
          scheduled_for?: string | null
          sent_at?: string | null
          status?: string
          target_count?: number
          title: string
        }
        Update: {
          audience?: NonNullable<Json>
          body?: string
          created_at?: string
          created_by?: string
          id?: string
          image_url?: string | null
          link?: string
          scheduled_for?: string | null
          sent_at?: string | null
          status?: string
          target_count?: number
          title?: string
        }
        Relationships: []
      }
      push_preferences: {
        Row: {
          booking_change: boolean
          new_booking: boolean
          new_lead: boolean
          new_message: boolean
          new_review: boolean
          news: boolean
          quiet_enabled: boolean
          quiet_end: number
          quiet_start: number
          timezone: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          booking_change?: boolean
          new_booking?: boolean
          new_lead?: boolean
          new_message?: boolean
          new_review?: boolean
          news?: boolean
          quiet_enabled?: boolean
          quiet_end?: number
          quiet_start?: number
          timezone?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          booking_change?: boolean
          new_booking?: boolean
          new_lead?: boolean
          new_message?: boolean
          new_review?: boolean
          news?: boolean
          quiet_enabled?: boolean
          quiet_end?: number
          quiet_start?: number
          timezone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "client_safe_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      push_queue: {
        Row: {
          attempts: number
          body: string
          broadcast_id: string | null
          category: string
          claimed_at: string | null
          clicked_at: string | null
          created_at: string
          dedupe_key: string | null
          delivered_at: string | null
          devices_failed: number
          devices_sent: number
          dispatch_ticket: string | null
          id: string
          image_url: string | null
          link: string
          not_before: string | null
          processed_at: string | null
          request_id: string | null
          request_kind: string | null
          skip_reason: string | null
          status: string
          subscription_id: string | null
          tag: string | null
          title: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          body?: string
          broadcast_id?: string | null
          category: string
          claimed_at?: string | null
          clicked_at?: string | null
          created_at?: string
          dedupe_key?: string | null
          delivered_at?: string | null
          devices_failed?: number
          devices_sent?: number
          dispatch_ticket?: string | null
          id?: string
          image_url?: string | null
          link?: string
          not_before?: string | null
          processed_at?: string | null
          request_id?: string | null
          request_kind?: string | null
          skip_reason?: string | null
          status?: string
          subscription_id?: string | null
          tag?: string | null
          title: string
          user_id?: string | null
        }
        Update: {
          attempts?: number
          body?: string
          broadcast_id?: string | null
          category?: string
          claimed_at?: string | null
          clicked_at?: string | null
          created_at?: string
          dedupe_key?: string | null
          delivered_at?: string | null
          devices_failed?: number
          devices_sent?: number
          dispatch_ticket?: string | null
          id?: string
          image_url?: string | null
          link?: string
          not_before?: string | null
          processed_at?: string | null
          request_id?: string | null
          request_kind?: string | null
          skip_reason?: string | null
          status?: string
          subscription_id?: string | null
          tag?: string | null
          title?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "push_queue_broadcast_id_fkey"
            columns: ["broadcast_id"]
            isOneToOne: false
            referencedRelation: "push_broadcasts"
            referencedColumns: ["id"]
          },
        ]
      }
      push_request_tokens: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          lead_id: string | null
          request_id: string
          request_kind: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          id?: string
          lead_id?: string | null
          request_id: string
          request_kind: string
          token_hash: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          lead_id?: string | null
          request_id?: string
          request_kind?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_request_tokens_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          device_label: string
          endpoint: string
          id: string
          last_sent_at: string | null
          news: boolean
          p256dh: string
          request_id: string | null
          request_kind: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          device_label?: string
          endpoint: string
          id?: string
          last_sent_at?: string | null
          news?: boolean
          p256dh: string
          request_id?: string | null
          request_kind?: string | null
          user_id?: string | null
        }
        Update: {
          auth?: string
          created_at?: string
          device_label?: string
          endpoint?: string
          id?: string
          last_sent_at?: string | null
          news?: boolean
          p256dh?: string
          request_id?: string | null
          request_kind?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "client_safe_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      qr_campaigns: {
        Row: {
          active: boolean
          code: string
          created_at: string
          description: string | null
          id: string
          name: string
          org_id: string | null
          placement: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          description?: string | null
          id?: string
          name: string
          org_id?: string | null
          placement?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          org_id?: string | null
          placement?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "qr_campaigns_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      qr_scans: {
        Row: {
          campaign_id: string
          created_at: string
          device: string | null
          handle: string
          id: string
          ip_hash: string | null
          lead_id: string | null
          meta_json: Json | null
          referrer: string | null
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          created_at?: string
          device?: string | null
          handle: string
          id?: string
          ip_hash?: string | null
          lead_id?: string | null
          meta_json?: Json | null
          referrer?: string | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          campaign_id?: string
          created_at?: string
          device?: string | null
          handle?: string
          id?: string
          ip_hash?: string | null
          lead_id?: string | null
          meta_json?: Json | null
          referrer?: string | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "qr_scans_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "qr_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qr_scans_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_requests: {
        Row: {
          budget: string | null
          created_at: string
          description: string | null
          form_answers: Json | null
          id: string
          kind: string
          lead_id: string | null
          location: string | null
          photo_urls: string[] | null
          pro_summary: string | null
          project_type: string | null
          status: string
          timeline: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          budget?: string | null
          created_at?: string
          description?: string | null
          form_answers?: Json | null
          id?: string
          kind?: string
          lead_id?: string | null
          location?: string | null
          photo_urls?: string[] | null
          pro_summary?: string | null
          project_type?: string | null
          status?: string
          timeline?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          budget?: string | null
          created_at?: string
          description?: string | null
          form_answers?: Json | null
          id?: string
          kind?: string
          lead_id?: string | null
          location?: string | null
          photo_urls?: string[] | null
          pro_summary?: string | null
          project_type?: string | null
          status?: string
          timeline?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quote_requests_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      receptionist_chats: {
        Row: {
          card_id: string
          created_at: string
          id: string
          lead_id: string | null
          transcript: NonNullable<Json>
          updated_at: string
          user_id: string
          visitor_messages: number
        }
        ComputedFields: never
        Insert: {
          card_id: string
          created_at?: string
          id?: string
          lead_id?: string | null
          transcript?: NonNullable<Json>
          updated_at?: string
          user_id: string
          visitor_messages?: number
        }
        Update: {
          card_id?: string
          created_at?: string
          id?: string
          lead_id?: string | null
          transcript?: NonNullable<Json>
          updated_at?: string
          user_id?: string
          visitor_messages?: number
        }
        Relationships: [
          {
            foreignKeyName: "receptionist_chats_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receptionist_chats_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      receptionist_hits: {
        Row: {
          card_id: string
          created_at: string
          id: number
          visitor_hash: string
        }
        ComputedFields: never
        Insert: {
          card_id: string
          created_at?: string
          id?: never
          visitor_hash: string
        }
        Update: {
          card_id?: string
          created_at?: string
          id?: never
          visitor_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "receptionist_hits_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
        ]
      }
      recurring_plans: {
        Row: {
          billing_cycle: Database["public"]["Enums"]["recurring_billing_cycle"]
          created_at: string
          custom_interval_days: number | null
          end_date: string | null
          frequency: Database["public"]["Enums"]["recurring_frequency"]
          id: string
          job_id: string | null
          last_completed_at: string | null
          lead_id: string | null
          next_service_date: string | null
          notes: string | null
          org_id: string | null
          preferred_day_of_week: number | null
          preferred_time: string | null
          price: number
          service_name: string
          skip_next: boolean
          start_date: string
          status: Database["public"]["Enums"]["recurring_plan_status"]
          updated_at: string
          user_id: string
          visits_completed: number
        }
        ComputedFields: never
        Insert: {
          billing_cycle?: Database["public"]["Enums"]["recurring_billing_cycle"]
          created_at?: string
          custom_interval_days?: number | null
          end_date?: string | null
          frequency?: Database["public"]["Enums"]["recurring_frequency"]
          id?: string
          job_id?: string | null
          last_completed_at?: string | null
          lead_id?: string | null
          next_service_date?: string | null
          notes?: string | null
          org_id?: string | null
          preferred_day_of_week?: number | null
          preferred_time?: string | null
          price?: number
          service_name: string
          skip_next?: boolean
          start_date?: string
          status?: Database["public"]["Enums"]["recurring_plan_status"]
          updated_at?: string
          user_id: string
          visits_completed?: number
        }
        Update: {
          billing_cycle?: Database["public"]["Enums"]["recurring_billing_cycle"]
          created_at?: string
          custom_interval_days?: number | null
          end_date?: string | null
          frequency?: Database["public"]["Enums"]["recurring_frequency"]
          id?: string
          job_id?: string | null
          last_completed_at?: string | null
          lead_id?: string | null
          next_service_date?: string | null
          notes?: string | null
          org_id?: string | null
          preferred_day_of_week?: number | null
          preferred_time?: string | null
          price?: number
          service_name?: string
          skip_next?: boolean
          start_date?: string
          status?: Database["public"]["Enums"]["recurring_plan_status"]
          updated_at?: string
          user_id?: string
          visits_completed?: number
        }
        Relationships: [
          {
            foreignKeyName: "recurring_plans_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_plans_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_plans_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      referrals: {
        Row: {
          activated_at: string | null
          created_at: string
          fraud_flags: Json | null
          id: string
          referral_code: string
          referred_email: string
          referred_user_id: string | null
          referrer_id: string
          reward_days: number | null
          reward_type: string | null
          rewarded: boolean
          status: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          created_at?: string
          fraud_flags?: Json | null
          id?: string
          referral_code: string
          referred_email: string
          referred_user_id?: string | null
          referrer_id: string
          reward_days?: number | null
          reward_type?: string | null
          rewarded?: boolean
          status?: string
        }
        Update: {
          activated_at?: string | null
          created_at?: string
          fraud_flags?: Json | null
          id?: string
          referral_code?: string
          referred_email?: string
          referred_user_id?: string | null
          referrer_id?: string
          reward_days?: number | null
          reward_type?: string | null
          rewarded?: boolean
          status?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          created_at: string
          from_customer: boolean
          id: string
          ip_hash: string | null
          is_public: boolean
          lead_id: string | null
          owner_response: string | null
          owner_response_at: string | null
          project_id: string | null
          rating: number
          reported: boolean
          reported_reason: string | null
          review_text: string | null
          reviewer_email: string | null
          reviewer_name: string
          source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_customer?: boolean
          id?: string
          ip_hash?: string | null
          is_public?: boolean
          lead_id?: string | null
          owner_response?: string | null
          owner_response_at?: string | null
          project_id?: string | null
          rating?: number
          reported?: boolean
          reported_reason?: string | null
          review_text?: string | null
          reviewer_email?: string | null
          reviewer_name: string
          source?: string
          user_id: string
        }
        Update: {
          created_at?: string
          from_customer?: boolean
          id?: string
          ip_hash?: string | null
          is_public?: boolean
          lead_id?: string | null
          owner_response?: string | null
          owner_response_at?: string | null
          project_id?: string | null
          rating?: number
          reported?: boolean
          reported_reason?: string | null
          review_text?: string | null
          reviewer_email?: string | null
          reviewer_name?: string
          source?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_crm_contacts: {
        Row: {
          business_name: string | null
          created_at: string
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
          stage: Database["public"]["Enums"]["sales_crm_stage"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          business_name?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          stage?: Database["public"]["Enums"]["sales_crm_stage"]
          updated_at?: string
          user_id: string
        }
        Update: {
          business_name?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          stage?: Database["public"]["Enums"]["sales_crm_stage"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      scheduled_followups: {
        Row: {
          booking_id: string | null
          created_at: string
          id: string
          job_id: string | null
          lead_id: string | null
          opened_at: string | null
          recipient_email: string | null
          recipient_name: string | null
          reminder_at: string | null
          reminder_sent_at: string | null
          replied_at: string | null
          review_clicks: NonNullable<Json>
          send_at: string
          sent_at: string | null
          status: string
          step_id: string | null
          step_number: number | null
          trigger_type: string
          user_id: string
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          booking_id?: string | null
          created_at?: string
          id?: string
          job_id?: string | null
          lead_id?: string | null
          opened_at?: string | null
          recipient_email?: string | null
          recipient_name?: string | null
          reminder_at?: string | null
          reminder_sent_at?: string | null
          replied_at?: string | null
          review_clicks?: NonNullable<Json>
          send_at: string
          sent_at?: string | null
          status?: string
          step_id?: string | null
          step_number?: number | null
          trigger_type?: string
          user_id: string
          variant_id?: string | null
        }
        Update: {
          booking_id?: string | null
          created_at?: string
          id?: string
          job_id?: string | null
          lead_id?: string | null
          opened_at?: string | null
          recipient_email?: string | null
          recipient_name?: string | null
          reminder_at?: string | null
          reminder_sent_at?: string | null
          replied_at?: string | null
          review_clicks?: NonNullable<Json>
          send_at?: string
          sent_at?: string | null
          status?: string
          step_id?: string | null
          step_number?: number | null
          trigger_type?: string
          user_id?: string
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "scheduled_followups_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_followups_step_id_fkey"
            columns: ["step_id"]
            isOneToOne: false
            referencedRelation: "followup_steps"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_followups_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "followup_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      service_areas: {
        Row: {
          business_id: string
          city: string
          created_at: string | null
          id: string
          latitude: number | null
          longitude: number | null
          postal_code: string | null
          radius_km: number | null
          region: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          city: string
          created_at?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          postal_code?: string | null
          radius_km?: number | null
          region?: string | null
        }
        Update: {
          business_id?: string
          city?: string
          created_at?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          postal_code?: string | null
          radius_km?: number | null
          region?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "service_areas_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "ai_roi_metrics"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "service_areas_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_ai_entitlements"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "service_areas_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_pipeline_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "service_areas_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_plan_status"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "service_areas_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_areas_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_dashboard_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "service_areas_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_profile_context"
            referencedColumns: ["business_id"]
          },
        ]
      }
      services: {
        Row: {
          business_id: string
          created_at: string | null
          description: string | null
          duration_minutes: number | null
          id: string
          is_active: boolean | null
          price_amount: number | null
          price_type: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string | null
          description?: string | null
          duration_minutes?: number | null
          id?: string
          is_active?: boolean | null
          price_amount?: number | null
          price_type?: string | null
          title: string
        }
        Update: {
          business_id?: string
          created_at?: string | null
          description?: string | null
          duration_minutes?: number | null
          id?: string
          is_active?: boolean | null
          price_amount?: number | null
          price_type?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "services_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "ai_roi_metrics"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "services_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_ai_entitlements"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "services_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_pipeline_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "services_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_plan_status"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "services_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "services_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_dashboard_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "services_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_profile_context"
            referencedColumns: ["business_id"]
          },
        ]
      }
      signup_abuse_log: {
        Row: {
          blocked: boolean | null
          created_at: string
          email: string | null
          email_domain: string | null
          fingerprint_hash: string | null
          flags: string[] | null
          id: string
          ip_hash: string
          risk_level: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          blocked?: boolean | null
          created_at?: string
          email?: string | null
          email_domain?: string | null
          fingerprint_hash?: string | null
          flags?: string[] | null
          id?: string
          ip_hash: string
          risk_level?: string
          user_id?: string | null
        }
        Update: {
          blocked?: boolean | null
          created_at?: string
          email?: string | null
          email_domain?: string | null
          fingerprint_hash?: string | null
          flags?: string[] | null
          id?: string
          ip_hash?: string
          risk_level?: string
          user_id?: string | null
        }
        Relationships: []
      }
      sms_message_events: {
        Row: {
          booking_id: string | null
          business_id: string
          created_at: string | null
          delivered_at: string | null
          delivery_status: string | null
          error_code: string | null
          error_message: string | null
          failed_at: string | null
          id: string
          lead_id: string | null
          message_body: string
          message_type: string
          phone: string | null
          sent_at: string | null
          twilio_message_sid: string | null
          updated_at: string | null
          was_ai_generated: boolean | null
          was_user_edited: boolean | null
        }
        ComputedFields: never
        Insert: {
          booking_id?: string | null
          business_id: string
          created_at?: string | null
          delivered_at?: string | null
          delivery_status?: string | null
          error_code?: string | null
          error_message?: string | null
          failed_at?: string | null
          id?: string
          lead_id?: string | null
          message_body: string
          message_type: string
          phone?: string | null
          sent_at?: string | null
          twilio_message_sid?: string | null
          updated_at?: string | null
          was_ai_generated?: boolean | null
          was_user_edited?: boolean | null
        }
        Update: {
          booking_id?: string | null
          business_id?: string
          created_at?: string | null
          delivered_at?: string | null
          delivery_status?: string | null
          error_code?: string | null
          error_message?: string | null
          failed_at?: string | null
          id?: string
          lead_id?: string | null
          message_body?: string
          message_type?: string
          phone?: string | null
          sent_at?: string | null
          twilio_message_sid?: string | null
          updated_at?: string | null
          was_ai_generated?: boolean | null
          was_user_edited?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "sms_message_events_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "business_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sms_message_events_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "copilot_booking_context"
            referencedColumns: ["booking_id"]
          },
          {
            foreignKeyName: "sms_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "ai_roi_metrics"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "sms_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_ai_entitlements"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "sms_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_pipeline_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "sms_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_plan_status"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "sms_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sms_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_dashboard_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "sms_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_profile_context"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "sms_message_events_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "business_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sms_message_events_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "copilot_lead_context"
            referencedColumns: ["lead_id"]
          },
        ]
      }
      sms_messages: {
        Row: {
          booking_id: string | null
          business_id: string
          created_at: string
          delivery_status: string
          id: string
          lead_id: string | null
          message_body: string
          message_type: string
          phone: string | null
          sent_at: string | null
          was_ai_generated: boolean
          was_user_edited: boolean
        }
        ComputedFields: never
        Insert: {
          booking_id?: string | null
          business_id: string
          created_at?: string
          delivery_status?: string
          id?: string
          lead_id?: string | null
          message_body: string
          message_type: string
          phone?: string | null
          sent_at?: string | null
          was_ai_generated?: boolean
          was_user_edited?: boolean
        }
        Update: {
          booking_id?: string | null
          business_id?: string
          created_at?: string
          delivery_status?: string
          id?: string
          lead_id?: string | null
          message_body?: string
          message_type?: string
          phone?: string | null
          sent_at?: string | null
          was_ai_generated?: boolean
          was_user_edited?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "sms_messages_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "business_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sms_messages_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "copilot_booking_context"
            referencedColumns: ["booking_id"]
          },
          {
            foreignKeyName: "sms_messages_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "ai_roi_metrics"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "sms_messages_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_ai_entitlements"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "sms_messages_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_pipeline_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "sms_messages_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_plan_status"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "sms_messages_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sms_messages_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_dashboard_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "sms_messages_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_profile_context"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "sms_messages_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "business_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sms_messages_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "copilot_lead_context"
            referencedColumns: ["lead_id"]
          },
        ]
      }
      social_accounts: {
        Row: {
          account_name: string | null
          connected: boolean
          created_at: string
          id: string
          org_id: string | null
          platform_avatar_url: string | null
          platform_username: string | null
          provider: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_name?: string | null
          connected?: boolean
          created_at?: string
          id?: string
          org_id?: string | null
          platform_avatar_url?: string | null
          platform_username?: string | null
          provider: string
          user_id: string
        }
        Update: {
          account_name?: string | null
          connected?: boolean
          created_at?: string
          id?: string
          org_id?: string | null
          platform_avatar_url?: string | null
          platform_username?: string | null
          provider?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_accounts_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      social_campaigns: {
        Row: {
          color: string | null
          created_at: string | null
          description: string | null
          id: string
          name: string
          org_id: string | null
          status: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          name: string
          org_id?: string | null
          status?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          color?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          name?: string
          org_id?: string | null
          status?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_campaigns_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      social_posts: {
        Row: {
          approval_status: string | null
          bookings_generated: number
          campaign_id: string | null
          clicks: number
          content: string
          content_label: string | null
          content_type: string | null
          created_at: string
          engagement_score: number
          id: string
          lead_id: string | null
          leads_generated: number
          link_clicks: number
          media_urls: string[] | null
          org_id: string | null
          performance_notes: string | null
          platform_overrides: Json | null
          platforms_json: NonNullable<Json>
          queue_position: number | null
          scheduled_at: string | null
          status: Database["public"]["Enums"]["social_post_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approval_status?: string | null
          bookings_generated?: number
          campaign_id?: string | null
          clicks?: number
          content: string
          content_label?: string | null
          content_type?: string | null
          created_at?: string
          engagement_score?: number
          id?: string
          lead_id?: string | null
          leads_generated?: number
          link_clicks?: number
          media_urls?: string[] | null
          org_id?: string | null
          performance_notes?: string | null
          platform_overrides?: Json | null
          platforms_json?: NonNullable<Json>
          queue_position?: number | null
          scheduled_at?: string | null
          status?: Database["public"]["Enums"]["social_post_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          approval_status?: string | null
          bookings_generated?: number
          campaign_id?: string | null
          clicks?: number
          content?: string
          content_label?: string | null
          content_type?: string | null
          created_at?: string
          engagement_score?: number
          id?: string
          lead_id?: string | null
          leads_generated?: number
          link_clicks?: number
          media_urls?: string[] | null
          org_id?: string | null
          performance_notes?: string | null
          platform_overrides?: Json | null
          platforms_json?: NonNullable<Json>
          queue_position?: number | null
          scheduled_at?: string | null
          status?: Database["public"]["Enums"]["social_post_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_posts_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "social_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_posts_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_posts_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      social_queue_slots: {
        Row: {
          account_id: string | null
          created_at: string | null
          day_of_week: number
          enabled: boolean | null
          id: string
          platform: string
          time_slot: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          created_at?: string | null
          day_of_week: number
          enabled?: boolean | null
          id?: string
          platform: string
          time_slot: string
          user_id: string
        }
        Update: {
          account_id?: string | null
          created_at?: string | null
          day_of_week?: number
          enabled?: boolean | null
          id?: string
          platform?: string
          time_slot?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_queue_slots_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "social_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      style_packs: {
        Row: {
          created_at: string
          default_palettes: NonNullable<Json>
          id: string
          key: string
          name: string
          recommended_for_categories: NonNullable<Json>
          style: string
          theme_tokens: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_palettes?: NonNullable<Json>
          id?: string
          key: string
          name: string
          recommended_for_categories?: NonNullable<Json>
          style: string
          theme_tokens?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          default_palettes?: NonNullable<Json>
          id?: string
          key?: string
          name?: string
          recommended_for_categories?: NonNullable<Json>
          style?: string
          theme_tokens?: NonNullable<Json>
        }
        Relationships: []
      }
      subscription_plans: {
        Row: {
          created_at: string | null
          id: string
          is_active: boolean | null
          monthly_price: number
          name: string
          yearly_price: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          monthly_price: number
          name: string
          yearly_price?: number | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          monthly_price?: number
          name?: string
          yearly_price?: number | null
        }
        Relationships: []
      }
      success_stories: {
        Row: {
          business_type: string
          created_at: string
          display_locations: string[] | null
          id: string
          is_active: boolean | null
          is_featured: boolean | null
          metric_label: string | null
          metric_value: string | null
          quote: string | null
          result_text: string
          timeframe: string
          updated_at: string
          user_name: string
        }
        ComputedFields: never
        Insert: {
          business_type: string
          created_at?: string
          display_locations?: string[] | null
          id?: string
          is_active?: boolean | null
          is_featured?: boolean | null
          metric_label?: string | null
          metric_value?: string | null
          quote?: string | null
          result_text: string
          timeframe?: string
          updated_at?: string
          user_name: string
        }
        Update: {
          business_type?: string
          created_at?: string
          display_locations?: string[] | null
          id?: string
          is_active?: boolean | null
          is_featured?: boolean | null
          metric_label?: string | null
          metric_value?: string | null
          quote?: string | null
          result_text?: string
          timeframe?: string
          updated_at?: string
          user_name?: string
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      system_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          message: string
          meta_data: Json | null
          severity: Database["public"]["Enums"]["system_event_severity"]
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          message: string
          meta_data?: Json | null
          severity?: Database["public"]["Enums"]["system_event_severity"]
          user_id?: string | null
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          message?: string
          meta_data?: Json | null
          severity?: Database["public"]["Enums"]["system_event_severity"]
          user_id?: string | null
        }
        Relationships: []
      }
      tags: {
        Row: {
          color: string | null
          created_at: string
          id: string
          name: string
          org_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          name: string
          org_id?: string | null
          user_id: string
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          name?: string
          org_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tags_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          assigned_to_user_id: string | null
          booking_id: string | null
          completed: boolean
          completed_at: string | null
          created_at: string
          created_by_user_id: string | null
          due_date: string | null
          id: string
          lead_id: string | null
          org_id: string | null
          priority: string
          remind_at: string | null
          status: string
          title: string
          type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_to_user_id?: string | null
          booking_id?: string | null
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          created_by_user_id?: string | null
          due_date?: string | null
          id?: string
          lead_id?: string | null
          org_id?: string | null
          priority?: string
          remind_at?: string | null
          status?: string
          title: string
          type?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          assigned_to_user_id?: string | null
          booking_id?: string | null
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          created_by_user_id?: string | null
          due_date?: string | null
          id?: string
          lead_id?: string | null
          org_id?: string | null
          priority?: string
          remind_at?: string | null
          status?: string
          title?: string
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      trust_items: {
        Row: {
          approved_document_path: string | null
          created_at: string
          document_path: string
          expired_notified_on: string | null
          expires_on: string | null
          id: string
          issuer: string
          kind: string
          policy_type: string | null
          reference_number: string | null
          region: string | null
          reminded_30_on: string | null
          reminded_7_on: string | null
          review_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          share_document: boolean
          show_last3: boolean
          status: string
          submitted_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approved_document_path?: string | null
          created_at?: string
          document_path: string
          expired_notified_on?: string | null
          expires_on?: string | null
          id?: string
          issuer: string
          kind: string
          policy_type?: string | null
          reference_number?: string | null
          region?: string | null
          reminded_30_on?: string | null
          reminded_7_on?: string | null
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          share_document?: boolean
          show_last3?: boolean
          status?: string
          submitted_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          approved_document_path?: string | null
          created_at?: string
          document_path?: string
          expired_notified_on?: string | null
          expires_on?: string | null
          id?: string
          issuer?: string
          kind?: string
          policy_type?: string | null
          reference_number?: string | null
          region?: string | null
          reminded_30_on?: string | null
          reminded_7_on?: string | null
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          share_document?: boolean
          show_last3?: boolean
          status?: string
          submitted_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trust_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "client_safe_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trust_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      trust_review_log: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          details: NonNullable<Json>
          id: string
          item_id: string | null
          kind: string
          reason: string | null
          registry_url: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          item_id?: string | null
          kind: string
          reason?: string | null
          registry_url?: string | null
          user_id: string
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          item_id?: string | null
          kind?: string
          reason?: string | null
          registry_url?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_interviews: {
        Row: {
          answers: Json | null
          candidate_group: string | null
          candidate_reason: string | null
          created_at: string
          follow_up_status: string | null
          id: string
          interview_date: string
          interviewer_name: string
          notes: string | null
          pain_points: string[] | null
          positive_reactions: string[] | null
          status: string
          suggested_improvements: string[] | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: Json | null
          candidate_group?: string | null
          candidate_reason?: string | null
          created_at?: string
          follow_up_status?: string | null
          id?: string
          interview_date?: string
          interviewer_name?: string
          notes?: string | null
          pain_points?: string[] | null
          positive_reactions?: string[] | null
          status?: string
          suggested_improvements?: string[] | null
          updated_at?: string
          user_id: string
        }
        Update: {
          answers?: Json | null
          candidate_group?: string | null
          candidate_reason?: string | null
          created_at?: string
          follow_up_status?: string | null
          id?: string
          interview_date?: string
          interviewer_name?: string
          notes?: string | null
          pain_points?: string[] | null
          positive_reactions?: string[] | null
          status?: string
          suggested_improvements?: string[] | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      ai_roi_metrics: {
        Row: {
          ai_assisted_bookings: number | null
          ai_assisted_bookings_month: number | null
          ai_assisted_bookings_prev_month: number | null
          ai_assisted_leads: number | null
          ai_assisted_leads_month: number | null
          ai_assisted_leads_prev_month: number | null
          business_id: string | null
          business_name: string | null
          conversion_rate: number | null
          conversion_rate_month: number | null
          total_ai_generations: number | null
          total_ai_generations_month: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      ai_usage_monthly: {
        Row: {
          business_id: string | null
          month: string | null
          total_credits: number | null
          total_generations: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "ai_usage_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "ai_roi_metrics"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_usage_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_ai_entitlements"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_usage_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_pipeline_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_usage_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_plan_status"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_usage_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_usage_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_dashboard_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_usage_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_profile_context"
            referencedColumns: ["business_id"]
          },
        ]
      }
      business_ai_entitlements: {
        Row: {
          advanced_growth_enabled: boolean | null
          business_id: string | null
          follow_up_enabled: boolean | null
          monthly_ai_generations: number | null
          plan_name: string | null
          profile_rewrite_enabled: boolean | null
        }
        ComputedFields: never
        Relationships: []
      }
      business_pipeline_summary: {
        Row: {
          avg_rating: number | null
          business_id: string | null
          business_name: string | null
          total_bookings: number | null
          total_leads: number | null
          total_reviews: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      business_plan_status: {
        Row: {
          branding_removed: boolean | null
          business_id: string | null
          featured_enabled: boolean | null
          max_bookings_per_month: number | null
          max_service_areas: number | null
          max_services: number | null
          plan_name: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      client_safe_profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          city: string | null
          company: string | null
          handle: string | null
          id: string | null
          name: string | null
          service_area: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          city?: string | null
          company?: string | null
          handle?: string | null
          id?: string | null
          name?: string | null
          service_area?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          city?: string | null
          company?: string | null
          handle?: string | null
          id?: string | null
          name?: string | null
          service_area?: string | null
        }
        Relationships: []
      }
      copilot_booking_context: {
        Row: {
          booking_date: string | null
          booking_id: string | null
          booking_time: string | null
          business_id: string | null
          business_name: string | null
          customer_email: string | null
          customer_name: string | null
          customer_phone: string | null
          notes: string | null
          service_title: string | null
          status: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "business_bookings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "ai_roi_metrics"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_bookings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_ai_entitlements"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_bookings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_pipeline_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_bookings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_plan_status"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_bookings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_bookings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_dashboard_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_bookings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_profile_context"
            referencedColumns: ["business_id"]
          },
        ]
      }
      copilot_dashboard_summary: {
        Row: {
          active_suggestions: number | null
          ai_usage_this_month: number | null
          business_id: string | null
          high_intent_leads: number | null
          monthly_ai_limit: number | null
          new_leads: number | null
          pending_bookings: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      copilot_lead_context: {
        Row: {
          business_id: string | null
          business_name: string | null
          created_at: string | null
          email: string | null
          full_name: string | null
          lead_id: string | null
          message: string | null
          phone: string | null
          service_title: string | null
          source: string | null
          status: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "business_leads_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "ai_roi_metrics"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_leads_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_ai_entitlements"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_leads_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_pipeline_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_leads_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_plan_status"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_leads_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_leads_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_dashboard_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_leads_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_profile_context"
            referencedColumns: ["business_id"]
          },
        ]
      }
      copilot_profile_context: {
        Row: {
          bio: string | null
          booking_enabled: boolean | null
          business_id: string | null
          business_name: string | null
          cover_image_url: string | null
          description: string | null
          headline: string | null
          lead_form_enabled: boolean | null
          logo_url: string | null
          marketplace_enabled: boolean | null
          service_area_count: number | null
          service_count: number | null
          subheadline: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      copilot_reply_stats: {
        Row: {
          auto_sent_replies: number | null
          business_id: string | null
          edited_replies: number | null
          leads_answered: number | null
          replies_30d: number | null
          replies_7d: number | null
          sent_replies: number | null
          total_replies: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "copilot_reply_log_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "ai_roi_metrics"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "copilot_reply_log_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_ai_entitlements"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "copilot_reply_log_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_pipeline_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "copilot_reply_log_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_plan_status"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "copilot_reply_log_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "copilot_reply_log_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_dashboard_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "copilot_reply_log_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_profile_context"
            referencedColumns: ["business_id"]
          },
        ]
      }
      copilot_reply_stats_v2: {
        Row: {
          auto_sent_replies: number | null
          business_id: string | null
          edited_replies: number | null
          leads_answered: number | null
          manual_replies: number | null
          replies_30d: number | null
          replies_7d: number | null
          total_replies: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "ai_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "ai_roi_metrics"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_ai_entitlements"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_pipeline_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_plan_status"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_dashboard_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ai_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_profile_context"
            referencedColumns: ["business_id"]
          },
        ]
      }
      customer_waitlist_counts: {
        Row: {
          area: string | null
          latest: string | null
          signups: number | null
          trade: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      public_profiles: {
        Row: {
          available_for_work: boolean | null
          avatar_url: string | null
          avg_response_minutes: number | null
          bio: string | null
          city: string | null
          company: string | null
          featured: boolean | null
          featured_until: string | null
          handle: string | null
          id: string | null
          marketplace_enabled: boolean | null
          name: string | null
          primary_cta: string | null
          profession_id: string | null
          service_area: string | null
          style_pack: string | null
          verification_level: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      public_reviews: {
        Row: {
          created_at: string | null
          id: string | null
          is_public: boolean | null
          lead_id: string | null
          owner_response: string | null
          owner_response_at: string | null
          rating: number | null
          review_text: string | null
          reviewer_name: string | null
          source: string | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      push_broadcast_stats: {
        Row: {
          broadcast_id: string | null
          clicked: number | null
          delivered: number | null
          failed: number | null
          queued: number | null
          sent: number | null
          skipped: number | null
          waiting: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "push_queue_broadcast_id_fkey"
            columns: ["broadcast_id"]
            isOneToOne: false
            referencedRelation: "push_broadcasts"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_leaderboard: {
        Row: {
          avatar_url: string | null
          completed_referrals: number | null
          referrer_id: string | null
          referrer_name: string | null
          total_referrals: number | null
          total_reward_days: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      sms_delivery_summary: {
        Row: {
          business_id: string | null
          delivery_rate: number | null
          total_delivered: number | null
          total_failed: number | null
          total_messages: number | null
          total_sent: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "sms_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "ai_roi_metrics"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "sms_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_ai_entitlements"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "sms_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_pipeline_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "sms_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_plan_status"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "sms_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sms_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_dashboard_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "sms_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_profile_context"
            referencedColumns: ["business_id"]
          },
        ]
      }
      sms_message_context: {
        Row: {
          booking_id: string | null
          business_id: string | null
          business_name: string | null
          created_at: string | null
          customer_name: string | null
          delivered_at: string | null
          delivery_status: string | null
          error_code: string | null
          error_message: string | null
          failed_at: string | null
          id: string | null
          lead_id: string | null
          message_body: string | null
          message_type: string | null
          phone: string | null
          sent_at: string | null
          twilio_message_sid: string | null
          was_ai_generated: boolean | null
          was_user_edited: boolean | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "sms_message_events_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "business_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sms_message_events_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "copilot_booking_context"
            referencedColumns: ["booking_id"]
          },
          {
            foreignKeyName: "sms_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "ai_roi_metrics"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "sms_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_ai_entitlements"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "sms_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_pipeline_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "sms_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_plan_status"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "sms_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sms_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_dashboard_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "sms_message_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "copilot_profile_context"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "sms_message_events_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "business_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sms_message_events_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "copilot_lead_context"
            referencedColumns: ["lead_id"]
          },
        ]
      }
    }
    Functions: {
      account_card_limit: { Args: { p_user_id: string }; Returns: number }
      account_has_public_card: { Args: { p_user_id: string }; Returns: boolean }
      account_is_free_tier: { Args: { p_user_id: string }; Returns: boolean }
      brand_logo_main: {
        Args: {
          b: Omit<
            Database["public"]["Tables"]["brand_logos"]["Row"],
            Database["public"]["Tables"]["brand_logos"]["ComputedFields"]
          >
        }
        Returns: string
      }
      brand_logo_url_ok: {
        Args: { p_url: string; p_user_id: string }
        Returns: boolean
      }
      capture_lead: {
        Args: {
          p_activity_description?: string
          p_activity_title?: string
          p_activity_type?: string
          p_email?: string
          p_handle?: string
          p_meta_json?: Json
          p_name: string
          p_owner_id: string
          p_phone?: string
          p_source?: string
        }
        Returns: Json
      }
      card_limit_for_plan: { Args: { p_plan: string }; Returns: number }
      check_and_increment_ai_usage: {
        Args: { p_limit: number; p_user_id: string }
        Returns: Json
      }
      check_referral_activation: { Args: { p_user_id: string }; Returns: Json }
      claim_push_queue: {
        Args: { p_limit?: number }
        Returns: {
          attempts: number
          body: string
          broadcast_id: string | null
          category: string
          claimed_at: string | null
          clicked_at: string | null
          created_at: string
          dedupe_key: string | null
          delivered_at: string | null
          devices_failed: number
          devices_sent: number
          dispatch_ticket: string | null
          id: string
          image_url: string | null
          link: string
          not_before: string | null
          processed_at: string | null
          request_id: string | null
          request_kind: string | null
          skip_reason: string | null
          status: string
          subscription_id: string | null
          tag: string | null
          title: string
          user_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "push_queue"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      client_confirmed_email: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      confirm_booking_customer: { Args: { p_hash: string }; Returns: Json }
      create_notification: {
        Args: {
          p_body: string
          p_business_id: string
          p_entity_id: string
          p_entity_type: string
          p_title: string
          p_type: string
          p_urgency?: string
        }
        Returns: undefined
      }
      create_push_broadcast: {
        Args: { p_compose: Json; p_schedule?: string; p_user: string }
        Returns: {
          audience: NonNullable<Json>
          body: string
          created_at: string
          created_by: string
          id: string
          image_url: string | null
          link: string
          scheduled_for: string | null
          sent_at: string | null
          status: string
          target_count: number
          title: string
        }
        SetofOptions: {
          from: "*"
          to: "push_broadcasts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_workspace_from_profession: {
        Args: {
          p_owner_user_id: string
          p_profession_code: string
          p_workspace_id: string
        }
        Returns: Json
      }
      customer_lead_count: {
        Args: { p_bookings_only?: boolean; p_user_id: string }
        Returns: number
      }
      expire_beta_access: { Args: Record<PropertyKey, never>; Returns: number }
      extra_card_is_public: { Args: { p_card_id: string }; Returns: boolean }
      find_user_for_org_invite: {
        Args: { p_email: string; p_org_id: string }
        Returns: string
      }
      founders_spots_left: { Args: Record<PropertyKey, never>; Returns: number }
      get_ab_variant_stats: {
        Args: { p_test_id: string }
        Returns: {
          clicks: number
          created_at: string
          cta_text: string | null
          headline: string | null
          hero_visual_url: string | null
          id: string
          signups: number
          subheadline: string | null
          test_id: string
          variant_key: string
          views: number
          weight: number
        }[]
        SetofOptions: {
          from: "*"
          to: "ab_test_variants"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_active_boosts: {
        Args: Record<PropertyKey, never>
        Returns: {
          expires_at: string
          radius_km: number
          status: string
          target_city: string
        }[]
      }
      get_availability_by_user: {
        Args: { p_user_id: string }
        Returns: {
          buffer_min: number
          day_of_week: number
          end_time: string
          start_time: string
        }[]
      }
      get_brand_logo: { Args: { p_user_id: string }; Returns: Json }
      get_busy_times_by_user: {
        Args: { p_user_id: string }
        Returns: {
          end_datetime: string
          start_datetime: string
        }[]
      }
      get_card_reviews: {
        Args: { p_user_id: string }
        Returns: {
          created_at: string
          from_customer: boolean
          id: string
          is_public: boolean
          lead_id: string
          owner_response: string
          owner_response_at: string
          rating: number
          review_text: string
          reviewer_name: string
          source: string
          user_id: string
        }[]
      }
      get_card_share_list: {
        Args: Record<PropertyKey, never>
        Returns: {
          city: string
          company: string
          cover_url: string
          handle: string
          job_title: string
          listed: boolean
          logo_url: string
          name: string
          photo_url: string
          slug: string
          tagline: string
          updated_at: string
        }[]
      }
      get_card_trust: { Args: { p_user_id: string }; Returns: Json }
      get_client_business_profiles: {
        Args: { p_ids: string[] }
        Returns: {
          avatar_url: string
          city: string
          company: string
          handle: string
          id: string
          name: string
          phone: string
        }[]
      }
      get_effective_plan: { Args: { p_user_id: string }; Returns: Json }
      get_on_duty_locations: {
        Args: Record<PropertyKey, never>
        Returns: {
          approx_lat: number
          approx_lng: number
          city: string
          user_id: string
          went_on_duty_at: string
        }[]
      }
      get_on_duty_providers: {
        Args: { p_city?: string; p_limit?: number }
        Returns: {
          avatar_url: string
          city: string
          company: string
          handle: string
          id: string
          name: string
        }[]
      }
      get_org_member_profiles: {
        Args: { p_org_id: string }
        Returns: {
          avatar_url: string
          email: string
          id: string
          name: string
        }[]
      }
      get_portal_business_profile: {
        Args: { p_token: string }
        Returns: {
          avatar_url: string
          bio: string
          city: string
          company: string
          handle: string
          name: string
        }[]
      }
      get_portal_session: {
        Args: { p_token: string }
        Returns: {
          expires_at: string
          lead_id: string
          user_id: string
        }[]
      }
      get_public_card_profile: {
        Args: { p_handle: string }
        Returns: {
          available_for_work: boolean
          avatar_url: string
          avg_response_minutes: number
          city: string
          company: string
          email: string
          handle: string
          id: string
          is_on_duty: boolean
          name: string
          phone: string
          primary_cta: string
          profession_category: string
          profession_id: string
          profession_name: string
          style_pack: string
          verification_level: string
        }[]
      }
      get_public_invoice_line_items: {
        Args: { p_token: string }
        Returns: {
          created_at: string
          description: string | null
          id: string
          invoice_id: string
          line_total: number
          quantity: number
          sort_order: number
          title: string
          unit_price: number
        }[]
        SetofOptions: {
          from: "*"
          to: "invoice_line_items"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_public_invoice_payments: {
        Args: { p_token: string }
        Returns: {
          amount: number
          id: string
          paid_at: string
          payment_method: string
          payment_reference: string
        }[]
      }
      get_public_profiles: {
        Args: { p_handle?: string }
        Returns: {
          available_for_work: boolean
          avatar_url: string
          avg_response_minutes: number
          bio: string
          city: string
          company: string
          featured: boolean
          featured_until: string
          handle: string
          id: string
          marketplace_enabled: boolean
          name: string
          primary_cta: string
          profession_id: string
          service_area: string
          style_pack: string
          verification_level: string
        }[]
      }
      get_public_reviews: {
        Args: { p_user_id?: string }
        Returns: {
          created_at: string
          id: string
          is_public: boolean
          lead_id: string
          owner_response: string
          owner_response_at: string
          rating: number
          review_text: string
          reviewer_name: string
          source: string
          user_id: string
        }[]
      }
      get_public_trust_document: {
        Args: { p_card_id: string; p_kind: string }
        Returns: string
      }
      get_referral_leaderboard: {
        Args: { p_limit?: number }
        Returns: {
          completed_referrals: number
          first_name: string
          rank: number
          total_referrals: number
          total_reward_days: number
        }[]
      }
      get_services_by_handle: {
        Args: { p_handle: string }
        Returns: {
          description: string
          duration_min: number
          id: string
          name: string
          price: number
        }[]
      }
      has_org_role: {
        Args: {
          _org_id: string
          _role: Database["public"]["Enums"]["org_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_ab_variant_counter: {
        Args: { p_counter: string; p_variant_id: string }
        Returns: undefined
      }
      increment_boost_views: { Args: { p_user_id: string }; Returns: undefined }
      is_account_suspended: { Args: { p_user_id: string }; Returns: boolean }
      is_demo_account: { Args: { p_user_id: string }; Returns: boolean }
      is_demo_business: { Args: { p_business_id: string }; Returns: boolean }
      is_demo_handle: { Args: { p_handle: string }; Returns: boolean }
      is_email_unconfirmed_account: {
        Args: { p_user_id: string }
        Returns: boolean
      }
      is_handle_available: { Args: { p_handle: string }; Returns: boolean }
      is_org_admin: {
        Args: { _org_id: string; _user_id: string }
        Returns: boolean
      }
      is_org_manager_or_above: {
        Args: { _org_id: string; _user_id: string }
        Returns: boolean
      }
      is_org_member: {
        Args: { _org_id: string; _user_id: string }
        Returns: boolean
      }
      join_customer_waitlist: {
        Args: { p_area: string; p_email: string; p_trade: string }
        Returns: boolean
      }
      leftover_test_sign_ins: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          id: string
        }[]
      }
      my_plan_has_trust: { Args: Record<PropertyKey, never>; Returns: boolean }
      my_review_booster_stats: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      normalize_twilio_status: { Args: { p_status: string }; Returns: string }
      onboard_business: {
        Args: { p_business_name: string; p_city: string; p_region: string }
        Returns: Json
      }
      org_has_members: { Args: { _org_id: string }; Returns: boolean }
      owns_lead: {
        Args: { _lead_id: string; _user_id: string }
        Returns: boolean
      }
      photo_quote_unsent_uploads: {
        Args: { p_before: string; p_limit?: number }
        Returns: {
          created_at: string
          name: string
        }[]
      }
      plan_tier_of: { Args: { p_plan: string }; Returns: string }
      process_sms_webhook: {
        Args: {
          p_delivery_status: string
          p_error_code?: string
          p_error_message?: string
          p_twilio_message_sid: string
        }
        Returns: undefined
      }
      proven_customer_count: { Args: { p_user_id: string }; Returns: number }
      purge_receptionist_chats: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      push_business_name: { Args: { p_user_id: string }; Returns: string }
      push_first_name: { Args: { p_name: string }; Returns: string }
      push_notify_pro: {
        Args: {
          p_body: string
          p_entity_id: string
          p_entity_type: string
          p_link: string
          p_title: string
          p_type: string
          p_urgency?: string
          p_user: string
        }
        Returns: undefined
      }
      push_notify_request: {
        Args: {
          p_body: string
          p_id: string
          p_kind: string
          p_link: string
          p_tag: string
          p_title: string
        }
        Returns: undefined
      }
      push_pro_audience: {
        Args: {
          p_city?: string
          p_plan?: string
          p_region?: string
          p_trade?: string
        }
        Returns: {
          user_id: string
        }[]
      }
      recalculate_trust_score: { Args: { p_user_id: string }; Returns: number }
      recalculate_verification_level: {
        Args: { p_user_id: string }
        Returns: string
      }
      receptionist_cap: { Args: { p_user_id: string }; Returns: number }
      receptionist_month_usage: { Args: { p_user_id: string }; Returns: Json }
      receptionist_open_chat: { Args: { p_card_id: string }; Returns: string }
      refresh_marketplace_scores: {
        Args: { p_business_id?: string }
        Returns: undefined
      }
      search_marketplace:
        | {
            Args: {
              p_category?: string
              p_city?: string
              p_keyword?: string
              p_lat?: number
              p_limit?: number
              p_lon?: number
              p_min_rating?: number
              p_offset?: number
              p_radius_km?: number
            }
            Returns: {
              avg_rating: number
              business_id: string
              business_name: string
              categories: string[]
              cover_image_url: string
              description: string
              distance_km: number
              email: string
              has_premium_badge: boolean
              is_boosted: boolean
              is_featured: boolean
              location_city: string
              location_region: string
              logo_url: string
              marketplace_score: number
              phone: string
              review_count: number
              slug: string
              total_count: number
            }[]
          }
        | {
            Args: {
              p_category?: string
              p_city?: string
              p_keyword?: string
              p_limit?: number
              p_min_rating?: number
              p_offset?: number
            }
            Returns: {
              avg_rating: number
              business_id: string
              business_name: string
              categories: string[]
              cover_image_url: string
              description: string
              email: string
              has_premium_badge: boolean
              is_boosted: boolean
              is_featured: boolean
              location_city: string
              location_region: string
              logo_url: string
              marketplace_score: number
              phone: string
              review_count: number
              slug: string
              total_count: number
            }[]
          }
      send_portal_message: {
        Args: { p_message: string; p_token: string }
        Returns: undefined
      }
      send_trust_expiry_reminders: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      set_primary_card: { Args: { p_card_id: string }; Returns: undefined }
      start_push_broadcast: { Args: { p_id: string }; Returns: boolean }
      trust_decide:
        | {
            Args: {
              p_admin: string
              p_approve: boolean
              p_item: string
              p_reason: string
            }
            Returns: Json
          }
        | {
            Args: {
              p_admin: string
              p_approve: boolean
              p_approved_document_path: string
              p_item: string
              p_reason: string
              p_registry_url: string
            }
            Returns: Json
          }
      trust_today: { Args: Record<PropertyKey, never>; Returns: string }
      update_sms_delivery_status: {
        Args: {
          p_delivery_status: string
          p_error_code?: string
          p_error_message?: string
          p_twilio_message_sid: string
        }
        Returns: undefined
      }
    }
    Enums: {
      analytics_event_type:
        | "card_view"
        | "button_click"
        | "form_submit"
        | "booking_created"
        | "contact_saved"
      app_category:
        | "payments"
        | "accounting"
        | "marketing"
        | "automation"
        | "analytics"
        | "industry_tools"
        | "communication"
        | "productivity"
      app_pricing_type: "free" | "paid_once" | "subscription"
      app_role: "admin" | "user" | "client" | "founder"
      booking_status:
        | "pending"
        | "confirmed"
        | "cancelled"
        | "completed"
        | "requested"
        | "no_show"
      campaign_email_status: "pending" | "sent" | "failed" | "bounced"
      campaign_status: "draft" | "sending" | "sent" | "paused"
      card_status: "draft" | "published" | "unpublished"
      contact_type:
        | "lead"
        | "client"
        | "vendor"
        | "partner"
        | "personal"
        | "other"
      enrollment_status: "active" | "completed" | "cancelled" | "paused"
      estimate_status:
        | "draft"
        | "sent"
        | "viewed"
        | "approved"
        | "declined"
        | "expired"
      feedback_status: "new" | "in_review" | "planned" | "fixed"
      feedback_type: "bug" | "suggestion" | "confusing" | "positive"
      invoice_status:
        | "draft"
        | "sent"
        | "viewed"
        | "paid"
        | "overdue"
        | "cancelled"
      job_status:
        | "draft"
        | "scheduled"
        | "in_progress"
        | "paused"
        | "completed"
        | "cancelled"
      lead_source:
        | "card_form"
        | "booking"
        | "manual"
        | "import"
        | "referral"
        | "other"
        | "business_card"
        | "marketplace"
        | "ai_assistant"
        | "photo_quote"
      org_role: "owner" | "admin" | "member"
      priority_level: "critical" | "high" | "medium" | "low"
      recurring_billing_cycle: "per_visit" | "monthly" | "custom"
      recurring_frequency:
        | "weekly"
        | "biweekly"
        | "monthly"
        | "quarterly"
        | "custom"
      recurring_plan_status: "active" | "paused" | "cancelled" | "completed"
      roadmap_status: "backlog" | "next_up" | "in_progress" | "done"
      sales_crm_stage:
        | "new_lead"
        | "contacted"
        | "interested"
        | "card_built"
        | "got_first_lead"
        | "paid"
        | "upsell"
      sequence_status: "active" | "paused" | "draft"
      sequence_trigger:
        | "signup"
        | "incomplete_profile"
        | "inactivity"
        | "lead_activity"
        | "beta_expiry"
        | "manual"
      social_post_status: "draft" | "scheduled" | "published" | "failed"
      system_event_severity: "info" | "warning" | "error" | "critical"
      verification_level: "basic" | "verified" | "pro_verified"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      analytics_event_type: [
        "card_view",
        "button_click",
        "form_submit",
        "booking_created",
        "contact_saved",
      ],
      app_category: [
        "payments",
        "accounting",
        "marketing",
        "automation",
        "analytics",
        "industry_tools",
        "communication",
        "productivity",
      ],
      app_pricing_type: ["free", "paid_once", "subscription"],
      app_role: ["admin", "user", "client", "founder"],
      booking_status: [
        "pending",
        "confirmed",
        "cancelled",
        "completed",
        "requested",
        "no_show",
      ],
      campaign_email_status: ["pending", "sent", "failed", "bounced"],
      campaign_status: ["draft", "sending", "sent", "paused"],
      card_status: ["draft", "published", "unpublished"],
      contact_type: [
        "lead",
        "client",
        "vendor",
        "partner",
        "personal",
        "other",
      ],
      enrollment_status: ["active", "completed", "cancelled", "paused"],
      estimate_status: [
        "draft",
        "sent",
        "viewed",
        "approved",
        "declined",
        "expired",
      ],
      feedback_status: ["new", "in_review", "planned", "fixed"],
      feedback_type: ["bug", "suggestion", "confusing", "positive"],
      invoice_status: [
        "draft",
        "sent",
        "viewed",
        "paid",
        "overdue",
        "cancelled",
      ],
      job_status: [
        "draft",
        "scheduled",
        "in_progress",
        "paused",
        "completed",
        "cancelled",
      ],
      lead_source: [
        "card_form",
        "booking",
        "manual",
        "import",
        "referral",
        "other",
        "business_card",
        "marketplace",
        "ai_assistant",
        "photo_quote",
      ],
      org_role: ["owner", "admin", "member"],
      priority_level: ["critical", "high", "medium", "low"],
      recurring_billing_cycle: ["per_visit", "monthly", "custom"],
      recurring_frequency: [
        "weekly",
        "biweekly",
        "monthly",
        "quarterly",
        "custom",
      ],
      recurring_plan_status: ["active", "paused", "cancelled", "completed"],
      roadmap_status: ["backlog", "next_up", "in_progress", "done"],
      sales_crm_stage: [
        "new_lead",
        "contacted",
        "interested",
        "card_built",
        "got_first_lead",
        "paid",
        "upsell",
      ],
      sequence_status: ["active", "paused", "draft"],
      sequence_trigger: [
        "signup",
        "incomplete_profile",
        "inactivity",
        "lead_activity",
        "beta_expiry",
        "manual",
      ],
      social_post_status: ["draft", "scheduled", "published", "failed"],
      system_event_severity: ["info", "warning", "error", "critical"],
      verification_level: ["basic", "verified", "pro_verified"],
    },
  },
} as const
