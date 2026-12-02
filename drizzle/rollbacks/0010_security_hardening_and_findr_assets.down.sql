-- 0010_security_hardening_and_findr_assets.down.sql
-- Additive schema rollback for Part 2 tables only.
-- NOTE: P0 security hardening functions/policies from Part 1 are intentionally NOT weakened on rollback.

BEGIN;

DROP TABLE IF EXISTS public.notifications;
DROP TABLE IF EXISTS public.findr_enquiries;
DROP TABLE IF EXISTS public.findr_watchlist;
DROP TABLE IF EXISTS public.findr_asset_listings;
DROP TABLE IF EXISTS public.venture_milestones;

COMMIT;
