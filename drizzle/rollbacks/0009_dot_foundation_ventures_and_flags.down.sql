-- Paired Rollback Script for 0009_dot_foundation_ventures_and_flags.sql
-- Removes ONLY objects added in migration 0009 in reverse dependency order.
-- Does NOT touch any pre-existing DOT tables (profiles, founder_profiles, wallets, courses, academy_*, etc.).

BEGIN;

-- 1. Drop RPCs introduced in 0009
DROP FUNCTION IF EXISTS public.create_spotlight_campaign_atomic(text, text, text, numeric, integer);
DROP FUNCTION IF EXISTS public.remove_venture_member(uuid, uuid);
DROP FUNCTION IF EXISTS public.upsert_venture_member(uuid, text, text, text, boolean, boolean, boolean);
DROP FUNCTION IF EXISTS public.transition_venture_lifecycle(uuid, text, text);
DROP FUNCTION IF EXISTS public.create_venture_draft(text, text, text, text, text, text, text, text, text, text, text);
DROP FUNCTION IF EXISTS public.set_platform_feature_flag(text, boolean);

-- 2. Drop triggers & trigger functions introduced in 0009
DROP TRIGGER IF EXISTS ventures_protect_lifecycle ON public.ventures;
DROP FUNCTION IF EXISTS public.protect_venture_lifecycle_columns();
DROP TRIGGER IF EXISTS venture_audit_log_immutable ON public.venture_audit_log;
DROP FUNCTION IF EXISTS public.venture_audit_block_mutation();

-- 3. Drop tables introduced in 0009 (reverse FK order)
DROP TABLE IF EXISTS public.venture_audit_log;
DROP TABLE IF EXISTS public.venture_documents;
DROP TABLE IF EXISTS public.venture_metrics;
DROP TABLE IF EXISTS public.venture_members;
DROP TABLE IF EXISTS public.ventures;
DROP TABLE IF EXISTS public.platform_feature_flags;

-- 4. Drop permission helper functions introduced in 0009
DROP FUNCTION IF EXISTS public.is_verified_investor_viewer(uuid);
DROP FUNCTION IF EXISTS public.can_submit_venture(uuid, uuid);
DROP FUNCTION IF EXISTS public.can_manage_venture_team(uuid, uuid);
DROP FUNCTION IF EXISTS public.can_edit_venture(uuid, uuid);
DROP FUNCTION IF EXISTS public.is_venture_member(uuid, uuid);
DROP FUNCTION IF EXISTS public.is_venture_owner(uuid, uuid);

COMMIT;
