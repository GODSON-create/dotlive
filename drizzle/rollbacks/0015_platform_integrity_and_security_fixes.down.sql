-- =============================================================================
-- Rollback for Migration 0015: Platform Integrity & Security Fixes
-- =============================================================================
-- Removes additive helper RPCs/policies introduced in 0015 while preserving
-- core security invariants (does NOT re-enable anon reads on venture child
-- tables, does NOT re-expose paid store_items file_url, and does NOT re-open
-- paid event_registrations bypasses).
-- =============================================================================

DROP FUNCTION IF EXISTS public.complete_forced_password_change();
DROP FUNCTION IF EXISTS public.register_for_event_atomic(uuid);
DROP FUNCTION IF EXISTS public.get_store_catalog();
DROP FUNCTION IF EXISTS public.purchase_store_item(uuid);
DROP POLICY IF EXISTS "Recipient reads incoming transfer requests" ON public.transfer_requests;

DO $$
BEGIN
  IF to_regclass('storage.objects') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Venture editors upload venture documents" ON storage.objects;
    DROP POLICY IF EXISTS "Venture team and admins read venture documents" ON storage.objects;
    DROP POLICY IF EXISTS "Venture editors delete venture documents" ON storage.objects;
  END IF;
END $$;
