-- Judges can see only their own assignments; admins retain full assignment management.
DROP POLICY IF EXISTS "Judges viewable by authenticated" ON public.pitchathon_judges;
DROP POLICY IF EXISTS "Admins manage judges" ON public.pitchathon_judges;
CREATE POLICY "Judges and admins view assignments"
  ON public.pitchathon_judges
  FOR SELECT
  TO authenticated
  USING (
    (select auth.uid()) = user_id
    OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  );
CREATE POLICY "Admins insert judge assignments"
  ON public.pitchathon_judges
  FOR INSERT
  TO authenticated
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins update judge assignments"
  ON public.pitchathon_judges
  FOR UPDATE
  TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins delete judge assignments"
  ON public.pitchathon_judges
  FOR DELETE
  TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE INDEX IF NOT EXISTS idx_pitchathon_judges_user_id
  ON public.pitchathon_judges (user_id);

-- Certificate records are private; preserve safe public verification by code.
REVOKE SELECT ON public.academy_certificates FROM anon;
DROP POLICY IF EXISTS "Certificates are publicly verifiable" ON public.academy_certificates;
CREATE POLICY "Users and admins view certificates"
  ON public.academy_certificates
  FOR SELECT
  TO authenticated
  USING (
    (select auth.uid()) = user_id
    OR (select public.is_admin((select auth.uid())))
  );
CREATE OR REPLACE FUNCTION public.verify_academy_certificate(_certificate_id text)
RETURNS TABLE(certificate_id text, program_name text, issued_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
  SELECT c.certificate_id, p.name, c.issued_at
  FROM public.academy_certificates AS c
  JOIN public.academy_programs AS p ON p.id = c.program_id
  WHERE length(trim(coalesce(_certificate_id, ''))) BETWEEN 1 AND 100
    AND c.certificate_id = trim(_certificate_id)
  LIMIT 1
$function$;
REVOKE ALL ON FUNCTION public.verify_academy_certificate(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_academy_certificate(text) TO anon, authenticated;

-- Reviews are readable only by the service provider and the client in that order.
DROP POLICY IF EXISTS "Reviews viewable by authenticated" ON public.service_reviews;
CREATE POLICY "Order participants view reviews"
  ON public.service_reviews
  FOR SELECT
  TO authenticated
  USING (
    (select auth.uid()) = builder_id
    OR (select auth.uid()) = client_id
  );
CREATE INDEX IF NOT EXISTS idx_service_reviews_client_id
  ON public.service_reviews (client_id);