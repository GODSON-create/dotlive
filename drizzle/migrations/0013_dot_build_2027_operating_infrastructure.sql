-- 0013_dot_build_2027_operating_infrastructure.sql
-- Additive, reversible operating infrastructure for DOT BUILD 2027.
-- Design invariants:
--   1. Reuses canonical `auth.users` / `public.profiles` (single DOT identity) and `public.ventures`.
--   2. Strictly distinct from legacy `challenge_*` (Builders Challenge) tables.
--   3. Strictly distinct from `wallets` / `ledger_entries` (DOT credits) and Ping subscriptions.
--   4. Separates waitlist, applications, application fee payments, admissions, mutual-consent team
--      matching, 90-day deliverables, resource entitlements/delivery, human evaluations, and
--      investment consideration records.
-- NOTE: Do not apply to live Supabase without staging verification and explicit owner approval.

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Additive extensions to `public.dot_build_waitlist` (from 0012)
-- ---------------------------------------------------------------------------
ALTER TABLE public.dot_build_waitlist
  ADD COLUMN IF NOT EXISTS entry_route text NOT NULL DEFAULT 'existing_venture'
    CHECK (entry_route IN ('existing_venture', 'individual_builder')),
  ADD COLUMN IF NOT EXISTS skills text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS experience_level text
    CHECK (experience_level IS NULL OR experience_level IN ('early_builder', 'mid_level', 'senior_operator', 'repeat_founder')),
  ADD COLUMN IF NOT EXISTS weekly_availability_hours integer
    CHECK (weekly_availability_hours IS NULL OR (weekly_availability_hours BETWEEN 5 AND 80)),
  ADD COLUMN IF NOT EXISTS team_size integer
    CHECK (team_size IS NULL OR (team_size BETWEEN 1 AND 50)),
  ADD COLUMN IF NOT EXISTS team_roles_summary text
    CHECK (team_roles_summary IS NULL OR length(trim(team_roles_summary)) <= 400);

CREATE INDEX IF NOT EXISTS idx_dot_build_waitlist_route_industry
  ON public.dot_build_waitlist (cohort, entry_route, industry);

-- ---------------------------------------------------------------------------
-- 2. Configurable $100,000 Builder Development Package Ledger
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.dot_build_package_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort text NOT NULL DEFAULT 'dot_build_2027' CHECK (cohort ~ '^[a-z0-9_]{3,40}$'),
  component_key text NOT NULL CHECK (
    component_key IN (
      'dot_build_education',
      'griot_ai_premium',
      'google_ai_pro',
      'industry_expertise',
      'avantage_builder_support',
      'visibility_and_distribution',
      'hub_and_physical_infrastructure'
    )
  ),
  code text NOT NULL CHECK (code IN ('A', 'B', 'C', 'D', 'E', 'F', 'G')),
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 2 AND 120),
  subtitle text NOT NULL CHECK (length(trim(subtitle)) BETWEEN 4 AND 240),
  duration_label text NOT NULL CHECK (length(trim(duration_label)) BETWEEN 2 AND 100),
  stated_value_usd integer CHECK (stated_value_usd IS NULL OR (stated_value_usd > 0 AND stated_value_usd <= 100000)),
  valuation_status text NOT NULL DEFAULT 'pending_internal_valuation' CHECK (
    valuation_status IN ('approved', 'pending_internal_valuation')
  ),
  benefit_type text NOT NULL CHECK (
    benefit_type IN ('guaranteed', 'conditional', 'opportunity_based')
  ),
  deliverables jsonb NOT NULL DEFAULT '[]'::jsonb,
  qualification_note text NOT NULL CHECK (length(trim(qualification_note)) BETWEEN 5 AND 500),
  sort_order integer NOT NULL DEFAULT 1,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT dot_build_package_valuation_consistency CHECK (
    (valuation_status = 'approved' AND stated_value_usd IS NOT NULL AND stated_value_usd > 0)
    OR (valuation_status = 'pending_internal_valuation' AND stated_value_usd IS NULL)
  ),
  UNIQUE (cohort, component_key)
);

