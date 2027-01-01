-- Must run after fixture + forward SQL on isolated PostgreSQL.
begin;
set local role service_role;
do $$
declare sid uuid; before_withdraw timestamptz;
begin
 if not public.creator_email_request_v1('fictional-one','10000000-0000-0000-0000-000000000001','NEW@example.invalid','Synthetic','instagram','launch') then raise exception 'new request failed'; end if;
 select id into sid from public.subscribers where email='new@example.invalid';
 if public.creator_email_request_v1('fictional-one','10000000-0000-0000-0000-000000000002','mismatch@example.invalid',null,null,null) then raise exception 'stale creator identity accepted'; end if;
 if sid is null or not exists(select 1 from public.subscribers where id=sid and is_active=false and consent_version='creator-email-request-v1' and consent_requested_at is not null and campaign_channel='instagram') then raise exception 'wrong state'; end if;
 if not public.creator_email_request_v1('fictional-one','10000000-0000-0000-0000-000000000001','new@example.invalid','Changed','youtube','event') then raise exception 'duplicate result differed'; end if;
 if (select count(*) from public.subscribers where lower(email)='new@example.invalid')<>1
   or not exists(select 1 from public.subscribers where id=sid and name='Synthetic' and campaign_channel='instagram') then raise exception 'duplicate overwrote record'; end if;
 if not public.creator_email_request_v1('fictional-one','10000000-0000-0000-0000-000000000001','legacy@example.invalid','Changed',null,null) then raise exception 'legacy response differed'; end if;
 if not exists(select 1 from public.subscribers where email='Legacy@Example.Invalid' and name='Legacy fixture' and is_active and consent_requested_at is null) then raise exception 'legacy was modified'; end if;
 if public.withdraw_creator_email_request_v1('10000000-0000-0000-0000-000000000002',sid) then raise exception 'cross-tenant withdrawal'; end if;
 if not public.withdraw_creator_email_request_v1('10000000-0000-0000-0000-000000000001',sid) then raise exception 'withdrawal failed'; end if;
 select unsubscribed_at into before_withdraw from public.subscribers where id=sid;
 if before_withdraw is null then raise exception 'missing withdrawal timestamp'; end if;
 perform public.creator_email_request_v1('fictional-one','10000000-0000-0000-0000-000000000001','NEW@example.invalid','Reactivate',null,null);
 perform public.withdraw_creator_email_request_v1('10000000-0000-0000-0000-000000000001',sid);
 if not exists(select 1 from public.subscribers where id=sid and unsubscribed_at=before_withdraw and not is_active and name='Synthetic') then raise exception 'withdrawal erased'; end if;
 begin
   perform public.creator_email_request_v1('fictional-one','10000000-0000-0000-0000-000000000001','random@example.invalid',null,'private@example.invalid','launch');
   raise exception 'invalid campaign accepted';
 exception when invalid_parameter_value then null; end;
end $$;
reset role;
set local role authenticated;
select set_config('test.uid','10000000-0000-0000-0000-000000000001',true);
do $$ begin
 if (select count(*) from public.subscribers) <> 2 then raise exception 'tenant read escaped'; end if;
 if coalesce(has_function_privilege(to_regprocedure('public.subscribe_to_creator(text,text,text)'),'execute'),false) or
    has_function_privilege('public.creator_email_request_v1(text,uuid,text,text,text,text)','execute') or
    has_function_privilege('public.withdraw_creator_email_request_v1(uuid,uuid)','execute') then raise exception 'direct RPC allowed'; end if;
 begin
  update public.subscribers set is_active=true; raise exception 'direct update succeeded';
 exception when insufficient_privilege then null; end;
 begin
  delete from public.subscribers; raise exception 'direct delete succeeded';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
 if coalesce(has_function_privilege(to_regprocedure('public.subscribe_to_creator(text,text,text)'),'execute'),false) then raise exception 'legacy public RPC allowed'; end if;
 begin
  perform count(*) from public.subscribers; raise exception 'public read succeeded';
 exception when insufficient_privilege then null; end;
 begin
  insert into public.subscribers(creator_id,email) values ('10000000-0000-0000-0000-000000000001','bypass@example.invalid'); raise exception 'public mutation succeeded';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
