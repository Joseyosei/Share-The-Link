-- Disposable database only, synthetic rows; intentionally permissive existing policies.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE TABLE public.streams(id uuid PRIMARY KEY, total_tips numeric DEFAULT 0, status text);
CREATE TABLE public.stream_tips(id integer PRIMARY KEY, stream_id uuid, amount numeric);
CREATE TABLE public.stream_chat(id integer PRIMARY KEY, message_type text, is_highlighted boolean, message text);
ALTER TABLE public.streams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stream_tips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stream_chat ENABLE ROW LEVEL SECURITY;
CREATE POLICY existing_streams ON public.streams USING(true) WITH CHECK(true);
CREATE POLICY existing_tips ON public.stream_tips USING(true) WITH CHECK(true);
CREATE POLICY existing_chat ON public.stream_chat USING(true) WITH CHECK(true);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.streams, public.stream_tips, public.stream_chat TO anon, authenticated, service_role;
CREATE FUNCTION public.increment_stream_tips(p_stream_id uuid,p_amount numeric) RETURNS void LANGUAGE sql SECURITY DEFINER AS $$UPDATE public.streams SET total_tips=total_tips+p_amount WHERE id=p_stream_id;$$;
INSERT INTO public.streams VALUES ('00000000-0000-0000-0000-000000000001',20,'live');
INSERT INTO public.stream_tips VALUES (1,'00000000-0000-0000-0000-000000000001',20);
INSERT INTO public.stream_chat VALUES (1,'tip',true,'Historical test');
