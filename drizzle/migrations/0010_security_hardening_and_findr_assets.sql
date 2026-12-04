-- 0010_security_hardening_and_findr_assets.sql
-- Additive, reversible migration:
-- 1. Remediates P0 SQL/RLS vulnerabilities (SEC-C1..SEC-C9, SEC-H3..SEC-H8, DB-SEC-01..07)
-- 2. Adds Venture Milestones, Dual-Category FINDR Asset Listings & Dossiers,
--    Unified Watchlists, Structured Enquiries, and In-App Notifications.
-- NOTE: Do not apply to production without staging verification and explicit approval.

BEGIN;

-- ============================================================================
-- PART 1: P0 CRITICAL SQL & RLS HARDENING
-- ============================================================================

-- 1A. SEC-C2: Remove 'moderator' from is_admin() and drop direct client user_roles writes
CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.profiles p ON p.id = ur.user_id
    WHERE ur.user_id = _user_id
      AND ur.role IN ('admin'::public.app_role, 'super_admin'::public.app_role)
      AND COALESCE(p.suspended, false) = false
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "Admins manage roles" ON public.user_roles;
DROP POLICY IF EXISTS "Users self-assign non-admin role" ON public.user_roles;
DROP POLICY IF EXISTS "Admins manage basic roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins update basic roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins delete basic roles" ON public.user_roles;
DROP POLICY IF EXISTS "Users self-assign basic role" ON public.user_roles;
CREATE POLICY "Users self-assign basic role"
  ON public.user_roles
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND role IN (
      'founder'::public.app_role,
      'community_leader'::public.app_role,
      'builder'::public.app_role,
      'vendor'::public.app_role
    )
  );

REVOKE ALL ON public.user_roles FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

-- 1B. SEC-C1: Enforce positive fee & active wallet in charge_revaluation_fee
CREATE OR REPLACE FUNCTION public.charge_revaluation_fee(_user_id uuid, _fee numeric)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  _current_balance numeric;
  _suspended boolean;
