-- 0014_programme_accounting_and_valuation_integrity.sql
-- Additive, reversible multi-programme accounting and valuation-integrity layer.
--
-- Allocations modeled:
--   1. DOT BUILD 2027 (`dot_build_2027`):
--        10,000 target participants x $100,000 stated package value = $1,000,000,000 ($1B)
--   2. Wider Builder Development Network (`builder_dev_network`):
--        1,000,000 target participants x $10,000 stated package value = $10,000,000,000 ($10B)
--   Combined stated allocation: $11,000,000,000 ($11B)
--
-- Invariants:
--   - Reuses canonical `auth.users` / `public.profiles` (single DOT identity) & `public.ventures`.
--   - Supports multiple programme enrolments per user with distinct programme IDs & entitlements.
--   - Prevents double-counting unique individuals across overlapping programmes.
--   - Strictly separates stated package value, actual resource delivery, cash expenditure,
--     and funding raised.
--   - Never auto-approves or fabricates pending valuations.
--   - Strictly isolated from legacy `challenge_*` and `wallets` / `ledger_entries`.
--
-- NOTE: Stage only. Do NOT apply to live Supabase without staging QA and explicit approval.

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Additive valuation-integrity columns on `public.dot_build_package_config`
-- ---------------------------------------------------------------------------
ALTER TABLE public.dot_build_package_config
  ADD COLUMN IF NOT EXISTS quantity_label text NOT NULL DEFAULT '1 per admitted builder'
    CHECK (length(trim(quantity_label)) BETWEEN 1 AND 120),
  ADD COLUMN IF NOT EXISTS quantity_numeric integer NOT NULL DEFAULT 1
    CHECK (quantity_numeric > 0),
  ADD COLUMN IF NOT EXISTS independent_reference_valuation_usd integer
    CHECK (independent_reference_valuation_usd IS NULL OR independent_reference_valuation_usd > 0),
  ADD COLUMN IF NOT EXISTS evidence_source text
    CHECK (evidence_source IS NULL OR length(trim(evidence_source)) <= 500),
  ADD COLUMN IF NOT EXISTS delivery_responsibility text NOT NULL DEFAULT 'Avantage Group / DOT Operations'
    CHECK (length(trim(delivery_responsibility)) BETWEEN 2 AND 160),
  ADD COLUMN IF NOT EXISTS capacity_limit integer
    CHECK (capacity_limit IS NULL OR capacity_limit > 0),
  ADD COLUMN IF NOT EXISTS eligibility_criteria text NOT NULL DEFAULT 'Admitted DOT BUILD 2027 cohort participant in good standing'
    CHECK (length(trim(eligibility_criteria)) BETWEEN 4 AND 500),
  ADD COLUMN IF NOT EXISTS actual_delivery_status text NOT NULL DEFAULT 'not_started'
    CHECK (actual_delivery_status IN ('not_started', 'pilot', 'active', 'constrained', 'paused', 'completed'));

