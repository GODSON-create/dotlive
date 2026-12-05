-- =============================================================================
-- Migration 0015: Platform Security, Financial Hold Integrity & Storage Hardening
-- =============================================================================
-- Forward-only corrective migration (never modifies already-applied production
-- migrations). Addresses verified audit defects:
--   1. Safe self-service completion of mandatory temporary password updates
--      (`complete_forced_password_change`) compatible with `protect_profile_admin_flags`.
--   2. Venture child-table RLS hardening (`venture_metrics`, `venture_documents`,
--      `venture_milestones`): revokes `anon`, enforces parent `visibility_config`,
--      and blocks child mutations while parent venture is lifecycle-locked.
--   3. Wallet & financial integrity: recipient SELECT on `transfer_requests`,
--      suspension check in `is_finance_admin`, pending-transfer hold enforcement
--      across spend RPCs (`spend_dot`, `charge_revaluation_fee`,
--      `create_spotlight_campaign_atomic`, `create_service_order`), active-member
--      guards, and least-privilege EXECUTE revokes on admin/legacy RPCs.
--   4. Atomic event registration paywall (`register_for_event_atomic`) preventing
--      free PostgREST bypass of paid sessions and enforcing capacity.
--   5. DOT Store paywall protection (`get_store_catalog` + atomic
--      `purchase_store_item` + tightened `store_items` SELECT RLS) preventing
--      pre-purchase leakage of `file_url` and `download_instructions`.
--   6. Shared venture document Storage RLS for `venture-documents/ventures/<id>/...`.
-- =============================================================================

-- =============================================================================
-- 1. MANDATORY TEMPORARY PASSWORD COMPLETION RPC
-- =============================================================================

CREATE OR REPLACE FUNCTION public.protect_profile_admin_flags()
RETURNS trigger
LANGUAGE plpgsql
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

  -- Permit clearing `force_password_change` (true -> false) exclusively via
  -- the SECURITY DEFINER `complete_forced_password_change()` RPC when no other
  -- protected security flags change.
  IF current_user IN ('postgres', 'supabase_admin')
     AND current_setting('dot.allow_force_password_clear', true) = 'on'
     AND NEW.id = auth.uid()
     AND OLD.force_password_change = true
     AND NEW.force_password_change = false
     AND NEW.verified IS NOT DISTINCT FROM OLD.verified
     AND NEW.suspended IS NOT DISTINCT FROM OLD.suspended THEN
    RETURN NEW;
  END IF;

  IF NEW.verified IS DISTINCT FROM OLD.verified
     OR NEW.suspended IS DISTINCT FROM OLD.suspended
     OR NEW.force_password_change IS DISTINCT FROM OLD.force_password_change THEN
    RAISE EXCEPTION 'Protected account security flags cannot be modified directly'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.active_role IS DISTINCT FROM OLD.active_role AND NEW.active_role IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid() AND ur.role::text = NEW.active_role
    ) THEN
      RAISE EXCEPTION 'Cannot switch to an unassigned workspace role'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_protect_admin_flags ON public.profiles;
CREATE TRIGGER profiles_protect_admin_flags
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_admin_flags();

CREATE OR REPLACE FUNCTION public.complete_forced_password_change()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  _uid uuid := auth.uid();
  _updated integer;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
  END IF;

  IF NOT public.is_active_member(_uid) THEN
    RAISE EXCEPTION 'Account is suspended' USING ERRCODE = '42501';
  END IF;

  PERFORM set_config('dot.allow_force_password_clear', 'on', true);

  UPDATE public.profiles
  SET force_password_change = false,
      updated_at = now()
  WHERE id = _uid
    AND force_password_change = true;

  GET DIAGNOSTICS _updated = ROW_COUNT;
  RETURN _updated > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.complete_forced_password_change() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_forced_password_change() TO authenticated, service_role;

-- =============================================================================
-- 2. VENTURE CHILD-TABLE RLS, VISIBILITY CONFIG & LIFECYCLE LOCKS
-- =============================================================================

