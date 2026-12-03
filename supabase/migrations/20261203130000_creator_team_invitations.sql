-- Keep creator invitations separate from the public platform team's directory.
create table public.creator_team_members (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  member_email text not null check (length(member_email) between 3 and 254 and member_email = lower(btrim(member_email)) and member_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  role text not null default 'editor' check (role in ('admin', 'editor', 'viewer')),
  member_id uuid references auth.users(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  invited_at timestamptz not null default now(),
  accepted_at timestamptz,
  last_email_attempt_at timestamptz,
  email_queued_at timestamptz,
  unique (owner_id, member_email)
);

alter table public.creator_team_members enable row level security;
revoke all on public.creator_team_members from public, anon, authenticated;
grant select, delete on public.creator_team_members to authenticated;
grant insert (owner_id, member_email, role), update (role) on public.creator_team_members to authenticated;
grant select, update on public.creator_team_members to service_role;

create policy "Owners can manage creator team members"
  on public.creator_team_members for all to authenticated
  using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- Older installs may have either the public directory or the creator schema at
-- team_members. Preserve creator invitation history only when those columns exist.
do $migration$
begin
  if (
    select count(*) = 8 from information_schema.columns
    where table_schema = 'public' and table_name = 'team_members'
      and column_name in ('id','owner_id','member_email','role','member_id','status','invited_at','accepted_at')
  ) then
    insert into public.creator_team_members (id, owner_id, member_email, role, member_id, status, invited_at, accepted_at)
    select distinct on (owner_id, lower(btrim(member_email)))
      id, owner_id, lower(btrim(member_email)),
      case when role in ('admin','editor','viewer') then role else 'editor' end,
      member_id,
      case when status in ('accepted','declined') then status else 'pending' end,
      coalesce(invited_at, now()), accepted_at
    from public.team_members
    where owner_id is not null and length(btrim(member_email)) between 3 and 254
      and btrim(member_email) ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    order by owner_id, lower(btrim(member_email)), (status = 'accepted') desc nulls last, invited_at desc nulls last, id;

    -- The new application changes acceptance only through the restricted function.
    drop policy if exists "Members can update their invite status" on public.team_members;
  end if;
end;
$migration$;

create function public.accept_creator_team_invite(p_invite_id uuid)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_email text;
begin
  select lower(btrim(email)) into v_email from auth.users
    where id = v_user and email_confirmed_at is not null;

  if v_email is null then
    return 'email_not_verified';
  end if;

  update public.creator_team_members
    set status = 'accepted', member_id = v_user, accepted_at = now()
    where id = p_invite_id and owner_id <> v_user and member_email = v_email
      and status = 'pending' and invited_at >= now() - interval '30 days';

  if found or exists (
    select 1 from public.creator_team_members
    where id = p_invite_id and member_id = v_user and member_email = v_email and status = 'accepted'
  ) then
    return 'accepted';
  end if;

  return 'not_available';
end;
$$;

revoke all on function public.accept_creator_team_invite(uuid) from public, anon, authenticated;
grant execute on function public.accept_creator_team_invite(uuid) to authenticated;

-- Separate from invitation rows so deleting invitations cannot reset the send cap.
create table public.creator_team_invite_email_limits (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  window_started_at timestamptz not null,
  attempts integer not null check (attempts between 1 and 10)
);
alter table public.creator_team_invite_email_limits enable row level security;
revoke all on public.creator_team_invite_email_limits from public, anon, authenticated;

create function public.reserve_creator_team_invite_email(p_invite_id uuid, p_owner_id uuid)
returns table(member_email text)
language plpgsql security definer
set search_path = ''
as $$
declare
  v_email text;
  v_recipient text;
begin
  select lower(btrim(email)) into v_email from auth.users
    where id = p_owner_id and email_confirmed_at is not null;
  if v_email is null then return; end if;

  -- Avoid concurrent duplicate requests for one invite and throttle distinct invites
  -- per sender. A rejected request can be retried after the short cooldown.
  perform pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner_id::text, 47));
  if (
    select attempts from public.creator_team_invite_email_limits
    where owner_id = p_owner_id and window_started_at > now() - interval '1 hour'
  ) >= 10 then return; end if;

  update public.creator_team_members as invite set last_email_attempt_at = now()
    where invite.id = p_invite_id and invite.owner_id = p_owner_id
      and invite.status = 'pending' and invite.member_email <> v_email
      and invite.invited_at >= now() - interval '30 days'
      and (invite.last_email_attempt_at is null or invite.last_email_attempt_at <= now() - interval '1 minute')
    returning invite.member_email into v_recipient;
  if v_recipient is null then return; end if;

  insert into public.creator_team_invite_email_limits as current (owner_id, window_started_at, attempts)
    values (p_owner_id, now(), 1)
    on conflict (owner_id) do update
      set attempts = case when current.window_started_at > now() - interval '1 hour' then current.attempts + 1 else 1 end,
          window_started_at = case when current.window_started_at > now() - interval '1 hour' then current.window_started_at else now() end;

  return query select v_recipient;
end;
$$;

revoke all on function public.reserve_creator_team_invite_email(uuid, uuid) from public, anon, authenticated;
grant execute on function public.reserve_creator_team_invite_email(uuid, uuid) to service_role;
