-- Only use if deliberately reverting to the earlier application contract.
-- Direct anonymous INSERT then follows the earlier existing RLS policies again.
-- Never use as a substitute for a validated new booking API.
begin;
drop policy if exists "Booking requests require validated RPC" on public.bookings;
drop function if exists public.request_free_booking(uuid,uuid,date,text,text,text,text);
drop function if exists public.get_free_booking_slots(uuid,uuid,date);
commit;