BEGIN
  IF _fee IS NULL OR _fee <= 0 THEN
    RAISE EXCEPTION 'Revaluation fee must be strictly positive';
  END IF;

  SELECT COALESCE(suspended, false) INTO _suspended
  FROM public.profiles
  WHERE id = _user_id;

  IF _suspended THEN
    RAISE EXCEPTION 'Account is suspended';
  END IF;

  PERFORM public.assert_wallet_active(_user_id);

  SELECT balance INTO _current_balance
  FROM public.wallets
  WHERE user_id = _user_id
  FOR UPDATE;

  IF _current_balance IS NULL OR _current_balance < _fee THEN
    RETURN false;
  END IF;

  UPDATE public.wallets
  SET balance = balance - _fee, updated_at = now()
  WHERE user_id = _user_id;

  INSERT INTO public.transactions (user_id, type, amount, description)
  VALUES (_user_id, 'Spend', -_fee, 'AVA Reassessment Fee');

  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.charge_revaluation_fee(uuid, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.charge_revaluation_fee(uuid, numeric) TO service_role;

-- 1C. SEC-C9: Prevent users from deleting assessments to bypass free-attempt caps,
--     and block direct client mutations to computed AVA score columns on founder_profiles.
DROP POLICY IF EXISTS "Users delete own assessments" ON public.assessments;
DROP POLICY IF EXISTS "Users manage own assessments" ON public.assessments;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.assessments FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.assessments TO authenticated;
GRANT ALL ON public.assessments TO service_role;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.founder_profiles FROM PUBLIC, anon;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON public.founder_profiles FROM authenticated;
GRANT ALL ON public.founder_profiles TO service_role;

CREATE OR REPLACE FUNCTION public.protect_founder_ava_scores()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF current_user = 'service_role'
     OR (
       current_user IN ('postgres', 'supabase_admin')
       AND COALESCE(current_setting('request.jwt.claim.role', true), 'service_role') NOT IN ('anon', 'authenticated')
     ) THEN
    RETURN NEW;
  END IF;
  IF (
    NEW.vantage_point IS DISTINCT FROM OLD.vantage_point OR
    NEW.fundability IS DISTINCT FROM OLD.fundability OR
    NEW.investment_readiness IS DISTINCT FROM OLD.investment_readiness OR
    NEW.current_valuation IS DISTINCT FROM OLD.current_valuation OR
    NEW.potential_valuation IS DISTINCT FROM OLD.potential_valuation OR
    NEW.unicorn_potential IS DISTINCT FROM OLD.unicorn_potential OR
    NEW.founder_archetype IS DISTINCT FROM OLD.founder_archetype
  ) THEN
    RAISE EXCEPTION 'AVA score columns are system-managed';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.protect_founder_ava_scores() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_protect_founder_ava_scores ON public.founder_profiles;
CREATE TRIGGER trg_protect_founder_ava_scores
  BEFORE UPDATE ON public.founder_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_founder_ava_scores();

-- 1D. SEC-H3: Extend protect_profile_admin_flags to guard force_password_change & active_role
CREATE OR REPLACE FUNCTION public.protect_profile_admin_flags()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF current_user = 'service_role'
     OR (
       current_user IN ('postgres', 'supabase_admin')
       AND COALESCE(current_setting('request.jwt.claim.role', true), 'service_role') NOT IN ('anon', 'authenticated')
     )
     OR public.is_admin(auth.uid()) THEN
    RETURN NEW;
  END IF;

  IF NEW.verified IS DISTINCT FROM OLD.verified
     OR NEW.suspended IS DISTINCT FROM OLD.suspended
     OR NEW.force_password_change IS DISTINCT FROM OLD.force_password_change THEN
    RAISE EXCEPTION 'Protected account security flags cannot be modified directly';
  END IF;

  IF NEW.active_role IS DISTINCT FROM OLD.active_role AND NEW.active_role IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid() AND ur.role::text = NEW.active_role
    ) THEN
      RAISE EXCEPTION 'Cannot switch to an unassigned workspace role';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.protect_profile_admin_flags() FROM PUBLIC, anon, authenticated;

-- 1E. SEC-C5 / DB-SEC-01: Revoke direct spotlight INSERT/UPDATE, eliminate insecure/ambiguous
--     RPC overloads, lock down charge_spotlight_fee, and enforce server-authoritative pricing.
DROP POLICY IF EXISTS "Users insert own pending spotlight campaigns" ON public.spotlight_campaigns;
DROP POLICY IF EXISTS "Users insert own spotlight campaigns" ON public.spotlight_campaigns;

REVOKE ALL ON public.spotlight_campaigns FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.spotlight_campaigns TO authenticated;
GRANT ALL ON public.spotlight_campaigns TO service_role;

DO $$
BEGIN
  IF to_regprocedure('public.charge_spotlight_fee(uuid,numeric,text)') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.charge_spotlight_fee(uuid, numeric, text) FROM PUBLIC, anon, authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.charge_spotlight_fee(uuid, numeric, text) TO service_role';
  END IF;
END $$;

-- Drop all prior/insecure overloads so only ONE canonical server-authoritative signature exists.
DROP FUNCTION IF EXISTS public.create_spotlight_campaign_atomic(text, text, text, numeric, integer);
DROP FUNCTION IF EXISTS public.create_spotlight_campaign_atomic(text, text, numeric, integer, jsonb);
DROP FUNCTION IF EXISTS public.create_spotlight_campaign_atomic(text, text, text);

CREATE OR REPLACE FUNCTION public.create_spotlight_campaign_atomic(
  _venture_name text,
  _pitch text,
  _package_type text
)
RETURNS public.spotlight_campaigns
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  _uid uuid := auth.uid();
  _clean_venture_name text := trim(coalesce(_venture_name, ''));
  _clean_pitch text := trim(coalesce(_pitch, ''));
  _canonical_cost numeric;
  _canonical_impressions integer;
  _balance numeric;
  _campaign public.spotlight_campaigns%ROWTYPE;
