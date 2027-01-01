-- Safe rollback/pause: stop new calls and retain all consent and suppression evidence.
-- Does not restore insecure legacy signup/reactivation/deletion.
begin;
revoke execute on function public.creator_email_request_v1(text,uuid,text,text,text,text) from service_role;
-- Keep withdrawal available to owners through the authenticated server path.
-- No rows or consent columns removed; review before re-enabling writes.
commit;
