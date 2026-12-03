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
      creator_team_members: {
        Row: {
          id: string
          owner_id: string
          member_email: string
          role: "admin" | "editor" | "viewer"
          member_id: string | null
          status: "pending" | "accepted" | "declined"
          invited_at: string
          accepted_at: string | null
          last_email_attempt_at: string | null
          email_queued_at: string | null
        }
        Insert: {
          owner_id: string
          member_email: string
          role?: "admin" | "editor" | "viewer"
        }
        Update: {
          role?: "admin" | "editor" | "viewer"
        }
        Relationships: []
      }
      ai_generations: {
        Row: {
          applied: boolean | null
          applied_at: string | null
          business_description: string
          created_at: string
          generated_bio: string | null
          generated_colors: Json | null
          generated_ctas: Json | null
          generated_font: string | null
          generated_layout: string | null
          id: string
          user_id: string
        }
        Insert: {
          applied?: boolean | null
          applied_at?: string | null
          business_description: string
          created_at?: string
          generated_bio?: string | null
          generated_colors?: Json | null
          generated_ctas?: Json | null
          generated_font?: string | null
          generated_layout?: string | null
          id?: string
          user_id: string
        }
        Update: {
          applied?: boolean | null
          applied_at?: string | null
          business_description?: string
          created_at?: string
          generated_bio?: string | null
          generated_colors?: Json | null
          generated_ctas?: Json | null
          generated_font?: string | null
          generated_layout?: string | null
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      appearance_settings: {
        Row: {
          background_animation: string | null
          background_color: string | null
          background_gradient: string | null
          background_image: string | null
          background_type: string | null
          bio_color: string | null
          button_color: string | null
          button_style: string | null
          created_at: string
          font_family: string | null
          id: string
          theme: string | null
          title_color: string | null
          updated_at: string
          user_id: string
          layout_mode: string | null
          link_animation: string | null
          verified_badge: boolean | null
          show_member_since: boolean | null
          show_follower_count: boolean | null
          section_dividers_enabled: boolean | null
          section_divider_style: string | null
          featured_link_ids: string[] | null
        }
        Insert: {
          background_animation?: string | null
          background_color?: string | null
          background_gradient?: string | null
          background_image?: string | null
          background_type?: string | null
          bio_color?: string | null
          button_color?: string | null
          button_style?: string | null
          created_at?: string
          font_family?: string | null
          id?: string
          theme?: string | null
          title_color?: string | null
          updated_at?: string
          user_id: string
          layout_mode?: string | null
          link_animation?: string | null
          verified_badge?: boolean | null
          show_member_since?: boolean | null
          show_follower_count?: boolean | null
          section_dividers_enabled?: boolean | null
          section_divider_style?: string | null
          featured_link_ids?: string[] | null
        }
        Update: {
          background_animation?: string | null
          background_color?: string | null
          background_gradient?: string | null
          background_image?: string | null
          background_type?: string | null
          bio_color?: string | null
          button_color?: string | null
          button_style?: string | null
          created_at?: string
          font_family?: string | null
          id?: string
          theme?: string | null
          title_color?: string | null
          updated_at?: string
          user_id?: string
          layout_mode?: string | null
          link_animation?: string | null
          verified_badge?: boolean | null
          show_member_since?: boolean | null
          show_follower_count?: boolean | null
          section_dividers_enabled?: boolean | null
          section_divider_style?: string | null
          featured_link_ids?: string[] | null
        }
        Relationships: []
      }
      booking_services: {
        Row: {
          id: string
          creator_id: string
          title: string
          description: string | null
          duration: number
          price: number
          currency: string
          type: string
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          creator_id: string
          title: string
          description?: string | null
          duration?: number
          price?: number
          currency?: string
          type?: string
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          creator_id?: string
          title?: string
          description?: string | null
          duration?: number
          price?: number
          currency?: string
          type?: string
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      bookings: {
        Row: {
          id: string
          creator_id: string
          service_id: string | null
          client_name: string
          client_email: string
          client_notes: string | null
          booking_date: string
          booking_time: string
          duration: number
          status: string
          amount: number
          currency: string
          payment_status: string
          stripe_payment_id: string | null
          meeting_link: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          creator_id: string
          service_id?: string | null
          client_name: string
          client_email: string
          client_notes?: string | null
          booking_date: string
          booking_time: string
          duration?: number
          status?: string
          amount?: number
          currency?: string
          payment_status?: string
          stripe_payment_id?: string | null
          meeting_link?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          creator_id?: string
          service_id?: string | null
          client_name?: string
          client_email?: string
          client_notes?: string | null
          booking_date?: string
          booking_time?: string
          duration?: number
          status?: string
          amount?: number
          currency?: string
          payment_status?: string
          stripe_payment_id?: string | null
          meeting_link?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      creator_availability: {
        Row: {
          id: string
          creator_id: string
          day_of_week: number
          start_time: string
          end_time: string
          is_active: boolean
          created_at: string
        }
        Insert: {
          id?: string
          creator_id: string
          day_of_week: number
          start_time?: string
          end_time?: string
          is_active?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          creator_id?: string
          day_of_week?: number
          start_time?: string
          end_time?: string
          is_active?: boolean
          created_at?: string
        }
        Relationships: []
      }
      creator_blocked_dates: {
        Row: {
          id: string
          creator_id: string
          blocked_date: string
          reason: string | null
          created_at: string
        }
        Insert: {
          id?: string
          creator_id: string
          blocked_date: string
          reason?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          creator_id?: string
          blocked_date?: string
          reason?: string | null
          created_at?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          id: string
          user_id: string
          reviewer_name: string
          reviewer_email: string | null
          reviewer_company: string | null
          reviewer_role: string | null
          reviewer_avatar_url: string | null
          rating: number
          title: string | null
          content: string
          is_approved: boolean
          is_featured: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          reviewer_name: string
          reviewer_email?: string | null
          reviewer_company?: string | null
          reviewer_role?: string | null
          reviewer_avatar_url?: string | null
          rating: number
          title?: string | null
          content: string
          is_approved?: boolean
          is_featured?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          reviewer_name?: string
          reviewer_email?: string | null
          reviewer_company?: string | null
          reviewer_role?: string | null
          reviewer_avatar_url?: string | null
          rating?: number
          title?: string | null
          content?: string
          is_approved?: boolean
          is_featured?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      connect_products: {
        Row: {
          connected_account_id: string
          created_at: string
          currency: string | null
          description: string | null
          id: string
          is_active: boolean | null
          name: string
          price_amount: number
          stripe_price_id: string | null
          stripe_product_id: string
          updated_at: string
        }
        Insert: {
          connected_account_id: string
          created_at?: string
          currency?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          price_amount: number
          stripe_price_id?: string | null
          stripe_product_id: string
          updated_at?: string
        }
        Update: {
          connected_account_id?: string
          created_at?: string
          currency?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          price_amount?: number
          stripe_price_id?: string | null
          stripe_product_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "connect_products_connected_account_id_fkey"
            columns: ["connected_account_id"]
            isOneToOne: false
            referencedRelation: "connected_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      connected_accounts: {
        Row: {
          charges_enabled: boolean | null
          contact_email: string | null
          created_at: string
          display_name: string | null
          id: string
          onboarding_complete: boolean | null
          payouts_enabled: boolean | null
          stripe_account_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          charges_enabled?: boolean | null
          contact_email?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          onboarding_complete?: boolean | null
          payouts_enabled?: boolean | null
          stripe_account_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          charges_enabled?: boolean | null
          contact_email?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          onboarding_complete?: boolean | null
          payouts_enabled?: boolean | null
          stripe_account_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      earnings: {
        Row: {
          amount: number | null
          created_at: string
          currency: string | null
          description: string | null
          id: string
          source: string | null
          user_id: string
        }
        Insert: {
          amount?: number | null
          created_at?: string
          currency?: string | null
          description?: string | null
          id?: string
          source?: string | null
          user_id: string
        }
        Update: {
          amount?: number | null
          created_at?: string
          currency?: string | null
          description?: string | null
          id?: string
          source?: string | null
          user_id?: string
        }
        Relationships: []
      }
      links: {
        Row: {
          clicks: number | null
          created_at: string
          id: string
          is_active: boolean | null
          position: number | null
          title: string
          type: string | null
          updated_at: string
          url: string
          user_id: string
          animation: string | null
          section_color: string | null
          section_icon: string | null
          bento_size: string | null
          is_featured: boolean | null
          countdown_end: string | null
          countdown_label: string | null
        }
        Insert: {
          clicks?: number | null
          created_at?: string
          id?: string
          is_active?: boolean | null
          position?: number | null
          title: string
          type?: string | null
          updated_at?: string
          url: string
          user_id: string
          animation?: string | null
          section_color?: string | null
          section_icon?: string | null
          bento_size?: string | null
          is_featured?: boolean | null
          countdown_end?: string | null
          countdown_label?: string | null
        }
        Update: {
          clicks?: number | null
          created_at?: string
          id?: string
          is_active?: boolean | null
          position?: number | null
          title?: string
          type?: string | null
          updated_at?: string
          url?: string
          user_id?: string
          animation?: string | null
          section_color?: string | null
          section_icon?: string | null
          bento_size?: string | null
          is_featured?: boolean | null
          countdown_end?: string | null
          countdown_label?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          api_key: string | null
          avatar_url: string | null
          bio: string | null
          created_at: string
          full_name: string | null
          id: string
          social_links: Json | null
          updated_at: string
          user_id: string
          username: string | null
          webhook_settings: Json | null
        }
        Insert: {
          api_key?: string | null
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          social_links?: Json | null
          updated_at?: string
          user_id: string
          username?: string | null
          webhook_settings?: Json | null
        }
        Update: {
          api_key?: string | null
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          social_links?: Json | null
          updated_at?: string
          user_id?: string
          username?: string | null
          webhook_settings?: Json | null
        }
        Relationships: []
      }
      stream_chat: {
        Row: {
          created_at: string
          id: string
          is_highlighted: boolean | null
          message: string
          message_type: string | null
          stream_id: string
          user_id: string | null
          username: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_highlighted?: boolean | null
          message: string
          message_type?: string | null
          stream_id: string
          user_id?: string | null
          username: string
        }
        Update: {
          created_at?: string
          id?: string
          is_highlighted?: boolean | null
          message?: string
          message_type?: string | null
          stream_id?: string
          user_id?: string | null
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "stream_chat_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
        ]
      }
      stream_tips: {
        Row: {
          amount: number
          created_at: string
          creator_amount: number
          currency: string | null
          id: string
          message: string | null
          platform_fee: number
          stream_id: string
          stripe_payment_id: string | null
          tipper_id: string | null
          tipper_name: string
        }
        Insert: {
          amount: number
          created_at?: string
          creator_amount: number
          currency?: string | null
          id?: string
          message?: string | null
          platform_fee: number
          stream_id: string
          stripe_payment_id?: string | null
          tipper_id?: string | null
          tipper_name: string
        }
        Update: {
          amount?: number
          created_at?: string
          creator_amount?: number
          currency?: string | null
          id?: string
          message?: string | null
          platform_fee?: number
          stream_id?: string
          stripe_payment_id?: string | null
          tipper_id?: string | null
          tipper_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "stream_tips_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
        ]
      }
      stream_viewers: {
        Row: {
          id: string
          joined_at: string
          left_at: string | null
          stream_id: string
          viewer_id: string | null
          viewer_name: string | null
          watch_duration: number | null
        }
        Insert: {
          id?: string
          joined_at?: string
          left_at?: string | null
          stream_id: string
          viewer_id?: string | null
          viewer_name?: string | null
          watch_duration?: number | null
        }
        Update: {
          id?: string
          joined_at?: string
          left_at?: string | null
          stream_id?: string
          viewer_id?: string | null
          viewer_name?: string | null
          watch_duration?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "stream_viewers_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
        ]
      }
      streams: {
        Row: {
          created_at: string
          description: string | null
          ended_at: string | null
          id: string
          is_recording: boolean | null
          peak_viewers: number | null
          recording_url: string | null
          room_name: string | null
          room_url: string | null
          scheduled_at: string | null
          started_at: string | null
          status: string
          thumbnail_url: string | null
          title: string
          total_tips: number | null
          updated_at: string
          user_id: string
          viewer_count: number | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          ended_at?: string | null
          id?: string
          is_recording?: boolean | null
          peak_viewers?: number | null
          recording_url?: string | null
          room_name?: string | null
          room_url?: string | null
          scheduled_at?: string | null
          started_at?: string | null
          status?: string
          thumbnail_url?: string | null
          title: string
          total_tips?: number | null
          updated_at?: string
          user_id: string
          viewer_count?: number | null
        }
        Update: {
          created_at?: string
          description?: string | null
          ended_at?: string | null
          id?: string
          is_recording?: boolean | null
          peak_viewers?: number | null
          recording_url?: string | null
          room_name?: string | null
          room_url?: string | null
          scheduled_at?: string | null
          started_at?: string | null
          status?: string
          thumbnail_url?: string | null
          title?: string
          total_tips?: number | null
          updated_at?: string
          user_id?: string
          viewer_count?: number | null
        }
        Relationships: []
      }
      user_products: {
        Row: {
          id: string
          user_id: string
          name: string
          description: string | null
          price_cents: number
          image_url: string | null
          category: string
          external_url: string | null
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          name: string
          description?: string | null
          price_cents?: number
          image_url?: string | null
          category?: string
          external_url?: string | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          name?: string
          description?: string | null
          price_cents?: number
          image_url?: string | null
          category?: string
          external_url?: string | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      stream_recordings: {
        Row: {
          id: string
          stream_id: string
          user_id: string
          title: string
          description: string | null
          video_url: string
          thumbnail_url: string | null
          duration: number
          view_count: number
          visibility: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          stream_id: string
          user_id: string
          title: string
          description?: string | null
          video_url: string
          thumbnail_url?: string | null
          duration?: number
          view_count?: number
          visibility?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          stream_id?: string
          user_id?: string
          title?: string
          description?: string | null
          video_url?: string
          thumbnail_url?: string | null
          duration?: number
          view_count?: number
          visibility?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      auto_share_links: {
        Row: {
          id: string
          user_id: string
          link_id: string
          platform: string
          message: string | null
          share_url: string
          scheduled_at: string
          posted_at: string | null
          status: string
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          link_id: string
          platform: string
          message?: string | null
          share_url: string
          scheduled_at: string
          posted_at?: string | null
          status?: string
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          link_id?: string
          platform?: string
          message?: string | null
          share_url?: string
          scheduled_at?: string
          posted_at?: string | null
          status?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "auto_share_links_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "links"
            referencedColumns: ["id"]
          },
        ]
      }
      user_subscriptions: {
        Row: {
          cancel_at_period_end: boolean | null
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          id: string
          plan_name: string | null
          status: string | null
          stripe_account_id: string | null
          stripe_price_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          cancel_at_period_end?: boolean | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          plan_name?: string | null
          status?: string | null
          stripe_account_id?: string | null
          stripe_price_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          plan_name?: string | null
          status?: string | null
          stripe_account_id?: string | null
          stripe_price_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      tip_settings: {
        Row: {
          id: string
          user_id: string
          is_enabled: boolean
          suggested_amounts: number[]
          custom_message: string | null
          currency: string
          stripe_account_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          is_enabled?: boolean
          suggested_amounts?: number[]
          custom_message?: string | null
          currency?: string
          stripe_account_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          is_enabled?: boolean
          suggested_amounts?: number[]
          custom_message?: string | null
          currency?: string
          stripe_account_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      tips: {
        Row: {
          id: string
          creator_id: string
          amount_cents: number
          currency: string
          tipper_name: string | null
          tipper_email: string | null
          message: string | null
          stripe_payment_id: string | null
          stripe_session_id: string | null
          stripe_connected_account_id: string | null
          is_test: boolean
          status: string
          created_at: string
        }
        Insert: {
          id?: string
          creator_id: string
          amount_cents: number
          currency?: string
          tipper_name?: string | null
          tipper_email?: string | null
          message?: string | null
          stripe_payment_id?: string | null
          stripe_session_id?: string | null
          stripe_connected_account_id?: string | null
          is_test?: boolean
          status?: string
          created_at?: string
        }
        Update: {
          id?: string
          creator_id?: string
          amount_cents?: number
          currency?: string
          tipper_name?: string | null
          tipper_email?: string | null
          message?: string | null
          stripe_payment_id?: string | null
          stripe_session_id?: string | null
          stripe_connected_account_id?: string | null
          is_test?: boolean
          status?: string
          created_at?: string
        }
        Relationships: []
      }
      custom_domains: {
        Row: {
          id: string
          user_id: string
          domain: string
          status: string
          verification_token: string | null
          verified_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          domain: string
          status?: string
          verification_token?: string | null
          verified_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          domain?: string
          status?: string
          verification_token?: string | null
          verified_at?: string | null
          created_at?: string
        }
        Relationships: []
      }
      support_tickets: {
        Row: {
          id: string
          user_id: string
          subject: string
          category: string
          priority: string
          status: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          subject: string
          category?: string
          priority?: string
          status?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          subject?: string
          category?: string
          priority?: string
          status?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      support_messages: {
        Row: {
          id: string
          ticket_id: string
          sender_id: string
          sender_type: string
          message: string
          is_read: boolean
          created_at: string
        }
        Insert: {
          id?: string
          ticket_id: string
          sender_id: string
          sender_type?: string
          message: string
          is_read?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          ticket_id?: string
          sender_id?: string
          sender_type?: string
          message?: string
          is_read?: boolean
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      forms: {
        Row: {
          id: string
          user_id: string
          title: string
          description: string | null
          category: string
          status: string
          is_active: boolean
          settings: Json
          thank_you_message: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          title?: string
          description?: string | null
          category?: string
          status?: string
          is_active?: boolean
          settings?: Json
          thank_you_message?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          title?: string
          description?: string | null
          category?: string
          status?: string
          is_active?: boolean
          settings?: Json
          thank_you_message?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      form_fields: {
        Row: {
          id: string
          form_id: string
          field_type: string
          label: string
          placeholder: string | null
          help_text: string | null
          is_required: boolean
          options: Json
          validation: Json
          position: number
          created_at: string
        }
        Insert: {
          id?: string
          form_id: string
          field_type: string
          label: string
          placeholder?: string | null
          help_text?: string | null
          is_required?: boolean
          options?: Json
          validation?: Json
          position?: number
          created_at?: string
        }
        Update: {
          id?: string
          form_id?: string
          field_type?: string
          label?: string
          placeholder?: string | null
          help_text?: string | null
          is_required?: boolean
          options?: Json
          validation?: Json
          position?: number
          created_at?: string
        }
        Relationships: []
      }
      form_submissions: {
        Row: {
          id: string
          form_id: string
          responses: Json
          submitter_email: string | null
          submitter_name: string | null
          metadata: Json
          created_at: string
        }
        Insert: {
          id?: string
          form_id: string
          responses?: Json
          submitter_email?: string | null
          submitter_name?: string | null
          metadata?: Json
          created_at?: string
        }
        Update: {
          id?: string
          form_id?: string
          responses?: Json
          submitter_email?: string | null
          submitter_name?: string | null
          metadata?: Json
          created_at?: string
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          id: string
          key: string
          value: Json
          updated_at: string
        }
        Insert: {
          id?: string
          key: string
          value?: Json
          updated_at?: string
        }
        Update: {
          id?: string
          key?: string
          value?: Json
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_creator_team_invite: {
        Args: { p_invite_id: string }
        Returns: string
      }
      get_public_links: {
        Args: { lookup_username: string }
        Returns: {
          id: string
          link_position: number
          link_type: string
          title: string
          url: string
          countdown_end: string | null
          countdown_label: string | null
        }[]
      }
      get_public_profile: {
        Args: { lookup_username: string }
        Returns: {
          avatar_url: string
          bio: string
          full_name: string
          username: string
        }[]
      }
      subscribe_to_creator: {
        Args: {
          creator_username: string
          subscriber_email: string
          subscriber_name?: string
        }
        Returns: boolean
      }
      get_profile_page_data: {
        Args: { lookup_username: string }
        Returns: Record<string, unknown>[]
      }
      get_public_reviews: {
        Args: { lookup_username: string }
        Returns: {
          id: string
          reviewer_name: string
          rating: number
          comment: string
          created_at: string
        }[]
      }
      get_tip_settings: {
        Args: { lookup_username: string }
        Returns: {
          enabled: boolean
          suggested_amounts: number[]
          custom_message: string
        }[]
      }
    }
    Enums: {
      [_ in never]: never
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
