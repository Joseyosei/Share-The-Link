-- CANDIDATE ONLY. Never run against Share The Link production.
-- Run exclusively on a disposable test database after operator review.
-- No existing tip_settings, tips, stream_tips, connected_accounts or subscription tables touched.
begin;
create table public.tip_test_config (
  creator_id uuid primary key references auth.users(id),
  username text unique not null check(username ~ '^[a-z0-9][a-z0-9_-]{1,62}[a-z0-9]$'),
  connected_account text unique not null check(connected_account ~ '^acct_[A-Za-z0-9]{6,80}$'),
  sandbox_marker uuid not null unique,
  currency text not null check(currency in ('gbp','usd','eur')),
  amounts integer[] not null check(cardinality(amounts) between 1 and 4 and 100 <= all(amounts) and 5000 >= all(amounts) and array_position(amounts,null) is null),
  enabled boolean not null default false
);
create table public.tip_test_receipts (
  id uuid primary key,
  creator_id uuid not null references public.tip_test_config(creator_id),
  username text not null,
  connected_account text not null check(connected_account ~ '^acct_[A-Za-z0-9]{6,80}$'),
  amount integer not null check(amount between 100 and 5000),
  currency text not null check(currency in ('gbp','usd','eur')),
  claim_hash text not null check(claim_hash ~ '^[a-f0-9]{64}$'),
  stripe_session_id text unique check(stripe_session_id ~ '^cs_test_[A-Za-z0-9_]{8,200}$'),
  payment_intent_id text unique check(payment_intent_id ~ '^pi_[A-Za-z0-9]{6,200}$'),
  status text not null default 'pending' check(status in ('pending','paid','expired','failed','revoked')),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  livemode boolean not null default false check(not livemode),
  check(status <> 'paid' or (paid_at is not null and payment_intent_id is not null and stripe_session_id is not null))
);
create index tip_test_receipts_created on public.tip_test_receipts(creator_id,created_at);
create table public.tip_test_events (
  event_id text primary key check(event_id ~ '^evt_[A-Za-z0-9]{6,200}$'),
  receipt_id uuid not null references public.tip_test_receipts(id),
  observed_status text not null check(observed_status in ('paid','expired','failed','revoked')),
  created_at timestamptz not null default now()
);
alter table public.tip_test_config enable row level security;
alter table public.tip_test_receipts enable row level security;
alter table public.tip_test_events enable row level security;
revoke all on public.tip_test_config,public.tip_test_receipts,public.tip_test_events from public,anon,authenticated;
grant select,insert,update on public.tip_test_config to service_role;
grant select,insert,update on public.tip_test_receipts to service_role;
grant select,insert on public.tip_test_events to service_role;

-- One configured synthetic creator; durable cap 5 new reservations in each UTC day.
-- Repeated request must match the immutable attempt UUID, secret hash, account, amount and currency.
create function public.tip_test_reserve(p_id uuid,p_creator uuid,p_username text,p_account text,p_marker uuid,p_amount integer,p_currency text,p_hash text)
returns public.tip_test_receipts language plpgsql security invoker set search_path='' as $$
declare cfg public.tip_test_config; receipt public.tip_test_receipts;
begin
 select * into cfg from public.tip_test_config where creator_id=p_creator for update;
 if not found or not cfg.enabled or cfg.username<>p_username or cfg.connected_account<>p_account or cfg.sandbox_marker<>p_marker or cfg.currency<>p_currency or not(p_amount=any(cfg.amounts)) then
   raise exception 'TEST_FIXTURE_UNAVAILABLE';
 end if;
 if not exists (select 1 from public.profiles where user_id=p_creator and username=p_username) then raise exception 'TEST_FIXTURE_UNAVAILABLE'; end if;
 select * into receipt from public.tip_test_receipts where id=p_id;
 if found then
  if receipt.creator_id is distinct from p_creator or receipt.username is distinct from p_username or receipt.connected_account is distinct from p_account or receipt.amount is distinct from p_amount or receipt.currency is distinct from p_currency or receipt.claim_hash is distinct from p_hash then
    raise exception 'TEST_ATTEMPT_MISMATCH';
  end if;
  return receipt;
 end if;
 if (select count(*) from public.tip_test_receipts where creator_id=p_creator and created_at >= (date_trunc('day',now() at time zone 'UTC') at time zone 'UTC')) >=5 then
   raise exception 'TEST_LIMIT';
 end if;
 insert into public.tip_test_receipts(id,creator_id,username,connected_account,amount,currency,claim_hash)
 values(p_id,p_creator,p_username,p_account,p_amount,p_currency,p_hash) returning * into receipt;
 return receipt;
