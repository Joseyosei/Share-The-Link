-- REVIEW-ONLY Stage 1b. Apply to isolated staging first; never auto-apply to production.
-- No existing links, appearances or profiles are changed.
begin;
-- Bound shape and schema at the table as well as in the owner-only writer.
create or replace function public.profile_card_layout_valid(value jsonb)
 returns boolean language plpgsql immutable strict set search_path='' as $$
begin
 if jsonb_typeof(value)<>'array' then return false;end if;
 if jsonb_array_length(value)>100 or octet_length(value::text)>16384 then return false;end if;
 if exists(select 1 from jsonb_array_elements(value) c where jsonb_typeof(c)<>'object') then return false;end if;
 if exists(select 1 from jsonb_array_elements(value) c where not (c ? 'id' and c ? 'size') or (c-'id'-'size')<>'{}'::jsonb
    or jsonb_typeof(c->'id')<>'string' or jsonb_typeof(c->'size')<>'string'
    or (c->>'id') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    or (c->>'size') not in ('small','wide','feature')) then return false; end if;
 return (select count(distinct c->>'id') from jsonb_array_elements(value) c)=jsonb_array_length(value);
end $$;
revoke all on function public.profile_card_layout_valid(jsonb) from public,anon,authenticated;
create table if not exists public.profile_card_layouts (
 user_id uuid not null references auth.users(id) on delete cascade,
 layout_mode text not null check (layout_mode in ('gallery','business-studio','business-showcase')),
 schema_version integer not null default 1 check(schema_version=1),
 cards jsonb not null check (public.profile_card_layout_valid(cards)),
 revision integer not null check (revision>0),
 updated_at timestamptz not null default now(),
 primary key(user_id,layout_mode)
);
alter table public.profile_card_layouts enable row level security;
revoke all on table public.profile_card_layouts from public,anon,authenticated;
grant select on table public.profile_card_layouts to authenticated;
drop policy if exists "Owner reads card arrangements" on public.profile_card_layouts;
create policy "Owner reads card arrangements" on public.profile_card_layouts for select to authenticated
 using ((select auth.uid())=user_id);

-- Deliberately the only client write path. The expected ID is a guard only; ownership comes from auth.uid(). No target owner, URL or HTML.
create or replace function public.publish_profile_card_layout(p_expected_owner uuid,p_mode text,p_revision integer,p_cards jsonb)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare owner_id uuid:=auth.uid(); saved_cards jsonb; next_revision integer;
begin
 if owner_id is null or p_expected_owner is distinct from owner_id then raise exception using errcode='42501',message='Account changed or authentication required'; end if;
 if p_mode is null or p_mode not in ('gallery','business-studio','business-showcase') or p_revision is null or p_revision<0 or p_revision=2147483647 then
  raise exception using errcode='22023',message='Invalid layout or revision';
 end if;
 perform 1 from public.appearance_settings a where a.user_id=owner_id and a.layout_mode=p_mode for share;
 if not found then
  raise exception using errcode='42501',message='Publish the matching profile layout first';
 end if;
 if p_cards is null or not public.profile_card_layout_valid(p_cards) then
  raise exception using errcode='22023',message='Invalid, duplicate or oversized card arrangement';
 end if;
 if exists(select 1 from jsonb_array_elements(p_cards) c where not exists(
  select 1 from public.links l where l.id=(c->>'id')::uuid and l.user_id=owner_id and l.is_active=true)) then
  raise exception using errcode='42501',message='Card not owned or active';
 end if;
 if p_revision=0 then
  insert into public.profile_card_layouts(user_id,layout_mode,cards,revision)
   values(owner_id,p_mode,p_cards,1) on conflict(user_id,layout_mode) do nothing
   returning cards,revision into saved_cards,next_revision;
 else
  update public.profile_card_layouts set cards=p_cards,revision=revision+1,updated_at=now()
   where user_id=owner_id and layout_mode=p_mode and revision=p_revision
   returning cards,revision into saved_cards,next_revision;
 end if;
 if next_revision is null then raise exception using errcode='40001',message='Layout revision changed'; end if;
 return jsonb_build_object('revision',next_revision,'cards',saved_cards);
end $$;
revoke all on function public.publish_profile_card_layout(uuid,text,integer,jsonb) from public,anon,authenticated;
grant execute on function public.publish_profile_card_layout(uuid,text,integer,jsonb) to authenticated;

-- Public output consists ONLY of arrangement data for links already visible on
-- the explicitly selected profile. No private/scheduled/deleted link IDs,
-- other profile metadata, drafts or owner IDs are returned.
create or replace function public.get_public_profile_card_layout(lookup_username text,p_mode text)
 returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(c.card order by c.ord),'[]'::jsonb)
 from public.profiles p
 join public.appearance_settings a on a.user_id=p.user_id and a.layout_mode=p_mode
 join public.profile_card_layouts r on r.user_id=p.user_id and r.layout_mode=p_mode and r.schema_version=1
 cross join lateral jsonb_array_elements(r.cards) with ordinality as c(card,ord)
 join public.links l on l.id=(c.card->>'id')::uuid and l.user_id=p.user_id
 where p.username=lookup_username and p_mode in ('gallery','business-studio','business-showcase')
 and l.is_active=true and (l.schedule_start is null or l.schedule_start<=now()) and (l.schedule_end is null or l.schedule_end>=now());
$$;
revoke all on function public.get_public_profile_card_layout(text,text) from public,anon,authenticated;
grant execute on function public.get_public_profile_card_layout(text,text) to anon,authenticated;
commit;
