-- 0012_dot_build_2027_waitlist.sql
-- Additive, reversible migration for DOT BUILD 2027 free waitlist registrations.
-- Stores builder profile, preliminary venture details, resource priorities, and programme terms acknowledgment.
-- NOTE: Do not apply to production without staging verification and explicit approval.

BEGIN;

CREATE TABLE IF NOT EXISTS public.dot_build_waitlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort text NOT NULL DEFAULT 'dot_build_2027' CHECK (cohort ~ '^[a-z0-9_]{3,40}$'),
  reference_code text NOT NULL UNIQUE CHECK (reference_code ~ '^DB27-[A-Z0-9]{6,12}$'),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  full_name text NOT NULL CHECK (length(trim(full_name)) BETWEEN 2 AND 120),
  email text NOT NULL CHECK (length(trim(email)) BETWEEN 5 AND 254),
  email_normalized text GENERATED ALWAYS AS (lower(trim(email))) STORED,
  phone_or_whatsapp text CHECK (phone_or_whatsapp IS NULL OR length(trim(phone_or_whatsapp)) <= 40),
  country text NOT NULL CHECK (length(trim(country)) BETWEEN 2 AND 80),
  city text CHECK (city IS NULL OR length(trim(city)) <= 80),
  builder_role text NOT NULL CHECK (
    builder_role IN (
      'founder',
      'technical_builder',
      'operator',
      'innovator_researcher',
      'existing_venture_lead'
    )
  ),
  venture_name text CHECK (venture_name IS NULL OR length(trim(venture_name)) <= 140),
  industry text NOT NULL CHECK (length(trim(industry)) BETWEEN 2 AND 80),
  venture_stage text NOT NULL CHECK (
    venture_stage IN (
      'first_product',
      'prototype_mvp',
      'early_company',
      'scaling_venture'
    )
  ),
  problem_and_solution text NOT NULL CHECK (length(trim(problem_and_solution)) BETWEEN 20 AND 2000),
  resource_priorities text[] NOT NULL DEFAULT '{}'::text[],
  website_or_link text CHECK (website_or_link IS NULL OR length(trim(website_or_link)) <= 300),
  acknowledged_terms boolean NOT NULL DEFAULT true CHECK (acknowledged_terms = true),
  status text NOT NULL DEFAULT 'waitlisted' CHECK (
    status IN ('waitlisted', 'invited', 'applied', 'admitted', 'declined')
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_dot_build_waitlist_cohort_email
  ON public.dot_build_waitlist (cohort, email_normalized);

CREATE INDEX IF NOT EXISTS idx_dot_build_waitlist_status_created
  ON public.dot_build_waitlist (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_dot_build_waitlist_user
  ON public.dot_build_waitlist (user_id)
  WHERE user_id IS NOT NULL;

GRANT ALL ON public.dot_build_waitlist TO service_role;
GRANT SELECT ON public.dot_build_waitlist TO authenticated;

ALTER TABLE public.dot_build_waitlist ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own DOT BUILD waitlist entry" ON public.dot_build_waitlist;
CREATE POLICY "Users read own DOT BUILD waitlist entry"
  ON public.dot_build_waitlist
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins manage DOT BUILD waitlist" ON public.dot_build_waitlist;
CREATE POLICY "Admins manage DOT BUILD waitlist"
  ON public.dot_build_waitlist
  FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

COMMIT;