-- ---------------------------------------------------------------------------
-- 2. Canonical Programmes Registry (`public.dot_programmes`)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.dot_programmes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  programme_key text NOT NULL UNIQUE CHECK (programme_key ~ '^[a-z0-9_]{3,50}$'),
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 3 AND 160),
  short_name text NOT NULL CHECK (length(trim(short_name)) BETWEEN 2 AND 60),
  description text NOT NULL CHECK (length(trim(description)) BETWEEN 10 AND 2000),
  target_participants integer NOT NULL CHECK (target_participants > 0),
  stated_package_value_usd integer NOT NULL CHECK (stated_package_value_usd > 0),
  total_stated_allocation_usd bigint GENERATED ALWAYS AS (
    target_participants::bigint * stated_package_value_usd::bigint
  ) STORED,
  duration_days integer CHECK (duration_days IS NULL OR duration_days > 0),
  allows_overlap_with_other_programmes boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'planned' CHECK (
    status IN ('planned', 'waitlist_open', 'active', 'paused', 'completed', 'archived')
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.dot_programmes (
  programme_key, name, short_name, description,
  target_participants, stated_package_value_usd, duration_days,
  allows_overlap_with_other_programmes, status
)
VALUES
  (
    'dot_build_2027',
    'DOT BUILD 2027',
    'DOT BUILD 2027',
    '90-day intensive builder development cohort equipping 10,000 admitted builders with $100,000 in stated development package value ($1B aggregate stated allocation).',
    10000,
    100000,
    90,
    true,
    'waitlist_open'
  ),
  (
    'builder_dev_network',
    'Wider Builder Development Network',
    'Builder Network',
    'Universal builder development network targeting 1,000,000 builders with $10,000 in stated development package value ($10B aggregate stated allocation).',
    1000000,
    10000,
    NULL,
    true,
    'planned'
  )
ON CONFLICT (programme_key) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 3. Multi-Programme Package Components with Full Valuation Integrity
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.dot_programme_package_components (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  programme_id uuid NOT NULL REFERENCES public.dot_programmes(id) ON DELETE CASCADE,
  component_key text NOT NULL CHECK (component_key ~ '^[a-z0-9_]{3,60}$'),
  code text NOT NULL CHECK (length(trim(code)) BETWEEN 1 AND 8),
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 2 AND 140),
  description text NOT NULL CHECK (length(trim(description)) BETWEEN 5 AND 1000),
  quantity_label text NOT NULL CHECK (length(trim(quantity_label)) BETWEEN 1 AND 120),
  quantity_numeric integer NOT NULL DEFAULT 1 CHECK (quantity_numeric > 0),
  duration_label text NOT NULL CHECK (length(trim(duration_label)) BETWEEN 2 AND 120),
  independent_reference_valuation_usd integer
    CHECK (independent_reference_valuation_usd IS NULL OR independent_reference_valuation_usd > 0),
  evidence_source text CHECK (evidence_source IS NULL OR length(trim(evidence_source)) <= 500),
  approval_status text NOT NULL DEFAULT 'pending_internal_valuation' CHECK (
    approval_status IN ('pending_internal_valuation', 'independently_reviewed', 'approved', 'rejected')
  ),
  approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at timestamptz,
  benefit_type text NOT NULL CHECK (benefit_type IN ('guaranteed', 'conditional', 'opportunity_based')),
  delivery_responsibility text NOT NULL CHECK (length(trim(delivery_responsibility)) BETWEEN 2 AND 160),
  capacity_limit integer CHECK (capacity_limit IS NULL OR capacity_limit > 0),
  eligibility_criteria text NOT NULL CHECK (length(trim(eligibility_criteria)) BETWEEN 5 AND 500),
  actual_delivery_status text NOT NULL DEFAULT 'not_started' CHECK (
    actual_delivery_status IN ('not_started', 'pilot', 'active', 'constrained', 'paused', 'completed')
  ),
  sort_order integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT dot_prog_comp_valuation_integrity CHECK (
    (approval_status = 'approved'
      AND independent_reference_valuation_usd IS NOT NULL
      AND independent_reference_valuation_usd > 0
      AND evidence_source IS NOT NULL
      AND length(trim(evidence_source)) >= 5)
    OR (approval_status IN ('pending_internal_valuation', 'rejected')
      AND independent_reference_valuation_usd IS NULL)
    OR (approval_status = 'independently_reviewed'
      AND independent_reference_valuation_usd IS NOT NULL
      AND independent_reference_valuation_usd > 0)
  ),
  UNIQUE (programme_id, component_key)
);

-- Seed DOT BUILD 2027 & Wider Builder Development Network components honestly
-- (ONLY DOT BUILD Education $10,000 is pre-approved; all other valuations remain pending)
INSERT INTO public.dot_programme_package_components (
  programme_id, component_key, code, title, description,
  quantity_label, quantity_numeric, duration_label,
  independent_reference_valuation_usd, evidence_source, approval_status,
  benefit_type, delivery_responsibility, capacity_limit, eligibility_criteria,
  actual_delivery_status, sort_order
)
SELECT
  p.id, c.component_key, c.code, c.title, c.description,
  c.quantity_label, c.quantity_numeric, c.duration_label,
  c.valuation_usd, c.evidence_source, c.approval_status,
  c.benefit_type, c.delivery_responsibility, c.capacity_limit, c.eligibility_criteria,
  'not_started', c.sort_order