-- Seed transparent baseline (only DOT BUILD Education $10,000 approved; others pending internal valuation)
INSERT INTO public.dot_build_package_config (
  cohort, component_key, code, title, subtitle, duration_label,
  stated_value_usd, valuation_status, benefit_type, deliverables, qualification_note, sort_order
)
VALUES
  (
    'dot_build_2027', 'dot_build_education', 'A', 'DOT BUILD Education',
    'Complete practical venture creation & AI industry-automation curriculum',
    '90-day cohort + programme learning access', 10000, 'approved', 'guaranteed',
    '["Complete DOT BUILD educational curriculum & execution playbooks","Industry-specific operational problem identification & process mapping","Business model architecture, unit economics & commercialisation training","Applied AI integration, workflow automation & product engineering tracks","Deployment, pilot execution & venture dossier preparation materials"]'::jsonb,
    'Included for all admitted DOT BUILD 2027 builders at an intended stated curriculum value of $10,000.', 1
  ),
  (
    'dot_build_2027', 'griot_ai_premium', 'B', 'GRIOT AI Premium',
    'AI-assisted research, venture planning, product build & operational intelligence',
    '3 months', NULL, 'pending_internal_valuation', 'guaranteed',
    '["Three months of premium GRIOT AI access across the 90-day build cycle","AI-assisted industry research, workflow decomposition & market analysis","Structured business planning, hypothesis validation & milestone reviews","Product development assistance, technical architecture & operational support","Access to eligible GRIOT capabilities integrated with DOT venture records"]'::jsonb,
    'Provisioned to admitted builders upon cohort activation. Individual stated USD valuation is pending internal Avantage approval.', 2
  ),
  (
    'dot_build_2027', 'google_ai_pro', 'C', 'Google AI Pro',
    'Individual Google AI Pro subscription for eligible premium Google AI tools',
    '3 months', NULL, 'pending_internal_valuation', 'guaranteed',
    '["Three months of individual Google AI Pro subscription access","Access to Google''s eligible premium AI services included under the individual plan","Supports personal research, drafting, coding, analysis & productivity workflows"]'::jsonb,
    'Individual Google AI Pro subscription only — distinct from Gemini API usage credits and distinct from GRIOT AI infrastructure. Stated valuation pending internal approval.', 3
  ),
  (
    'dot_build_2027', 'industry_expertise', 'D', 'Industry Expertise',
    'Specialist domain operators & sector practitioners matched to your industry',
    '90-day cohort cycle', NULL, 'pending_internal_valuation', 'opportunity_based',
    '["Access to relevant industry experts aligned with your chosen target sector","Practical review of real operational bottlenecks & proposed automation workflows","Expert-led industry sessions, clinics & technical/commercial feedback loops","Guidance on industry compliance, procurement cycles & deployment feasibility"]'::jsonb,
    'Matched by target industry and milestone readiness. Exact stated valuation pending internal approval.', 4
  ),
  (
    'dot_build_2027', 'avantage_builder_support', 'E', 'Avantage Builder Support',
    'Structured execution support with the Avantage team & ecosystem',
    '90-day cohort cycle', NULL, 'pending_internal_valuation', 'opportunity_based',
    '["Structured opportunities to work alongside the Avantage venture & product team","Venture development guidance across validation, GTM & operational design","Business, operational & product execution support on key sprint blockers","Access to relevant Avantage ecosystem tooling & partner pathways"]'::jsonb,
    'Structured support based on active sprint participation and review checkpoints. Stated valuation pending internal approval.', 5
  ),
  (
    'dot_build_2027', 'visibility_and_distribution', 'F', 'Visibility & Distribution',
    'DOT, Ping & partner network exposure for eligible ventures and builders',
    '90-day cohort + DOT DEMO showcase', NULL, 'pending_internal_valuation', 'opportunity_based',
    '["Eligible venture visibility across DOT discovery and Ping distribution channels","Curated founder and venture spotlights for high-execution teams","Introductions and exposure to relevant industry networks & potential partners","Opportunities to present completed solutions & pilot evidence to evaluators"]'::jsonb,
    'Eligibility depends on milestone completion, verification checks & solution quality. Stated valuation pending internal approval.', 6
  ),
  (
    'dot_build_2027', 'hub_and_physical_infrastructure', 'G', 'Hub & Physical Infrastructure',
    'Potential access to physical development hubs, connectivity & shared equipment',
    'Subject to regional allocation', NULL, 'pending_internal_valuation', 'conditional',
    '["Potential access to designated physical development hubs where available","High-reliability internet connectivity & shared workspace infrastructure","Conditional access to shared equipment allocated for eligible build needs"]'::jsonb,
    'Strictly conditional on confirmed hub availability, geographic proximity & allocation capacity — NOT guaranteed for every participant. Stated valuation pending internal approval.', 7
  )
