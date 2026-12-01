-- Phase 1 — DOT Foundation: Venture Registry, Team Permissions, Visibility, Audit Trail,
-- Platform Feature Flags, and Atomic Spotlight Campaign RPC.
-- Strictly additive & reversible (see drizzle/rollbacks/0009_dot_foundation_ventures_and_flags.down.sql).
-- Preserves all existing DOT tables (including historical courses / academy_* / founder_profiles / wallets).

-- ============================================================================
-- 1. Platform Feature Flags (server-controlled rollout for incomplete modules)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.platform_feature_flags (
  key text PRIMARY KEY CHECK (key ~ '^[a-z0-9_]+$'),
  enabled boolean NOT NULL DEFAULT false,
  description text NOT NULL,
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.platform_feature_flags TO authenticated;
GRANT ALL ON public.platform_feature_flags TO service_role;
ALTER TABLE public.platform_feature_flags ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated read platform feature flags" ON public.platform_feature_flags;
CREATE POLICY "Authenticated read platform feature flags"
  ON public.platform_feature_flags
  FOR SELECT
  TO authenticated
  USING (true);

INSERT INTO public.platform_feature_flags (key, enabled, description) VALUES
  ('venture_registry_enabled', true, 'Founder venture registry, lifecycle workflow, and team permissions'),
  ('findr_enabled', false, 'FINDR venture and investment discovery marketplace (Phase 2)'),
  ('aurion_wallet_enabled', false, 'AURION canonical financial wallet integration (Phase 3)'),
  ('aurion_investor_enabled', false, 'AURION investor eligibility, KYC, and portfolio integration (Phase 3)'),
  ('capital_partners_enabled', false, 'Capital Partners authorized workspace connected to AURION (Phase 3)'),
  ('ping_inbox_enabled', false, 'Ping live messaging and inbox bridge inside DOT (Phase 4)'),
  ('ping_live_calls_enabled', false, 'Ping WebRTC live voice/video calls (blocked pending RTC provider)'),
  ('griot_enabled', false, 'GRIOT AI assistant integration surface')
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.set_platform_feature_flag(_key text, _enabled boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.platform_feature_flags WHERE key = _key) THEN
    RAISE EXCEPTION 'Unknown feature flag: %', _key;
  END IF;
  UPDATE public.platform_feature_flags
  SET enabled = _enabled, updated_by = auth.uid(), updated_at = now()
  WHERE key = _key;
END;
$$;

REVOKE ALL ON FUNCTION public.set_platform_feature_flag(text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_platform_feature_flag(text, boolean) TO authenticated;

-- ============================================================================
-- 2. Canonical Venture Registry
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.ventures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' AND length(slug) BETWEEN 2 AND 80),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 2 AND 120),
  logo_url text CHECK (logo_url IS NULL OR logo_url ~ '^https://'),
  tagline text CHECK (tagline IS NULL OR length(tagline) <= 180),
  description text CHECK (description IS NULL OR length(description) <= 4000),
  sector text NOT NULL DEFAULT 'Other' CHECK (length(trim(sector)) BETWEEN 2 AND 80),
  country text CHECK (country IS NULL OR length(trim(country)) <= 80),
  city text CHECK (city IS NULL OR length(trim(city)) <= 80),
  stage text NOT NULL DEFAULT 'Idea' CHECK (stage IN ('Idea', 'Prototype', 'MVP', 'Early Traction', 'Growth', 'Scale')),
  business_model text CHECK (business_model IS NULL OR length(business_model) <= 1000),
  website_url text CHECK (website_url IS NULL OR website_url ~ '^https://'),
  lifecycle_status text NOT NULL DEFAULT 'draft' CHECK (
    lifecycle_status IN (
      'draft',
      'submitted',
      'under_review',
      'approved',
      'published',
      'changes_requested',
      'rejected',
      'suspended',
      'archived'
    )
  ),
  visibility_config jsonb NOT NULL DEFAULT '{"description":"public","traction":"investor","documents":"investor","team":"public","contact":"investor"}'::jsonb,
  public_contact jsonb NOT NULL DEFAULT '{}'::jsonb,
  review_feedback text CHECK (review_feedback IS NULL OR length(review_feedback) <= 2000),
  reviewed_by uuid,
  reviewed_at timestamptz,
  submitted_at timestamptz,
  published_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ventures_owner_id ON public.ventures (owner_id);
CREATE INDEX IF NOT EXISTS idx_ventures_lifecycle_published ON public.ventures (lifecycle_status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_ventures_discovery_filters ON public.ventures (sector, stage, country) WHERE lifecycle_status = 'published';

-- ============================================================================
-- 3. Venture Team Members & Permissions
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.venture_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venture_id uuid NOT NULL REFERENCES public.ventures(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner', 'co_founder', 'team_editor', 'viewer')),
  title text CHECK (title IS NULL OR length(trim(title)) <= 80),
  can_edit boolean NOT NULL DEFAULT false,
  can_manage_team boolean NOT NULL DEFAULT false,
  can_submit boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('invited', 'active', 'revoked')),
  invited_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (venture_id, user_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_venture_members_one_active_owner
  ON public.venture_members (venture_id)
  WHERE role = 'owner' AND status = 'active';

CREATE INDEX IF NOT EXISTS idx_venture_members_user_active
  ON public.venture_members (user_id, venture_id)
  WHERE status = 'active';

-- ============================================================================
-- 4. Venture Traction & Operating Metrics (Evidence-Backed + Visibility Scoped)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.venture_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venture_id uuid NOT NULL REFERENCES public.ventures(id) ON DELETE CASCADE,
  period_label text NOT NULL CHECK (length(trim(period_label)) BETWEEN 2 AND 40),
  customers_count integer CHECK (customers_count IS NULL OR customers_count >= 0),
  monthly_revenue_usd numeric(14, 2) CHECK (monthly_revenue_usd IS NULL OR monthly_revenue_usd >= 0),
  operating_metric_label text CHECK (operating_metric_label IS NULL OR length(trim(operating_metric_label)) <= 80),
  operating_metric_value text CHECK (operating_metric_value IS NULL OR length(trim(operating_metric_value)) <= 80),
  traction_summary text CHECK (traction_summary IS NULL OR length(traction_summary) <= 1000),
  evidence_url text CHECK (evidence_url IS NULL OR evidence_url ~ '^https://'),
  evidence_note text CHECK (evidence_note IS NULL OR length(evidence_note) <= 500),
  visibility text NOT NULL DEFAULT 'investor' CHECK (visibility IN ('public', 'investor', 'private')),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_venture_metrics_venture_created
  ON public.venture_metrics (venture_id, created_at DESC);

-- ============================================================================
-- 5. Venture Pitch Deck & Supporting Documents
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.venture_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venture_id uuid NOT NULL REFERENCES public.ventures(id) ON DELETE CASCADE,
  doc_type text NOT NULL CHECK (doc_type IN ('pitch_deck', 'financials', 'traction_evidence', 'incorporation', 'other')),
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 2 AND 160),
  storage_path text,
  external_url text CHECK (external_url IS NULL OR external_url ~ '^https://'),
  mime_type text CHECK (mime_type IS NULL OR length(mime_type) <= 120),
  size_bytes bigint CHECK (size_bytes IS NULL OR (size_bytes > 0 AND size_bytes <= 26214400)),
  visibility text NOT NULL DEFAULT 'investor' CHECK (visibility IN ('public', 'investor', 'private')),
  uploaded_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (storage_path IS NOT NULL OR external_url IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_venture_documents_venture_created
  ON public.venture_documents (venture_id, created_at DESC);

-- ============================================================================
-- 6. Immutable Venture Audit Trail
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.venture_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venture_id uuid NOT NULL REFERENCES public.ventures(id) ON DELETE CASCADE,
  actor_id uuid NOT NULL,
  action text NOT NULL CHECK (length(trim(action)) BETWEEN 2 AND 80),
  from_status text,
  to_status text,
  reason text,
  diff jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_venture_audit_log_venture_created
  ON public.venture_audit_log (venture_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.venture_audit_block_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Venture audit log entries are immutable';
END;
$$;

DROP TRIGGER IF EXISTS venture_audit_log_immutable ON public.venture_audit_log;
CREATE TRIGGER venture_audit_log_immutable
  BEFORE UPDATE OR DELETE ON public.venture_audit_log
  FOR EACH ROW EXECUTE FUNCTION public.venture_audit_block_mutation();

-- ============================================================================
-- 7. Server-Enforced Permission Helpers (SECURITY DEFINER)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_venture_owner(_venture_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.ventures v
    WHERE v.id = _venture_id
      AND v.owner_id = _user_id
  )
$$;

CREATE OR REPLACE FUNCTION public.is_venture_member(_venture_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.ventures v
    WHERE v.id = _venture_id AND v.owner_id = _user_id
  )
  OR EXISTS (
    SELECT 1
    FROM public.venture_members vm
    WHERE vm.venture_id = _venture_id
      AND vm.user_id = _user_id
      AND vm.status = 'active'
  )
$$;

CREATE OR REPLACE FUNCTION public.can_edit_venture(_venture_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT public.is_active_member(_user_id)
    AND (
      public.is_venture_owner(_venture_id, _user_id)
      OR EXISTS (
        SELECT 1
        FROM public.venture_members vm
        WHERE vm.venture_id = _venture_id
          AND vm.user_id = _user_id
          AND vm.status = 'active'
          AND vm.can_edit = true
      )
    )
$$;

CREATE OR REPLACE FUNCTION public.can_manage_venture_team(_venture_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT public.is_active_member(_user_id)
    AND (
      public.is_venture_owner(_venture_id, _user_id)
      OR EXISTS (
        SELECT 1
        FROM public.venture_members vm
        WHERE vm.venture_id = _venture_id
          AND vm.user_id = _user_id
          AND vm.status = 'active'
          AND vm.role = 'co_founder'
          AND vm.can_manage_team = true
      )
    )
$$;

CREATE OR REPLACE FUNCTION public.can_submit_venture(_venture_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT public.is_active_member(_user_id)
    AND (
      public.is_venture_owner(_venture_id, _user_id)
      OR EXISTS (
        SELECT 1
        FROM public.venture_members vm
        WHERE vm.venture_id = _venture_id
          AND vm.user_id = _user_id
          AND vm.status = 'active'
          AND vm.can_submit = true
      )
    )
$$;

CREATE OR REPLACE FUNCTION public.is_verified_investor_viewer(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.user_roles ur ON ur.user_id = p.id
    WHERE p.id = _user_id
      AND p.verified = true
      AND p.suspended = false
      AND ur.role IN ('investor', 'capital_partner')
  )
$$;

REVOKE ALL ON FUNCTION public.is_venture_owner(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_venture_member(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_edit_venture(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_manage_venture_team(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_submit_venture(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_verified_investor_viewer(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_venture_owner(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_venture_member(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_edit_venture(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_manage_venture_team(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_submit_venture(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_verified_investor_viewer(uuid) TO authenticated;

-- Prevent direct table updates from forging lifecycle/review/owner columns outside controlled RPCs.
CREATE OR REPLACE FUNCTION public.protect_venture_lifecycle_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF current_setting('dot.allow_venture_lifecycle_mutation', true) IS DISTINCT FROM '1' THEN
    IF NEW.lifecycle_status IS DISTINCT FROM OLD.lifecycle_status
       OR NEW.owner_id IS DISTINCT FROM OLD.owner_id
       OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by
       OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
       OR NEW.review_feedback IS DISTINCT FROM OLD.review_feedback
       OR NEW.submitted_at IS DISTINCT FROM OLD.submitted_at
       OR NEW.published_at IS DISTINCT FROM OLD.published_at
       OR NEW.archived_at IS DISTINCT FROM OLD.archived_at THEN
      RAISE EXCEPTION 'Venture lifecycle and governance fields can only be changed via controlled lifecycle RPCs';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS ventures_protect_lifecycle ON public.ventures;
CREATE TRIGGER ventures_protect_lifecycle
  BEFORE UPDATE ON public.ventures
  FOR EACH ROW EXECUTE FUNCTION public.protect_venture_lifecycle_columns();

-- ============================================================================
-- 8. Row Level Security & Grants
-- ============================================================================
GRANT SELECT, UPDATE ON public.ventures TO authenticated;
GRANT SELECT ON public.ventures TO anon;
GRANT ALL ON public.ventures TO service_role;
ALTER TABLE public.ventures ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read published ventures" ON public.ventures;
CREATE POLICY "Public read published ventures"
  ON public.ventures FOR SELECT TO anon, authenticated
  USING (lifecycle_status = 'published');

DROP POLICY IF EXISTS "Team members and admins read own ventures" ON public.ventures;
CREATE POLICY "Team members and admins read own ventures"
  ON public.ventures FOR SELECT TO authenticated
  USING (
    public.is_venture_member(id, (SELECT auth.uid()))
    OR public.is_admin((SELECT auth.uid()))
  );

DROP POLICY IF EXISTS "Authorized team updates editable ventures" ON public.ventures;
CREATE POLICY "Authorized team updates editable ventures"
  ON public.ventures FOR UPDATE TO authenticated
  USING (
    public.can_edit_venture(id, (SELECT auth.uid()))
    AND lifecycle_status IN ('draft', 'changes_requested', 'approved', 'published')
  )
  WITH CHECK (
    public.can_edit_venture(id, (SELECT auth.uid()))
  );

-- venture_members RLS (writes exclusively through managed RPCs)
GRANT SELECT ON public.venture_members TO authenticated;
GRANT ALL ON public.venture_members TO service_role;
ALTER TABLE public.venture_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members and admins view venture team" ON public.venture_members;
CREATE POLICY "Members and admins view venture team"
  ON public.venture_members FOR SELECT TO authenticated
  USING (
    public.is_venture_member(venture_id, (SELECT auth.uid()))
    OR public.is_admin((SELECT auth.uid()))
    OR (
      status = 'active'
      AND EXISTS (
        SELECT 1 FROM public.ventures v
        WHERE v.id = venture_members.venture_id
          AND v.lifecycle_status = 'published'
          AND coalesce(v.visibility_config->>'team', 'public') = 'public'
      )
    )
  );

-- venture_metrics RLS
GRANT SELECT, INSERT, UPDATE, DELETE ON public.venture_metrics TO authenticated;
GRANT SELECT ON public.venture_metrics TO anon;
GRANT ALL ON public.venture_metrics TO service_role;
ALTER TABLE public.venture_metrics ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Scoped read venture metrics" ON public.venture_metrics;
CREATE POLICY "Scoped read venture metrics"
  ON public.venture_metrics FOR SELECT TO anon, authenticated
  USING (
    (auth.uid() IS NOT NULL AND (public.is_venture_member(venture_id, (SELECT auth.uid())) OR public.is_admin((SELECT auth.uid()))))
    OR (
      EXISTS (SELECT 1 FROM public.ventures v WHERE v.id = venture_metrics.venture_id AND v.lifecycle_status = 'published')
      AND (
        visibility = 'public'
        OR (visibility = 'investor' AND auth.uid() IS NOT NULL AND public.is_verified_investor_viewer((SELECT auth.uid())))
      )
    )
  );

DROP POLICY IF EXISTS "Authorized editors manage venture metrics" ON public.venture_metrics;
CREATE POLICY "Authorized editors manage venture metrics"
  ON public.venture_metrics FOR ALL TO authenticated
  USING (public.can_edit_venture(venture_id, (SELECT auth.uid())))
  WITH CHECK (public.can_edit_venture(venture_id, (SELECT auth.uid())) AND created_by = (SELECT auth.uid()));

-- venture_documents RLS
GRANT SELECT, INSERT, UPDATE, DELETE ON public.venture_documents TO authenticated;
GRANT SELECT ON public.venture_documents TO anon;
GRANT ALL ON public.venture_documents TO service_role;
ALTER TABLE public.venture_documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Scoped read venture documents" ON public.venture_documents;
CREATE POLICY "Scoped read venture documents"
  ON public.venture_documents FOR SELECT TO anon, authenticated
  USING (
    (auth.uid() IS NOT NULL AND (public.is_venture_member(venture_id, (SELECT auth.uid())) OR public.is_admin((SELECT auth.uid()))))
    OR (
      EXISTS (SELECT 1 FROM public.ventures v WHERE v.id = venture_documents.venture_id AND v.lifecycle_status = 'published')
      AND (
        visibility = 'public'
        OR (visibility = 'investor' AND auth.uid() IS NOT NULL AND public.is_verified_investor_viewer((SELECT auth.uid())))
      )
    )
  );

DROP POLICY IF EXISTS "Authorized editors manage venture documents" ON public.venture_documents;
CREATE POLICY "Authorized editors manage venture documents"
  ON public.venture_documents FOR ALL TO authenticated
  USING (public.can_edit_venture(venture_id, (SELECT auth.uid())))
  WITH CHECK (public.can_edit_venture(venture_id, (SELECT auth.uid())) AND uploaded_by = (SELECT auth.uid()));

-- venture_audit_log RLS (read-only for team members & admins; written by server RPCs)
GRANT SELECT ON public.venture_audit_log TO authenticated;
GRANT ALL ON public.venture_audit_log TO service_role;
ALTER TABLE public.venture_audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Team members and admins read venture audit log" ON public.venture_audit_log;
CREATE POLICY "Team members and admins read venture audit log"
  ON public.venture_audit_log FOR SELECT TO authenticated
  USING (
    public.is_venture_member(venture_id, (SELECT auth.uid()))
    OR public.is_admin((SELECT auth.uid()))
  );

-- ============================================================================
-- 9. Controlled Transactional Lifecycle & Team RPCs
-- ============================================================================
CREATE OR REPLACE FUNCTION public.create_venture_draft(
  _name text,
  _slug text,
  _sector text DEFAULT 'Other',
  _stage text DEFAULT 'Idea',
  _country text DEFAULT NULL,
  _city text DEFAULT NULL,
  _tagline text DEFAULT NULL,
  _description text DEFAULT NULL,
  _business_model text DEFAULT NULL,
  _website_url text DEFAULT NULL,
  _logo_url text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  _uid uuid := auth.uid();
  _venture_id uuid;
BEGIN
  IF _uid IS NULL OR NOT public.is_active_member(_uid) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  INSERT INTO public.ventures (
    owner_id, name, slug, sector, stage, country, city, tagline, description, business_model, website_url, logo_url, lifecycle_status
  )
  VALUES (
    _uid,
    trim(_name),
    lower(trim(_slug)),
    trim(_sector),
    _stage,
    NULLIF(trim(COALESCE(_country, '')), ''),
    NULLIF(trim(COALESCE(_city, '')), ''),
    NULLIF(trim(COALESCE(_tagline, '')), ''),
    NULLIF(trim(COALESCE(_description, '')), ''),
    NULLIF(trim(COALESCE(_business_model, '')), ''),
    NULLIF(trim(COALESCE(_website_url, '')), ''),
    NULLIF(trim(COALESCE(_logo_url, '')), ''),
    'draft'
  )
  RETURNING id INTO _venture_id;

  INSERT INTO public.venture_members (
    venture_id, user_id, role, title, can_edit, can_manage_team, can_submit, status, invited_by
  )
  VALUES (
    _venture_id, _uid, 'owner', 'Founder', true, true, true, 'active', _uid
  );

  INSERT INTO public.venture_audit_log (venture_id, actor_id, action, from_status, to_status, diff)
  VALUES (_venture_id, _uid, 'venture.created', NULL, 'draft', jsonb_build_object('name', trim(_name), 'slug', lower(trim(_slug))));

  RETURN _venture_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_venture_draft(text, text, text, text, text, text, text, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_venture_draft(text, text, text, text, text, text, text, text, text, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.transition_venture_lifecycle(
  _venture_id uuid,
  _to_status text,
  _feedback text DEFAULT NULL
)
RETURNS public.ventures
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  _uid uuid := auth.uid();
  _v public.ventures%ROWTYPE;
  _is_admin boolean;
  _can_submit boolean;
  _is_owner boolean;
  _clean_feedback text := NULLIF(trim(COALESCE(_feedback, '')), '');
  _updated public.ventures%ROWTYPE;
BEGIN
  IF _uid IS NULL OR NOT public.is_active_member(_uid) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT * INTO _v FROM public.ventures WHERE id = _venture_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Venture not found';
  END IF;

  _is_admin := public.is_admin(_uid);
  _can_submit := public.can_submit_venture(_venture_id, _uid);
  _is_owner := public.is_venture_owner(_venture_id, _uid);

  IF _v.lifecycle_status = _to_status THEN
    RAISE EXCEPTION 'Venture is already in status %', _to_status;
  END IF;

  -- Enforce controlled transitions + caller permissions
  IF _to_status = 'submitted' THEN
    IF NOT _can_submit THEN RAISE EXCEPTION 'Only authorized founders can submit a venture for review'; END IF;
    IF _v.lifecycle_status NOT IN ('draft', 'changes_requested') THEN
      RAISE EXCEPTION 'Cannot submit venture from status %', _v.lifecycle_status;
    END IF;
    IF length(trim(COALESCE(_v.description, ''))) < 20 THEN
      RAISE EXCEPTION 'Add a venture description (at least 20 characters) before submitting for review';
    END IF;
  ELSIF _to_status = 'under_review' THEN
    IF NOT _is_admin THEN RAISE EXCEPTION 'Only admins can move a venture under review'; END IF;
    IF _v.lifecycle_status NOT IN ('submitted', 'suspended') THEN
      RAISE EXCEPTION 'Cannot move venture under review from status %', _v.lifecycle_status;
    END IF;
  ELSIF _to_status IN ('approved', 'changes_requested', 'rejected') THEN
    IF NOT _is_admin THEN RAISE EXCEPTION 'Only admins can review ventures'; END IF;
    IF _v.lifecycle_status NOT IN ('submitted', 'under_review') THEN
      RAISE EXCEPTION 'Venture must be submitted or under review before %', _to_status;
    END IF;
    IF _to_status IN ('changes_requested', 'rejected') AND _clean_feedback IS NULL THEN
      RAISE EXCEPTION 'Review feedback is required when requesting changes or rejecting a venture';
    END IF;
  ELSIF _to_status = 'published' THEN
    IF NOT (_can_submit OR _is_admin) THEN RAISE EXCEPTION 'Only authorized founders or admins can publish an approved venture'; END IF;
    IF _v.lifecycle_status <> 'approved' THEN
      RAISE EXCEPTION 'Only approved ventures can be published';
    END IF;
  ELSIF _to_status = 'suspended' THEN
    IF NOT _is_admin THEN RAISE EXCEPTION 'Only admins can suspend a venture'; END IF;
    IF _v.lifecycle_status NOT IN ('approved', 'published') THEN
      RAISE EXCEPTION 'Only approved or published ventures can be suspended';
    END IF;
    IF _clean_feedback IS NULL THEN
      RAISE EXCEPTION 'A reason is required to suspend a venture';
    END IF;
  ELSIF _to_status = 'archived' THEN
    IF NOT (_is_owner OR _is_admin) THEN RAISE EXCEPTION 'Only the venture owner or an admin can archive a venture'; END IF;
    IF _v.lifecycle_status = 'archived' THEN
      RAISE EXCEPTION 'Venture is already archived';
    END IF;
  ELSIF _to_status = 'draft' THEN
    IF NOT _is_owner THEN RAISE EXCEPTION 'Only the venture owner can return a venture to draft'; END IF;
    IF _v.lifecycle_status NOT IN ('changes_requested', 'rejected') THEN
      RAISE EXCEPTION 'Cannot return venture to draft from status %', _v.lifecycle_status;
    END IF;
  ELSE
    RAISE EXCEPTION 'Unsupported lifecycle status: %', _to_status;
  END IF;

  PERFORM set_config('dot.allow_venture_lifecycle_mutation', '1', true);

  UPDATE public.ventures
  SET
    lifecycle_status = _to_status,
    submitted_at = CASE WHEN _to_status = 'submitted' THEN now() ELSE submitted_at END,
    reviewed_by = CASE WHEN _to_status IN ('under_review', 'approved', 'changes_requested', 'rejected', 'suspended') THEN _uid ELSE reviewed_by END,
    reviewed_at = CASE WHEN _to_status IN ('approved', 'changes_requested', 'rejected', 'suspended') THEN now() ELSE reviewed_at END,
    review_feedback = CASE
      WHEN _to_status IN ('approved', 'changes_requested', 'rejected', 'suspended') THEN COALESCE(_clean_feedback, review_feedback)
      ELSE review_feedback
    END,
    published_at = CASE WHEN _to_status = 'published' THEN now() ELSE published_at END,
    archived_at = CASE WHEN _to_status = 'archived' THEN now() ELSE archived_at END,
    updated_at = now()
  WHERE id = _venture_id
  RETURNING * INTO _updated;

  INSERT INTO public.venture_audit_log (venture_id, actor_id, action, from_status, to_status, reason)
  VALUES (_venture_id, _uid, 'venture.lifecycle.' || _to_status, _v.lifecycle_status, _to_status, _clean_feedback);

  RETURN _updated;
END;
$$;

REVOKE ALL ON FUNCTION public.transition_venture_lifecycle(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.transition_venture_lifecycle(uuid, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.upsert_venture_member(
  _venture_id uuid,
  _target_dot_id text,
  _role text,
  _title text DEFAULT NULL,
  _can_edit boolean DEFAULT false,
  _can_manage_team boolean DEFAULT false,
  _can_submit boolean DEFAULT false
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  _uid uuid := auth.uid();
  _target_uid uuid;
  _member_id uuid;
BEGIN
  IF _uid IS NULL OR NOT public.can_manage_venture_team(_venture_id, _uid) THEN
    RAISE EXCEPTION 'Not authorized to manage this venture team';
  END IF;
  IF _role NOT IN ('co_founder', 'team_editor', 'viewer') THEN
    RAISE EXCEPTION 'Invalid team role (owner cannot be reassigned here)';
  END IF;

  SELECT p.id INTO _target_uid
  FROM public.profiles p
  WHERE upper(p.dot_id) = upper(trim(_target_dot_id))
    AND p.suspended = false
  LIMIT 1;

  IF _target_uid IS NULL THEN
    RAISE EXCEPTION 'No active DOT member found with that DOT ID';
  END IF;
  IF public.is_venture_owner(_venture_id, _target_uid) THEN
    RAISE EXCEPTION 'Cannot modify the primary venture owner via team upsert';
  END IF;

  INSERT INTO public.venture_members (
    venture_id, user_id, role, title, can_edit, can_manage_team, can_submit, status, invited_by
  )
  VALUES (
    _venture_id,
    _target_uid,
    _role,
    NULLIF(trim(COALESCE(_title, '')), ''),
    CASE WHEN _role = 'viewer' THEN false ELSE _can_edit END,
    CASE WHEN _role = 'co_founder' THEN _can_manage_team ELSE false END,
    CASE WHEN _role = 'viewer' THEN false ELSE _can_submit END,
    'active',
    _uid
  )
  ON CONFLICT (venture_id, user_id) DO UPDATE SET
    role = EXCLUDED.role,
    title = EXCLUDED.title,
    can_edit = EXCLUDED.can_edit,
    can_manage_team = EXCLUDED.can_manage_team,
    can_submit = EXCLUDED.can_submit,
    status = 'active',
    updated_at = now()
  RETURNING id INTO _member_id;

  INSERT INTO public.venture_audit_log (venture_id, actor_id, action, diff)
  VALUES (_venture_id, _uid, 'venture.member.upserted', jsonb_build_object('target_user_id', _target_uid, 'role', _role));

  RETURN _member_id;
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_venture_member(uuid, text, text, text, boolean, boolean, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_venture_member(uuid, text, text, text, boolean, boolean, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.remove_venture_member(_venture_id uuid, _target_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  _uid uuid := auth.uid();
BEGIN
  IF _uid IS NULL OR NOT (public.can_manage_venture_team(_venture_id, _uid) OR _uid = _target_user_id) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF public.is_venture_owner(_venture_id, _target_user_id) THEN
    RAISE EXCEPTION 'Primary venture owner cannot be removed';
  END IF;

  UPDATE public.venture_members
  SET status = 'revoked', can_edit = false, can_manage_team = false, can_submit = false, updated_at = now()
  WHERE venture_id = _venture_id AND user_id = _target_user_id AND status <> 'revoked';

  INSERT INTO public.venture_audit_log (venture_id, actor_id, action, diff)
  VALUES (_venture_id, _uid, 'venture.member.revoked', jsonb_build_object('target_user_id', _target_user_id));
END;
$$;

REVOKE ALL ON FUNCTION public.remove_venture_member(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.remove_venture_member(uuid, uuid) TO authenticated;

-- ============================================================================
-- 10. Atomic Spotlight Campaign Submission (Fixes Phase 0 SEC-03 non-atomic debit)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.create_spotlight_campaign_atomic(
  _venture_name text,
  _pitch text,
  _package_type text,
  _cost_dot numeric,
  _target_impressions integer
)
RETURNS public.spotlight_campaigns
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  _uid uuid := auth.uid();
  _charged boolean;
  _campaign public.spotlight_campaigns%ROWTYPE;
BEGIN
  IF _uid IS NULL OR NOT public.is_active_member(_uid) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF _package_type NOT IN ('Starter', 'Growth', 'Premium') THEN
    RAISE EXCEPTION 'Invalid Spotlight package';
  END IF;
  IF _cost_dot <= 0 OR _target_impressions <= 0 THEN
    RAISE EXCEPTION 'Invalid campaign configuration';
  END IF;

  -- Both debit and insert run inside this single transaction; any failure rolls back the debit.
  SELECT public.charge_spotlight_fee(_uid, _cost_dot, _package_type) INTO _charged;
  IF NOT COALESCE(_charged, false) THEN
    RAISE EXCEPTION 'INSUFFICIENT_FUNDS';
  END IF;

  INSERT INTO public.spotlight_campaigns (
    user_id, venture_name, pitch, package_type, cost_dot, target_impressions, status
  )
  VALUES (
    _uid, trim(_venture_name), trim(_pitch), _package_type, _cost_dot, _target_impressions, 'pending'
  )
  RETURNING * INTO _campaign;

  RETURN _campaign;
END;
$$;

REVOKE ALL ON FUNCTION public.create_spotlight_campaign_atomic(text, text, text, numeric, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_spotlight_campaign_atomic(text, text, text, numeric, integer) TO authenticated;