BEGIN
  IF _uid IS NULL OR NOT public.is_active_member(_uid) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF char_length(_clean_venture_name) < 1 OR char_length(_clean_venture_name) > 200 THEN
    RAISE EXCEPTION 'Invalid venture name';
  END IF;

  IF char_length(_clean_pitch) < 1 OR char_length(_clean_pitch) > 2000 THEN
    RAISE EXCEPTION 'Invalid campaign pitch';
  END IF;

  PERFORM public.assert_wallet_active(_uid);

  -- Canonical server-side pricing & reach targets (matches SPOTLIGHT_PACKAGES UI/server contract)
  IF _package_type = 'Starter' THEN
    _canonical_cost := 20000;
    _canonical_impressions := 10000;
  ELSIF _package_type = 'Growth' THEN
    _canonical_cost := 50000;
    _canonical_impressions := 30000;
  ELSIF _package_type = 'Premium' THEN
    _canonical_cost := 200000;
    _canonical_impressions := 150000;
  ELSE
    RAISE EXCEPTION 'Invalid Spotlight package type';
  END IF;

  SELECT balance INTO _balance
  FROM public.wallets
  WHERE user_id = _uid
  FOR UPDATE;

  IF _balance IS NULL OR _balance < _canonical_cost THEN
    RAISE EXCEPTION 'INSUFFICIENT_FUNDS';
  END IF;

  UPDATE public.wallets
  SET balance = balance - _canonical_cost, updated_at = now()
  WHERE user_id = _uid;

  INSERT INTO public.transactions (user_id, type, amount, description)
  VALUES (
    _uid,
    'Spend',
    -_canonical_cost,
    'DOT Spotlight (' || _package_type || '): ' || left(_clean_venture_name, 80)
  );

  INSERT INTO public.spotlight_campaigns (
    user_id,
    venture_name,
    pitch,
    package_type,
    cost_dot,
    target_impressions,
    status
  )
  VALUES (
    _uid,
    _clean_venture_name,
    _clean_pitch,
    _package_type,
    _canonical_cost,
    _canonical_impressions,
    'pending'
  )
  RETURNING * INTO _campaign;

  RETURN _campaign;