CREATE OR REPLACE FUNCTION public.is_venture_editable(_venture_id uuid)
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
      AND v.lifecycle_status IN ('draft', 'changes_requested')
  );
$$;

REVOKE ALL ON FUNCTION public.is_venture_editable(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_venture_editable(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.can_view_venture_section(
  _venture_id uuid,
  _section text,
  _item_visibility text,
  _viewer_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  _v_status text;
  _v_config jsonb;
  _section_vis text;
  _effective_vis text;
BEGIN
  IF _viewer_id IS NULL THEN
    RETURN false;
  END IF;

  IF public.is_venture_member(_venture_id, _viewer_id) OR public.is_admin(_viewer_id) THEN
    RETURN true;
  END IF;

  IF NOT public.is_active_member(_viewer_id) THEN
    RETURN false;
  END IF;

  SELECT v.lifecycle_status, COALESCE(v.visibility_config, '{}'::jsonb)
  INTO _v_status, _v_config
  FROM public.ventures v
  WHERE v.id = _venture_id;

  IF _v_status IS DISTINCT FROM 'published' THEN
    RETURN false;
  END IF;

  _section_vis := COALESCE(_v_config ->> _section, 'investor');

  -- Effective visibility is the stricter of section-level and item-level tier
  IF _section_vis = 'private' OR _item_visibility = 'private' THEN
    _effective_vis := 'private';
  ELSIF _section_vis = 'investor' OR _item_visibility = 'investor' THEN
    _effective_vis := 'investor';
  ELSIF _section_vis = 'public' AND _item_visibility = 'public' THEN
    _effective_vis := 'public';
  ELSE
    _effective_vis := 'private';
  END IF;

  IF _effective_vis = 'public' THEN
    RETURN true;
  ELSIF _effective_vis = 'investor' THEN
    RETURN public.is_verified_investor_viewer(_viewer_id);
  END IF;

  RETURN false;
END;
$$;

REVOKE ALL ON FUNCTION public.can_view_venture_section(uuid, text, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_view_venture_section(uuid, text, text, uuid) TO authenticated, service_role;

-- 2A. public.venture_metrics
REVOKE ALL ON public.venture_metrics FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.venture_metrics TO authenticated;
GRANT ALL ON public.venture_metrics TO service_role;

DROP POLICY IF EXISTS "Scoped read venture metrics" ON public.venture_metrics;
CREATE POLICY "Scoped read venture metrics"
  ON public.venture_metrics
  FOR SELECT
  TO authenticated
  USING (public.can_view_venture_section(venture_id, 'traction', visibility, (SELECT auth.uid())));

DROP POLICY IF EXISTS "Authorized editors manage venture metrics" ON public.venture_metrics;
CREATE POLICY "Authorized editors manage venture metrics"
  ON public.venture_metrics
  FOR ALL
  TO authenticated
  USING (
    public.is_admin((SELECT auth.uid()))
    OR (
      public.can_edit_venture(venture_id, (SELECT auth.uid()))
      AND public.is_venture_editable(venture_id)
    )
  )
  WITH CHECK (
    public.is_admin((SELECT auth.uid()))
    OR (
      public.can_edit_venture(venture_id, (SELECT auth.uid()))
      AND public.is_venture_editable(venture_id)
    )
  );

-- 2B. public.venture_documents
REVOKE ALL ON public.venture_documents FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.venture_documents TO authenticated;
GRANT ALL ON public.venture_documents TO service_role;

DROP POLICY IF EXISTS "Scoped read venture documents" ON public.venture_documents;
CREATE POLICY "Scoped read venture documents"
  ON public.venture_documents
  FOR SELECT
  TO authenticated
  USING (public.can_view_venture_section(venture_id, 'documents', visibility, (SELECT auth.uid())));

DROP POLICY IF EXISTS "Authorized editors manage venture documents" ON public.venture_documents;
CREATE POLICY "Authorized editors manage venture documents"
  ON public.venture_documents
  FOR ALL
  TO authenticated
  USING (
    public.is_admin((SELECT auth.uid()))
    OR (
      public.can_edit_venture(venture_id, (SELECT auth.uid()))
      AND public.is_venture_editable(venture_id)
    )
  )
  WITH CHECK (
    public.is_admin((SELECT auth.uid()))
    OR (
      public.can_edit_venture(venture_id, (SELECT auth.uid()))
      AND public.is_venture_editable(venture_id)
    )
  );

-- 2C. public.venture_milestones (enforce editable lifecycle status on mutations)
DROP POLICY IF EXISTS "Venture editors insert milestones" ON public.venture_milestones;
CREATE POLICY "Venture editors insert milestones"
  ON public.venture_milestones
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin((SELECT auth.uid()))
    OR (
      public.can_edit_venture(venture_id, (SELECT auth.uid()))
      AND public.is_venture_editable(venture_id)
    )
  );

DROP POLICY IF EXISTS "Venture editors update milestones" ON public.venture_milestones;
CREATE POLICY "Venture editors update milestones"
  ON public.venture_milestones
  FOR UPDATE
  TO authenticated
  USING (
    public.is_admin((SELECT auth.uid()))
    OR (
      public.can_edit_venture(venture_id, (SELECT auth.uid()))
      AND public.is_venture_editable(venture_id)
    )
  )
  WITH CHECK (
    public.is_admin((SELECT auth.uid()))
    OR (
      public.can_edit_venture(venture_id, (SELECT auth.uid()))
      AND public.is_venture_editable(venture_id)
    )
  );

DROP POLICY IF EXISTS "Venture editors delete milestones" ON public.venture_milestones;
CREATE POLICY "Venture editors delete milestones"
  ON public.venture_milestones
  FOR DELETE
  TO authenticated
  USING (
    public.is_admin((SELECT auth.uid()))
    OR (
      public.can_edit_venture(venture_id, (SELECT auth.uid()))
      AND public.is_venture_editable(venture_id)
    )
  );

-- =============================================================================
-- 3. WALLET INTEGRITY, PENDING HOLD ENFORCEMENT & FINANCE ADMIN HARDENING
-- =============================================================================

-- 3A. Suspend-aware finance admin helper
CREATE OR REPLACE FUNCTION public.is_finance_admin(_user_id uuid)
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
      AND ur.role IN ('admin', 'super_admin')
      AND COALESCE(p.suspended, false) = false
  );
$$;

REVOKE ALL ON FUNCTION public.is_finance_admin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_finance_admin(uuid) TO authenticated, service_role;

-- 3B. Recipient SELECT policy on transfer_requests
DROP POLICY IF EXISTS "Recipient reads incoming transfer requests" ON public.transfer_requests;
CREATE POLICY "Recipient reads incoming transfer requests"
  ON public.transfer_requests
  FOR SELECT
  TO authenticated
  USING (auth.uid() = recipient_id);

-- 3C. Pending transfer hold calculator
CREATE OR REPLACE FUNCTION public.get_pending_transfer_hold(_user_id uuid)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(SUM(amount), 0)
  FROM public.transfer_requests
  WHERE sender_id = _user_id
    AND status = 'pending';
$$;

REVOKE ALL ON FUNCTION public.get_pending_transfer_hold(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_pending_transfer_hold(uuid) TO authenticated, service_role;

-- 3D. Update spend_dot to enforce active member + pending transfer holds
CREATE OR REPLACE FUNCTION public.spend_dot(_amount numeric, _description text)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  _uid uuid := auth.uid();
  _balance numeric;
  _held numeric;
  _new_balance numeric;
BEGIN
  IF _uid IS NULL OR NOT public.is_active_member(_uid) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF _amount IS NULL OR _amount <= 0 THEN
    RAISE EXCEPTION 'Amount must be positive';
  END IF;

  PERFORM public.assert_wallet_active(_uid);

  INSERT INTO public.wallets (user_id, balance) VALUES (_uid, 0) ON CONFLICT (user_id) DO NOTHING;

  SELECT balance INTO _balance
  FROM public.wallets
  WHERE user_id = _uid
  FOR UPDATE;

  _held := public.get_pending_transfer_hold(_uid);
  IF (_balance - _held) < _amount THEN
    RAISE EXCEPTION 'Insufficient available DOT balance (accounting for pending transfer holds)';
  END IF;

  UPDATE public.wallets
  SET balance = balance - _amount, updated_at = now()
  WHERE user_id = _uid
  RETURNING balance INTO _new_balance;

  INSERT INTO public.transactions (user_id, amount, type, description)
  VALUES (_uid, -_amount, 'Spend', _description);

  RETURN _new_balance;
END;
$$;

REVOKE ALL ON FUNCTION public.spend_dot(numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.spend_dot(numeric, text) TO authenticated, service_role;

-- 3E. Update charge_revaluation_fee to honor pending transfer holds
CREATE OR REPLACE FUNCTION public.charge_revaluation_fee(_user_id uuid, _fee numeric)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  _current_balance numeric;
  _held numeric;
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

  _held := public.get_pending_transfer_hold(_user_id);

  IF _current_balance IS NULL OR (_current_balance - _held) < _fee THEN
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

-- 3F. Update create_spotlight_campaign_atomic to honor pending transfer holds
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
  _held numeric;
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

  _held := public.get_pending_transfer_hold(_uid);

  IF _balance IS NULL OR (_balance - _held) < _canonical_cost THEN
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

-- 3G. Update create_service_order & complete_service_order (when tables exist)
DO $$
BEGIN
  IF to_regclass('public.services') IS NOT NULL AND to_regclass('public.service_orders') IS NOT NULL THEN
    EXECUTE $fn$
      CREATE OR REPLACE FUNCTION public.create_service_order(
        _service_id uuid,
        _requirements text DEFAULT NULL
      )
      RETURNS uuid
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public, pg_temp
      AS $body$
      DECLARE
        _client uuid := auth.uid();
        _svc public.services%ROWTYPE;
        _order_id uuid;
        _bal numeric;
        _held numeric;
      BEGIN
        IF _client IS NULL OR NOT public.is_active_member(_client) THEN
          RAISE EXCEPTION 'Not authorized';
        END IF;

        PERFORM public.assert_wallet_active(_client);

        SELECT * INTO _svc FROM public.services WHERE id = _service_id;
        IF NOT FOUND OR NOT _svc.is_active THEN
          RAISE EXCEPTION 'Service not available';
        END IF;
        IF _svc.builder_id = _client THEN
          RAISE EXCEPTION 'You cannot order your own service';
        END IF;
        IF _svc.price_dot < 0 THEN
          RAISE EXCEPTION 'Invalid service price';
        END IF;

        INSERT INTO public.wallets (user_id, balance) VALUES (_client, 0) ON CONFLICT (user_id) DO NOTHING;
        SELECT balance INTO _bal FROM public.wallets WHERE user_id = _client FOR UPDATE;
        _held := public.get_pending_transfer_hold(_client);

        IF (_bal - _held) < _svc.price_dot THEN
          RAISE EXCEPTION 'Insufficient available DOT balance (accounting for pending transfer holds)';
        END IF;

        UPDATE public.wallets
        SET balance = balance - _svc.price_dot, updated_at = now()
        WHERE user_id = _client;

        INSERT INTO public.service_orders (service_id, client_id, builder_id, amount_dot, title, requirements, status)
        VALUES (_service_id, _client, _svc.builder_id, _svc.price_dot, _svc.title, _requirements, 'in_progress')
        RETURNING id INTO _order_id;

        INSERT INTO public.transactions (user_id, amount, type, description)
        VALUES (_client, -_svc.price_dot, 'Marketplace Spend', 'Order: ' || _svc.title);

        RETURN _order_id;
      END;
      $body$;
    $fn$;

    EXECUTE $fn$
      CREATE OR REPLACE FUNCTION public.complete_service_order(_order_id uuid)
      RETURNS void
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public, pg_temp
      AS $body$
      DECLARE
        _o public.service_orders%ROWTYPE;
      BEGIN
        IF auth.uid() IS NULL OR NOT public.is_active_member(auth.uid()) THEN
          RAISE EXCEPTION 'Not authorized';
        END IF;

        SELECT * INTO _o FROM public.service_orders WHERE id = _order_id FOR UPDATE;
        IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
        IF _o.client_id <> auth.uid() THEN RAISE EXCEPTION 'Only the client can complete'; END IF;
        IF _o.status NOT IN ('in_progress', 'delivered') THEN RAISE EXCEPTION 'Order already finalized'; END IF;

        PERFORM public.assert_wallet_active(_o.builder_id);

        INSERT INTO public.wallets (user_id, balance) VALUES (_o.builder_id, 0) ON CONFLICT (user_id) DO NOTHING;
        PERFORM 1 FROM public.wallets WHERE user_id = _o.builder_id FOR UPDATE;
        UPDATE public.wallets
        SET balance = balance + _o.amount_dot, updated_at = now()
        WHERE user_id = _o.builder_id;

        INSERT INTO public.transactions (user_id, amount, type, description)
        VALUES (_o.builder_id, _o.amount_dot, 'Marketplace Earnings', 'Order completed: ' || _o.title);

        UPDATE public.service_orders SET status = 'completed', completed_at = now() WHERE id = _order_id;
      END;
      $body$;
    $fn$;

    REVOKE ALL ON FUNCTION public.create_service_order(uuid, text) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.create_service_order(uuid, text) TO authenticated, service_role;
    REVOKE ALL ON FUNCTION public.complete_service_order(uuid) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.complete_service_order(uuid) TO authenticated, service_role;
  END IF;
END $$;

-- 3H. Least-privilege EXECUTE revokes on admin & legacy RPCs (guarded by existence)
DO $$
BEGIN
  IF to_regprocedure('public.admin_adjust_wallet(uuid, numeric, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.admin_adjust_wallet(uuid, numeric, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.admin_adjust_wallet(uuid, numeric, text, text) TO service_role;
  END IF;

  IF to_regprocedure('public.admin_ledger_adjust(uuid, numeric, text, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.admin_ledger_adjust(uuid, numeric, text, text, text) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.admin_ledger_adjust(uuid, numeric, text, text, text) TO authenticated, service_role;
  END IF;

  IF to_regprocedure('public.allocate_from_reserve(uuid, numeric, text, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.allocate_from_reserve(uuid, numeric, text, text, text) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.allocate_from_reserve(uuid, numeric, text, text, text) TO authenticated, service_role;
  END IF;

  IF to_regprocedure('public.get_admin_overview()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.get_admin_overview() FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.get_admin_overview() TO authenticated, service_role;
  END IF;

  IF to_regprocedure('public.set_wallet_status(uuid, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.set_wallet_status(uuid, text, text) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.set_wallet_status(uuid, text, text) TO authenticated, service_role;
  END IF;

  IF to_regprocedure('public.wallet_reconciliation()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.wallet_reconciliation() FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.wallet_reconciliation() TO authenticated, service_role;
  END IF;

  -- Defensively drop legacy farmable referral minting triggers if they exist anywhere
  IF to_regclass('public.community_members') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_community_member_referral ON public.community_members;
  END IF;
  IF to_regclass('public.payments') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_wallet_funding_referral ON public.payments;
  END IF;
  IF to_regclass('public.course_enrollments') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_academy_completion_referral ON public.course_enrollments;
  END IF;
  IF to_regclass('public.assessments') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_vantage_completion_referral ON public.assessments;
  END IF;
END $$;

-- =============================================================================
-- 4. ATOMIC EVENT REGISTRATION PAYWALL
-- =============================================================================

DO $$
BEGIN
  IF to_regclass('public.events') IS NOT NULL AND to_regclass('public.event_registrations') IS NOT NULL THEN
    EXECUTE $fn$
      CREATE OR REPLACE FUNCTION public.register_for_event_atomic(_event_id uuid)
      RETURNS uuid
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public, pg_temp
      AS $body$
      DECLARE
        _uid uuid := auth.uid();
        _ev public.events%ROWTYPE;
        _reg_count integer;
        _balance numeric;
        _held numeric;
        _reg_id uuid;
      BEGIN
        IF _uid IS NULL OR NOT public.is_active_member(_uid) THEN
          RAISE EXCEPTION 'Not authorized';
        END IF;

        SELECT * INTO _ev
        FROM public.events
        WHERE id = _event_id
        FOR UPDATE;

        IF NOT FOUND THEN
          RAISE EXCEPTION 'Session not found';
        END IF;

        IF EXISTS (
          SELECT 1 FROM public.event_registrations
          WHERE event_id = _event_id AND user_id = _uid
        ) THEN
          RAISE EXCEPTION 'You are already registered for this session';
        END IF;

        IF _ev.capacity IS NOT NULL AND _ev.capacity > 0 THEN
          SELECT count(*) INTO _reg_count
          FROM public.event_registrations
          WHERE event_id = _event_id;

          IF _reg_count >= _ev.capacity THEN
            RAISE EXCEPTION 'This session has reached capacity';
          END IF;
        END IF;

        IF COALESCE(_ev.dot_cost, 0) > 0 THEN
          PERFORM public.assert_wallet_active(_uid);

          INSERT INTO public.wallets (user_id, balance) VALUES (_uid, 0) ON CONFLICT (user_id) DO NOTHING;

          SELECT balance INTO _balance
          FROM public.wallets
          WHERE user_id = _uid
          FOR UPDATE;

          _held := public.get_pending_transfer_hold(_uid);
          IF (_balance - _held) < _ev.dot_cost THEN
            RAISE EXCEPTION 'Insufficient available DOT balance';
          END IF;

          UPDATE public.wallets
          SET balance = balance - _ev.dot_cost, updated_at = now()
          WHERE user_id = _uid;

          INSERT INTO public.transactions (user_id, amount, type, description)
          VALUES (_uid, -_ev.dot_cost, 'Spend', 'Session registration: ' || left(_ev.title, 80));
        END IF;

        INSERT INTO public.event_registrations (event_id, user_id)
        VALUES (_event_id, _uid)
        RETURNING id INTO _reg_id;

        RETURN _reg_id;
      END;
      $body$;
    $fn$;

    REVOKE ALL ON FUNCTION public.register_for_event_atomic(uuid) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.register_for_event_atomic(uuid) TO authenticated, service_role;

    -- Block direct client INSERT bypass for paid events
    DROP POLICY IF EXISTS "Users register themselves" ON public.event_registrations;
    CREATE POLICY "Users register themselves for free sessions"
      ON public.event_registrations
      FOR INSERT
      TO authenticated
      WITH CHECK (
        auth.uid() = user_id
        AND public.is_active_member(auth.uid())
        AND EXISTS (
          SELECT 1
          FROM public.events ev
          WHERE ev.id = event_registrations.event_id
            AND COALESCE(ev.dot_cost, 0) = 0
        )
      );
  END IF;
END $$;

-- =============================================================================
-- 5. DOT STORE PAYWALL PROTECTION & ATOMIC PURCHASE RPC
-- =============================================================================

DO $$
BEGIN
  IF to_regclass('public.store_items') IS NOT NULL AND to_regclass('public.store_orders') IS NOT NULL THEN
    -- Prevent pre-purchase exposure of file_url / download_instructions via direct table SELECT
    DROP POLICY IF EXISTS "Active items are viewable" ON public.store_items;
    CREATE POLICY "Store items direct read restricted to owner, buyer, free, or admin"
      ON public.store_items
      FOR SELECT
      TO authenticated
      USING (
        vendor_id = auth.uid()
        OR public.is_admin(auth.uid())
        OR (is_active = true AND price_dot = 0)
        OR EXISTS (
          SELECT 1 FROM public.store_orders so
          WHERE so.item_id = store_items.id AND so.buyer_id = auth.uid()
        )
      );

    -- Safe catalog RPC: returns public metadata for all active items, redacting
    -- file_url and download_instructions unless free, owned, purchased, or admin.
    EXECUTE $fn$
      CREATE OR REPLACE FUNCTION public.get_store_catalog()
      RETURNS TABLE (
        id uuid,
        vendor_id uuid,
        title text,
        description text,
        category text,
        price_dot numeric,
        is_active boolean,
        created_at timestamptz,
        is_purchased boolean,
        file_url text,
        download_instructions text
      )
      LANGUAGE plpgsql
      STABLE
      SECURITY DEFINER
      SET search_path = public, pg_temp
      AS $body$
      DECLARE
        _uid uuid := auth.uid();
        _admin boolean;
      BEGIN
        IF _uid IS NULL OR NOT public.is_active_member(_uid) THEN
          RAISE EXCEPTION 'Not authorized';
        END IF;

        _admin := public.is_admin(_uid);

        RETURN QUERY
        SELECT
          si.id,
          si.vendor_id,
          si.title,
          si.description,
          si.category,
          si.price_dot,
          si.is_active,
          si.created_at,
          EXISTS (
            SELECT 1 FROM public.store_orders so
            WHERE so.item_id = si.id AND so.buyer_id = _uid
          ) AS is_purchased,
          CASE
            WHEN _admin
              OR si.vendor_id = _uid
              OR si.price_dot = 0
              OR EXISTS (
                SELECT 1 FROM public.store_orders so
                WHERE so.item_id = si.id AND so.buyer_id = _uid
              )
            THEN si.file_url
            ELSE NULL
          END AS file_url,
          CASE
            WHEN _admin
              OR si.vendor_id = _uid
              OR si.price_dot = 0
              OR EXISTS (
                SELECT 1 FROM public.store_orders so
                WHERE so.item_id = si.id AND so.buyer_id = _uid
              )
            THEN si.download_instructions
            ELSE NULL
          END AS download_instructions
        FROM public.store_items si
        WHERE si.is_active = true OR si.vendor_id = _uid
        ORDER BY si.created_at DESC;
      END;
      $body$;
    $fn$;

    REVOKE ALL ON FUNCTION public.get_store_catalog() FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.get_store_catalog() TO authenticated, service_role;

    -- Hardened atomic purchase RPC with deterministic dual-wallet lock ordering
    EXECUTE $fn$
      CREATE OR REPLACE FUNCTION public.purchase_store_item(_item_id uuid)
      RETURNS uuid
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public, pg_temp
      AS $body$
      DECLARE
        _buyer uuid := auth.uid();
        _item public.store_items%ROWTYPE;
        _buyer_bal numeric;
        _held numeric;
        _order_id uuid;
      BEGIN
        IF _buyer IS NULL OR NOT public.is_active_member(_buyer) THEN
          RAISE EXCEPTION 'Not authorized';
        END IF;

        PERFORM public.assert_wallet_active(_buyer);

        SELECT * INTO _item
        FROM public.store_items
        WHERE id = _item_id
        FOR UPDATE;

        IF NOT FOUND OR NOT _item.is_active THEN
          RAISE EXCEPTION 'Store item is not available';
        END IF;

        IF _item.vendor_id = _buyer THEN
          RAISE EXCEPTION 'You cannot purchase your own listing';
        END IF;

        IF EXISTS (
          SELECT 1 FROM public.store_orders
          WHERE item_id = _item_id AND buyer_id = _buyer
        ) THEN
          RAISE EXCEPTION 'You have already purchased this item';
        END IF;

        IF _item.price_dot < 0 THEN
          RAISE EXCEPTION 'Invalid item price';
        END IF;

        IF _item.price_dot > 0 THEN
          PERFORM public.assert_wallet_active(_item.vendor_id);

          INSERT INTO public.wallets (user_id, balance)
          VALUES (_buyer, 0), (_item.vendor_id, 0)
          ON CONFLICT (user_id) DO NOTHING;

          -- Deterministic lock order prevents deadlocks on reciprocal purchases
          PERFORM 1
          FROM public.wallets
          WHERE user_id IN (_buyer, _item.vendor_id)
          ORDER BY user_id ASC
          FOR UPDATE;

          SELECT balance INTO _buyer_bal
          FROM public.wallets
          WHERE user_id = _buyer;

          _held := public.get_pending_transfer_hold(_buyer);
          IF (_buyer_bal - _held) < _item.price_dot THEN
            RAISE EXCEPTION 'Insufficient available DOT balance';
          END IF;

          UPDATE public.wallets
          SET balance = balance - _item.price_dot, updated_at = now()
          WHERE user_id = _buyer;

          UPDATE public.wallets
          SET balance = balance + _item.price_dot, updated_at = now()
          WHERE user_id = _item.vendor_id;

          INSERT INTO public.transactions (user_id, amount, type, description)
          VALUES
            (_buyer, -_item.price_dot, 'Store Purchase', 'Purchased: ' || left(_item.title, 80)),
            (_item.vendor_id, _item.price_dot, 'Store Sale', 'Sold: ' || left(_item.title, 80));
        END IF;

        INSERT INTO public.store_orders (item_id, buyer_id, vendor_id, amount_dot)
        VALUES (_item_id, _buyer, _item.vendor_id, _item.price_dot)
        RETURNING id INTO _order_id;

        RETURN _order_id;
      END;
      $body$;
    $fn$;

    REVOKE ALL ON FUNCTION public.purchase_store_item(uuid) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.purchase_store_item(uuid) TO authenticated, service_role;
  END IF;
END $$;

-- =============================================================================
-- 6. SHARED VENTURE DOCUMENT STORAGE POLICIES (Supabase Storage only)
-- =============================================================================

DO $$
BEGIN
  IF to_regclass('storage.objects') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Venture editors upload venture documents" ON storage.objects;
    CREATE POLICY "Venture editors upload venture documents"
      ON storage.objects
      FOR INSERT
      TO authenticated
      WITH CHECK (
        bucket_id = 'venture-documents'
        AND (storage.foldername(name))[1] = 'ventures'
        AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        AND (
          public.is_admin(auth.uid())
          OR (
            public.can_edit_venture(((storage.foldername(name))[2])::uuid, auth.uid())
            AND public.is_venture_editable(((storage.foldername(name))[2])::uuid)
          )
        )
      );

    DROP POLICY IF EXISTS "Venture team and admins read venture documents" ON storage.objects;
    CREATE POLICY "Venture team and admins read venture documents"
      ON storage.objects
      FOR SELECT
      TO authenticated
      USING (
        bucket_id = 'venture-documents'
        AND (storage.foldername(name))[1] = 'ventures'
        AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        AND (
          public.is_venture_member(((storage.foldername(name))[2])::uuid, auth.uid())
          OR public.is_admin(auth.uid())
        )
      );

    DROP POLICY IF EXISTS "Venture editors delete venture documents" ON storage.objects;
    CREATE POLICY "Venture editors delete venture documents"
      ON storage.objects
      FOR DELETE
      TO authenticated
      USING (
        bucket_id = 'venture-documents'
        AND (storage.foldername(name))[1] = 'ventures'
        AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        AND (
          public.is_admin(auth.uid())
          OR (
            public.can_edit_venture(((storage.foldername(name))[2])::uuid, auth.uid())
            AND public.is_venture_editable(((storage.foldername(name))[2])::uuid)
          )
        )
      );
  END IF;
END $$;