ON CONFLICT (cohort, component_key) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 3. Individual Builder Programme Profiles (1:1 per cohort with auth.users)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.dot_build_builder_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort text NOT NULL DEFAULT 'dot_build_2027' CHECK (cohort ~ '^[a-z0-9_]{3,40}$'),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  waitlist_id uuid REFERENCES public.dot_build_waitlist(id) ON DELETE SET NULL,
  entry_route text NOT NULL DEFAULT 'individual_builder'
    CHECK (entry_route IN ('existing_venture', 'individual_builder')),
  primary_role text NOT NULL DEFAULT 'technical_builder' CHECK (
    primary_role IN ('founder', 'technical_builder', 'operator', 'innovator_researcher', 'existing_venture_lead')
  ),
  skills text[] NOT NULL DEFAULT '{}'::text[],
  interests text[] NOT NULL DEFAULT '{}'::text[],
  target_industries text[] NOT NULL DEFAULT '{}'::text[],
  experience_level text NOT NULL DEFAULT 'mid_level'
    CHECK (experience_level IN ('early_builder', 'mid_level', 'senior_operator', 'repeat_founder')),
  years_experience integer CHECK (years_experience IS NULL OR (years_experience BETWEEN 0 AND 60)),
  availability_hours_per_week integer NOT NULL DEFAULT 20
    CHECK (availability_hours_per_week BETWEEN 5 AND 80),
  availability_notes text CHECK (availability_notes IS NULL OR length(trim(availability_notes)) <= 400),
  portfolio_url text CHECK (portfolio_url IS NULL OR length(trim(portfolio_url)) <= 300),
  bio_summary text CHECK (bio_summary IS NULL OR length(trim(bio_summary)) <= 1200),
  matching_opt_in boolean NOT NULL DEFAULT true,
  application_status text NOT NULL DEFAULT 'not_started' CHECK (
    application_status IN ('not_started', 'waitlisted', 'invited', 'draft', 'submitted', 'under_review', 'shortlisted', 'decided')
  ),
  admission_status text NOT NULL DEFAULT 'pending' CHECK (
    admission_status IN ('pending', 'admitted', 'waitlisted', 'declined', 'withdrawn')
  ),
  programme_status text NOT NULL DEFAULT 'pre_cohort' CHECK (
    programme_status IN ('pre_cohort', 'team_matching', 'active_sprint_1', 'active_sprint_2', 'active_sprint_3', 'completed', 'inactive')
  ),
  assigned_venture_id uuid REFERENCES public.ventures(id) ON DELETE SET NULL,
  admitted_at timestamptz,
  admitted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  cohort_start_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (cohort, user_id)
);

CREATE INDEX IF NOT EXISTS idx_dot_build_builders_matching
  ON public.dot_build_builder_profiles (cohort, entry_route, matching_opt_in, admission_status);