END;
$$;
REVOKE ALL ON FUNCTION public.create_spotlight_campaign_atomic(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_spotlight_campaign_atomic(text, text, text) TO authenticated, service_role;

-- 1F. DB-SEC-02: Revoke all direct anon privileges on public.ventures (public discovery goes via redacted server fn)
--     while preserving authenticated active-member reads of published ventures (required by milestone/FINDR RLS joins).
DO $$
BEGIN
  IF to_regclass('public.ventures') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS "Public read published ventures" ON public.ventures';
    EXECUTE 'DROP POLICY IF EXISTS "Authenticated read published ventures" ON public.ventures';
    EXECUTE 'CREATE POLICY "Authenticated read published ventures" ON public.ventures FOR SELECT TO authenticated USING (lifecycle_status = ''published'' AND public.is_active_member(auth.uid()))';
    EXECUTE 'REVOKE ALL ON public.ventures FROM PUBLIC, anon';
    EXECUTE 'REVOKE INSERT, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.ventures FROM authenticated';
    EXECUTE 'GRANT SELECT, UPDATE ON public.ventures TO authenticated';
    EXECUTE 'GRANT ALL ON public.ventures TO service_role';
  END IF;
END $$;

-- 1G. SEC-H8: Prevent post-delivery refund abuse in cancel_service_order
CREATE OR REPLACE FUNCTION public.cancel_service_order(_order_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  _uid uuid := auth.uid();
  _order public.service_orders%ROWTYPE;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT * INTO _order FROM public.service_orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF _order.client_id <> _uid AND _order.builder_id <> _uid AND NOT public.is_admin(_uid) THEN
    RAISE EXCEPTION 'Not authorized to cancel this order';
  END IF;

  -- Clients may only cancel prior to delivery; after delivery disputes require admin review
  IF _order.status = 'delivered' AND _order.client_id = _uid AND NOT public.is_admin(_uid) THEN
    RAISE EXCEPTION 'Delivered orders cannot be cancelled directly; please open a review with DOT support';
  END IF;

  IF _order.status NOT IN ('pending', 'in_progress', 'delivered') THEN
    RAISE EXCEPTION 'Order cannot be cancelled in its current status';
  END IF;

  UPDATE public.service_orders
  SET status = 'cancelled', updated_at = now()
  WHERE id = _order_id;

  UPDATE public.wallets
  SET balance = balance + _order.amount_dot, updated_at = now()
  WHERE user_id = _order.client_id;

  INSERT INTO public.transactions (user_id, type, amount, description)
  VALUES (_order.client_id, 'Refund', _order.amount_dot, 'Service order refund');
END;
$$;
REVOKE ALL ON FUNCTION public.cancel_service_order(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_service_order(uuid) TO authenticated, service_role;

-- ============================================================================
-- PART 2: VENTURE MILESTONES, FINDR ASSET LISTINGS, WATCHLISTS, ENQUIRIES, NOTIFICATIONS
-- ============================================================================

-- 2A. Venture Milestones (Part 4 Build Workspace)
CREATE TABLE IF NOT EXISTS public.venture_milestones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venture_id uuid NOT NULL REFERENCES public.ventures(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 160),
  category text NOT NULL DEFAULT 'product' CHECK (
    category IN ('product', 'traction', 'revenue', 'legal', 'hiring', 'fundraising', 'other')
  ),
  status text NOT NULL DEFAULT 'planned' CHECK (
    status IN ('planned', 'in_progress', 'completed', 'blocked')
  ),
  target_date date,
  completed_at timestamptz,
  evidence_url text CHECK (evidence_url IS NULL OR evidence_url ~ '^https://'),
  evidence_note text,
  visibility text NOT NULL DEFAULT 'investor' CHECK (visibility IN ('private', 'investor', 'public')),
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_venture_milestones_venture
  ON public.venture_milestones (venture_id, status, target_date);

REVOKE ALL ON public.venture_milestones FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.venture_milestones TO authenticated;
GRANT ALL ON public.venture_milestones TO service_role;

ALTER TABLE public.venture_milestones ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Venture members view milestones" ON public.venture_milestones;
CREATE POLICY "Venture members view milestones"
  ON public.venture_milestones
  FOR SELECT
  TO authenticated
  USING (
    public.is_venture_member(venture_id, auth.uid())
    OR public.is_admin(auth.uid())
    OR (
      visibility = 'public'
      AND EXISTS (SELECT 1 FROM public.ventures v WHERE v.id = venture_id AND v.lifecycle_status = 'published')
    )
    OR (
      visibility = 'investor'
      AND public.is_verified_investor_viewer(auth.uid())
      AND EXISTS (SELECT 1 FROM public.ventures v WHERE v.id = venture_id AND v.lifecycle_status = 'published')
    )
  );

DROP POLICY IF EXISTS "Venture editors manage milestones" ON public.venture_milestones;
DROP POLICY IF EXISTS "Venture editors insert milestones" ON public.venture_milestones;
DROP POLICY IF EXISTS "Venture editors update milestones" ON public.venture_milestones;
DROP POLICY IF EXISTS "Venture editors delete milestones" ON public.venture_milestones;
CREATE POLICY "Venture editors insert milestones"
  ON public.venture_milestones
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (public.can_edit_venture(venture_id, auth.uid()) AND created_by = auth.uid())
    OR public.is_admin(auth.uid())
  );
CREATE POLICY "Venture editors update milestones"
  ON public.venture_milestones
  FOR UPDATE
  TO authenticated
  USING (public.can_edit_venture(venture_id, auth.uid()) OR public.is_admin(auth.uid()))
  WITH CHECK (
    (public.can_edit_venture(venture_id, auth.uid()) AND created_by = auth.uid())
    OR public.is_admin(auth.uid())
  );
CREATE POLICY "Venture editors delete milestones"
  ON public.venture_milestones
  FOR DELETE
  TO authenticated
  USING (public.can_edit_venture(venture_id, auth.uid()) OR public.is_admin(auth.uid()));

-- 2B. FINDR Dual-Category Asset Listings & Category-Specific Dossiers (Parts 6 & 7)
CREATE TABLE IF NOT EXISTS public.findr_asset_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,98}[a-z0-9]$'),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 160),
  asset_category text NOT NULL CHECK (
    asset_category IN (
      'real_estate',
      'intellectual_property',
      'equipment',
      'infrastructure',
      'licence',
      'tokenized_asset',
      'other'
    )
  ),
  listing_intent text NOT NULL DEFAULT 'investment' CHECK (
    listing_intent IN ('investment', 'sale', 'partnership', 'licensing', 'discovery')
  ),
  summary text NOT NULL DEFAULT '',
  location_country text,
  location_city text,
  valuation_basis text,
  asking_amount_usd numeric(18, 2) CHECK (asking_amount_usd IS NULL OR asking_amount_usd >= 0),
  cover_image_url text CHECK (cover_image_url IS NULL OR cover_image_url ~ '^https://'),
  -- Category-specific structured dossier data (Real Estate title/survey, IP registration/rights, etc.)
  dossier_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  lifecycle_status text NOT NULL DEFAULT 'draft' CHECK (
    lifecycle_status IN ('draft', 'submitted', 'under_review', 'changes_requested', 'approved', 'published', 'archived')
  ),
  verification_status text NOT NULL DEFAULT 'unverified' CHECK (
    verification_status IN ('unverified', 'dossier_submitted', 'dot_reviewed', 'aurion_verified')
  ),
  visibility_tier text NOT NULL DEFAULT 'public' CHECK (visibility_tier IN ('private', 'investor', 'public')),
  -- Canonical AURION system-of-record references (nullable until AURION synced)
  aurion_asset_id text,
  aurion_offering_id text,
  aurion_dossier_hash text,
  review_feedback text,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_findr_asset_listings_discovery
  ON public.findr_asset_listings (lifecycle_status, asset_category, published_at DESC);

CREATE OR REPLACE FUNCTION public.protect_findr_asset_governance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF current_user = 'service_role'
     OR (
       current_user IN ('postgres', 'supabase_admin')
       AND COALESCE(current_setting('request.jwt.claim.role', true), 'service_role') NOT IN ('anon', 'authenticated')
     )
     OR public.is_admin(auth.uid()) THEN
    NEW.updated_at := now();
    RETURN NEW;
  END IF;

  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
    RAISE EXCEPTION 'Asset listing owner_id cannot be reassigned directly' USING ERRCODE = '42501';
  END IF;

  IF NEW.lifecycle_status IS DISTINCT FROM OLD.lifecycle_status
     AND NEW.lifecycle_status NOT IN ('draft', 'submitted', 'archived') THEN
    RAISE EXCEPTION 'Only admins may approve, publish, or set review status on asset listings' USING ERRCODE = '42501';
  END IF;

  IF NEW.verification_status IS DISTINCT FROM OLD.verification_status
     AND NEW.verification_status NOT IN ('unverified', 'dossier_submitted') THEN
    RAISE EXCEPTION 'Verification badges can only be set by admins or server verification' USING ERRCODE = '42501';
  END IF;

  IF NEW.aurion_asset_id IS DISTINCT FROM OLD.aurion_asset_id
     OR NEW.aurion_offering_id IS DISTINCT FROM OLD.aurion_offering_id
     OR NEW.aurion_dossier_hash IS DISTINCT FROM OLD.aurion_dossier_hash
     OR NEW.review_feedback IS DISTINCT FROM OLD.review_feedback
     OR NEW.published_at IS DISTINCT FROM OLD.published_at THEN
    RAISE EXCEPTION 'Governance and AURION sync fields are system-managed' USING ERRCODE = '42501';
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.protect_findr_asset_governance() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_protect_findr_asset_governance ON public.findr_asset_listings;
CREATE TRIGGER trg_protect_findr_asset_governance
  BEFORE UPDATE ON public.findr_asset_listings
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_findr_asset_governance();

REVOKE ALL ON public.findr_asset_listings FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.findr_asset_listings TO authenticated;
GRANT ALL ON public.findr_asset_listings TO service_role;

ALTER TABLE public.findr_asset_listings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Asset owners and admins manage own listings" ON public.findr_asset_listings;
DROP POLICY IF EXISTS "Asset owners and admins select own listings" ON public.findr_asset_listings;
DROP POLICY IF EXISTS "Asset owners insert draft listings" ON public.findr_asset_listings;
DROP POLICY IF EXISTS "Asset owners and admins update listings" ON public.findr_asset_listings;
DROP POLICY IF EXISTS "Asset owners delete draft listings and admins delete any" ON public.findr_asset_listings;

CREATE POLICY "Asset owners and admins select own listings"
  ON public.findr_asset_listings
  FOR SELECT
  TO authenticated
  USING (owner_id = auth.uid() OR public.is_admin(auth.uid()));

CREATE POLICY "Asset owners insert draft listings"
  ON public.findr_asset_listings
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin(auth.uid())
    OR (
      owner_id = auth.uid()
      AND lifecycle_status IN ('draft', 'submitted')
      AND verification_status IN ('unverified', 'dossier_submitted')
      AND aurion_asset_id IS NULL
      AND aurion_offering_id IS NULL
      AND aurion_dossier_hash IS NULL
      AND review_feedback IS NULL
      AND published_at IS NULL
    )
  );

