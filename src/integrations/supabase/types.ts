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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      academy_certificates: {
        Row: {
          average_score: number
          certificate_id: string
          id: string
          issued_at: string
          program_id: string
          user_id: string
        }
        Insert: {
          average_score?: number
          certificate_id: string
          id?: string
          issued_at?: string
          program_id: string
          user_id: string
        }
        Update: {
          average_score?: number
          certificate_id?: string
          id?: string
          issued_at?: string
          program_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_certificates_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "academy_programs"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_enrollments: {
        Row: {
          completed_at: string | null
          created_at: string
          id: string
          program_id: string
          started_at: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          id?: string
          program_id: string
          started_at?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          id?: string
          program_id?: string
          started_at?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_enrollments_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "academy_programs"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_module_progress: {
        Row: {
          attempts: number
          best_score: number
          completed_at: string | null
          created_at: string
          id: string
          module_id: string
          program_id: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          attempts?: number
          best_score?: number
          completed_at?: string | null
          created_at?: string
          id?: string
          module_id: string
          program_id: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          attempts?: number
          best_score?: number
          completed_at?: string | null
          created_at?: string
          id?: string
          module_id?: string
          program_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_module_progress_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "academy_modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academy_module_progress_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "academy_programs"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_modules: {
        Row: {
          created_at: string
          description: string | null
          estimated_minutes: number
          id: string
          is_active: boolean
          learning_objective: string | null
          passing_score: number
          program_id: string
          sort_order: number
          title: string
          updated_at: string
          whop_course_id: string | null
          whop_module_id: string | null
          whop_url: string | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          estimated_minutes?: number
          id?: string
          is_active?: boolean
          learning_objective?: string | null
          passing_score?: number
          program_id: string
          sort_order?: number
          title: string
          updated_at?: string
          whop_course_id?: string | null
          whop_module_id?: string | null
          whop_url?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          estimated_minutes?: number
          id?: string
          is_active?: boolean
          learning_objective?: string | null
          passing_score?: number
          program_id?: string
          sort_order?: number
          title?: string
          updated_at?: string
          whop_course_id?: string | null
          whop_module_id?: string | null
          whop_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "academy_modules_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "academy_programs"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_programs: {
        Row: {
          code: string
          created_at: string
          description: string | null
          estimated_minutes: number
          id: string
          name: string
          sort_order: number
          status: string
          thumbnail_url: string | null
          updated_at: string
          whop_url: string | null
        }
        Insert: {
          code: string
          created_at?: string
          description?: string | null
          estimated_minutes?: number
          id?: string
          name: string
          sort_order?: number
          status?: string
          thumbnail_url?: string | null
          updated_at?: string
          whop_url?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          description?: string | null
          estimated_minutes?: number
          id?: string
          name?: string
          sort_order?: number
          status?: string
          thumbnail_url?: string | null
          updated_at?: string
          whop_url?: string | null
        }
        Relationships: []
      }
      academy_questions: {
        Row: {
          correct_answer: string
          created_at: string
          difficulty: string
          explanation: string | null
          id: string
          module_id: string
          options: Json
          question: string
          question_type: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          correct_answer: string
          created_at?: string
          difficulty?: string
          explanation?: string | null
          id?: string
          module_id: string
          options?: Json
          question: string
          question_type?: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          correct_answer?: string
          created_at?: string
          difficulty?: string
          explanation?: string | null
          id?: string
          module_id?: string
          options?: Json
          question?: string
          question_type?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_questions_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "academy_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_quiz_attempts: {
        Row: {
          answers: Json
          attempt_number: number
          attempted_at: string
          correct_count: number
          id: string
          module_id: string
          passed: boolean
          program_id: string
          score: number
          total_questions: number
          user_id: string
        }
        Insert: {
          answers?: Json
          attempt_number?: number
          attempted_at?: string
          correct_count: number
          id?: string
          module_id: string
          passed: boolean
          program_id: string
          score: number
          total_questions: number
          user_id: string
        }
        Update: {
          answers?: Json
          attempt_number?: number
          attempted_at?: string
          correct_count?: number
          id?: string
          module_id?: string
          passed?: boolean
          program_id?: string
          score?: number
          total_questions?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_quiz_attempts_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "academy_modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academy_quiz_attempts_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "academy_programs"
            referencedColumns: ["id"]
          },
        ]
      }
      acquisition_visits: {
        Row: {
          campaign: string | null
          created_at: string
          foundry_slug: string | null
          id: string
          landing_path: string | null
          ref_code: string | null
          source: string
          visitor_id: string
        }
        Insert: {
          campaign?: string | null
          created_at?: string
          foundry_slug?: string | null
          id?: string
          landing_path?: string | null
          ref_code?: string | null
          source: string
          visitor_id: string
        }
        Update: {
          campaign?: string | null
          created_at?: string
          foundry_slug?: string | null
          id?: string
          landing_path?: string | null
          ref_code?: string | null
          source?: string
          visitor_id?: string
        }
        Relationships: []
      }
      admin_audit_log: {
        Row: {
          action: string
          admin_id: string | null
          after_value: string | null
          amount: number | null
          before_value: string | null
          created_at: string
          id: string
          metadata: Json | null
          reason: string | null
          target_user_id: string | null
        }
        Insert: {
          action: string
          admin_id?: string | null
          after_value?: string | null
          amount?: number | null
          before_value?: string | null
          created_at?: string
          id?: string
          metadata?: Json | null
          reason?: string | null
          target_user_id?: string | null
        }
        Update: {
          action?: string
          admin_id?: string | null
          after_value?: string | null
          amount?: number | null
          before_value?: string | null
          created_at?: string
          id?: string
          metadata?: Json | null
          reason?: string | null
          target_user_id?: string | null
        }
        Relationships: []
      }
      assessments: {
        Row: {
          answers: Json
          category_scores: Json
          created_at: string
          current_valuation: number | null
          founder_archetype: string | null
          fundability: number
          id: string
          investment_readiness: number
          potential_valuation: number | null
          report: Json | null
          score: number
          stage: string | null
          unicorn_potential: number | null
          user_id: string
          vantage_point: number
        }
        Insert: {
          answers?: Json
          category_scores?: Json
          created_at?: string
          current_valuation?: number | null
          founder_archetype?: string | null
          fundability?: number
          id?: string
          investment_readiness?: number
          potential_valuation?: number | null
          report?: Json | null
          score?: number
          stage?: string | null
          unicorn_potential?: number | null
          user_id: string
          vantage_point?: number
        }
        Update: {
          answers?: Json
          category_scores?: Json
          created_at?: string
          current_valuation?: number | null
          founder_archetype?: string | null
          fundability?: number
          id?: string
          investment_readiness?: number
          potential_valuation?: number | null
          report?: Json | null
          score?: number
          stage?: string | null
          unicorn_potential?: number | null
          user_id?: string
          vantage_point?: number
        }
        Relationships: []
      }
      builder_profiles: {
        Row: {
          available: boolean
          bio: string | null
          created_at: string
          headline: string
          id: string
          skills: string[]
          updated_at: string
        }
        Insert: {
          available?: boolean
          bio?: string | null
          created_at?: string
          headline: string
          id: string
          skills?: string[]
          updated_at?: string
        }
        Update: {
          available?: boolean
          bio?: string | null
          created_at?: string
          headline?: string
          id?: string
          skills?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      challenge_audit: {
        Row: {
          action: string
          actor_id: string | null
          after_value: Json | null
          before_value: Json | null
          created_at: string
          enrollment_id: string | null
          id: string
          reason: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          after_value?: Json | null
          before_value?: Json | null
          created_at?: string
          enrollment_id?: string | null
          id?: string
          reason?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          after_value?: Json | null
          before_value?: Json | null
          created_at?: string
          enrollment_id?: string | null
          id?: string
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "challenge_audit_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "challenge_enrollments"
            referencedColumns: ["id"]
          },
        ]
      }
      challenge_checkins: {
        Row: {
          created_at: string
          enrollment_id: string
          evidence_url: string | null
          id: string
          ping_update_url: string | null
          progress_note: string
          updated_at: string
          week_number: number
        }
        Insert: {
          created_at?: string
          enrollment_id: string
          evidence_url?: string | null
          id?: string
          ping_update_url?: string | null
          progress_note: string
          updated_at?: string
          week_number: number
        }
        Update: {
          created_at?: string
          enrollment_id?: string
          evidence_url?: string | null
          id?: string
          ping_update_url?: string | null
          progress_note?: string
          updated_at?: string
          week_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "challenge_checkins_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "challenge_enrollments"
            referencedColumns: ["id"]
          },
        ]
      }
      challenge_enrollments: {
        Row: {
          campaign: string | null
          community_id: string | null
          confirmed_at: string | null
          contribution_usd: number
          created_at: string
          credit_state: string
          duration_days: number
          eligibility_confirmed_at: string | null
          end_at: string | null
          foundry_slug: string | null
          id: string
          onboarding_completed_at: string | null
          participant_id: string
          pass_type: string
          payment_reference: string | null
          payment_state: string
          ping_profile_url: string | null
          programme_price_usd: number
          ref_code: string | null
          region: string | null
          review_note: string | null
          reviewed_by: string | null
          source: string
          sponsorship_reference: string | null
          sponsorship_state: string
          start_at: string | null
          status: string
          updated_at: string
        }
        Insert: {
          campaign?: string | null
          community_id?: string | null
          confirmed_at?: string | null
          contribution_usd: number
          created_at?: string
          credit_state?: string
          duration_days?: number
          eligibility_confirmed_at?: string | null
          end_at?: string | null
          foundry_slug?: string | null
          id?: string
          onboarding_completed_at?: string | null
          participant_id: string
          pass_type: string
          payment_reference?: string | null
          payment_state?: string
          ping_profile_url?: string | null
          programme_price_usd: number
          ref_code?: string | null
          region?: string | null
          review_note?: string | null
          reviewed_by?: string | null
          source?: string
          sponsorship_reference?: string | null
          sponsorship_state?: string
          start_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          campaign?: string | null
          community_id?: string | null
          confirmed_at?: string | null
          contribution_usd?: number
          created_at?: string
          credit_state?: string
          duration_days?: number
          eligibility_confirmed_at?: string | null
          end_at?: string | null
          foundry_slug?: string | null
          id?: string
          onboarding_completed_at?: string | null
          participant_id?: string
          pass_type?: string
          payment_reference?: string | null
          payment_state?: string
          ping_profile_url?: string | null
          programme_price_usd?: number
          ref_code?: string | null
          region?: string | null
          review_note?: string | null
          reviewed_by?: string | null
          source?: string
          sponsorship_reference?: string | null
          sponsorship_state?: string
          start_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "challenge_enrollments_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "challenge_enrollments_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      challenge_milestones: {
        Row: {
          enrollment_id: string
          evidence_url: string | null
          id: string
          milestone_key: string
          participant_note: string | null
          review_note: string | null
          review_state: string
          reviewed_at: string | null
          reviewed_by: string | null
          submitted_at: string
        }
        Insert: {
          enrollment_id: string
          evidence_url?: string | null
          id?: string
          milestone_key: string
          participant_note?: string | null
          review_note?: string | null
          review_state?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          submitted_at?: string
        }
        Update: {
          enrollment_id?: string
          evidence_url?: string | null
          id?: string
          milestone_key?: string
          participant_note?: string | null
          review_note?: string | null
          review_state?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "challenge_milestones_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "challenge_enrollments"
            referencedColumns: ["id"]
          },
        ]
      }
      challenge_settings: {
        Row: {
          benefit_catalogue_visible: boolean
          duration_days: number
          id: boolean
          registration_enabled: boolean
          sponsored_contribution_usd: number
          standard_price_usd: number
          start_rule: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          benefit_catalogue_visible?: boolean
          duration_days?: number
          id?: boolean
          registration_enabled?: boolean
          sponsored_contribution_usd?: number
          standard_price_usd?: number
          start_rule?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          benefit_catalogue_visible?: boolean
          duration_days?: number
          id?: boolean
          registration_enabled?: boolean
          sponsored_contribution_usd?: number
          standard_price_usd?: number
          start_rule?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      communities: {
        Row: {
          category: string | null
          city: string | null
          community_type: string
          country: string | null
          created_at: string
          description: string | null
          id: string
          leader_id: string
          name: string
          referral_code: string
          region: string | null
          university_name: string | null
          updated_at: string
          visibility: string
        }
        Insert: {
          category?: string | null
          city?: string | null
          community_type?: string
          country?: string | null
          created_at?: string
          description?: string | null
          id?: string
          leader_id: string
          name: string
          referral_code?: string
          region?: string | null
          university_name?: string | null
          updated_at?: string
          visibility?: string
        }
        Update: {
          category?: string | null
          city?: string | null
          community_type?: string
          country?: string | null
          created_at?: string
          description?: string | null
          id?: string
          leader_id?: string
          name?: string
          referral_code?: string
          region?: string | null
          university_name?: string | null
          updated_at?: string
          visibility?: string
        }
        Relationships: []
      }
      community_members: {
        Row: {
          community_id: string
          founder_id: string
          id: string
          joined_at: string
          status: string
        }
        Insert: {
          community_id: string
          founder_id: string
          id?: string
          joined_at?: string
          status?: string
        }
        Update: {
          community_id?: string
          founder_id?: string
          id?: string
          joined_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_members_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
        ]
      }
      course_enrollments: {
        Row: {
          certificate_url: string | null
          completed_at: string | null
          course_id: string
          created_at: string
          id: string
          rewarded_at: string | null
          status: string
          user_id: string
        }
        Insert: {
          certificate_url?: string | null
          completed_at?: string | null
          course_id: string
          created_at?: string
          id?: string
          rewarded_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          certificate_url?: string | null
          completed_at?: string | null
          course_id?: string
          created_at?: string
          id?: string
          rewarded_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          dot_reward: number
          id: string
          is_published: boolean
          title: string
          vantage_boost: number
          whop_url: string | null
        }
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          dot_reward?: number
          id?: string
          is_published?: boolean
          title: string
          vantage_boost?: number
          whop_url?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          dot_reward?: number
          id?: string
          is_published?: boolean
          title?: string
          vantage_boost?: number
          whop_url?: string | null
        }
        Relationships: []
      }
      event_registrations: {
        Row: {
          attended: boolean
          created_at: string
          event_id: string
          id: string
          user_id: string
        }
        Insert: {
          attended?: boolean
          created_at?: string
          event_id: string
          id?: string
          user_id: string
        }
        Update: {
          attended?: boolean
          created_at?: string
          event_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_registrations_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          capacity: number
          created_at: string
          description: string | null
          dot_cost: number
          event_date: string | null
          id: string
          speaker: string | null
          title: string
        }
        Insert: {
          capacity?: number
          created_at?: string
          description?: string | null
          dot_cost?: number
          event_date?: string | null
          id?: string
          speaker?: string | null
          title: string
        }
        Update: {
          capacity?: number
          created_at?: string
          description?: string | null
          dot_cost?: number
          event_date?: string | null
          id?: string
          speaker?: string | null
          title?: string
        }
        Relationships: []
      }
      founder_profiles: {
        Row: {
          bio: string | null
          city: string | null
          community_id: string | null
          country: string | null
          created_at: string
          current_valuation: number | null
          founder_archetype: string | null
          fundability: number | null
          funding_goal: number | null
          industry: string | null
          investment_readiness: number | null
          logo_url: string | null
          potential_valuation: number | null
          stage: string | null
          state: string | null
          unicorn_potential: number | null
          university: string | null
          updated_at: string
          user_id: string
          vantage_point: number | null
          venture_name: string | null
          website: string | null
        }
        Insert: {
          bio?: string | null
          city?: string | null
          community_id?: string | null
          country?: string | null
          created_at?: string
          current_valuation?: number | null
          founder_archetype?: string | null
          fundability?: number | null
          funding_goal?: number | null
          industry?: string | null
          investment_readiness?: number | null
          logo_url?: string | null
          potential_valuation?: number | null
          stage?: string | null
          state?: string | null
          unicorn_potential?: number | null
          university?: string | null
          updated_at?: string
          user_id: string
          vantage_point?: number | null
          venture_name?: string | null
          website?: string | null
        }
        Update: {
          bio?: string | null
          city?: string | null
          community_id?: string | null
          country?: string | null
          created_at?: string
          current_valuation?: number | null
          founder_archetype?: string | null
          fundability?: number | null
          funding_goal?: number | null
          industry?: string | null
          investment_readiness?: number | null
          logo_url?: string | null
          potential_valuation?: number | null
          stage?: string | null
          state?: string | null
          unicorn_potential?: number | null
          university?: string | null
          updated_at?: string
          user_id?: string
          vantage_point?: number | null
          venture_name?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "founder_profiles_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
        ]
      }
      investor_saves: {
        Row: {
          created_at: string
          founder_id: string
          id: string
          investor_id: string
        }
        Insert: {
          created_at?: string
          founder_id: string
          id?: string
          investor_id: string
        }
        Update: {
          created_at?: string
          founder_id?: string
          id?: string
          investor_id?: string
        }
        Relationships: []
      }
      ledger_entries: {
        Row: {
          amount: number
          balance_after: number | null
          created_at: string
          description: string | null
          entry_ref: string
          entry_type: string
          id: string
          idempotency_key: string | null
          source_id: string | null
          source_table: string | null
          user_id: string
        }
        Insert: {
          amount: number
          balance_after?: number | null
          created_at?: string
          description?: string | null
          entry_ref?: string
          entry_type: string
          id?: string
          idempotency_key?: string | null
          source_id?: string | null
          source_table?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          balance_after?: number | null
          created_at?: string
          description?: string | null
          entry_ref?: string
          entry_type?: string
          id?: string
          idempotency_key?: string | null
          source_id?: string | null
          source_table?: string | null
          user_id?: string
        }
        Relationships: []
      }
      login_audit_log: {
        Row: {
          created_at: string
          email: string | null
          id: string
          ip_address: string | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          ip_address?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          ip_address?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      meeting_requests: {
        Row: {
          created_at: string
          founder_id: string
          id: string
          investor_id: string
          message: string | null
          status: string
        }
        Insert: {
          created_at?: string
          founder_id: string
          id?: string
          investor_id: string
          message?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          founder_id?: string
          id?: string
          investor_id?: string
          message?: string | null
          status?: string
        }
        Relationships: []
      }
      member_attributions: {
        Row: {
          campaign: string | null
          created_at: string
          first_seen_at: string | null
          foundry_slug: string | null
          landing_path: string | null
          ref_code: string | null
          source: string
          user_id: string
          visitor_id: string | null
        }
        Insert: {
          campaign?: string | null
          created_at?: string
          first_seen_at?: string | null
          foundry_slug?: string | null
          landing_path?: string | null
          ref_code?: string | null
          source: string
          user_id: string
          visitor_id?: string | null
        }
        Update: {
          campaign?: string | null
          created_at?: string
          first_seen_at?: string | null
          foundry_slug?: string | null
          landing_path?: string | null
          ref_code?: string | null
          source?: string
          user_id?: string
          visitor_id?: string | null
        }
        Relationships: []
      }
      payments: {
        Row: {
          channel: string | null
          created_at: string
          credited_at: string | null
          dot_amount: number
          fx_ngn_per_usd: number | null
          id: string
          metadata: Json
          naira_amount: number
          paid_at: string | null
          paystack_reference: string | null
          price_usd_per_dot: number | null
          reference: string
          status: string
          updated_at: string
          usd_amount: number | null
          user_id: string
        }
        Insert: {
          channel?: string | null
          created_at?: string
          credited_at?: string | null
          dot_amount: number
          fx_ngn_per_usd?: number | null
          id?: string
          metadata?: Json
          naira_amount: number
          paid_at?: string | null
          paystack_reference?: string | null
          price_usd_per_dot?: number | null
          reference: string
          status?: string
          updated_at?: string
          usd_amount?: number | null
          user_id: string
        }
        Update: {
          channel?: string | null
          created_at?: string
          credited_at?: string | null
          dot_amount?: number
          fx_ngn_per_usd?: number | null
          id?: string
          metadata?: Json
          naira_amount?: number
          paid_at?: string | null
          paystack_reference?: string | null
          price_usd_per_dot?: number | null
          reference?: string
          status?: string
          updated_at?: string
          usd_amount?: number | null
          user_id?: string
        }
        Relationships: []
      }
      ping_hub_links: {
        Row: {
          community_id: string
          created_at: string
          id: string
          last_error: string | null
          last_synced_at: string | null
          ping_hub_id: string
          sync_status: string
          updated_at: string
        }
        Insert: {
          community_id: string
          created_at?: string
          id?: string
          last_error?: string | null
          last_synced_at?: string | null
          ping_hub_id: string
          sync_status?: string
          updated_at?: string
        }
        Update: {
          community_id?: string
          created_at?: string
          id?: string
          last_error?: string | null
          last_synced_at?: string | null
          ping_hub_id?: string
          sync_status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ping_hub_links_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: true
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
        ]
      }
      ping_identity_links: {
        Row: {
          created_at: string
          id: string
          linked_at: string
          ping_user_id: string
          revoked_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          linked_at?: string
          ping_user_id: string
          revoked_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          linked_at?: string
          ping_user_id?: string
          revoked_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ping_link_states: {
        Row: {
          consumed_at: string | null
          created_at: string
          expires_at: string
          id: string
          nonce_hash: string
          user_id: string
        }
        Insert: {
          consumed_at?: string | null
          created_at?: string
          expires_at: string
          id?: string
          nonce_hash: string
          user_id: string
        }
        Update: {
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          nonce_hash?: string
          user_id?: string
        }
        Relationships: []
      }
      ping_outbox: {
        Row: {
          aggregate_id: string
          created_at: string
          event_type: string
          id: string
          idempotency_key: string
          last_error: string | null
          next_attempt_at: string
          payload: Json
          processed_at: string | null
          retry_count: number
          status: string
        }
        Insert: {
          aggregate_id: string
          created_at?: string
          event_type: string
          id?: string
          idempotency_key: string
          last_error?: string | null
          next_attempt_at?: string
          payload?: Json
          processed_at?: string | null
          retry_count?: number
          status?: string
        }
        Update: {
          aggregate_id?: string
          created_at?: string
          event_type?: string
          id?: string
          idempotency_key?: string
          last_error?: string | null
          next_attempt_at?: string
          payload?: Json
          processed_at?: string | null
          retry_count?: number
          status?: string
        }
        Relationships: []
      }
      ping_webhook_events: {
        Row: {
          event_type: string
          external_event_id: string
          id: string
          metadata: Json
          processed_at: string | null
          received_at: string
          status: string
        }
        Insert: {
          event_type: string
          external_event_id: string
          id?: string
          metadata?: Json
          processed_at?: string | null
          received_at?: string
          status?: string
        }
        Update: {
          event_type?: string
          external_event_id?: string
          id?: string
          metadata?: Json
          processed_at?: string | null
          received_at?: string
          status?: string
        }
        Relationships: []
      }
      pitchathon_applications: {
        Row: {
          created_at: string
          founder_id: string
          funding_ask: number | null
          id: string
          pitch_deck_url: string | null
          pitchathon_id: string
          status: string
          venture_name: string | null
        }
        Insert: {
          created_at?: string
          founder_id: string
          funding_ask?: number | null
          id?: string
          pitch_deck_url?: string | null
          pitchathon_id: string
          status?: string
          venture_name?: string | null
        }
        Update: {
          created_at?: string
          founder_id?: string
          funding_ask?: number | null
          id?: string
          pitch_deck_url?: string | null
          pitchathon_id?: string
          status?: string
          venture_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pitchathon_applications_pitchathon_id_fkey"
            columns: ["pitchathon_id"]
            isOneToOne: false
            referencedRelation: "pitchathons"
            referencedColumns: ["id"]
          },
        ]
      }
      pitchathon_judges: {
        Row: {
          created_at: string
          id: string
          pitchathon_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          pitchathon_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          pitchathon_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pitchathon_judges_pitchathon_id_fkey"
            columns: ["pitchathon_id"]
            isOneToOne: false
            referencedRelation: "pitchathons"
            referencedColumns: ["id"]
          },
        ]
      }
      pitchathon_scores: {
        Row: {
          application_id: string
          created_at: string
          feedback: string | null
          id: string
          judge_id: string
          score: number
        }
        Insert: {
          application_id: string
          created_at?: string
          feedback?: string | null
          id?: string
          judge_id: string
          score: number
        }
        Update: {
          application_id?: string
          created_at?: string
          feedback?: string | null
          id?: string
          judge_id?: string
          score?: number
        }
        Relationships: [
          {
            foreignKeyName: "pitchathon_scores_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "pitchathon_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      pitchathons: {
        Row: {
          created_at: string
          description: string | null
          end_date: string | null
          id: string
          prize: string | null
          start_date: string | null
          status: string
          title: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          end_date?: string | null
          id?: string
          prize?: string | null
          start_date?: string | null
          status?: string
          title: string
        }
        Update: {
          created_at?: string
          description?: string | null
          end_date?: string | null
          id?: string
          prize?: string | null
          start_date?: string | null
          status?: string
          title?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          achievements: string[]
          active_role: string | null
          avatar_url: string | null
          banner_url: string | null
          bio: string | null
          community: string | null
          created_at: string
          dot_id: string
          email: string | null
          force_password_change: boolean
          id: string
          industry: string | null
          linkedin: string | null
          location: string | null
          name: string | null
          phone: string | null
          referred_by_id: string | null
          skills: string[]
          suspended: boolean
          twitter: string | null
          updated_at: string
          username: string | null
          verified: boolean
          website: string | null
          whatsapp: string | null
        }
        Insert: {
          achievements?: string[]
          active_role?: string | null
          avatar_url?: string | null
          banner_url?: string | null
          bio?: string | null
          community?: string | null
          created_at?: string
          dot_id?: string
          email?: string | null
          force_password_change?: boolean
          id: string
          industry?: string | null
          linkedin?: string | null
          location?: string | null
          name?: string | null
          phone?: string | null
          referred_by_id?: string | null
          skills?: string[]
          suspended?: boolean
          twitter?: string | null
          updated_at?: string
          username?: string | null
          verified?: boolean
          website?: string | null
          whatsapp?: string | null
        }
        Update: {
          achievements?: string[]
          active_role?: string | null
          avatar_url?: string | null
          banner_url?: string | null
          bio?: string | null
          community?: string | null
          created_at?: string
          dot_id?: string
          email?: string | null
          force_password_change?: boolean
          id?: string
          industry?: string | null
          linkedin?: string | null
          location?: string | null
          name?: string | null
          phone?: string | null
          referred_by_id?: string | null
          skills?: string[]
          suspended?: boolean
          twitter?: string | null
          updated_at?: string
          username?: string | null
          verified?: boolean
          website?: string | null
          whatsapp?: string | null
        }
        Relationships: []
      }
      pxxl_analytics: {
        Row: {
          created_at: string
          event_name: string
          id: string
          metadata: Json
          user_id: string | null
        }
        Insert: {
          created_at?: string
          event_name: string
          id?: string
          metadata?: Json
          user_id?: string | null
        }
        Update: {
          created_at?: string
          event_name?: string
          id?: string
          metadata?: Json
          user_id?: string | null
        }
        Relationships: []
      }
      reserve_allocations: {
        Row: {
          allocated_by: string | null
          amount: number
          created_at: string
          description: string | null
          id: string
          purpose: string
          recipient_id: string | null
        }
        Insert: {
          allocated_by?: string | null
          amount: number
          created_at?: string
          description?: string | null
          id?: string
          purpose: string
          recipient_id?: string | null
        }
        Update: {
          allocated_by?: string | null
          amount?: number
          created_at?: string
          description?: string | null
          id?: string
          purpose?: string
          recipient_id?: string | null
        }
        Relationships: []
      }
      reserve_wallet: {
        Row: {
          balance: number
          id: boolean
          updated_at: string
        }
        Insert: {
          balance?: number
          id?: boolean
          updated_at?: string
        }
        Update: {
          balance?: number
          id?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      role_audit_log: {
        Row: {
          action: string
          assigned_by: string | null
          created_at: string
          id: string
          new_role: string
          previous_role: string | null
          reason: string | null
          target_user_id: string
        }
        Insert: {
          action: string
          assigned_by?: string | null
          created_at?: string
          id?: string
          new_role: string
          previous_role?: string | null
          reason?: string | null
          target_user_id: string
        }
        Update: {
          action?: string
          assigned_by?: string | null
          created_at?: string
          id?: string
          new_role?: string
          previous_role?: string | null
          reason?: string | null
          target_user_id?: string
        }
        Relationships: []
      }
      service_orders: {
        Row: {
          amount_dot: number
          builder_id: string
          client_id: string
          completed_at: string | null
          created_at: string
          delivery_note: string | null
          id: string
          requirements: string | null
          service_id: string
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          amount_dot: number
          builder_id: string
          client_id: string
          completed_at?: string | null
          created_at?: string
          delivery_note?: string | null
          id?: string
          requirements?: string | null
          service_id: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          amount_dot?: number
          builder_id?: string
          client_id?: string
          completed_at?: string | null
          created_at?: string
          delivery_note?: string | null
          id?: string
          requirements?: string | null
          service_id?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_orders_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      service_reviews: {
        Row: {
          builder_id: string
          client_id: string
          comment: string | null
          created_at: string
          id: string
          order_id: string
          rating: number
          service_id: string
        }
        Insert: {
          builder_id: string
          client_id: string
          comment?: string | null
          created_at?: string
          id?: string
          order_id: string
          rating: number
          service_id: string
        }
        Update: {
          builder_id?: string
          client_id?: string
          comment?: string | null
          created_at?: string
          id?: string
          order_id?: string
          rating?: number
          service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_reviews_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "service_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_reviews_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          builder_id: string
          category: string
          created_at: string
          delivery_days: number
          description: string
          id: string
          is_active: boolean
          price_dot: number
          title: string
          updated_at: string
        }
        Insert: {
          builder_id: string
          category: string
          created_at?: string
          delivery_days?: number
          description: string
          id?: string
          is_active?: boolean
          price_dot: number
          title: string
          updated_at?: string
        }
        Update: {
          builder_id?: string
          category?: string
          created_at?: string
          delivery_days?: number
          description?: string
          id?: string
          is_active?: boolean
          price_dot?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      spotlight_campaigns: {
        Row: {
          assigned_team_member: string | null
          clicks: number
          cost_dot: number
          created_at: string
          id: string
          impressions: number
          leads_generated: number
          package_type: string
          pitch: string
          published_content: string | null
          status: string
          target_impressions: number
          updated_at: string
          user_id: string
          venture_name: string
        }
        Insert: {
          assigned_team_member?: string | null
          clicks?: number
          cost_dot: number
          created_at?: string
          id?: string
          impressions?: number
          leads_generated?: number
          package_type: string
          pitch: string
          published_content?: string | null
          status?: string
          target_impressions?: number
          updated_at?: string
          user_id: string
          venture_name: string
        }
        Update: {
          assigned_team_member?: string | null
          clicks?: number
          cost_dot?: number
          created_at?: string
          id?: string
          impressions?: number
          leads_generated?: number
          package_type?: string
          pitch?: string
          published_content?: string | null
          status?: string
          target_impressions?: number
          updated_at?: string
          user_id?: string
          venture_name?: string
        }
        Relationships: []
      }
      store_items: {
        Row: {
          category: string
          created_at: string
          description: string
          download_instructions: string | null
          file_url: string | null
          id: string
          is_active: boolean
          price_dot: number
          title: string
          updated_at: string
          vendor_id: string
        }
        Insert: {
          category: string
          created_at?: string
          description: string
          download_instructions?: string | null
          file_url?: string | null
          id?: string
          is_active?: boolean
          price_dot: number
          title: string
          updated_at?: string
          vendor_id: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string
          download_instructions?: string | null
          file_url?: string | null
          id?: string
          is_active?: boolean
          price_dot?: number
          title?: string
          updated_at?: string
          vendor_id?: string
        }
        Relationships: []
      }
      store_orders: {
        Row: {
          amount_dot: number
          buyer_id: string
          created_at: string
          id: string
          item_id: string
          vendor_id: string
        }
        Insert: {
          amount_dot: number
          buyer_id: string
          created_at?: string
          id?: string
          item_id: string
          vendor_id: string
        }
        Update: {
          amount_dot?: number
          buyer_id?: string
          created_at?: string
          id?: string
          item_id?: string
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_orders_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "store_items"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          amount: number
          created_at: string
          description: string | null
          id: string
          type: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          description?: string | null
          id?: string
          type: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          description?: string | null
          id?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      transfer_request_events: {
        Row: {
          actor_id: string | null
          created_at: string
          event: string
          id: string
          reason: string | null
          request_id: string
        }
        Insert: {
          actor_id?: string | null
          created_at?: string
          event: string
          id?: string
          reason?: string | null
          request_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          event?: string
          id?: string
          reason?: string | null
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transfer_request_events_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "transfer_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      transfer_requests: {
        Row: {
          amount: number
          created_at: string
          id: string
          idempotency_key: string
          note: string | null
          recipient_id: string
          reference: string
          review_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          sender_id: string
          settled_at: string | null
          status: string
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          idempotency_key: string
          note?: string | null
          recipient_id: string
          reference?: string
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sender_id: string
          settled_at?: string | null
          status?: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          idempotency_key?: string
          note?: string | null
          recipient_id?: string
          reference?: string
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sender_id?: string
          settled_at?: string | null
          status?: string
        }
        Relationships: []
      }
      treasury_pools: {
        Row: {
          balance: number
          burned_balance: number
          description: string | null
          locked_balance: number
          pool_name: string
          total_allocated: number
          updated_at: string
        }
        Insert: {
          balance: number
          burned_balance?: number
          description?: string | null
          locked_balance?: number
          pool_name: string
          total_allocated?: number
          updated_at?: string
        }
        Update: {
          balance?: number
          burned_balance?: number
          description?: string | null
          locked_balance?: number
          pool_name?: string
          total_allocated?: number
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      wallet_settings: {
        Row: {
          key: string
          label: string
          text_value: string | null
          updated_at: string
          updated_by: string | null
          value: number | null
        }
        Insert: {
          key: string
          label: string
          text_value?: string | null
          updated_at?: string
          updated_by?: string | null
          value?: number | null
        }
        Update: {
          key?: string
          label?: string
          text_value?: string | null
          updated_at?: string
          updated_by?: string | null
          value?: number | null
        }
        Relationships: []
      }
      wallet_settings_audit: {
        Row: {
          changed_by: string
          created_at: string
          id: string
          key: string
          new_value: number | null
          old_value: number | null
          reason: string | null
        }
        Insert: {
          changed_by: string
          created_at?: string
          id?: string
          key: string
          new_value?: number | null
          old_value?: number | null
          reason?: string | null
        }
        Update: {
          changed_by?: string
          created_at?: string
          id?: string
          key?: string
          new_value?: number | null
          old_value?: number | null
          reason?: string | null
        }
        Relationships: []
      }
      wallets: {
        Row: {
          balance: number
          created_at: string
          status: string
          updated_at: string
          user_id: string
          withdrawable_balance: number
        }
        Insert: {
          balance?: number
          created_at?: string
          status?: string
          updated_at?: string
          user_id: string
          withdrawable_balance?: number
        }
        Update: {
          balance?: number
          created_at?: string
          status?: string
          updated_at?: string
          user_id?: string
          withdrawable_balance?: number
        }
        Relationships: []
      }
      platform_feature_flags: {
        Row: {
          description: string
          enabled: boolean
          key: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          description: string
          enabled?: boolean
          key: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          description?: string
          enabled?: boolean
          key?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      ventures: {
        Row: {
          archived_at: string | null
          business_model: string | null
          city: string | null
          country: string | null
          created_at: string
          description: string | null
          id: string
          lifecycle_status: string
          logo_url: string | null
          name: string
          owner_id: string
          public_contact: Json
          published_at: string | null
          review_feedback: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          sector: string
          slug: string
          stage: string
          submitted_at: string | null
          tagline: string | null
          updated_at: string
          visibility_config: Json
          website_url: string | null
        }
        Insert: {
          archived_at?: string | null
          business_model?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          description?: string | null
          id?: string
          lifecycle_status?: string
          logo_url?: string | null
          name: string
          owner_id: string
          public_contact?: Json
          published_at?: string | null
          review_feedback?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sector?: string
          slug: string
          stage?: string
          submitted_at?: string | null
          tagline?: string | null
          updated_at?: string
          visibility_config?: Json
          website_url?: string | null
        }
        Update: {
          archived_at?: string | null
          business_model?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          description?: string | null
          id?: string
          lifecycle_status?: string
          logo_url?: string | null
          name?: string
          owner_id?: string
          public_contact?: Json
          published_at?: string | null
          review_feedback?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sector?: string
          slug?: string
          stage?: string
          submitted_at?: string | null
          tagline?: string | null
          updated_at?: string
          visibility_config?: Json
          website_url?: string | null
        }
        Relationships: []
      }
      venture_audit_log: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          diff: Json
          from_status: string | null
          id: string
          reason: string | null
          to_status: string | null
          venture_id: string
        }
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          diff?: Json
          from_status?: string | null
          id?: string
          reason?: string | null
          to_status?: string | null
          venture_id: string
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          diff?: Json
          from_status?: string | null
          id?: string
          reason?: string | null
          to_status?: string | null
          venture_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "venture_audit_log_venture_id_fkey"
            columns: ["venture_id"]
            isOneToOne: false
            referencedRelation: "ventures"
            referencedColumns: ["id"]
          },
        ]
      }
      venture_documents: {
        Row: {
          created_at: string
          doc_type: string
          external_url: string | null
          id: string
          mime_type: string | null
          size_bytes: number | null
          storage_path: string | null
          title: string
          updated_at: string
          uploaded_by: string
          venture_id: string
          visibility: string
        }
        Insert: {
          created_at?: string
          doc_type: string
          external_url?: string | null
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          storage_path?: string | null
          title: string
          updated_at?: string
          uploaded_by: string
          venture_id: string
          visibility?: string
        }
        Update: {
          created_at?: string
          doc_type?: string
          external_url?: string | null
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          storage_path?: string | null
          title?: string
          updated_at?: string
          uploaded_by?: string
          venture_id?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "venture_documents_venture_id_fkey"
            columns: ["venture_id"]
            isOneToOne: false
            referencedRelation: "ventures"
            referencedColumns: ["id"]
          },
        ]
      }
      venture_members: {
        Row: {
          can_edit: boolean
          can_manage_team: boolean
          can_submit: boolean
          created_at: string
          id: string
          invited_by: string | null
          role: string
          status: string
          title: string | null
          updated_at: string
          user_id: string
          venture_id: string
        }
        Insert: {
          can_edit?: boolean
          can_manage_team?: boolean
          can_submit?: boolean
          created_at?: string
          id?: string
          invited_by?: string | null
          role: string
          status?: string
          title?: string | null
          updated_at?: string
          user_id: string
          venture_id: string
        }
        Update: {
          can_edit?: boolean
          can_manage_team?: boolean
          can_submit?: boolean
          created_at?: string
          id?: string
          invited_by?: string | null
          role?: string
          status?: string
          title?: string | null
          updated_at?: string
          user_id?: string
          venture_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "venture_members_venture_id_fkey"
            columns: ["venture_id"]
            isOneToOne: false
            referencedRelation: "ventures"
            referencedColumns: ["id"]
          },
        ]
      }
      venture_metrics: {
        Row: {
          created_at: string
          created_by: string
          customers_count: number | null
          evidence_note: string | null
          evidence_url: string | null
          id: string
          monthly_revenue_usd: number | null
          operating_metric_label: string | null
          operating_metric_value: string | null
          period_label: string
          traction_summary: string | null
          updated_at: string
          venture_id: string
          visibility: string
        }
        Insert: {
          created_at?: string
          created_by: string
          customers_count?: number | null
          evidence_note?: string | null
          evidence_url?: string | null
          id?: string
          monthly_revenue_usd?: number | null
          operating_metric_label?: string | null
          operating_metric_value?: string | null
          period_label: string
          traction_summary?: string | null
          updated_at?: string
          venture_id: string
          visibility?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          customers_count?: number | null
          evidence_note?: string | null
          evidence_url?: string | null
          id?: string
          monthly_revenue_usd?: number | null
          operating_metric_label?: string | null
          operating_metric_value?: string | null
          period_label?: string
          traction_summary?: string | null
          updated_at?: string
          venture_id?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "venture_metrics_venture_id_fkey"
            columns: ["venture_id"]
            isOneToOne: false
            referencedRelation: "ventures"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      academy_module_unlocked: {
        Args: { _module_id: string; _user_id: string }
        Returns: boolean
      }
      admin_adjust_wallet: {
        Args: {
          _amount: number
          _description: string
          _type: string
          _user_id: string
        }
        Returns: number
      }
      admin_ledger_adjust: {
        Args: {
          _amount: number
          _description: string
          _reason?: string
          _type: string
          _user_id: string
        }
        Returns: number
      }
      allocate_from_reserve: {
        Args: {
          _amount: number
          _description?: string
          _purpose: string
          _reason?: string
          _recipient: string
        }
        Returns: number
      }
      assert_wallet_active: { Args: { _user_id: string }; Returns: undefined }
      bootstrap_super_admin: { Args: { _email: string }; Returns: string }
      cancel_dot_transfer: { Args: { _request_id: string }; Returns: undefined }
      cancel_service_order: { Args: { _order_id: string }; Returns: undefined }
      challenge_can_read: { Args: { _enrollment: string }; Returns: boolean }
      challenge_is_admin: { Args: never; Returns: boolean }
      challenge_transition: {
        Args: { _action: string; _id: string; _reason: string }
        Returns: undefined
      }
      charge_revaluation_fee: {
        Args: { _fee: number; _user_id: string }
        Returns: boolean
      }
      charge_spotlight_fee: {
        Args: { _fee: number; _package: string; _user_id: string }
        Returns: boolean
      }
      claim_acquisition_attribution: {
        Args: {
          _campaign?: string
          _first_seen_at?: string
          _foundry_slug?: string
          _landing_path?: string
          _ref_code?: string
          _source: string
          _visitor_id: string
        }
        Returns: boolean
      }
      claim_course_reward: {
        Args: { _course_id: string; _user_id: string }
        Returns: number
      }
      complete_service_order: {
        Args: { _order_id: string }
        Returns: undefined
      }
      configure_challenge: {
        Args: {
          _catalogue: boolean
          _duration: number
          _reason: string
          _registration: boolean
          _sponsored: number
          _standard: number
        }
        Returns: undefined
      }
      create_service_order: {
        Args: { _requirements?: string; _service_id: string }
        Returns: string
      }
      credit_paystack_payment: { Args: { _reference: string }; Returns: number }
      deliver_service_order: {
        Args: { _note?: string; _order_id: string }
        Returns: undefined
      }
      deposit_dot: {
        Args: { _amount: number; _description: string }
        Returns: number
      }
      elevate_user_to_admin: {
        Args: {
          _new_role?: Database["public"]["Enums"]["app_role"]
          _reason?: string
          _target_user_id: string
        }
        Returns: undefined
      }
      find_community_by_referral_code: {
        Args: { _code: string }
        Returns: {
          description: string
          id: string
          name: string
        }[]
      }
      generate_dot_id: { Args: never; Returns: string }
      get_academy_analytics: { Args: { _program_id: string }; Returns: Json }
      get_acquisition_overview: {
        Args: { _days?: number }
        Returns: {
          founders: number
          members: number
          source: string
          ventures: number
          visitors: number
          visits: number
        }[]
      }
      get_admin_overview: { Args: never; Returns: Json }
      get_builder_stats: {
        Args: { _builder_id: string }
        Returns: {
          avg_rating: number
          orders_completed: number
          review_count: number
          total_earned: number
        }[]
      }
      get_community_academy_stats: {
        Args: { _program_id: string }
        Returns: Json
      }
      get_community_leaderboard: {
        Args: { _type: string }
        Returns: {
          avg_valuation: number
          avg_vantage: number
          group_name: string
          highest_unicorn_potential: number
          member_count: number
          most_fundable_count: number
          most_improved: string
        }[]
      }
      get_module_quiz: {
        Args: { _module_id: string }
        Returns: {
          id: string
          options: Json
          question: string
          question_type: string
          sort_order: number
        }[]
      }
      get_my_referral_code: { Args: never; Returns: string }
      get_ping_hub_status: { Args: { _community_id: string }; Returns: string }
      get_pitchathon_leaderboard: {
        Args: { _pitchathon_id: string }
        Returns: {
          application_id: string
          avg_score: number
          score_count: number
          venture_name: string
        }[]
      }
      get_runway_challenges: {
        Args: { _type: string }
        Returns: {
          current_valuation: number
          fundability: number
          growth_score: number
          logo_url: string
          stage: string
          user_id: string
          vantage_point: number
          venture_name: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_active_member: { Args: { _user_id: string }; Returns: boolean }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
      is_finance_admin: { Args: { _user_id: string }; Returns: boolean }
      join_community: { Args: { _community_id: string }; Returns: undefined }
      join_community_by_code: { Args: { _code: string }; Returns: string }
      leave_community: { Args: { _community_id: string }; Returns: undefined }
      list_communities: {
        Args: {
          _limit?: number
          _offset?: number
          _q?: string
          _region?: string
          _type?: string
        }
        Returns: {
          city: string
          community_type: string
          country: string
          created_at: string
          description: string
          id: string
          is_leader: boolean
          is_member: boolean
          leader_name: string
          member_count: number
          name: string
          region: string
          university_name: string
          visibility: string
        }[]
      }
      lookup_dot_id: { Args: { _dot_id: string }; Returns: string }
      lookup_verified_recipient: { Args: { _dot_id: string }; Returns: string }
      ping_integration_admin_summary: { Args: never; Returns: Json }
      record_acquisition_visit: {
        Args: {
          _campaign?: string
          _foundry_slug?: string
          _landing_path?: string
          _ref_code?: string
          _source: string
          _visitor_id: string
        }
        Returns: undefined
      }
      request_challenge_enrollment: {
        Args: { _community_id?: string; _pass_type: string }
        Returns: string
      }
      request_dot_transfer: {
        Args: {
          _amount: number
          _idempotency_key: string
          _note: string
          _recipient_dot_id: string
        }
        Returns: string
      }
      review_challenge_milestone: {
        Args: { _id: string; _reason: string; _state: string }
        Returns: undefined
      }
      review_dot_transfer: {
        Args: { _approve: boolean; _reason: string; _request_id: string }
        Returns: string
      }
      review_service_order: {
        Args: { _comment?: string; _order_id: string; _rating: number }
        Returns: undefined
      }
      revoke_admin_role: {
        Args: {
          _reason?: string
          _role?: Database["public"]["Enums"]["app_role"]
          _target_user_id: string
        }
        Returns: undefined
      }
      reward_dot: {
        Args: { _amount: number; _description: string }
        Returns: number
      }
      save_challenge_progress: {
        Args: {
          _evidence?: string
          _id: string
          _key: string
          _kind: string
          _note: string
          _ping?: string
        }
        Returns: undefined
      }
      set_wallet_status: {
        Args: { _reason?: string; _status: string; _user_id: string }
        Returns: undefined
      }
      spend_dot: {
        Args: { _amount: number; _description: string }
        Returns: number
      }
      submit_quiz_attempt: {
        Args: { _answers: Json; _module_id: string }
        Returns: Json
      }
      transfer_dot: {
        Args: { _amount: number; _note?: string; _recipient_dot_id: string }
        Returns: number
      }
      update_wallet_setting: {
        Args: { _key: string; _reason: string; _value: number }
        Returns: undefined
      }
      verify_academy_certificate: {
        Args: { _certificate_id: string }
        Returns: {
          certificate_id: string
          issued_at: string
          program_name: string
        }[]
      }
      wallet_reconciliation: {
        Args: never
        Returns: {
          difference: number
          ledger_total: number
          user_id: string
          wallet_balance: number
        }[]
      }
      can_edit_venture: {
        Args: { _user_id: string; _venture_id: string }
        Returns: boolean
      }
      can_manage_venture_team: {
        Args: { _user_id: string; _venture_id: string }
        Returns: boolean
      }
      can_submit_venture: {
        Args: { _user_id: string; _venture_id: string }
        Returns: boolean
      }
      create_spotlight_campaign_atomic: {
        Args: {
          _package_type: string
          _pitch: string
          _venture_name: string
        }
        Returns: Database["public"]["Tables"]["spotlight_campaigns"]["Row"]
      }
      create_venture_draft: {
        Args: {
          _business_model?: string
          _city?: string
          _country?: string
          _description?: string
          _logo_url?: string
          _name: string
          _sector?: string
          _slug: string
          _stage?: string
          _tagline?: string
          _website_url?: string
        }
        Returns: string
      }
      is_venture_member: {
        Args: { _user_id: string; _venture_id: string }
        Returns: boolean
      }
      is_venture_owner: {
        Args: { _user_id: string; _venture_id: string }
        Returns: boolean
      }
      is_verified_investor_viewer: {
        Args: { _user_id: string }
        Returns: boolean
      }
      remove_venture_member: {
        Args: { _target_user_id: string; _venture_id: string }
        Returns: undefined
      }
      set_platform_feature_flag: {
        Args: { _enabled: boolean; _key: string }
        Returns: undefined
      }
      transition_venture_lifecycle: {
        Args: { _feedback?: string; _to_status: string; _venture_id: string }
        Returns: Database["public"]["Tables"]["ventures"]["Row"]
      }
      upsert_venture_member: {
        Args: {
          _can_edit?: boolean
          _can_manage_team?: boolean
          _can_submit?: boolean
          _role: string
          _target_dot_id: string
          _title?: string
          _venture_id: string
        }
        Returns: string
      }
      complete_forced_password_change: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_venture_editable: {
        Args: { _venture_id: string }
        Returns: boolean
      }
      get_pending_transfer_hold: {
        Args: { _user_id: string }
        Returns: number
      }
      register_for_event_atomic: {
        Args: { _event_id: string }
        Returns: string
      }
      get_store_catalog: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          vendor_id: string
          title: string
          description: string
          category: string
          price_dot: number
          is_active: boolean
          created_at: string
          is_purchased: boolean
          file_url: string | null
          download_instructions: string | null
        }[]
      }
      purchase_store_item: {
        Args: { _item_id: string }
        Returns: string
      }
    }
    Enums: {
      app_role:
        | "founder"
        | "community_leader"
        | "investor"
        | "admin"
        | "super_admin"
        | "builder"
        | "vendor"
        | "capital_partner"
        | "moderator"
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
      app_role: [
        "founder",
        "community_leader",
        "investor",
        "admin",
        "super_admin",
        "builder",
        "vendor",
        "capital_partner",
        "moderator",
      ],
    },
  },
} as const
