DO $$
BEGIN
 IF has_function_privilege('anon','public.increment_stream_tips(uuid,numeric)','EXECUTE') OR has_function_privilege('authenticated','public.increment_stream_tips(uuid,numeric)','EXECUTE') OR NOT has_function_privilege('service_role','public.increment_stream_tips(uuid,numeric)','EXECUTE') THEN
   RAISE EXCEPTION 'RPC privilege mismatch';
 END IF;
END $$;
SET ROLE anon;
DO $$
BEGIN
  BEGIN
    INSERT INTO public.stream_tips VALUES (2,'00000000-0000-0000-0000-000000000001',99);
    RAISE EXCEPTION 'Anonymous insert unexpectedly allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    UPDATE public.streams SET total_tips=99;
    RAISE EXCEPTION 'Anonymous total update unexpectedly allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;
RESET ROLE;
SET ROLE authenticated;
DO $$
BEGIN
  BEGIN
    INSERT INTO public.stream_tips VALUES (2,'00000000-0000-0000-0000-000000000001',99);
    RAISE EXCEPTION 'Authenticated insert unexpectedly allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    INSERT INTO public.streams VALUES ('00000000-0000-0000-0000-000000000002',99,'live');
    RAISE EXCEPTION 'Nonzero stream insertion unexpectedly allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    INSERT INTO public.stream_chat VALUES (2,'tip',true,'fake');
    RAISE EXCEPTION 'Forged tip chat unexpectedly allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    INSERT INTO public.stream_chat VALUES (2,'message',true,'fake highlight');
    RAISE EXCEPTION 'Forged highlight unexpectedly allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  UPDATE public.stream_tips SET amount=99;
  DELETE FROM public.stream_tips;
  UPDATE public.streams SET status='ended';
  INSERT INTO public.stream_chat VALUES (3,'message',false,'ordinary chat');
  IF (SELECT amount FROM public.stream_tips WHERE id=1) IS DISTINCT FROM 20::numeric THEN RAISE EXCEPTION 'Historical tip changed'; END IF;
  IF (SELECT total_tips FROM public.streams LIMIT 1) IS DISTINCT FROM 20::numeric THEN RAISE EXCEPTION 'Historical total changed'; END IF;
END $$;
RESET ROLE;
SET ROLE service_role;
SELECT public.increment_stream_tips('00000000-0000-0000-0000-000000000001',1);
DO $$ BEGIN IF (SELECT total_tips FROM public.streams LIMIT 1) IS DISTINCT FROM 21::numeric THEN RAISE EXCEPTION 'Server counter failed'; END IF; END $$;
RESET ROLE;