CREATE POLICY "Asset owners and admins update listings"
  ON public.findr_asset_listings
  FOR UPDATE
  TO authenticated
  USING (owner_id = auth.uid() OR public.is_admin(auth.uid()))
  WITH CHECK (owner_id = auth.uid() OR public.is_admin(auth.uid()));

CREATE POLICY "Asset owners delete draft listings and admins delete any"
  ON public.findr_asset_listings
  FOR DELETE
  TO authenticated
  USING (
    public.is_admin(auth.uid())
    OR (owner_id = auth.uid() AND lifecycle_status IN ('draft', 'changes_requested', 'archived'))
  );

DROP POLICY IF EXISTS "Published assets readable by authorized members" ON public.findr_asset_listings;
CREATE POLICY "Published assets readable by authorized members"
  ON public.findr_asset_listings
  FOR SELECT
  TO authenticated
  USING (
    lifecycle_status = 'published'
    AND (
      visibility_tier = 'public'
      OR (visibility_tier = 'investor' AND public.is_verified_investor_viewer(auth.uid()))
    )
  );

-- 2C. FINDR Unified Watchlist (Ventures + Assets)
CREATE TABLE IF NOT EXISTS public.findr_watchlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  listing_type text NOT NULL CHECK (listing_type IN ('venture', 'asset')),
  listing_id uuid NOT NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, listing_type, listing_id)
);

