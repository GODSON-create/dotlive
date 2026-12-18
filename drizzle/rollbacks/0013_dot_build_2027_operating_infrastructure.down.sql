-- Rollback for 0013_dot_build_2027_operating_infrastructure.sql
-- Removes only objects created in 0013; preserves 0012 `dot_build_waitlist`, `ventures`, `wallets`, and `challenge_*`.

BEGIN;

DROP TRIGGER IF EXISTS trg_dot_build_audit_log_no_truncate ON public.dot_build_audit_log;
DROP TRIGGER IF EXISTS trg_dot_build_audit_log_no_update_delete ON public.dot_build_audit_log;
DROP TABLE IF EXISTS public.dot_build_audit_log CASCADE;
DROP FUNCTION IF EXISTS public.dot_build_audit_log_block_mutation();
DROP TABLE IF EXISTS public.dot_build_investment_records CASCADE;
DROP TABLE IF EXISTS public.dot_build_evaluations CASCADE;
DROP TABLE IF EXISTS public.dot_build_resource_entitlements CASCADE;
DROP TABLE IF EXISTS public.dot_build_cohort_deliverables CASCADE;
DROP TABLE IF EXISTS public.dot_build_team_match_requests CASCADE;
DROP TABLE IF EXISTS public.dot_build_application_payments CASCADE;
DROP TABLE IF EXISTS public.dot_build_applications CASCADE;
DROP TABLE IF EXISTS public.dot_build_builder_profiles CASCADE;
DROP TABLE IF EXISTS public.dot_build_package_config CASCADE;

DROP INDEX IF EXISTS public.idx_dot_build_waitlist_route_industry;

ALTER TABLE public.dot_build_waitlist
  DROP COLUMN IF EXISTS team_roles_summary,
  DROP COLUMN IF EXISTS team_size,
  DROP COLUMN IF EXISTS weekly_availability_hours,
  DROP COLUMN IF EXISTS experience_level,
  DROP COLUMN IF EXISTS skills,
  DROP COLUMN IF EXISTS entry_route;

COMMIT;
