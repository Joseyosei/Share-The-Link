-- Feed the optional AI connector from a narrow, owner-opted-in public projection.
-- An absent row always means off. There is no public list of opted-in accounts.
begin;
create table public.ai_connector_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade
);

alter table public.ai_connector_profiles enable row level security;
revoke all on table public.ai_connector_profiles from public, anon, authenticated;
grant select, insert, delete on table public.ai_connector_profiles to authenticated;
create policy "Owners manage AI connector sharing" on public.ai_connector_profiles
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create function public.get_ai_connector_profile(lookup_username text)
returns table (username text, display_name text, bio text, links jsonb)
language sql stable security definer set search_path = ''
as $$
  select p.username::text, left(p.full_name, 120), left(p.bio, 500),
    coalesce((
      select jsonb_agg(jsonb_build_object('title', q.title, 'url', q.url) order by q.position nulls last, q.id)
      from (
        select left(l.title, 140) as title, l.url, l.position, l.id
        from public.links l
        where l.user_id = p.user_id
          and l.is_active is true
          and coalesce(l.type, 'standard') = 'standard'
          and (l.schedule_start is null or l.schedule_start <= now())
          and (l.schedule_end is null or l.schedule_end >= now())
          and length(l.url) <= 2048
          and l.url ~* '^https?://[a-z0-9.-]+(:[0-9]{1,5})?([/?#]|$)'
          and l.url !~ '[[:space:][:cntrl:]]'
          and position(chr(92) in l.url) = 0
        order by l.position nulls last, l.id
        limit 20
      ) q
    ), '[]'::jsonb)
  from public.profiles p
  join public.ai_connector_profiles c on c.user_id = p.user_id
  where lookup_username ~ '^[a-z0-9][a-z0-9_-]{2,63}$'
    and p.username = lookup_username
  limit 1
$$;

revoke all on function public.get_ai_connector_profile(text) from public, anon, authenticated;
grant execute on function public.get_ai_connector_profile(text) to anon, authenticated;
commit;
