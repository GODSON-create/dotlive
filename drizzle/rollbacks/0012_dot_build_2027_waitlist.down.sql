-- 0012_dot_build_2027_waitlist.down.sql
-- Reversible rollback for 0012_dot_build_2027_waitlist.sql

BEGIN;

DROP POLICY IF EXISTS "Admins manage DOT BUILD waitlist" ON public.dot_build_waitlist;
DROP POLICY IF EXISTS "Users read own DOT BUILD waitlist entry" ON public.dot_build_waitlist;
DROP INDEX IF EXISTS public.idx_dot_build_waitlist_user;
DROP INDEX IF EXISTS public.idx_dot_build_waitlist_status_created;
DROP INDEX IF EXISTS public.idx_dot_build_waitlist_cohort_email;
DROP TABLE IF EXISTS public.dot_build_waitlist;

COMMIT;
