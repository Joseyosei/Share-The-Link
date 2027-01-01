-- Synthetic fixtures only: validation, deduplication, window arithmetic, cap and privileges.
set role service_role;
do $$
declare result jsonb;
begin
  result:=public.founder_website_traffic_snapshot('00000000-0000-4000-8000-000000000001',7);
  if result->>'trackingSince' is not null or (result->>'pageViews')::int<>0 then raise exception 'expected no measured traffic before first event'; end if;
  if not public.record_founder_website_visit(repeat('a',64),repeat('1',64),'pricing','search') then raise exception 'first visit not accepted'; end if;
  if not public.record_founder_website_visit(repeat('a',64),repeat('2',64),'other','search') then raise exception 'return visit not accepted'; end if;
  if not public.record_founder_website_visit(repeat('b',64),repeat('3',64),'signup','social') then raise exception 'second browser not accepted'; end if;
  if not public.record_founder_website_visit(repeat('b',64),repeat('4',64),'other','qr') then raise exception 'second return visit not accepted'; end if;
  if public.record_founder_website_visit(repeat('c',64),repeat('1',64),'signup','partner') then raise exception 'duplicate event accepted'; end if;
  result:=public.founder_website_traffic_snapshot('00000000-0000-4000-8000-000000000001',7);
  if (result->>'uniqueBrowsers')::int<>2 or (result->>'pageViews')::int<>4
    or (result->>'pricingBrowsers')::int<>1 or (result->>'signupBrowsers')::int<>1
    or (result->'sourceViews'->>'search')::int<>2 or (result->'sourceViews'->>'social')::int<>1
    or (result->'sourceViews'->>'qr')::int<>1 or result->>'trackingSince' is null
    or (result->>'dailyCapReached')::boolean is not false then
    raise exception 'incorrect traffic snapshot: %',result;
  end if;
  if (select page_views from public.founder_website_daily_budget where utc_day=(now() at time zone 'UTC')::date)<>4 then raise exception 'duplicate consumed capacity'; end if;
  begin
    perform public.founder_website_traffic_snapshot('00000000-0000-4000-8000-000000000002',7);
    raise exception 'non-super-admin read succeeded';
  exception when insufficient_privilege then null; end;
  begin
    perform public.founder_website_traffic_snapshot('00000000-0000-4000-8000-000000000001',365);
    raise exception 'invalid window accepted';
  exception when raise_exception then if sqlerrm <> 'Invalid reporting window' then raise; end if; end;
  begin
    perform public.record_founder_website_visit('raw-identity',repeat('5',64),'other','search');
    raise exception 'invalid identifier accepted';
  exception when check_violation then null; end;
  -- Deliberately write synthetic historical rows only inside this disposable fixture.
  insert into public.founder_website_visits values(repeat('5',64),repeat('c',64),'other','email',now()-interval '10 days'),
    (repeat('6',64),repeat('d',64),'other','partner',now()-interval '92 days');
  if (public.founder_website_traffic_snapshot('00000000-0000-4000-8000-000000000001',7)->>'pageViews')::int<>4
    or (public.founder_website_traffic_snapshot('00000000-0000-4000-8000-000000000001',30)->>'pageViews')::int<>5
    or (public.founder_website_traffic_snapshot('00000000-0000-4000-8000-000000000001',90)->>'uniqueBrowsers')::int<>3 then raise exception 'rolling windows incorrect'; end if;
  if public.prune_founder_website_traffic()<>1 then raise exception 'prune returned incorrect count'; end if;
  if exists(select 1 from public.founder_website_visits where event_hash=repeat('6',64)) then raise exception 'expired event was not deleted'; end if;
  update public.founder_website_daily_budget set page_views=2500 where utc_day=(now() at time zone 'UTC')::date;
  begin
    perform public.record_founder_website_visit(repeat('e',64),repeat('7',64),'other','search');
    raise exception 'daily event limit not enforced';
  exception when program_limit_exceeded then null; end;
  if exists(select 1 from public.founder_website_visits where event_hash=repeat('7',64)) then raise exception 'cap did not roll back insert'; end if;
  if (public.founder_website_traffic_snapshot('00000000-0000-4000-8000-000000000001',7)->>'dailyCapReached')::boolean is not true then raise exception 'cap not reported'; end if;
end $$;
reset role;
set role anon;
do $$
begin
  begin perform * from public.founder_website_visits; raise exception 'anon read succeeded';
  exception when insufficient_privilege then null; end;
  begin perform public.record_founder_website_visit(repeat('f',64),repeat('8',64),'other','search'); raise exception 'anon write succeeded';
  exception when insufficient_privilege then null; end;
  begin perform public.founder_website_traffic_snapshot('00000000-0000-4000-8000-000000000001',7); raise exception 'anon aggregate succeeded';
  exception when insufficient_privilege then null; end;
  begin perform public.prune_founder_website_traffic(); raise exception 'anon prune succeeded';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set role authenticated;
do $$
begin
  begin perform * from public.founder_website_daily_budget; raise exception 'authenticated budget read succeeded';
  exception when insufficient_privilege then null; end;
  begin perform * from public.founder_website_traffic_state; raise exception 'authenticated state read succeeded';
  exception when insufficient_privilege then null; end;
  begin perform public.founder_website_traffic_snapshot('00000000-0000-4000-8000-000000000001',7); raise exception 'authenticated impersonation succeeded';
  exception when insufficient_privilege then null; end;
  begin perform public.record_founder_website_visit(repeat('f',64),repeat('8',64),'other','search'); raise exception 'authenticated write succeeded';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select 'Founder website traffic SQL acceptance passed' as result;
