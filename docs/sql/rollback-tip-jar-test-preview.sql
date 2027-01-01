-- Disposable fixture ONLY. Destructive to the test ledger: export test evidence first.
-- This removes only the named new test-tip objects, never existing production data.
begin;
drop function public.tip_test_apply_event(uuid,uuid,text,text,integer,text,text,text,text);
drop function public.tip_test_attach_session(uuid,uuid,text,text);
drop function public.tip_test_reserve(uuid,uuid,text,text,uuid,integer,text,text);
drop table public.tip_test_events;
drop table public.tip_test_receipts;
drop table public.tip_test_config;
commit;
notify pgrst,'reload schema';