FROM public.dot_programmes p
JOIN (
  VALUES
    (
      'dot_build_2027', 'dot_build_education', 'A', 'DOT BUILD Education',
      'Complete 90-day venture creation, industry automation, AI integration & commercialisation curriculum.',
      '1 full curriculum seat', 1, '90-day cohort + programme learning access',
      10000, 'Internal Avantage Group DOT BUILD Education curriculum fee schedule (approved baseline)', 'approved',
      'guaranteed', 'Avantage Group Education', 10000, 'Admitted DOT BUILD 2027 builder in good standing', 1
    ),
    (
      'dot_build_2027', 'griot_ai_premium', 'B', 'GRIOT AI Premium',
      'Three months of premium GRIOT AI access for industry research, venture planning and product build support.',
      '1 premium builder seat', 1, '3 months',
      NULL, NULL, 'pending_internal_valuation',
      'guaranteed', 'GRIOT Platform Provisioning', 10000, 'Admitted DOT BUILD 2027 builder upon cohort activation', 2
    ),
    (
      'dot_build_2027', 'google_ai_pro', 'C', 'Google AI Pro',
      'Three months of individual Google AI Pro subscription access (distinct from Gemini API credits and GRIOT).',
      '1 individual subscription', 1, '3 months',
      NULL, NULL, 'pending_internal_valuation',
      'guaranteed', 'DOT Partner Subscription Ops', 10000, 'Admitted DOT BUILD 2027 builder meeting regional plan eligibility', 3
    ),
    (
      'dot_build_2027', 'industry_expertise', 'D', 'Industry Expertise',
      'Access to specialist sector operators and structured industry clinics matched to target sector.',
      'Sector clinic & advisory track', 1, '90-day cohort cycle',
      NULL, NULL, 'pending_internal_valuation',
      'opportunity_based', 'DOT Industry Expert Network', 10000, 'Admitted builders meeting sprint progression checkpoints', 4
    ),
    (
      'dot_build_2027', 'avantage_builder_support', 'E', 'Avantage Builder Support',
      'Structured operational, product and commercialisation support alongside the Avantage venture team.',
      'Structured sprint support track', 1, '90-day cohort cycle',
      NULL, NULL, 'pending_internal_valuation',
      'opportunity_based', 'Avantage Venture Studio', 10000, 'Active sprint participation and milestone reviews', 5
    ),
    (
      'dot_build_2027', 'visibility_and_distribution', 'F', 'Visibility & Distribution',
      'Eligible venture discovery across DOT, Ping and partner showcases including DOT DEMO.',
      'Showcase & spotlight eligibility', 1, '90-day cohort + DOT DEMO',
      NULL, NULL, 'pending_internal_valuation',
      'opportunity_based', 'DOT & Ping Ecosystem Distribution', 10000, 'Verified ventures passing milestone & quality review', 6
    ),
    (
      'dot_build_2027', 'hub_and_physical_infrastructure', 'G', 'Hub & Physical Infrastructure',
      'Conditional access to designated physical hubs, connectivity and shared build equipment where available.',
      'Regional hub seat (conditional)', 1, 'Subject to regional allocation',
      NULL, NULL, 'pending_internal_valuation',
      'conditional', 'DOT Regional Hub Partners', NULL, 'Subject to regional hub availability and confirmed capacity', 7
    ),
    (
      'builder_dev_network', 'network_builder_education', 'N1', 'Builder Network Core Curriculum',
      'Foundational venture building, problem discovery and applied AI learning paths for wider network builders.',
      '1 network curriculum seat', 1, 'Self-paced annual access',
      NULL, NULL, 'pending_internal_valuation',
      'guaranteed', 'Avantage Group Education', 1000000, 'Registered DOT Builder Development Network member', 1
    ),
    (
      'builder_dev_network', 'network_ai_tooling_access', 'N2', 'Builder AI & Community Tooling',
      'Eligible builder tooling, templates, discovery visibility and ecosystem hub programming.',
      '1 network tooling allocation', 1, 'Ongoing while active',
      NULL, NULL, 'pending_internal_valuation',
      'opportunity_based', 'DOT Ecosystem Operations', 1000000, 'Active verified DOT member completing onboarding milestones', 2
    )
) AS c(
  programme_key, component_key, code, title, description,
  quantity_label, quantity_numeric, duration_label,
  valuation_usd, evidence_source, approval_status,
  benefit_type, delivery_responsibility, capacity_limit, eligibility_criteria, sort_order
)
ON p.programme_key = c.programme_key
ON CONFLICT (programme_id, component_key) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 4. Multi-Programme User Enrolments (1 canonical user -> N programmes)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.dot_programme_enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  programme_id uuid NOT NULL REFERENCES public.dot_programmes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  venture_id uuid REFERENCES public.ventures(id) ON DELETE SET NULL,
  source_application_id uuid REFERENCES public.dot_build_applications(id) ON DELETE SET NULL,
  enrollment_status text NOT NULL DEFAULT 'applied' CHECK (
    enrollment_status IN ('waitlisted', 'applied', 'admitted', 'active', 'completed', 'suspended', 'withdrawn', 'revoked')
  ),
  enrolled_at timestamptz NOT NULL DEFAULT now(),
  activated_at timestamptz,
  completed_at timestamptz,
  managed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  notes text CHECK (notes IS NULL OR length(trim(notes)) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (programme_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_dot_prog_enrollments_user
  ON public.dot_programme_enrollments (user_id, enrollment_status);
CREATE INDEX IF NOT EXISTS idx_dot_prog_enrollments_programme
  ON public.dot_programme_enrollments (programme_id, enrollment_status);

-- ---------------------------------------------------------------------------
-- 5. Separate Programme-Scoped Participant Entitlements & Delivery Tracking
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.dot_programme_entitlements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  programme_id uuid NOT NULL REFERENCES public.dot_programmes(id) ON DELETE CASCADE,
  enrollment_id uuid NOT NULL REFERENCES public.dot_programme_enrollments(id) ON DELETE CASCADE,
  component_id uuid NOT NULL REFERENCES public.dot_programme_package_components(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  entitlement_status text NOT NULL DEFAULT 'promised' CHECK (
    entitlement_status IN ('promised', 'allocated', 'activated', 'delivered', 'suspended', 'revoked')
  ),
  delivered_quantity integer NOT NULL DEFAULT 0 CHECK (delivered_quantity >= 0),
  stated_value_snapshot_usd integer CHECK (stated_value_snapshot_usd IS NULL OR stated_value_snapshot_usd > 0),
  allocated_at timestamptz,
  activated_at timestamptz,
  delivered_at timestamptz,
  suspended_at timestamptz,
  revoked_at timestamptz,
  provider_reference text CHECK (provider_reference IS NULL OR length(trim(provider_reference)) <= 200),
  delivery_notes text CHECK (delivery_notes IS NULL OR length(trim(delivery_notes)) <= 1000),
  managed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (enrollment_id, component_id)
);

CREATE INDEX IF NOT EXISTS idx_dot_prog_entitlements_user
  ON public.dot_programme_entitlements (user_id, programme_id, entitlement_status);
CREATE INDEX IF NOT EXISTS idx_dot_prog_entitlements_status
  ON public.dot_programme_entitlements (programme_id, entitlement_status);

-- ---------------------------------------------------------------------------
-- 6. Strict Financial Separation Ledger (Cash Expenditure vs Funding Raised)
--    NEVER mixed with stated package value or DOT wallet credit ledgers.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.dot_programme_financial_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  programme_id uuid REFERENCES public.dot_programmes(id) ON DELETE SET NULL,
  entry_category text NOT NULL CHECK (
    entry_category IN (
      'cash_expenditure',
      'funding_raised',
      'partner_in_kind_grant',
      'application_fee_revenue',
      'seed_investment_disbursed'
    )
  ),
  currency text NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD', 'NGN', 'EUR', 'GBP')),
  amount_usd numeric(16, 2) NOT NULL CHECK (amount_usd >= 0),
  original_amount_minor bigint CHECK (original_amount_minor IS NULL OR original_amount_minor >= 0),
  counterparty text NOT NULL CHECK (length(trim(counterparty)) BETWEEN 2 AND 160),
  evidence_reference text CHECK (evidence_reference IS NULL OR length(trim(evidence_reference)) <= 300),
  accounting_period text NOT NULL CHECK (accounting_period ~ '^\d{4}-(Q[1-4]|(0[1-9]|1[0-2]))$'),
  notes text CHECK (notes IS NULL OR length(trim(notes)) <= 1000),
  recorded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_dot_prog_fin_ledger_cat
  ON public.dot_programme_financial_ledger (programme_id, entry_category, accounting_period);

-- ---------------------------------------------------------------------------
-- 7. Reporting Views: Programme Totals (Zero Join Fan-Out) & Independent Unique Reach
-- ---------------------------------------------------------------------------
-- Pre-aggregate enrollments and entitlements independently per programme_id before
-- joining to dot_programmes so 1:N enrollments x 1:N entitlements can never produce
-- a Cartesian join fan-out or multiply delivered values / entitlement counts.
CREATE OR REPLACE VIEW public.dot_programme_accounting_summary
WITH (security_invoker = true) AS
SELECT
  p.id AS programme_id,
  p.programme_key,
  p.name,
  p.target_participants,
  p.stated_package_value_usd,
  p.total_stated_allocation_usd,
  COALESCE(e_agg.active_participant_count, 0)::bigint AS active_participant_count,
  COALESCE(e_agg.pipeline_applicant_count, 0)::bigint AS pipeline_applicant_count,
  COALESCE(ent_agg.delivered_stated_value_usd, 0)::bigint AS delivered_stated_value_usd,
  COALESCE(ent_agg.entitlements_allocated, 0)::bigint AS entitlements_allocated,
  COALESCE(ent_agg.entitlements_activated, 0)::bigint AS entitlements_activated,
  COALESCE(ent_agg.entitlements_delivered, 0)::bigint AS entitlements_delivered,
  COALESCE(ent_agg.entitlements_suspended_or_revoked, 0)::bigint AS entitlements_suspended_or_revoked
FROM public.dot_programmes p
LEFT JOIN (
  SELECT
    e.programme_id,
    COUNT(DISTINCT e.user_id) FILTER (
      WHERE e.enrollment_status IN ('admitted', 'active', 'completed')
    ) AS active_participant_count,
    COUNT(DISTINCT e.user_id) FILTER (
      WHERE e.enrollment_status IN ('waitlisted', 'applied')
    ) AS pipeline_applicant_count
  FROM public.dot_programme_enrollments e
  GROUP BY e.programme_id
) e_agg ON e_agg.programme_id = p.id
LEFT JOIN (
  SELECT
    ent.programme_id,
    COALESCE(SUM(ent.stated_value_snapshot_usd) FILTER (
      WHERE ent.entitlement_status = 'delivered'
    ), 0) AS delivered_stated_value_usd,
    COUNT(ent.id) FILTER (WHERE ent.entitlement_status = 'allocated') AS entitlements_allocated,
    COUNT(ent.id) FILTER (WHERE ent.entitlement_status = 'activated') AS entitlements_activated,
    COUNT(ent.id) FILTER (WHERE ent.entitlement_status = 'delivered') AS entitlements_delivered,
    COUNT(ent.id) FILTER (WHERE ent.entitlement_status IN ('suspended', 'revoked')) AS entitlements_suspended_or_revoked
  FROM public.dot_programme_entitlements ent
  GROUP BY ent.programme_id
) ent_agg ON ent_agg.programme_id = p.id;

-- Independent cross-programme unique-person reach & aggregate delivered value summary
-- (deduplicates overlapping individuals enrolled across multiple DOT programmes).
CREATE OR REPLACE VIEW public.dot_programme_unique_participant_summary
WITH (security_invoker = true) AS
SELECT
  COALESCE(e_tot.gross_active_enrollments, 0)::bigint AS gross_active_enrollments,
  COALESCE(e_tot.unique_active_individuals, 0)::bigint AS unique_active_individuals,
  COALESCE(e_overlap.overlap_active_individuals, 0)::bigint AS overlap_active_individuals,
  COALESCE(e_tot.unique_pipeline_applicants, 0)::bigint AS unique_pipeline_applicants,
  COALESCE(ent_tot.total_delivered_stated_value_usd, 0)::bigint AS total_delivered_stated_value_usd,
  COALESCE(ent_tot.total_entitlements_delivered, 0)::bigint AS total_entitlements_delivered
FROM (
  SELECT
    COUNT(*) FILTER (
      WHERE enrollment_status IN ('admitted', 'active', 'completed')
    ) AS gross_active_enrollments,
    COUNT(DISTINCT user_id) FILTER (
      WHERE enrollment_status IN ('admitted', 'active', 'completed')
    ) AS unique_active_individuals,
    COUNT(DISTINCT user_id) FILTER (
      WHERE enrollment_status IN ('waitlisted', 'applied')
    ) AS unique_pipeline_applicants
  FROM public.dot_programme_enrollments
) e_tot
CROSS JOIN (
  SELECT COUNT(*) AS overlap_active_individuals
  FROM (
    SELECT user_id
    FROM public.dot_programme_enrollments
    WHERE enrollment_status IN ('admitted', 'active', 'completed')
    GROUP BY user_id
    HAVING COUNT(DISTINCT programme_id) > 1
  ) multi_prog
) e_overlap
CROSS JOIN (
  SELECT
    COALESCE(SUM(stated_value_snapshot_usd) FILTER (
      WHERE entitlement_status = 'delivered'
    ), 0) AS total_delivered_stated_value_usd,
    COUNT(id) FILTER (WHERE entitlement_status = 'delivered') AS total_entitlements_delivered
  FROM public.dot_programme_entitlements
) ent_tot;

-- ---------------------------------------------------------------------------
-- 8. Grants & Row-Level Security (Least Privilege)
-- ---------------------------------------------------------------------------
REVOKE ALL ON
  public.dot_programmes,
  public.dot_programme_package_components,
  public.dot_programme_enrollments,
  public.dot_programme_entitlements,
  public.dot_programme_financial_ledger,
  public.dot_programme_accounting_summary,
  public.dot_programme_unique_participant_summary
FROM PUBLIC, anon, authenticated;

GRANT ALL ON
  public.dot_programmes,
  public.dot_programme_package_components,
  public.dot_programme_enrollments,
  public.dot_programme_entitlements,
  public.dot_programme_financial_ledger
TO service_role;

GRANT SELECT ON
  public.dot_programme_accounting_summary,
  public.dot_programme_unique_participant_summary
TO service_role;

GRANT SELECT ON
  public.dot_programmes,
  public.dot_programme_package_components
TO anon, authenticated;

GRANT SELECT ON
  public.dot_programme_enrollments,
  public.dot_programme_entitlements,
  public.dot_programme_financial_ledger,
  public.dot_programme_accounting_summary,
  public.dot_programme_unique_participant_summary
TO authenticated;

ALTER TABLE public.dot_programmes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dot_programme_package_components ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dot_programme_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dot_programme_entitlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dot_programme_financial_ledger ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read DOT programmes" ON public.dot_programmes;
CREATE POLICY "Public read DOT programmes"
  ON public.dot_programmes FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Admins manage DOT programmes" ON public.dot_programmes;
CREATE POLICY "Admins manage DOT programmes"
  ON public.dot_programmes FOR ALL TO authenticated
  USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Public read programme package components" ON public.dot_programme_package_components;
CREATE POLICY "Public read programme package components"
  ON public.dot_programme_package_components FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Admins manage programme package components" ON public.dot_programme_package_components;
CREATE POLICY "Admins manage programme package components"
  ON public.dot_programme_package_components FOR ALL TO authenticated
  USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Self or admin read programme enrollments" ON public.dot_programme_enrollments;
CREATE POLICY "Self or admin read programme enrollments"
  ON public.dot_programme_enrollments FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Self or admin read programme entitlements" ON public.dot_programme_entitlements;
CREATE POLICY "Self or admin read programme entitlements"
  ON public.dot_programme_entitlements FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins only read programme financial ledger" ON public.dot_programme_financial_ledger;
CREATE POLICY "Admins only read programme financial ledger"
  ON public.dot_programme_financial_ledger FOR SELECT TO authenticated
  USING (public.is_admin(auth.uid()));

COMMIT;
