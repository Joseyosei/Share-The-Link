\set ON_ERROR_STOP on
-- Disposable database only. No production URL, credentials, or records.
create schema auth;
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create table auth.users(id uuid primary key);
create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
\ir ../../scripts/create-booking-tables.sql
grant select,insert,update,delete on all tables in schema public to anon,authenticated,service_role;
\ir ../../supabase/migrations/20270101015200_free_booking_request_preview.sql

insert into auth.users values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
insert into public.booking_services(id,creator_id,title,duration,price,currency) values
('00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000001','Free fixture',60,0,'GBP'),
('00000000-0000-4000-8000-000000000012','00000000-0000-4000-8000-000000000001','Paid fixture',30,15,'GBP'),
('00000000-0000-4000-8000-000000000013','00000000-0000-4000-8000-000000000002','Other creator fixture',30,0,'GBP'),
('00000000-0000-4000-8000-000000000014','00000000-0000-4000-8000-000000000001','Free fixture short',30,0,'GBP');
insert into public.creator_availability(creator_id,day_of_week,start_time,end_time)
select '00000000-0000-4000-8000-000000000001',n,'09:00','12:00' from generate_series(0,6) n;
insert into public.creator_blocked_dates(creator_id,blocked_date)
values ('00000000-0000-4000-8000-000000000001',(now() at time zone 'UTC')::date+3);

set role anon;
do $$
declare day date:=(now() at time zone 'UTC')::date+2;
  owner uuid:='00000000-0000-4000-8000-000000000001';
  gratis uuid:='00000000-0000-4000-8000-000000000011';
  paid uuid:='00000000-0000-4000-8000-000000000012';
  other uuid:='00000000-0000-4000-8000-000000000013';
  short uuid:='00000000-0000-4000-8000-000000000014';
begin
  if public.get_free_booking_slots(owner,gratis,day) <> array['09:00','09:30','10:00','10:30','11:00'] then raise exception 'unexpected free slots'; end if;
  if cardinality(public.get_free_booking_slots(owner,gratis,day+1))<>0 then raise exception 'blocked day visible'; end if;
  if cardinality(public.get_free_booking_slots(owner,paid,day))<>0 then raise exception 'paid service available'; end if;
  if cardinality(public.get_free_booking_slots(owner,other,day))<>0 then raise exception 'cross-owner service available'; end if;
  if public.request_free_booking(owner,paid,day,'09:00','Fixture','fixture@example.invalid','') then raise exception 'paid request accepted'; end if;
  if public.request_free_booking(owner,other,day,'09:00','Fixture','fixture@example.invalid','') then raise exception 'cross-owner request accepted'; end if;
  if public.request_free_booking(owner,gratis,day+1,'09:00','Fixture','fixture@example.invalid','') then raise exception 'blocked day request accepted'; end if;
  if public.request_free_booking(owner,gratis,day,'08:00','Fixture','fixture@example.invalid','') then raise exception 'outside hours accepted'; end if;
  if public.request_free_booking(owner,gratis,day,'09:00','Fixture','invalid','') then raise exception 'bad email accepted'; end if;
  if not public.request_free_booking(owner,gratis,day,'09:00','Fixture','fixture@example.invalid','') then raise exception 'free request rejected'; end if;
  if public.request_free_booking(owner,short,day,'09:30','Fixture','another@example.invalid','') then raise exception 'overlapping request accepted'; end if;
  if public.request_free_booking(owner,gratis,day,'09:00','Fixture','fixture@example.invalid','') then raise exception 'duplicate accepted'; end if;
  if not public.request_free_booking(owner,short,day,'10:00','Fixture','later@example.invalid','') then raise exception 'adjacent request rejected'; end if;
  if exists(select 1 from public.bookings) then raise exception 'anonymous booking data exposed'; end if;
  begin
    insert into public.bookings(creator_id,client_name,client_email,booking_date,booking_time,status,amount,payment_status)
    values (owner,'Fake','fake@example.invalid',day,'11:00','confirmed',999,'paid');
    raise exception 'direct untrusted insert accepted';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
do $$ begin
  if exists(select 1 from public.bookings) then raise exception 'cross-tenant booking data exposed'; end if;
  begin
    insert into public.bookings(creator_id,client_name,client_email,booking_date,booking_time)
    values ('00000000-0000-4000-8000-000000000001','Fake','fake@example.invalid',(now() at time zone 'UTC')::date+2,'11:00');
    raise exception 'authenticated direct insert accepted';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

do $$ begin
  if (select count(*) from public.bookings where status='pending' and amount=0 and payment_status='free') <> 2 then raise exception 'incorrect request state'; end if;
  if (select count(*) from public.bookings) <> 2 then raise exception 'unexpected records'; end if;
end $$;
