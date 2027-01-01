-- REVIEW-ONLY SQL. Generate a reviewed Supabase migration after explicit approval.
-- No production application by this file or CI.
begin;

-- Preserve the installed non-Apple behavior verbatim. Only new users whose
-- server-maintained app metadata says their first provider was Apple get a
-- private, unclaimed handle. raw_user_meta_data is never an authorization signal.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if NEW.raw_app_meta_data->>'provider' = 'apple' then
    insert into public.profiles (user_id, username, full_name, avatar_url)
    values (NEW.id, null, null, null);
  else
    INSERT INTO public.profiles (user_id, username, full_name, avatar_url)
    VALUES (
      NEW.id,
      LOWER(REPLACE(COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)), ' ', '')),
      COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
      NEW.raw_user_meta_data->>'avatar_url'
    );
  end if;
  return NEW;
end;
$function$;

-- Existence of this narrowly-scoped, non-secret readiness RPC confirms the
-- whole transaction was applied. It does not say the Apple provider is enabled.
create or replace function public.apple_signup_ready()
returns boolean language sql stable security invoker set search_path = '' as $$
  select true;
$$;
revoke all on function public.apple_signup_ready() from public;
grant execute on function public.apple_signup_ready() to anon, authenticated;

-- No user-id argument, no email lookup, no linking or upsert, no service-role.
-- RLS and the existing UNIQUE(user_id)/UNIQUE(username) enforce ownership/races.
create or replace function public.complete_apple_profile(p_username text, p_display_name text)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  metadata jsonb := auth.jwt()->'app_metadata';
  saved_username text;
begin
  if current_user_id is null or not coalesce(
    metadata->>'provider' = 'apple' or (metadata->'providers') ? 'apple', false
  ) then
    raise exception 'Apple account required' using errcode='42501';
  end if;

  if p_username is null or p_username !~ '^[a-z0-9]{3,30}$' or p_username = any(array[
    'admin','api','assets','about','analytics','auth','blog','careers','changelog','commerce','connect','contact','dashboard','discover','docs','features','form','help','images','integrations','live','login','media','pricing','privacy','robots','security','shop','signup','site','sitemap','static','store','streaming','subscription','templates','terms','www'
  ]) then
    raise exception 'Invalid public handle' using errcode='22023';
  end if;
  if p_display_name is null or p_display_name <> btrim(p_display_name)
     or char_length(p_display_name) not between 2 and 60 or p_display_name ~ '[[:cntrl:]]' or position('@' in p_display_name)>0 then
    raise exception 'Invalid public display name' using errcode='22023';
  end if;

  update public.profiles p set username=p_username, full_name=p_display_name
    where p.user_id=current_user_id and p.username is null
    returning p.username into saved_username;
  if not found then
    raise exception 'Profile already configured or unavailable' using errcode='P0001';
  end if;
  return saved_username;
end;
$$;
revoke all on function public.complete_apple_profile(text,text) from public, anon, authenticated;
grant execute on function public.complete_apple_profile(text,text) to authenticated;

commit;
