-- Native free booking request contract. Review on a disposable PostgreSQL
-- database before application. Paid checkout and email delivery are not enabled.
begin;

-- Keep all historic records and SELECT/UPDATE/DELETE rules. Block stale clients
-- from inserting caller-supplied price, duration, status or payment status.
create policy "Booking requests require validated RPC" on public.bookings
  as restrictive for insert to anon, authenticated with check (false);

create or replace function public.get_free_booking_slots(p_creator uuid, p_service uuid, p_date date)
returns text[] language sql stable security definer set search_path = '' as $$
  with svc as (
    select duration from public.booking_services
    where id=p_service and creator_id=p_creator and is_active and price=0
      and duration between 1 and 480 and currency ~ '^[A-Z]{3}$'
  ), candidates as (
    select distinct p_date + a.start_time + n * interval '30 minutes' as start_at,
      s.duration
    from public.creator_availability a cross join svc s cross join generate_series(0,47) n
    where a.creator_id=p_creator and a.is_active and a.day_of_week=extract(dow from p_date)
      and a.start_time < a.end_time
      and p_date + a.start_time + (n*30+s.duration) * interval '1 minute' <= p_date + a.end_time
      and p_date between (now() at time zone 'UTC')::date + 1 and (now() at time zone 'UTC')::date + 90
      and not exists (select 1 from public.creator_blocked_dates d where d.creator_id=p_creator and d.blocked_date=p_date)
  )
  select coalesce(array_agg(to_char(c.start_at,'HH24:MI') order by c.start_at),array[]::text[])
  from candidates c
  where not exists (
    select 1 from public.bookings b where b.creator_id=p_creator and b.status in ('pending','confirmed')
      and b.booking_date between p_date-1 and p_date+1
      and b.booking_date+b.booking_time::time < c.start_at+c.duration*interval '1 minute'
      and b.booking_date+b.booking_time::time+b.duration*interval '1 minute' > c.start_at
  );
$$;
revoke all on function public.get_free_booking_slots(uuid,uuid,date) from public, anon, authenticated;
grant execute on function public.get_free_booking_slots(uuid,uuid,date) to anon, authenticated, service_role;

create or replace function public.request_free_booking(p_creator uuid,p_service uuid,p_date date,p_time text,p_name text,p_email text,p_notes text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare s public.booking_services%rowtype;
begin
  if p_creator is null or p_service is null or p_date is null
    or p_date not between (now() at time zone 'UTC')::date+1 and (now() at time zone 'UTC')::date+90
    or p_time is null or p_time !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    or p_name is null or char_length(btrim(p_name)) not between 1 and 120
    or p_email is null or char_length(btrim(p_email)) not between 3 and 254
    or btrim(p_email) !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    or char_length(coalesce(p_notes,''))>1000 then return false; end if;
  -- Every public request shares a creator/day lock, so two concurrent
  -- requests cannot reserve overlapping slots (including different services).
  perform pg_advisory_xact_lock(hashtextextended('stl-booking:'||p_creator::text||':'||p_date::text,0));
  select * into s from public.booking_services
    where id=p_service and creator_id=p_creator and is_active and price=0
      and duration between 1 and 480 and currency ~ '^[A-Z]{3}$' for share;
  if not found then return false; end if;
  if not (p_time=any(public.get_free_booking_slots(p_creator,p_service,p_date))) then return false; end if;
  insert into public.bookings(creator_id,service_id,client_name,client_email,client_notes,
    booking_date,booking_time,duration,status,amount,currency,payment_status)
  values(p_creator,s.id,btrim(p_name),lower(btrim(p_email)),coalesce(p_notes,''),
    p_date,p_time,s.duration,'pending',0,s.currency,'free');
  return true;
end;
$$;
revoke all on function public.request_free_booking(uuid,uuid,date,text,text,text,text) from public, anon, authenticated;
grant execute on function public.request_free_booking(uuid,uuid,date,text,text,text,text) to anon, authenticated, service_role;
commit;
