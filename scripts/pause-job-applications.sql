-- Pause all career applications without modifying existing records.
-- Keep this gate closed until new vacancies have been explicitly approved.
-- Production already received this SQL as migration pause_job_application_submissions.
-- Idempotent for another environment; do not run a reopen command automatically.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'job_applications'
      AND policyname = 'Recruitment temporarily closed'
  ) THEN
    CREATE POLICY "Recruitment temporarily closed"
      ON public.job_applications AS RESTRICTIVE
      FOR INSERT TO anon, authenticated WITH CHECK (false);
  END IF;
END $$;

-- Reopening: publish only approved jobs, confirm the submission flow and
-- validated INSERT policy in the target environment, then explicitly remove
-- this single policy in a reviewed migration:
-- DROP POLICY "Recruitment temporarily closed" ON public.job_applications;
-- No SELECT, UPDATE, DELETE policies or grants should change. Old listings
-- remain in Git history for reference, not permission to hire.
