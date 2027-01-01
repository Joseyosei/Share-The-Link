\set ON_ERROR_STOP on
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create table auth.users(id uuid primary key);
create table public.profiles(user_id uuid not null references auth.users(id),username text unique not null);
grant usage on schema auth to service_role;
grant select on auth.users,public.profiles to service_role;
insert into auth.users values('11111111-1111-4111-8111-111111111111'),('99999999-9999-4999-8999-999999999999');
insert into public.profiles values('11111111-1111-4111-8111-111111111111','tip-test-creator'),('99999999-9999-4999-8999-999999999999','other-creator');
\ir ../../docs/sql/tip-jar-test-preview.sql
set role service_role;
insert into public.tip_test_config(creator_id,username,connected_account,sandbox_marker,currency,amounts,enabled)
values('11111111-1111-4111-8111-111111111111','tip-test-creator','acct_fixtureA','22222222-2222-4222-8222-222222222222','gbp','{300,500,1000}',true);

do $$
declare r public.tip_test_receipts;
begin
  r := public.tip_test_reserve('33333333-3333-4333-8333-333333333333','11111111-1111-4111-8111-111111111111','tip-test-creator','acct_fixtureA','22222222-2222-4222-8222-222222222222',500,'gbp',repeat('a',64));
  if r.status<>'pending' or r.livemode then raise exception 'fixture failed'; end if;
  r := public.tip_test_reserve('33333333-3333-4333-8333-333333333333','11111111-1111-4111-8111-111111111111','tip-test-creator','acct_fixtureA','22222222-2222-4222-8222-222222222222',500,'gbp',repeat('a',64));
  if (select count(*) from public.tip_test_receipts)<>1 then raise exception 'idempotency failed'; end if;
  begin
    perform public.tip_test_reserve(r.id,r.creator_id,r.username,r.connected_account,'22222222-2222-4222-8222-222222222222',300,'gbp',repeat('a',64));
    raise exception 'wrong attempt accepted';
  exception when raise_exception then if sqlerrm<>'TEST_ATTEMPT_MISMATCH' then raise; end if; end;
  begin
    perform public.tip_test_reserve('44444444-4444-4444-8444-444444444444','99999999-9999-4999-8999-999999999999','other-creator','acct_fixtureA','22222222-2222-4222-8222-222222222222',500,'gbp',repeat('a',64));
    raise exception 'other creator accepted';
  exception when raise_exception then if sqlerrm<>'TEST_FIXTURE_UNAVAILABLE' then raise; end if; end;
  begin
    perform public.tip_test_reserve('44444444-4444-4444-8444-444444444444',r.creator_id,r.username,'acct_otherA','22222222-2222-4222-8222-222222222222',500,'gbp',repeat('a',64));
    raise exception 'other account accepted';
  exception when raise_exception then if sqlerrm<>'TEST_FIXTURE_UNAVAILABLE' then raise; end if; end;
  r := public.tip_test_attach_session(r.id,r.creator_id,r.connected_account,'cs_test_checkoutABC');
  if r.stripe_session_id<>'cs_test_checkoutABC' then raise exception 'session not persisted'; end if;
  begin
    perform public.tip_test_apply_event(r.id,r.creator_id,r.connected_account,'cs_test_wrongSession',r.amount,r.currency,'evt_fixturePaid','paid','pi_fixtureIntent');
    raise exception 'wrong session accepted';
  exception when raise_exception then if sqlerrm<>'TEST_RECEIPT_MISMATCH' then raise; end if; end;
  r := public.tip_test_apply_event(r.id,r.creator_id,r.connected_account,r.stripe_session_id,r.amount,r.currency,'evt_fixturePaid','paid','pi_fixtureIntent');
  if r.status<>'paid' or r.paid_at is null then raise exception 'signed receipt transition failed'; end if;
  r := public.tip_test_apply_event(r.id,r.creator_id,r.connected_account,r.stripe_session_id,r.amount,r.currency,'evt_fixturePaid','paid','pi_fixtureIntent');
  if (select count(*) from public.tip_test_events)<>1 then raise exception 'event duplicate'; end if;
  r := public.tip_test_apply_event(r.id,r.creator_id,r.connected_account,r.stripe_session_id,r.amount,r.currency,'evt_fixtureRefund','revoked','pi_fixtureIntent');
  r := public.tip_test_apply_event(r.id,r.creator_id,r.connected_account,r.stripe_session_id,r.amount,r.currency,'evt_fixtureLate','paid','pi_fixtureIntent');
  if r.status<>'revoked' then raise exception 'revocation overwritten'; end if;
  for i in 1..4 loop
    perform public.tip_test_reserve(gen_random_uuid(),r.creator_id,r.username,r.connected_account,'22222222-2222-4222-8222-222222222222',500,'gbp',repeat('b',64));
  end loop;
  begin
    perform public.tip_test_reserve(gen_random_uuid(),r.creator_id,r.username,r.connected_account,'22222222-2222-4222-8222-222222222222',500,'gbp',repeat('b',64));
    raise exception 'daily limit bypass';
  exception when raise_exception then if sqlerrm<>'TEST_LIMIT' then raise; end if; end;
end $$;

reset role;
do $$
begin
 if has_table_privilege('anon','public.tip_test_receipts','SELECT') or has_table_privilege('authenticated','public.tip_test_receipts','INSERT') or has_table_privilege('anon','public.tip_test_config','SELECT') or has_function_privilege('authenticated','public.tip_test_reserve(uuid,uuid,text,text,uuid,integer,text,text)','EXECUTE') or has_function_privilege('anon','public.tip_test_apply_event(uuid,uuid,text,text,integer,text,text,text,text)','EXECUTE') then
  raise exception 'test data privilege leakage';
 end if;
end $$;
set role anon;
do $$begin
 begin
  perform * from public.tip_test_receipts;
  raise exception 'anon receipt read accepted';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
set role authenticated;
do $$begin
 begin
  insert into public.tip_test_receipts(id,creator_id,username,connected_account,amount,currency,claim_hash)
  values(gen_random_uuid(),'11111111-1111-4111-8111-111111111111','tip-test-creator','acct_fixtureA',500,'gbp',repeat('a',64));
  raise exception 'authenticated insert accepted';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
select 'isolated tip test fixture passed' as verification;
\ir ../../docs/sql/rollback-tip-jar-test-preview.sql
