-- REVIEW ONLY. Never run against production without explicit approval and backup.
-- Does not delete or modify existing rows.
BEGIN;
REVOKE EXECUTE ON FUNCTION public.increment_stream_tips(uuid,numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_stream_tips(uuid,numeric) TO service_role;

CREATE POLICY "pause unverified stream tips insert" ON public.stream_tips AS RESTRICTIVE FOR INSERT TO anon, authenticated WITH CHECK (false);
CREATE POLICY "pause unverified stream tips update" ON public.stream_tips AS RESTRICTIVE FOR UPDATE TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY "pause unverified stream tips delete" ON public.stream_tips AS RESTRICTIVE FOR DELETE TO anon, authenticated USING (false);
CREATE POLICY "pause forged tip chat insert" ON public.stream_chat AS RESTRICTIVE FOR INSERT TO anon, authenticated WITH CHECK (message_type <> 'tip' AND is_highlighted IS NOT TRUE);
CREATE POLICY "pause forged tip chat update" ON public.stream_chat AS RESTRICTIVE FOR UPDATE TO anon, authenticated USING (message_type <> 'tip' AND is_highlighted IS NOT TRUE) WITH CHECK (message_type <> 'tip' AND is_highlighted IS NOT TRUE);

CREATE FUNCTION public.guard_paused_stream_total_tips() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') THEN
    IF TG_OP = 'INSERT' THEN
      IF COALESCE(NEW.total_tips, 0) <> 0 THEN
        RAISE EXCEPTION 'Stream tips are temporarily unavailable' USING ERRCODE = '42501';
      END IF;
    ELSIF NEW.total_tips IS DISTINCT FROM OLD.total_tips THEN
      RAISE EXCEPTION 'Stream tips are temporarily unavailable' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER guard_paused_stream_total_tips BEFORE INSERT OR UPDATE OF total_tips ON public.streams FOR EACH ROW EXECUTE FUNCTION public.guard_paused_stream_total_tips();
COMMIT;

-- Review existing stream deletion/cascade behavior separately before release.
-- Do not restore broad PUBLIC grants as a rollback: only after verified replacement
-- receipt flow, remove reviewed policies/trigger and keep counter RPC server-only.
