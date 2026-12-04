-- Rollback for 0014_programme_accounting_and_valuation_integrity.sql
BEGIN;

DROP VIEW IF EXISTS public.dot_programme_unique_participant_summary;
DROP VIEW IF EXISTS public.dot_programme_accounting_summary;
DROP TABLE IF EXISTS public.dot_programme_financial_ledger;
DROP TABLE IF EXISTS public.dot_programme_entitlements;
DROP TABLE IF EXISTS public.dot_programme_enrollments;
DROP TABLE IF EXISTS public.dot_programme_package_components;
DROP TABLE IF EXISTS public.dot_programmes;

ALTER TABLE IF EXISTS public.dot_build_package_config
  DROP COLUMN IF EXISTS actual_delivery_status,
  DROP COLUMN IF EXISTS eligibility_criteria,
  DROP COLUMN IF EXISTS capacity_limit,
  DROP COLUMN IF EXISTS delivery_responsibility,
  DROP COLUMN IF EXISTS evidence_source,
  DROP COLUMN IF EXISTS independent_reference_valuation_usd,
  DROP COLUMN IF EXISTS quantity_numeric,
  DROP COLUMN IF EXISTS quantity_label;

COMMIT;