end $$;
revoke all on function public.tip_test_reserve(uuid,uuid,text,text,uuid,integer,text,text) from public,anon,authenticated;
grant execute on function public.tip_test_reserve(uuid,uuid,text,text,uuid,integer,text,text) to service_role;

create function public.tip_test_attach_session(p_id uuid,p_creator uuid,p_account text,p_session text)
returns public.tip_test_receipts language plpgsql security invoker set search_path='' as $$
declare r public.tip_test_receipts;
begin
 select * into r from public.tip_test_receipts where id=p_id for update;
 if not found or r.creator_id<>p_creator or r.connected_account<>p_account or r.status<>'pending' or (r.stripe_session_id is not null and r.stripe_session_id<>p_session) then raise exception 'TEST_RECEIPT_MISMATCH'; end if;
 update public.tip_test_receipts set stripe_session_id=p_session where id=p_id returning * into r;
 return r;
end $$;
revoke all on function public.tip_test_attach_session(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.tip_test_attach_session(uuid,uuid,text,text) to service_role;

-- Only provider-verified observations reach this service-only function from the signed webhook.
-- Lock each receipt and atomically deduplicate. A revoked state cannot become paid again.
create function public.tip_test_apply_event(p_id uuid,p_creator uuid,p_account text,p_session text,p_amount integer,p_currency text,p_event text,p_state text,p_intent text default null)
returns public.tip_test_receipts language plpgsql security invoker set search_path='' as $$
declare r public.tip_test_receipts; e public.tip_test_events;
begin
 select * into r from public.tip_test_receipts where id=p_id for update;
 if not found or r.livemode or r.creator_id<>p_creator or r.connected_account<>p_account or r.stripe_session_id is distinct from p_session or r.amount<>p_amount or r.currency<>p_currency or p_state not in ('paid','expired','failed','revoked') or ((p_state='paid' or p_state='revoked') and p_intent is null) or (r.payment_intent_id is not null and p_intent is not null and r.payment_intent_id<>p_intent) then raise exception 'TEST_RECEIPT_MISMATCH'; end if;
 select * into e from public.tip_test_events where event_id=p_event;
 if found then
   if e.receipt_id<>p_id then raise exception 'TEST_EVENT_MISMATCH'; end if;
   return r;
 end if;
 insert into public.tip_test_events(event_id,receipt_id,observed_status) values(p_event,p_id,p_state);
 if r.status='revoked' then return r; end if;
 if p_state='revoked' then
   update public.tip_test_receipts set status='revoked',payment_intent_id=p_intent where id=p_id returning * into r;
 elsif p_state='paid' then
   update public.tip_test_receipts set status='paid',payment_intent_id=p_intent,paid_at=coalesce(paid_at,now()) where id=p_id returning * into r;
 elsif r.status='pending' then
   update public.tip_test_receipts set status=p_state where id=p_id returning * into r;
 end if;
 return r;
end $$;
revoke all on function public.tip_test_apply_event(uuid,uuid,text,text,integer,text,text,text,text) from public,anon,authenticated;
grant execute on function public.tip_test_apply_event(uuid,uuid,text,text,integer,text,text,text,text) to service_role;
commit;
notify pgrst,'reload schema';
