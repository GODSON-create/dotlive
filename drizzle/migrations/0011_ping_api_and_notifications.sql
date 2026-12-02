-- 0011_ping_api_and_notifications.sql
-- Additive, reversible migration for Ping x DOT v1 API Integration:
-- 1. User-controlled notification preferences (zero confidential previews)
-- 2. Atomic Ping identity linking & explicit unlinking support
-- 3. Ping outbox idempotency, retry backoff, dead-lettering & API audit log
-- NOTE: Do not apply to production without staging verification and explicit approval.

BEGIN;

-- 1. User Notification Preferences (Part B3)
CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  ping_notifications_enabled boolean NOT NULL DEFAULT true,
  venture_reviews boolean NOT NULL DEFAULT true,
  milestone_approvals boolean NOT NULL DEFAULT true,
  application_updates boolean NOT NULL DEFAULT true,
  opportunity_alerts boolean NOT NULL DEFAULT true,
  learning_reminders boolean NOT NULL DEFAULT true,
  investment_enquiries boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own notification preferences" ON public.notification_preferences;
CREATE POLICY "Users manage own notification preferences"
  ON public.notification_preferences
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 2. Extend ping_identity_links with explicit unlink metadata & consent tracking
ALTER TABLE public.ping_identity_links
  ADD COLUMN IF NOT EXISTS consent_version text NOT NULL DEFAULT 'v1',
  ADD COLUMN IF NOT EXISTS unlinked_at timestamptz,
  ADD COLUMN IF NOT EXISTS unlink_reason text;

-- 3. Extend ping_outbox with idempotency, retry schedule, dead-lettering, and payload versioning
ALTER TABLE public.ping_outbox
  ADD COLUMN IF NOT EXISTS idempotency_key text,
  ADD COLUMN IF NOT EXISTS payload_version text NOT NULL DEFAULT 'v1',
  ADD COLUMN IF NOT EXISTS next_attempt_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS dead_lettered_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS idx_ping_outbox_idempotency_key
  ON public.ping_outbox (idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_ping_outbox_dispatch_ready
  ON public.ping_outbox (status, next_attempt_at)
  WHERE status = 'pending';

-- 4. Ping API Audit Log (service-role write, admin read)
CREATE TABLE IF NOT EXISTS public.ping_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ping_user_id text,
  action text NOT NULL,
  api_version text NOT NULL DEFAULT 'v1',
  status text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.ping_audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins read ping audit log" ON public.ping_audit_log;
CREATE POLICY "Admins read ping audit log"
  ON public.ping_audit_log
  FOR SELECT
  TO authenticated
  USING (public.is_admin(auth.uid()));

-- 5. Atomic one-time nonce consumption + identity link (prevents nonce burn on duplicate/error)
CREATE OR REPLACE FUNCTION public.complete_ping_identity_link(
  _user_id uuid,
  _nonce_hash text,
  _ping_user_id text,
  _consent_version text DEFAULT 'v1'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  _state_id uuid;
  _existing_owner uuid;
BEGIN
  -- Lock and verify one-time state nonce
  SELECT id INTO _state_id
  FROM public.ping_link_states
  WHERE user_id = _user_id
    AND nonce_hash = _nonce_hash
    AND consumed_at IS NULL
    AND expires_at > now()
  FOR UPDATE;

  IF _state_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'state_replayed_or_expired');
  END IF;

  -- Prevent linking a Ping account already linked to a different active DOT user
  SELECT user_id INTO _existing_owner
  FROM public.ping_identity_links
  WHERE ping_user_id = _ping_user_id
    AND status = 'active'
  LIMIT 1;

  IF _existing_owner IS NOT NULL AND _existing_owner <> _user_id THEN
    RETURN jsonb_build_object('ok', false, 'error', 'ping_account_already_linked');
  END IF;

  -- Consume nonce atomically within the same transaction
  UPDATE public.ping_link_states
  SET consumed_at = now()
  WHERE id = _state_id;

  -- Upsert link for this DOT user (supports re-linking after previous unlink)
  INSERT INTO public.ping_identity_links (user_id, ping_user_id, status, consent_version, linked_at, unlinked_at, unlink_reason)
  VALUES (_user_id, _ping_user_id, 'active', COALESCE(_consent_version, 'v1'), now(), NULL, NULL)
  ON CONFLICT (user_id) DO UPDATE SET
    ping_user_id = EXCLUDED.ping_user_id,
    status = 'active',
    consent_version = EXCLUDED.consent_version,
    linked_at = now(),
    unlinked_at = NULL,
    unlink_reason = NULL;

  INSERT INTO public.ping_audit_log (actor_user_id, ping_user_id, action, status, metadata)
  VALUES (_user_id, _ping_user_id, 'user.account_linked', 'success', jsonb_build_object('consent_version', _consent_version));

  RETURN jsonb_build_object('ok', true, 'user_id', _user_id, 'ping_user_id', _ping_user_id);
END;
$$;
REVOKE ALL ON FUNCTION public.complete_ping_identity_link(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_ping_identity_link(uuid, text, text, text) TO service_role;

COMMIT;