CREATE INDEX IF NOT EXISTS idx_findr_watchlist_user
  ON public.findr_watchlist (user_id, created_at DESC);

REVOKE ALL ON public.findr_watchlist FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.findr_watchlist TO authenticated;
GRANT ALL ON public.findr_watchlist TO service_role;

ALTER TABLE public.findr_watchlist ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own watchlist" ON public.findr_watchlist;
CREATE POLICY "Users manage own watchlist"
  ON public.findr_watchlist
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 2D. FINDR Structured Enquiries (Replaces write-only meeting_requests)
CREATE TABLE IF NOT EXISTS public.findr_enquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  listing_type text NOT NULL CHECK (listing_type IN ('venture', 'asset')),
  listing_id uuid NOT NULL,
  listing_title text NOT NULL,
  enquiry_type text NOT NULL DEFAULT 'general' CHECK (
    enquiry_type IN ('investment', 'partnership', 'dossier_access', 'capital_partner', 'general')
  ),
  message text NOT NULL CHECK (char_length(trim(message)) BETWEEN 10 AND 2000),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'responded', 'archived')),
  response_note text,
  responded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_findr_enquiries_participants
  ON public.findr_enquiries (recipient_id, sender_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.protect_findr_enquiry_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF current_user = 'service_role'
     OR (
       current_user IN ('postgres', 'supabase_admin')
       AND COALESCE(current_setting('request.jwt.claim.role', true), 'service_role') NOT IN ('anon', 'authenticated')
     )
     OR public.is_admin(auth.uid()) THEN
    NEW.updated_at := now();
    RETURN NEW;
  END IF;

  IF NEW.sender_id IS DISTINCT FROM OLD.sender_id
     OR NEW.recipient_id IS DISTINCT FROM OLD.recipient_id
     OR NEW.listing_type IS DISTINCT FROM OLD.listing_type
     OR NEW.listing_id IS DISTINCT FROM OLD.listing_id
     OR NEW.listing_title IS DISTINCT FROM OLD.listing_title
     OR NEW.enquiry_type IS DISTINCT FROM OLD.enquiry_type
     OR NEW.message IS DISTINCT FROM OLD.message
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Enquiry envelope fields are immutable after submission' USING ERRCODE = '42501';
  END IF;

  IF auth.uid() = OLD.sender_id AND auth.uid() <> OLD.recipient_id THEN
    IF NEW.response_note IS DISTINCT FROM OLD.response_note
       OR NEW.responded_at IS DISTINCT FROM OLD.responded_at
       OR (NEW.status IS DISTINCT FROM OLD.status AND NEW.status <> 'archived') THEN
      RAISE EXCEPTION 'Senders may only archive enquiries; only recipients may respond' USING ERRCODE = '42501';
    END IF;
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.protect_findr_enquiry_fields() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_protect_findr_enquiry_fields ON public.findr_enquiries;
CREATE TRIGGER trg_protect_findr_enquiry_fields
  BEFORE UPDATE ON public.findr_enquiries
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_findr_enquiry_fields();

REVOKE ALL ON public.findr_enquiries FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.findr_enquiries TO authenticated;
GRANT ALL ON public.findr_enquiries TO service_role;

ALTER TABLE public.findr_enquiries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Participants read own enquiries" ON public.findr_enquiries;
CREATE POLICY "Participants read own enquiries"
  ON public.findr_enquiries
  FOR SELECT
  TO authenticated
  USING (auth.uid() = sender_id OR auth.uid() = recipient_id OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Users send enquiries" ON public.findr_enquiries;
CREATE POLICY "Users send enquiries"
  ON public.findr_enquiries
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = sender_id
    AND sender_id <> recipient_id
    AND status = 'open'
    AND response_note IS NULL
    AND responded_at IS NULL
  );

DROP POLICY IF EXISTS "Recipients respond to enquiries" ON public.findr_enquiries;
CREATE POLICY "Recipients respond to enquiries"
  ON public.findr_enquiries
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = recipient_id OR auth.uid() = sender_id OR public.is_admin(auth.uid()))
  WITH CHECK (auth.uid() = recipient_id OR auth.uid() = sender_id OR public.is_admin(auth.uid()));

-- 2E. In-App Notifications (Part 3 Dashboard + AppShell Bell)
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category text NOT NULL DEFAULT 'system' CHECK (
    category IN ('venture', 'wallet', 'findr', 'learning', 'community', 'security', 'system')
  ),
  title text NOT NULL,
  body text NOT NULL,
  action_url text,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON public.notifications (user_id, read_at, created_at DESC);

-- Strictly least-privilege: authenticated users may only read own notifications and update read_at.
REVOKE ALL ON public.notifications FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE (read_at) ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own notifications" ON public.notifications;
CREATE POLICY "Users view own notifications"
  ON public.notifications
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users mark own notifications read" ON public.notifications;
CREATE POLICY "Users mark own notifications read"
  ON public.notifications
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

COMMIT;
