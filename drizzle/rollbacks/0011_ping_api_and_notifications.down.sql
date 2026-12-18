-- 0011_ping_api_and_notifications.down.sql
BEGIN;

DROP FUNCTION IF EXISTS public.complete_ping_identity_link(uuid, text, text, text);
DROP TABLE IF EXISTS public.ping_audit_log;
DROP TABLE IF EXISTS public.notification_preferences;

ALTER TABLE public.ping_outbox
  DROP COLUMN IF EXISTS dead_lettered_at,
  DROP COLUMN IF EXISTS next_attempt_at,
  DROP COLUMN IF EXISTS payload_version,
  DROP COLUMN IF EXISTS idempotency_key;

ALTER TABLE public.ping_identity_links
  DROP COLUMN IF EXISTS unlink_reason,
  DROP COLUMN IF EXISTS unlinked_at,
  DROP COLUMN IF EXISTS consent_version;

COMMIT;