CREATE INDEX IF NOT EXISTS idx_dot_build_builders_venture
  ON public.dot_build_builder_profiles (assigned_venture_id) WHERE assigned_venture_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 4. Official Programme Applications (Separate from Waitlist & Payments)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.dot_build_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort text NOT NULL DEFAULT 'dot_build_2027' CHECK (cohort ~ '^[a-z0-9_]{3,40}$'),
  application_code text NOT NULL UNIQUE CHECK (application_code ~ '^DBA27-[A-Z0-9]{6,12}$'),
  applicant_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  venture_id uuid REFERENCES public.ventures(id) ON DELETE SET NULL,
  waitlist_id uuid REFERENCES public.dot_build_waitlist(id) ON DELETE SET NULL,
  entry_route text NOT NULL CHECK (entry_route IN ('existing_venture', 'individual_builder')),
  venture_name text CHECK (venture_name IS NULL OR length(trim(venture_name)) <= 140),
  industry text NOT NULL CHECK (length(trim(industry)) BETWEEN 2 AND 80),
  country text NOT NULL CHECK (length(trim(country)) BETWEEN 2 AND 80),
  problem_statement text NOT NULL CHECK (length(trim(problem_statement)) BETWEEN 20 AND 3000),
  current_operational_process text CHECK (current_operational_process IS NULL OR length(trim(current_operational_process)) <= 2000),
  proposed_ai_solution text NOT NULL CHECK (length(trim(proposed_ai_solution)) BETWEEN 20 AND 3000),
  target_impact_metrics text CHECK (target_impact_metrics IS NULL OR length(trim(target_impact_metrics)) <= 1500),
  business_model text CHECK (business_model IS NULL OR length(trim(business_model)) <= 1500),
  technical_status text NOT NULL DEFAULT 'concept' CHECK (
    technical_status IN ('concept', 'architecture', 'prototype', 'mvp', 'pilot', 'production')
  ),
  team_members_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  open_roles_needed text[] NOT NULL DEFAULT '{}'::text[],
  seeking_builders boolean NOT NULL DEFAULT false,
  evidence_links text[] NOT NULL DEFAULT '{}'::text[],
  fee_required boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'draft' CHECK (
    status IN ('draft', 'submitted', 'fee_pending', 'under_review', 'shortlisted', 'admitted', 'waitlisted', 'rejected', 'withdrawn')
  ),
  submitted_at timestamptz,
  decided_at timestamptz,
  decided_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  decision_notes text CHECK (decision_notes IS NULL OR length(trim(decision_notes)) <= 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_dot_build_apps_applicant
  ON public.dot_build_applications (cohort, applicant_user_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_dot_build_apps_one_active_per_user
  ON public.dot_build_applications (cohort, applicant_user_id)
  WHERE status <> 'withdrawn';
CREATE INDEX IF NOT EXISTS idx_dot_build_apps_status_industry
  ON public.dot_build_applications (cohort, status, industry);
CREATE INDEX IF NOT EXISTS idx_dot_build_apps_matching
  ON public.dot_build_applications (cohort, entry_route, seeking_builders)
  WHERE seeking_builders = true;

-- ---------------------------------------------------------------------------
-- 5. Separate Venture Application Fee Payments ($200 / ₦300,000 per venture)
--    Strictly separate from `wallets`, `ledger_entries`, and Ping subscriptions.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.dot_build_application_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort text NOT NULL DEFAULT 'dot_build_2027' CHECK (cohort ~ '^[a-z0-9_]{3,40}$'),
  application_id uuid NOT NULL REFERENCES public.dot_build_applications(id) ON DELETE CASCADE,
  venture_id uuid REFERENCES public.ventures(id) ON DELETE SET NULL,
  payer_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  currency text NOT NULL CHECK (currency IN ('USD', 'NGN')),
  amount_minor integer NOT NULL CHECK (amount_minor > 0),
  amount_display text NOT NULL CHECK (length(trim(amount_display)) BETWEEN 2 AND 40),
  payment_channel text NOT NULL DEFAULT 'invoice' CHECK (
    payment_channel IN ('paystack', 'bank_transfer', 'invoice', 'waiver', 'manual_verified')
  ),
  provider_reference text UNIQUE,
  status text NOT NULL DEFAULT 'unpaid' CHECK (
    status IN ('unpaid', 'pending', 'paid', 'waived', 'failed', 'refunded')
  ),
  paid_at timestamptz,
  verified_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  verified_at timestamptz,
  receipt_url text CHECK (receipt_url IS NULL OR length(trim(receipt_url)) <= 500),
  notes text CHECK (notes IS NULL OR length(trim(notes)) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (application_id)
);

CREATE INDEX IF NOT EXISTS idx_dot_build_payments_status
  ON public.dot_build_application_payments (cohort, status, created_at DESC);

-- ---------------------------------------------------------------------------
-- 6. Mutual-Consent Skills-Based Team Matching
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.dot_build_team_match_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort text NOT NULL DEFAULT 'dot_build_2027' CHECK (cohort ~ '^[a-z0-9_]{3,40}$'),
  application_id uuid NOT NULL REFERENCES public.dot_build_applications(id) ON DELETE CASCADE,
  venture_id uuid REFERENCES public.ventures(id) ON DELETE SET NULL,
  team_lead_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  builder_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  initiated_by text NOT NULL CHECK (initiated_by IN ('builder', 'venture_lead', 'admin_suggestion')),
  proposed_role text NOT NULL CHECK (length(trim(proposed_role)) BETWEEN 2 AND 100),
  matched_skills text[] NOT NULL DEFAULT '{}'::text[],
  match_score integer NOT NULL DEFAULT 0 CHECK (match_score BETWEEN 0 AND 100),
  builder_consent text NOT NULL DEFAULT 'pending' CHECK (builder_consent IN ('pending', 'accepted', 'declined')),
  builder_consented_at timestamptz,
  team_lead_consent text NOT NULL DEFAULT 'pending' CHECK (team_lead_consent IN ('pending', 'accepted', 'declined')),
  team_lead_consented_at timestamptz,
  equity_notice_acknowledged boolean NOT NULL DEFAULT true CHECK (equity_notice_acknowledged = true),
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'builder_accepted', 'lead_accepted', 'matched', 'declined', 'withdrawn')
  ),
  message text CHECK (message IS NULL OR length(trim(message)) <= 1000),
  decision_note text CHECK (decision_note IS NULL OR length(trim(decision_note)) <= 1000),
  matched_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT dot_build_match_distinct_users CHECK (team_lead_user_id <> builder_user_id),
  CONSTRAINT dot_build_match_requires_mutual_consent CHECK (
    status <> 'matched' OR (builder_consent = 'accepted' AND team_lead_consent = 'accepted')
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_dot_build_match_active_pair
  ON public.dot_build_team_match_requests (cohort, application_id, builder_user_id)
  WHERE status NOT IN ('declined', 'withdrawn');
CREATE INDEX IF NOT EXISTS idx_dot_build_match_builder
  ON public.dot_build_team_match_requests (builder_user_id, status);
CREATE INDEX IF NOT EXISTS idx_dot_build_match_lead
  ON public.dot_build_team_match_requests (team_lead_user_id, status);

-- ---------------------------------------------------------------------------
-- 7. 90-Day Cohort Workspace Deliverables & Progress Reports
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.dot_build_cohort_deliverables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort text NOT NULL DEFAULT 'dot_build_2027' CHECK (cohort ~ '^[a-z0-9_]{3,40}$'),
  application_id uuid REFERENCES public.dot_build_applications(id) ON DELETE SET NULL,
  venture_id uuid REFERENCES public.ventures(id) ON DELETE SET NULL,
  builder_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sprint_phase text NOT NULL CHECK (sprint_phase IN ('days_1_30', 'days_31_60', 'days_61_90')),
  deliverable_type text NOT NULL CHECK (
    deliverable_type IN ('milestone', 'task', 'progress_report', 'expert_session', 'pilot_evidence', 'dossier_submission')
  ),
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 3 AND 160),
  description text NOT NULL CHECK (length(trim(description)) BETWEEN 5 AND 3000),
  evidence_url text CHECK (evidence_url IS NULL OR length(trim(evidence_url)) <= 500),
  metrics_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'in_progress' CHECK (
    status IN ('not_started', 'in_progress', 'submitted', 'reviewed', 'approved', 'revision_requested')
  ),
  reviewer_notes text CHECK (reviewer_notes IS NULL OR length(trim(reviewer_notes)) <= 2000),
  submitted_at timestamptz,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_dot_build_deliverables_user_phase
  ON public.dot_build_cohort_deliverables (cohort, builder_user_id, sprint_phase);
