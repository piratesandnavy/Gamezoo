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
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      avatar_quest_claims: {
        Row: {
          claimed_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string
          user_id: string
        }
        Update: {
          claimed_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bug_reports: {
        Row: {
          admin_notes: string | null
          admin_response: string | null
          created_at: string
          description: string
          game_name: string
          id: string
          reward_claimed_at: string | null
          screenshot_url: string | null
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          admin_response?: string | null
          created_at?: string
          description: string
          game_name: string
          id?: string
          reward_claimed_at?: string | null
          screenshot_url?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          admin_notes?: string | null
          admin_response?: string | null
          created_at?: string
          description?: string
          game_name?: string
          id?: string
          reward_claimed_at?: string | null
          screenshot_url?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      challenge_attempts: {
        Row: {
          challenge_id: string
          display_name: string | null
          id: string
          played_at: string | null
          score: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          challenge_id: string
          display_name?: string | null
          id?: string
          played_at?: string | null
          score?: number
          user_id?: string | null
        }
        Update: {
          challenge_id?: string
          display_name?: string | null
          id?: string
          played_at?: string | null
          score?: number
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "challenge_attempts_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id"]
          },
        ]
      }
      challenges: {
        Row: {
          challenge_slug: string | null
          challenger_id: string
          challenger_message: string | null
          challenger_score: number | null
          created_at: string
          difficulty: string | null
          expires_at: string
          game_id: string
          id: string
          opponent_id: string | null
          opponent_score: number | null
          status: string
          wager_gems: number
          wager_label: string | null
          winner_id: string | null
        }
        ComputedFields: never
        Insert: {
          challenge_slug?: string | null
          challenger_id: string
          challenger_message?: string | null
          challenger_score?: number | null
          created_at?: string
          difficulty?: string | null
          expires_at?: string
          game_id: string
          id?: string
          opponent_id?: string | null
          opponent_score?: number | null
          status?: string
          wager_gems?: number
          wager_label?: string | null
          winner_id?: string | null
        }
        Update: {
          challenge_slug?: string | null
          challenger_id?: string
          challenger_message?: string | null
          challenger_score?: number | null
          created_at?: string
          difficulty?: string | null
          expires_at?: string
          game_id?: string
          id?: string
          opponent_id?: string | null
          opponent_score?: number | null
          status?: string
          wager_gems?: number
          wager_label?: string | null
          winner_id?: string | null
        }
        Relationships: []
      }
      collectible_catalog: {
        Row: {
          emoji: string
          name: string | null
          rarity: string | null
          species: string
          zoo_emoji: string | null
          zoo_rarity: string | null
          zoo_tier: string | null
        }
        ComputedFields: never
        Insert: {
          emoji: string
          name?: string | null
          rarity?: string | null
          species: string
          zoo_emoji?: string | null
          zoo_rarity?: string | null
          zoo_tier?: string | null
        }
        Update: {
          emoji?: string
          name?: string | null
          rarity?: string | null
          species?: string
          zoo_emoji?: string | null
          zoo_rarity?: string | null
          zoo_tier?: string | null
        }
        Relationships: []
      }
      collectibles: {
        Row: {
          earned_at: string
          game_id: string
          icon: string
          id: string
          name: string
          rarity: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          earned_at?: string
          game_id: string
          icon: string
          id?: string
          name: string
          rarity: string
          user_id: string
        }
        Update: {
          earned_at?: string
          game_id?: string
          icon?: string
          id?: string
          name?: string
          rarity?: string
          user_id?: string
        }
        Relationships: []
      }
      community_games: {
        Row: {
          admin_notes: string | null
          created_at: string
          creator_id: string
          description: string
          emoji: string
          genre: string
          html_code: string
          id: string
          notify_on_approve: boolean
          plays: number
          prompt: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          created_at?: string
          creator_id: string
          description?: string
          emoji?: string
          genre?: string
          html_code: string
          id?: string
          notify_on_approve?: boolean
          plays?: number
          prompt: string
          status?: string
          title: string
        }
        Update: {
          admin_notes?: string | null
          created_at?: string
          creator_id?: string
          description?: string
          emoji?: string
          genre?: string
          html_code?: string
          id?: string
          notify_on_approve?: boolean
          plays?: number
          prompt?: string
          status?: string
          title?: string
        }
        Relationships: []
      }
      daily_gift_claims: {
        Row: {
          claimed_at: string
          gift_text: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string
          gift_text: string
          id?: string
          user_id: string
        }
        Update: {
          claimed_at?: string
          gift_text?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      duel_messages: {
        Row: {
          body: string
          challenge_id: string
          created_at: string
          id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          challenge_id: string
          created_at?: string
          id?: string
          sender_id?: string
        }
        Update: {
          body?: string
          challenge_id?: string
          created_at?: string
          id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "duel_messages_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id"]
          },
        ]
      }
      exhibit_tips: {
        Row: {
          amount: number
          collected: boolean
          created_at: string
          emoji: string
          id: string
          kind: string
          owner_id: string
          pet_id: string
          visitor_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          collected?: boolean
          created_at?: string
          emoji: string
          id?: string
          kind: string
          owner_id: string
          pet_id: string
          visitor_id: string
        }
        Update: {
          amount?: number
          collected?: boolean
          created_at?: string
          emoji?: string
          id?: string
          kind?: string
          owner_id?: string
          pet_id?: string
          visitor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exhibit_tips_pet_id_fkey"
            columns: ["pet_id"]
            isOneToOne: false
            referencedRelation: "home_pets"
            referencedColumns: ["id"]
          },
        ]
      }
      featured_games: {
        Row: {
          featured_at: string
          featured_by: string
          game_id: string
          id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          featured_at?: string
          featured_by: string
          game_id: string
          id?: string
          sort_order?: number
        }
        Update: {
          featured_at?: string
          featured_by?: string
          game_id?: string
          id?: string
          sort_order?: number
        }
        Relationships: []
      }
      game_achievements: {
        Row: {
          achievement_key: string
          game_id: string
          id: string
          unlocked_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          achievement_key: string
          game_id: string
          id?: string
          unlocked_at?: string
          user_id: string
        }
        Update: {
          achievement_key?: string
          game_id?: string
          id?: string
          unlocked_at?: string
          user_id?: string
        }
        Relationships: []
      }
      game_ratings: {
        Row: {
          created_at: string
          game_id: string
          id: string
          rating: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          game_id: string
          id?: string
          rating: number
          user_id: string
        }
        Update: {
          created_at?: string
          game_id?: string
          id?: string
          rating?: number
          user_id?: string
        }
        Relationships: []
      }
      game_sessions: {
        Row: {
          device_type: string | null
          duration_seconds: number | null
          game_id: string
          id: string
          is_win: boolean
          metadata: Json | null
          played_at: string
          score: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          device_type?: string | null
          duration_seconds?: number | null
          game_id: string
          id?: string
          is_win?: boolean
          metadata?: Json | null
          played_at?: string
          score?: number
          user_id: string
        }
        Update: {
          device_type?: string | null
          duration_seconds?: number | null
          game_id?: string
          id?: string
          is_win?: boolean
          metadata?: Json | null
          played_at?: string
          score?: number
          user_id?: string
        }
        Relationships: []
      }
      game_state: {
        Row: {
          bomb_start_time: string | null
          destroyed_cells: string[]
          game_over: boolean
          id: number
          idle_limit: number
          last_push_time: string
          polluted_cells: string[]
          rock_col: number
          rock_row: number
          total_pushes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bomb_start_time?: string | null
          destroyed_cells?: string[]
          game_over?: boolean
          id?: number
          idle_limit?: number
          last_push_time?: string
          polluted_cells?: string[]
          rock_col?: number
          rock_row?: number
          total_pushes?: number
          updated_at?: string
        }
        Update: {
          bomb_start_time?: string | null
          destroyed_cells?: string[]
          game_over?: boolean
          id?: number
          idle_limit?: number
          last_push_time?: string
          polluted_cells?: string[]
          rock_col?: number
          rock_row?: number
          total_pushes?: number
          updated_at?: string
        }
        Relationships: []
      }
      game_suggestions: {
        Row: {
          created_at: string
          email: string
          id: string
          idea: string
          name: string
          reward_claimed_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          idea: string
          name: string
          reward_claimed_at?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          idea?: string
          name?: string
          reward_claimed_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      gem_store_items: {
        Row: {
          available_until: string | null
          category: string
          cost: number
          created_at: string
          description: string
          game_id: string | null
          icon: string
          id: string
          is_active: boolean
          is_limited: boolean
          metadata: NonNullable<Json>
          name: string
          rarity: string
          sub_category: string
        }
        ComputedFields: never
        Insert: {
          available_until?: string | null
          category: string
          cost: number
          created_at?: string
          description?: string
          game_id?: string | null
          icon?: string
          id?: string
          is_active?: boolean
          is_limited?: boolean
          metadata?: NonNullable<Json>
          name: string
          rarity?: string
          sub_category?: string
        }
        Update: {
          available_until?: string | null
          category?: string
          cost?: number
          created_at?: string
          description?: string
          game_id?: string | null
          icon?: string
          id?: string
          is_active?: boolean
          is_limited?: boolean
          metadata?: NonNullable<Json>
          name?: string
          rarity?: string
          sub_category?: string
        }
        Relationships: []
      }
      hatch_trials: {
        Row: {
          collectible_id: string
          completed_at: string | null
          created_at: string
          difficulty: string
          game_id: string
          id: string
          pet_id: string | null
          rarity: string
          session_id: string | null
          target_score: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          collectible_id: string
          completed_at?: string | null
          created_at?: string
          difficulty: string
          game_id: string
          id?: string
          pet_id?: string | null
          rarity: string
          session_id?: string | null
          target_score: number
          user_id: string
        }
        Update: {
          collectible_id?: string
          completed_at?: string | null
          created_at?: string
          difficulty?: string
          game_id?: string
          id?: string
          pet_id?: string | null
          rarity?: string
          session_id?: string | null
          target_score?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hatch_trials_collectible_id_fkey"
            columns: ["collectible_id"]
            isOneToOne: true
            referencedRelation: "collectibles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hatch_trials_pet_id_fkey"
            columns: ["pet_id"]
            isOneToOne: false
            referencedRelation: "home_pets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hatch_trials_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "game_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      hidden_games: {
        Row: {
          game_id: string
          hidden_at: string
          hidden_by: string
          id: string
        }
        ComputedFields: never
        Insert: {
          game_id: string
          hidden_at?: string
          hidden_by: string
          id?: string
        }
        Update: {
          game_id?: string
          hidden_at?: string
          hidden_by?: string
          id?: string
        }
        Relationships: []
      }
      home_pets: {
        Row: {
          all_stats_interacted: Json | null
          awakened_at: string
          away_since: string | null
          bathe_lifetime: number | null
          bathe_today: number | null
          best_streak: number | null
          bond_level: number
          card_conjure_last: string | null
          cleanliness_updated_at: string | null
          cleanliness_value: number | null
          collectible_id: string | null
          community_service_remaining: number
          created_at: string | null
          current_rare_mood: string | null
          current_rare_mood_until: string | null
          current_streak: number | null
          dominant_mood: string | null
          donated_at: string | null
          duel_rating: number
          emoji: string
          exhibit_since: string | null
          feed_lifetime: number | null
          feed_today: number | null
          games_played_count: number
          happiness_updated_at: string | null
          happiness_value: number | null
          hibernation_start: string | null
          id: string
          interaction_day_reset: string | null
          is_active: boolean
          last_scavenge_at: string | null
          last_visit: string | null
          mood_log: NonNullable<Json>
          mutation_traits: Json | null
          name: string | null
          naming_complete: boolean | null
          neglect_strikes: number
          next_rare_mood: string | null
          nourishment_updated_at: string | null
          nourishment_value: number | null
          play_lifetime: number | null
          play_today: number | null
          preferred_genre: string | null
          rare_mood_log: string[] | null
          rarity: string
          rest_lifetime: number | null
          rest_today: number | null
          rest_updated_at: string | null
          rest_value: number | null
          returned_via: string | null
          room_items: string[] | null
          seized_at: string | null
          seized_reason: string | null
          seizure_fine: number
          service_total: number
          species: string
          stage: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          all_stats_interacted?: Json | null
          awakened_at?: string
          away_since?: string | null
          bathe_lifetime?: number | null
          bathe_today?: number | null
          best_streak?: number | null
          bond_level?: number
          card_conjure_last?: string | null
          cleanliness_updated_at?: string | null
          cleanliness_value?: number | null
          collectible_id?: string | null
          community_service_remaining?: number
          created_at?: string | null
          current_rare_mood?: string | null
          current_rare_mood_until?: string | null
          current_streak?: number | null
          dominant_mood?: string | null
          donated_at?: string | null
          duel_rating?: number
          emoji: string
          exhibit_since?: string | null
          feed_lifetime?: number | null
          feed_today?: number | null
          games_played_count?: number
          happiness_updated_at?: string | null
          happiness_value?: number | null
          hibernation_start?: string | null
          id?: string
          interaction_day_reset?: string | null
          is_active?: boolean
          last_scavenge_at?: string | null
          last_visit?: string | null
          mood_log?: NonNullable<Json>
          mutation_traits?: Json | null
          name?: string | null
          naming_complete?: boolean | null
          neglect_strikes?: number
          next_rare_mood?: string | null
          nourishment_updated_at?: string | null
          nourishment_value?: number | null
          play_lifetime?: number | null
          play_today?: number | null
          preferred_genre?: string | null
          rare_mood_log?: string[] | null
          rarity?: string
          rest_lifetime?: number | null
          rest_today?: number | null
          rest_updated_at?: string | null
          rest_value?: number | null
          returned_via?: string | null
          room_items?: string[] | null
          seized_at?: string | null
          seized_reason?: string | null
          seizure_fine?: number
          service_total?: number
          species: string
          stage?: string
          user_id: string
        }
        Update: {
          all_stats_interacted?: Json | null
          awakened_at?: string
          away_since?: string | null
          bathe_lifetime?: number | null
          bathe_today?: number | null
          best_streak?: number | null
          bond_level?: number
          card_conjure_last?: string | null
          cleanliness_updated_at?: string | null
          cleanliness_value?: number | null
          collectible_id?: string | null
          community_service_remaining?: number
          created_at?: string | null
          current_rare_mood?: string | null
          current_rare_mood_until?: string | null
          current_streak?: number | null
          dominant_mood?: string | null
          donated_at?: string | null
          duel_rating?: number
          emoji?: string
          exhibit_since?: string | null
          feed_lifetime?: number | null
          feed_today?: number | null
          games_played_count?: number
          happiness_updated_at?: string | null
          happiness_value?: number | null
          hibernation_start?: string | null
          id?: string
          interaction_day_reset?: string | null
          is_active?: boolean
          last_scavenge_at?: string | null
          last_visit?: string | null
          mood_log?: NonNullable<Json>
          mutation_traits?: Json | null
          name?: string | null
          naming_complete?: boolean | null
          neglect_strikes?: number
          next_rare_mood?: string | null
          nourishment_updated_at?: string | null
          nourishment_value?: number | null
          play_lifetime?: number | null
          play_today?: number | null
          preferred_genre?: string | null
          rare_mood_log?: string[] | null
          rarity?: string
          rest_lifetime?: number | null
          rest_today?: number | null
          rest_updated_at?: string | null
          rest_value?: number | null
          returned_via?: string | null
          room_items?: string[] | null
          seized_at?: string | null
          seized_reason?: string | null
          seizure_fine?: number
          service_total?: number
          species?: string
          stage?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "home_pets_collectible_id_fkey"
            columns: ["collectible_id"]
            isOneToOne: false
            referencedRelation: "collectibles"
            referencedColumns: ["id"]
          },
        ]
      }
      nsfw_games: {
        Row: {
          flagged_at: string
          flagged_by: string
          game_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          flagged_at?: string
          flagged_by: string
          game_id: string
          id?: string
        }
        Update: {
          flagged_at?: string
          flagged_by?: string
          game_id?: string
          id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          gems: number
          id: string
          is_subscribed: boolean
          last_played_at: string | null
          level: number
          pet_strikes: number
          points: number
          streak: number
          subscription_tier: string
          updated_at: string
          user_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          gems?: number
          id?: string
          is_subscribed?: boolean
          last_played_at?: string | null
          level?: number
          pet_strikes?: number
          points?: number
          streak?: number
          subscription_tier?: string
          updated_at?: string
          user_id: string
          username?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          gems?: number
          id?: string
          is_subscribed?: boolean
          last_played_at?: string | null
          level?: number
          pet_strikes?: number
          points?: number
          streak?: number
          subscription_tier?: string
          updated_at?: string
          user_id?: string
          username?: string
        }
        Relationships: []
      }
      push_log: {
        Row: {
          direction: string
          from_col: number
          from_row: number
          id: string
          pushed_at: string
          to_col: number
          to_row: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          direction: string
          from_col: number
          from_row: number
          id?: string
          pushed_at?: string
          to_col: number
          to_row: number
          user_id?: string | null
        }
        Update: {
          direction?: string
          from_col?: number
          from_row?: number
          id?: string
          pushed_at?: string
          to_col?: number
          to_row?: number
          user_id?: string | null
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
      referral_milestone_claims: {
        Row: {
          claimed_at: string
          id: string
          milestone_count: number
          reward_text: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string
          id?: string
          milestone_count: number
          reward_text: string
          user_id: string
        }
        Update: {
          claimed_at?: string
          id?: string
          milestone_count?: number
          reward_text?: string
          user_id?: string
        }
        Relationships: []
      }
      referrals: {
        Row: {
          created_at: string
          id: string
          referred_id: string
          referrer_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          referred_id: string
          referrer_id: string
        }
        Update: {
          created_at?: string
          id?: string
          referred_id?: string
          referrer_id?: string
        }
        Relationships: []
      }
      score_genre_lookup: {
        Row: {
          category: string
          game_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          game_id: string
        }
        Update: {
          category?: string
          game_id?: string
        }
        Relationships: []
      }
      user_active_cosmetics: {
        Row: {
          equipped_at: string
          game_id: string | null
          id: string
          item_id: string
          slot: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          equipped_at?: string
          game_id?: string | null
          id?: string
          item_id: string
          slot: string
          user_id: string
        }
        Update: {
          equipped_at?: string
          game_id?: string | null
          id?: string
          item_id?: string
          slot?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_active_cosmetics_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "gem_store_items"
            referencedColumns: ["id"]
          },
        ]
      }
      user_purchases: {
        Row: {
          gems_spent: number
          id: string
          item_id: string
          purchased_at: string
          session_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          gems_spent?: number
          id?: string
          item_id: string
          purchased_at?: string
          session_id?: string | null
          user_id: string
        }
        Update: {
          gems_spent?: number
          id?: string
          item_id?: string
          purchased_at?: string
          session_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_purchases_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "gem_store_items"
            referencedColumns: ["id"]
          },
        ]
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
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      welcome_gift_log: {
        Row: {
          collectible_id: string | null
          granted_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          collectible_id?: string | null
          granted_at?: string
          user_id: string
        }
        Update: {
          collectible_id?: string | null
          granted_at?: string
          user_id?: string
        }
        Relationships: []
      }
      zoo_postcards: {
        Row: {
          created_at: string
          id: string
          message: string
          owner_id: string
          read: boolean
          resident_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          owner_id: string
          read?: boolean
          resident_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          owner_id?: string
          read?: boolean
          resident_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "zoo_postcards_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "zoo_residents"
            referencedColumns: ["id"]
          },
        ]
      }
      zoo_residents: {
        Row: {
          adopted_at: string | null
          adopted_by: string | null
          arrived_at: string
          emoji: string
          id: string
          name: string | null
          original_owner_id: string
          rarity: string
          reason: string
          rescued_at: string | null
          species: string
        }
        ComputedFields: never
        Insert: {
          adopted_at?: string | null
          adopted_by?: string | null
          arrived_at?: string
          emoji: string
          id?: string
          name?: string | null
          original_owner_id: string
          rarity?: string
          reason?: string
          rescued_at?: string | null
          species: string
        }
        Update: {
          adopted_at?: string | null
          adopted_by?: string | null
          arrived_at?: string
          emoji?: string
          id?: string
          name?: string | null
          original_owner_id?: string
          rarity?: string
          reason?: string
          rescued_at?: string | null
          species?: string
        }
        Relationships: []
      }
    }
    Views: {
      tesla_retention_stats: {
        Row: {
          day1_retained: number | null
          day7_retained: number | null
          total_tesla_users: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      accept_challenge: { Args: { _challenge_id: string }; Returns: Json }
      adopt_prestige_breed: { Args: { _breed: string }; Returns: Json }
      adopt_shelter_pet: { Args: { _resident_id: string }; Returns: Json }
      award_user_gems: {
        Args: { _amount: number; _reason: string; _user_id: string }
        Returns: Json
      }
      begin_hatch_trial: { Args: { _collectible_id: string }; Returns: Json }
      buy_pet_treat_pack: { Args: { _pet_id: string }; Returns: Json }
      cancel_challenge: { Args: { challenge_id: string }; Returns: undefined }
      claim_avatar_quest: { Args: Record<PropertyKey, never>; Returns: Json }
      claim_bug_report_reward: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      claim_pet_scavenge: { Args: { _pet_id: string }; Returns: Json }
      claim_referral_milestone: {
        Args: { _milestone: number; _reward_text?: string }
        Returns: Json
      }
      claim_spa_ribbon: { Args: Record<PropertyKey, never>; Returns: string }
      claim_suggestion_reward: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      collect_exhibit_tips: { Args: { _pet_id: string }; Returns: number }
      collect_pet_exhibit: {
        Args: { _end?: boolean; _pet_id: string }
        Returns: Json
      }
      complete_hatch_trial: { Args: { _session_id: string }; Returns: Json }
      conjure_card_for_ultra: { Args: { _user_id: string }; Returns: Json }
      create_challenge: {
        Args: {
          _difficulty?: string
          _game_id: string
          _message?: string
          _score?: number
          _slug: string
          _wager: number
          _wager_label?: string
        }
        Returns: string
      }
      duel_rank_tier: { Args: { _rating: number }; Returns: string }
      get_admin_metrics: { Args: { days?: number }; Returns: Json }
      get_admin_pending_counts: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_adoptable_residents: {
        Args: { _limit?: number }
        Returns: {
          emoji: string
          id: string
          name: string
          rarity: string
          species: string
        }[]
      }
      get_challenge_attempts: {
        Args: { _challenge_id: string }
        Returns: {
          display_name: string
          id: string
          played_at: string
          score: number
        }[]
      }
      get_challenger_pet: { Args: { _challenge_id: string }; Returns: Json }
      get_duel_ladder: {
        Args: { _limit?: number }
        Returns: {
          losses: number
          pet_name: string
          rarity: string
          rating: number
          species: string
          tier: string
          user_id: string
          username: string
          wins: number
        }[]
      }
      get_exhibit_pets: {
        Args: { _limit?: number }
        Returns: {
          current_streak: number
          duel_rating: number
          emoji: string
          exhibit_since: string
          id: string
          mutation_traits: Json
          name: string
          owner_id: string
          owner_name: string
          rarity: string
          species: string
          stage: string
        }[]
      }
      get_exhibit_tip_summary: { Args: { _pet_id: string }; Returns: Json }
      get_featured_game_ids: {
        Args: Record<PropertyKey, never>
        Returns: {
          game_id: string
          sort_order: number
        }[]
      }
      get_game_leaderboard: {
        Args: { _game_id: string; _limit?: number }
        Returns: {
          avatar_url: string
          played_at: string
          score: number
          user_id: string
          username: string
        }[]
      }
      get_game_play_count: { Args: { _game_id: string }; Returns: number }
      get_game_rating_summary: { Args: { _game_id: string }; Returns: Json }
      get_game_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          avg_rating: number
          game_id: string
          total_plays: number
        }[]
      }
      get_hidden_game_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      get_my_game_rank: { Args: { _game_id: string }; Returns: Json }
      get_my_points_rank: { Args: Record<PropertyKey, never>; Returns: number }
      get_nsfw_game_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      get_points_leaderboard: {
        Args: { _limit?: number }
        Returns: {
          avatar_url: string
          level: number
          points: number
          user_id: string
          username: string
        }[]
      }
      get_public_profiles: {
        Args: { _ids: string[] }
        Returns: {
          avatar_url: string
          user_id: string
          username: string
        }[]
      }
      get_score_context: {
        Args: { _game_id: string; _score: number; _user_id: string }
        Returns: Json
      }
      grant_collectible: {
        Args: {
          _name?: string
          _pet_id?: string
          _source: string
          _species?: string
        }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_duel_participant: {
        Args: { _challenge_id: string; _user_id: string }
        Returns: boolean
      }
      pet_stage_duel_bonus: { Args: { _user_id: string }; Returns: number }
      pet_stage_exhibit_rate: { Args: { _stage: string }; Returns: number }
      purchase_store_item: { Args: { _item_id: string }; Returns: Json }
      record_challenge_attempt: {
        Args: { _challenge_id: string; _display_name: string; _score: number }
        Returns: string
      }
      reroll_hatch_trial: { Args: { _trial_id: string }; Returns: Json }
      resolve_challenge: { Args: { challenge_id: string }; Returns: undefined }
      start_pet_exhibit: { Args: { _pet_id: string }; Returns: string }
      tip_exhibit_pet: {
        Args: { _amount: number; _kind: string; _pet_id: string }
        Returns: Json
      }
      update_rock_state: { Args: { _updates: Json }; Returns: undefined }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
