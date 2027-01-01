-- Reviewed staging schema; do not run against production without explicit approval.
-- No existing tables, permissions or records are modified.
begin;
create table if not exists public.founder_website_visits (
  event_hash text primary key check (event_hash ~ '^[0-9a-f]{64}$'),
  visitor_hash text not null check (visitor_hash ~ '^[0-9a-f]{64}$'),
  page_kind text not null check (page_kind in ('pricing','signup','other')),
  source_kind text not null check (source_kind in ('search','social','email','qr','partner','direct_or_other')),
  created_at timestamptz not null default now()
);
create index if not exists founder_website_visits_created_idx on public.founder_website_visits(created_at);
create table if not exists public.founder_website_traffic_state (
  singleton boolean primary key default true check (singleton),
  tracking_since timestamptz not null
);
create table if not exists public.founder_website_daily_budget (
  utc_day date primary key,
  page_views integer not null check (page_views between 1 and 2500)
);
alter table public.founder_website_visits enable row level security;
alter table public.founder_website_traffic_state enable row level security;
alter table public.founder_website_daily_budget enable row level security;
revoke all on public.founder_website_visits, public.founder_website_traffic_state, public.founder_website_daily_budget from public, anon, authenticated, service_role;
grant select, insert, delete on public.founder_website_visits to service_role;
grant select, insert on public.founder_website_traffic_state to service_role;
grant select, insert, update, delete on public.founder_website_daily_budget to service_role;

create or replace function public.record_founder_website_visit(p_visitor_hash text, p_event_hash text, p_page text, p_source text)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare new_event text; accepted_count integer;
begin
  insert into public.founder_website_visits(event_hash,visitor_hash,page_kind,source_kind)
    values(p_event_hash,p_visitor_hash,p_page,p_source)
    on conflict(event_hash) do nothing returning event_hash into new_event;
  if new_event is null then return false; end if;
  -- Durable limit prevents unbounded growth across serverless instances. Duplicate
  -- event retries do not increment the counter. On cap, the entire insert rolls back.
  insert into public.founder_website_daily_budget as b(utc_day,page_views)
    values((now() at time zone 'UTC')::date,1)
    on conflict(utc_day) do update set page_views=b.page_views+1
      where b.page_views<2500 returning page_views into accepted_count;
  if accepted_count is null then raise exception 'Website traffic daily limit reached' using errcode='54000'; end if;
  insert into public.founder_website_traffic_state(singleton,tracking_since)
    values(true,now()) on conflict(singleton) do nothing;
  return true;
end $$;
revoke all on function public.record_founder_website_visit(text,text,text,text) from public, anon, authenticated, service_role;
grant execute on function public.record_founder_website_visit(text,text,text,text) to service_role;

create or replace function public.founder_website_traffic_snapshot(p_admin uuid,p_days integer default 30)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare cutoff timestamptz; result jsonb;
begin
  if p_days is null or p_days not in (7,30,90) then raise exception 'Invalid reporting window'; end if;
  if not exists(select 1 from public.admin_users where user_id=p_admin and role='super_admin') then
    raise exception 'Forbidden' using errcode='42501';
  end if;
  cutoff := now()-make_interval(days=>p_days);
  select jsonb_build_object(
    'uniqueBrowsers',count(distinct visitor_hash),
    'pageViews',count(*),
    'pricingBrowsers',count(distinct visitor_hash) filter(where page_kind='pricing'),
    'signupBrowsers',count(distinct visitor_hash) filter(where page_kind='signup'),
    'trackingSince',(select tracking_since from public.founder_website_traffic_state where singleton),
    'dailyCapReached',exists(select 1 from public.founder_website_daily_budget
      where utc_day>=(cutoff at time zone 'UTC')::date and page_views>=2500),
    'sourceViews',jsonb_build_object(
      'search',count(*) filter(where source_kind='search'),
      'social',count(*) filter(where source_kind='social'),
      'email',count(*) filter(where source_kind='email'),
      'qr',count(*) filter(where source_kind='qr'),
      'partner',count(*) filter(where source_kind='partner'),
      'direct_or_other',count(*) filter(where source_kind='direct_or_other')
    )
  ) into result from public.founder_website_visits where created_at>=cutoff and created_at<=now();
  return result;
end $$;
revoke all on function public.founder_website_traffic_snapshot(uuid,integer) from public, anon, authenticated, service_role;
grant execute on function public.founder_website_traffic_snapshot(uuid,integer) to service_role;

create or replace function public.prune_founder_website_traffic()
returns bigint language plpgsql security invoker set search_path='' as $$
declare removed bigint;
begin
  delete from public.founder_website_visits where created_at<now()-interval '90 days';
  get diagnostics removed = row_count;
  delete from public.founder_website_daily_budget where utc_day<((now()-interval '91 days') at time zone 'UTC')::date;
  return removed;
end $$;
revoke all on function public.prune_founder_website_traffic() from public, anon, authenticated, service_role;
grant execute on function public.prune_founder_website_traffic() to service_role;
commit;