CREATE INDEX IF NOT EXISTS idx_dot_build_deliverables_venture
  ON public.dot_build_cohort_deliverables (venture_id) WHERE venture_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 8. Resource Entitlements & Actual Delivery Ledger
--    Separates promised -> allocated -> activated -> delivered per builder.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.dot_build_resource_entitlements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort text NOT NULL DEFAULT 'dot_build_2027' CHECK (cohort ~ '^[a-z0-9_]{3,40}$'),
  builder_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  venture_id uuid REFERENCES public.ventures(id) ON DELETE SET NULL,
  resource_type text NOT NULL CHECK (
    resource_type IN (
      'dot_build_education',
      'griot_ai_premium',
      'google_ai_pro',
      'industry_expertise',
      'avantage_builder_support',
      'visibility_and_distribution',
      'hub_access',
      'equipment_allocation'
    )
  ),
  benefit_type text NOT NULL CHECK (benefit_type IN ('guaranteed', 'conditional', 'opportunity_based')),
  status text NOT NULL DEFAULT 'promised' CHECK (
    status IN ('promised', 'allocated', 'activated', 'delivered', 'suspended', 'revoked')
  ),
  duration_label text CHECK (duration_label IS NULL OR length(trim(duration_label)) <= 100),
  promised_at timestamptz NOT NULL DEFAULT now(),
  allocated_at timestamptz,
  activated_at timestamptz,
  delivered_at timestamptz,
  expires_at timestamptz,
  provider_reference text CHECK (provider_reference IS NULL OR length(trim(provider_reference)) <= 200),
  allocation_notes text CHECK (allocation_notes IS NULL OR length(trim(allocation_notes)) <= 1000),
  managed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (cohort, builder_user_id, resource_type)
);

