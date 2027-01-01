-- REVIEW CANDIDATE ONLY. Not applied or automatically migrated.
-- Generate a migration with Supabase CLI after reviewing against isolated schema.
begin;
alter table public.subscribers
  add column if not exists unsubscribed_at timestamptz,
  add column if not exists consent_requested_at timestamptz,
  add column if not exists consent_version text,
  add column if not exists consent_creator_username text,
  add column if not exists campaign_channel text,
  add column if not exists campaign_category text;
-- Legacy rows deliberately remain NULL: no inferred or backfilled marketing permission.
alter table public.subscribers add constraint subscriber_consent_v1_fields check (
  (consent_requested_at is null and consent_version is null and consent_creator_username is null
    and campaign_channel is null and campaign_category is null)
  or (
    consent_requested_at is not null and consent_version is not null
    and consent_version = 'creator-email-request-v1'
    and consent_creator_username is not null
    and consent_creator_username ~ '^[a-zA-Z0-9_-]{1,80}$'
    and is_active is false
    and ((campaign_channel is null and campaign_category is null) or (
      campaign_channel is not null and campaign_category is not null
      and campaign_channel in ('instagram','tiktok','youtube','linkedin','facebook','x','newsletter','qr')
      and campaign_category in ('launch','workshop','event','resources','general')
    ))
  )
);
create index if not exists subscriber_normalized_lookup_v1 on public.subscribers (creator_id, lower(btrim(email)));
alter table public.subscribers enable row level security;
-- Disable legacy direct mutations and unverified automatic reactivation. Existing records remain intact.
revoke all on public.subscribers from public, anon, authenticated;
grant select on public.subscribers to authenticated;
grant select, insert, update on public.subscribers to service_role;
drop policy if exists subscriber_creator_read_v1 on public.subscribers;
create policy subscriber_creator_read_v1 on public.subscribers
  for select to authenticated using ((select auth.uid()) = creator_id);
drop policy if exists subscriber_creator_guard_v1 on public.subscribers;
create policy subscriber_creator_guard_v1 on public.subscribers as restrictive
  for select to authenticated using ((select auth.uid()) = creator_id);
-- Fail closed even if environment-specific grants survive at column level.
create policy subscriber_no_direct_insert_v1 on public.subscribers as restrictive
  for insert to anon, authenticated with check (false);
create policy subscriber_no_direct_update_v1 on public.subscribers as restrictive
  for update to anon, authenticated using (false) with check (false);
create policy subscriber_no_direct_delete_v1 on public.subscribers as restrictive
  for delete to anon, authenticated using (false);
-- The checked deployed schema does not have this RPC; the source migration does.
do $$ begin
  if pg_catalog.to_regprocedure('public.subscribe_to_creator(text,text,text)') is not null then
    revoke execute on function public.subscribe_to_creator(text,text,text) from public, anon, authenticated, service_role;
  end if;
end $$;

create or replace function public.creator_email_request_v1(
  p_username text, p_expected_creator uuid, p_email text, p_name text, p_channel text, p_category text
) returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  owner_id uuid;
  normalized text := lower(btrim(p_email));
begin
  if p_username is null or p_username !~ '^[a-zA-Z0-9_-]{1,80}$'
     or normalized is null or length(normalized) > 254 or normalized !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
     or normalized ~ '[[:cntrl:]]'
     or length(p_name) > 80 then
    raise exception 'Invalid request' using errcode = '22023';
  end if;
  if not ((p_channel is null and p_category is null) or (
    p_channel is not null and p_category is not null and
    p_channel in ('instagram','tiktok','youtube','linkedin','facebook','x','newsletter','qr')
    and p_category in ('launch','workshop','event','resources','general')
  )) then raise exception 'Invalid campaign' using errcode = '22023'; end if;
  begin
    select user_id into strict owner_id from public.profiles where username = p_username;
  exception when no_data_found then return false;
  end;
  if owner_id is null or p_expected_creator is null or owner_id <> p_expected_creator then return false; end if;
  -- Serialize duplicate checks for this creator/address without storing a tracking identity.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text || ':' || normalized, 0));
  -- Legacy/suppressed requests are not overwritten or reactivated, even when the input uses different casing.
  if exists (select 1 from public.subscribers where creator_id=owner_id and lower(btrim(email))=normalized) then
    return true;
  end if;
  insert into public.subscribers (
    creator_id,email,name,source,is_active,consent_requested_at,consent_version,
    consent_creator_username,campaign_channel,campaign_category
  ) values (
    owner_id,normalized,nullif(btrim(p_name),''),'profile',false,now(),'creator-email-request-v1',
    p_username,p_channel,p_category
  );
  return true;
end $$;
revoke all on function public.creator_email_request_v1(text,uuid,text,text,text,text) from public, anon, authenticated;
grant execute on function public.creator_email_request_v1(text,uuid,text,text,text,text) to service_role;

create or replace function public.withdraw_creator_email_request_v1(
  p_creator uuid, p_subscriber uuid
) returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  update public.subscribers set is_active=false,unsubscribed_at=coalesce(unsubscribed_at,now())
  where creator_id=p_creator and id=p_subscriber;
  return found;
end $$;
revoke all on function public.withdraw_creator_email_request_v1(uuid,uuid) from public, anon, authenticated;
grant execute on function public.withdraw_creator_email_request_v1(uuid,uuid) to service_role;
commit;