CREATE INDEX IF NOT EXISTS idx_dot_build_entitlements_status
  ON public.dot_build_resource_entitlements (cohort, resource_type, status);

-- ---------------------------------------------------------------------------
-- 9. Human Evaluations & Scoring Records
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.dot_build_evaluations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort text NOT NULL DEFAULT 'dot_build_2027' CHECK (cohort ~ '^[a-z0-9_]{3,40}$'),
  application_id uuid NOT NULL REFERENCES public.dot_build_applications(id) ON DELETE CASCADE,
  venture_id uuid REFERENCES public.ventures(id) ON DELETE SET NULL,
  reviewer_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  evaluation_stage text NOT NULL CHECK (
    evaluation_stage IN ('preliminary_waitlist', 'official_application', 'sprint_30_review', 'sprint_60_review', 'final_evaluation')
  ),
  problem_significance_score integer NOT NULL CHECK (problem_significance_score BETWEEN 1 AND 5),
  operational_impact_score integer NOT NULL CHECK (operational_impact_score BETWEEN 1 AND 5),
  ai_depth_score integer NOT NULL CHECK (ai_depth_score BETWEEN 1 AND 5),
  execution_capability_score integer NOT NULL CHECK (execution_capability_score BETWEEN 1 AND 5),
  evidence_quality_score integer NOT NULL CHECK (evidence_quality_score BETWEEN 1 AND 5),
  commercial_viability_score integer NOT NULL CHECK (commercial_viability_score BETWEEN 1 AND 5),
  overall_score numeric(5, 2) NOT NULL CHECK (overall_score BETWEEN 0 AND 100),
  recommendation text NOT NULL CHECK (
    recommendation IN ('advance', 'admit', 'hold', 'revise', 'decline', 'consider_investment')
  ),
  feedback_summary text NOT NULL CHECK (length(trim(feedback_summary)) BETWEEN 10 AND 3000),
  private_notes text CHECK (private_notes IS NULL OR length(trim(private_notes)) <= 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_dot_build_evaluations_app
  ON public.dot_build_evaluations (application_id, evaluation_stage, created_at DESC);

-- ---------------------------------------------------------------------------
-- 10. Investment Readiness, Decisions, Agreements & Disbursement Records
--     No hardcoded/fabricated commitment amounts.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.dot_build_investment_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort text NOT NULL DEFAULT 'dot_build_2027' CHECK (cohort ~ '^[a-z0-9_]{3,40}$'),
  application_id uuid NOT NULL REFERENCES public.dot_build_applications(id) ON DELETE CASCADE,
  venture_id uuid REFERENCES public.ventures(id) ON DELETE SET NULL,
  readiness_status text NOT NULL DEFAULT 'not_evaluated' CHECK (
    readiness_status IN ('not_evaluated', 'reviewing', 'investment_ready', 'committee_review', 'approved', 'declined')
  ),
  dossier_url text CHECK (dossier_url IS NULL OR length(trim(dossier_url)) <= 500),
  reviewer_feedback text CHECK (reviewer_feedback IS NULL OR length(trim(reviewer_feedback)) <= 3000),
  decision_status text NOT NULL DEFAULT 'pending' CHECK (
    decision_status IN ('pending', 'approved', 'declined', 'deferred')
  ),
  decision_date timestamptz,
  decided_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  agreement_status text NOT NULL DEFAULT 'none' CHECK (
    agreement_status IN ('none', 'term_sheet', 'drafting', 'signed', 'cancelled')
  ),
  agreement_reference text CHECK (agreement_reference IS NULL OR length(trim(agreement_reference)) <= 160),
  approved_amount_usd numeric(14, 2) CHECK (approved_amount_usd IS NULL OR approved_amount_usd >= 0),
  disbursement_status text NOT NULL DEFAULT 'not_started' CHECK (
    disbursement_status IN ('not_started', 'scheduled', 'partial', 'disbursed', 'held')
  ),
  disbursed_amount_usd numeric(14, 2) CHECK (disbursed_amount_usd IS NULL OR disbursed_amount_usd >= 0),
  disbursement_notes text CHECK (disbursement_notes IS NULL OR length(trim(disbursement_notes)) <= 1500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (application_id)
);

CREATE INDEX IF NOT EXISTS idx_dot_build_investments_status
  ON public.dot_build_investment_records (cohort, readiness_status, decision_status);

-- ---------------------------------------------------------------------------
-- 11. Append-Only Programme Audit Log (Strictly Immutable)
-- ---------------------------------------------------------------------------
-- actor_user_id is stored as an immutable historical UUID (no ON DELETE SET NULL cascade)
-- so user deletion can neither fail against the immutability trigger nor erase forensic history.
CREATE TABLE IF NOT EXISTS public.dot_build_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort text NOT NULL DEFAULT 'dot_build_2027',
  actor_user_id uuid,
  action text NOT NULL CHECK (length(trim(action)) BETWEEN 3 AND 100),
  entity_type text NOT NULL CHECK (length(trim(entity_type)) BETWEEN 2 AND 60),
  entity_id uuid,
  before_state jsonb,
  after_state jsonb,
  reason text CHECK (reason IS NULL OR length(trim(reason)) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_dot_build_audit_created
  ON public.dot_build_audit_log (cohort, created_at DESC);

CREATE OR REPLACE FUNCTION public.dot_build_audit_log_block_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'dot_build_audit_log is append-only; % operations are forbidden', TG_OP
    USING ERRCODE = '42501';
END;
$$;

REVOKE ALL ON FUNCTION public.dot_build_audit_log_block_mutation() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_dot_build_audit_log_no_update_delete ON public.dot_build_audit_log;
CREATE TRIGGER trg_dot_build_audit_log_no_update_delete
  BEFORE UPDATE OR DELETE ON public.dot_build_audit_log
  FOR EACH ROW
  EXECUTE FUNCTION public.dot_build_audit_log_block_mutation();

DROP TRIGGER IF EXISTS trg_dot_build_audit_log_no_truncate ON public.dot_build_audit_log;
CREATE TRIGGER trg_dot_build_audit_log_no_truncate
  BEFORE TRUNCATE ON public.dot_build_audit_log
  FOR EACH STATEMENT
  EXECUTE FUNCTION public.dot_build_audit_log_block_mutation();

-- ---------------------------------------------------------------------------
-- 12. Grants & Row-Level Security (Strict Server-First Least Privilege)
-- ---------------------------------------------------------------------------
REVOKE ALL ON
  public.dot_build_package_config,
  public.dot_build_builder_profiles,
  public.dot_build_applications,
  public.dot_build_application_payments,
  public.dot_build_team_match_requests,
  public.dot_build_cohort_deliverables,
  public.dot_build_resource_entitlements,
  public.dot_build_evaluations,
  public.dot_build_investment_records,
  public.dot_build_audit_log
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON public.dot_build_audit_log FROM service_role;

GRANT ALL ON
  public.dot_build_package_config,
  public.dot_build_builder_profiles,
  public.dot_build_applications,
  public.dot_build_application_payments,
  public.dot_build_team_match_requests,
  public.dot_build_cohort_deliverables,
  public.dot_build_resource_entitlements,
  public.dot_build_evaluations,
  public.dot_build_investment_records
TO service_role;

-- Audit log is strictly append-only even for service_role (no UPDATE, DELETE, TRUNCATE).
GRANT SELECT, INSERT ON public.dot_build_audit_log TO service_role;

GRANT SELECT ON public.dot_build_package_config TO anon, authenticated;
GRANT SELECT ON
  public.dot_build_builder_profiles,
  public.dot_build_applications,
  public.dot_build_application_payments,
  public.dot_build_team_match_requests,
  public.dot_build_cohort_deliverables,
  public.dot_build_resource_entitlements,
  public.dot_build_evaluations,
  public.dot_build_investment_records,
  public.dot_build_audit_log
TO authenticated;

ALTER TABLE public.dot_build_package_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dot_build_builder_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dot_build_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dot_build_application_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dot_build_team_match_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dot_build_cohort_deliverables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dot_build_resource_entitlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dot_build_evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dot_build_investment_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dot_build_audit_log ENABLE ROW LEVEL SECURITY;

-- Package config: publicly readable, admin-managed
DROP POLICY IF EXISTS "Public read DOT BUILD package config" ON public.dot_build_package_config;
CREATE POLICY "Public read DOT BUILD package config"
  ON public.dot_build_package_config FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Admins manage DOT BUILD package config" ON public.dot_build_package_config;
CREATE POLICY "Admins manage DOT BUILD package config"
  ON public.dot_build_package_config FOR ALL TO authenticated
  USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

-- Builder profiles: self or admin read
DROP POLICY IF EXISTS "Self or admin read builder profile" ON public.dot_build_builder_profiles;
CREATE POLICY "Self or admin read builder profile"
  ON public.dot_build_builder_profiles FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

-- Applications: applicant or admin read
DROP POLICY IF EXISTS "Applicant or admin read DOT BUILD application" ON public.dot_build_applications;
CREATE POLICY "Applicant or admin read DOT BUILD application"
  ON public.dot_build_applications FOR SELECT TO authenticated
  USING (auth.uid() = applicant_user_id OR public.is_admin(auth.uid()));

-- Payments: payer or admin read (mutations strictly via server functions)
DROP POLICY IF EXISTS "Payer or admin read application payments" ON public.dot_build_application_payments;
CREATE POLICY "Payer or admin read application payments"
  ON public.dot_build_application_payments FOR SELECT TO authenticated
  USING (auth.uid() = payer_user_id OR public.is_admin(auth.uid()));

-- Team matches: participating builder, team lead, or admin read
DROP POLICY IF EXISTS "Participants or admin read team match requests" ON public.dot_build_team_match_requests;
CREATE POLICY "Participants or admin read team match requests"
  ON public.dot_build_team_match_requests FOR SELECT TO authenticated
  USING (auth.uid() = builder_user_id OR auth.uid() = team_lead_user_id OR public.is_admin(auth.uid()));

-- Deliverables: owner or admin read
DROP POLICY IF EXISTS "Builder or admin read cohort deliverables" ON public.dot_build_cohort_deliverables;
CREATE POLICY "Builder or admin read cohort deliverables"
  ON public.dot_build_cohort_deliverables FOR SELECT TO authenticated
  USING (auth.uid() = builder_user_id OR public.is_admin(auth.uid()));

-- Resource entitlements: beneficiary or admin read
DROP POLICY IF EXISTS "Builder or admin read resource entitlements" ON public.dot_build_resource_entitlements;
CREATE POLICY "Builder or admin read resource entitlements"
  ON public.dot_build_resource_entitlements FOR SELECT TO authenticated
  USING (auth.uid() = builder_user_id OR public.is_admin(auth.uid()));

-- Evaluations: strictly reviewer or admin read directly via PostgREST so `private_notes`
-- can never be queried by applicants. Applicants receive sanitized summary fields exclusively
-- through server-authorized `getMyDotBuildWorkspaceFn`.
DROP POLICY IF EXISTS "Applicant reviewer or admin read evaluations" ON public.dot_build_evaluations;
DROP POLICY IF EXISTS "Reviewer or admin read evaluations" ON public.dot_build_evaluations;
CREATE POLICY "Reviewer or admin read evaluations"
  ON public.dot_build_evaluations FOR SELECT TO authenticated
  USING (auth.uid() = reviewer_user_id OR public.is_admin(auth.uid()));

-- Investment records: applicant or admin read
DROP POLICY IF EXISTS "Applicant or admin read investment records" ON public.dot_build_investment_records;
CREATE POLICY "Applicant or admin read investment records"
  ON public.dot_build_investment_records FOR SELECT TO authenticated
  USING (
    public.is_admin(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.dot_build_applications a
      WHERE a.id = application_id AND a.applicant_user_id = auth.uid()
    )
  );

-- Audit log: admin read only
DROP POLICY IF EXISTS "Admins read DOT BUILD audit log" ON public.dot_build_audit_log;
CREATE POLICY "Admins read DOT BUILD audit log"
  ON public.dot_build_audit_log FOR SELECT TO authenticated
  USING (public.is_admin(auth.uid()));

COMMIT;
