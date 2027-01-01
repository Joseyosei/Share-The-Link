\set ON_ERROR_STOP on
-- Isolated PostgreSQL sandbox only.
create schema auth;
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create table auth.users(id uuid primary key);
grant usage on schema public,auth to anon,authenticated,service_role;
insert into auth.users values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
\ir ../../docs/sql/agent-preview-staging.sql
set role service_role;
insert into public.agent_runs(id,workflow,audience,user_id,trigger,mode,request_id,status)
values ('00000000-0000-4000-8000-000000000011','stream-janitor','admin','00000000-0000-4000-8000-000000000001','manual','preview','00000000-0000-4000-8000-000000000021','running');
do $$ begin
 begin
 insert into public.agent_runs(workflow,audience,user_id,trigger,mode,request_id,status)
 values ('stream-janitor','admin','00000000-0000-4000-8000-000000000001','manual','preview','00000000-0000-4000-8000-000000000021','running');
 raise exception 'duplicate run accepted';
 exception when unique_violation then null;
 end;
end $$;
do $$ begin
 begin
 insert into public.agent_runs(workflow,audience,user_id,trigger,mode,request_id,status)
 values ('stream-janitor','admin','00000000-0000-4000-8000-000000000001','manual','live','00000000-0000-4000-8000-000000000022','running');
 raise exception 'live run accepted';
 exception when check_violation then null;
 end;
end $$;
update public.agent_runs set status='succeeded',summary='Synthetic preview',finished_at=now()
where id='00000000-0000-4000-8000-000000000011' and status='running' and mode='preview';
insert into public.agent_actions(id,run_id,action,target_id,status)
values ('00000000-0000-4000-8000-000000000031','00000000-0000-4000-8000-000000000011','fixture_only','synthetic','pending');
do $$ begin
 begin
 update public.agent_actions set status='executed' where id='00000000-0000-4000-8000-000000000031';
 raise exception 'executable action accepted';
 exception when check_violation then null;
 end;
end $$;
update public.agent_actions set status='rejected',decided_by='00000000-0000-4000-8000-000000000001',decided_at=now()
where id='00000000-0000-4000-8000-000000000031' and status='pending';
do $$ declare n int; begin
 update public.agent_actions set status='executed' where id='00000000-0000-4000-8000-000000000031' and status='pending';
 get diagnostics n=row_count;
 if n<>0 then raise exception 'duplicate action claim'; end if;
end $$;
reset role;
set role anon;
do $$ begin
 begin perform id from public.agent_runs; raise exception 'anon read allowed'; exception when insufficient_privilege then null; end;
 begin update public.agent_actions set status='executed'; raise exception 'anon update allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set role authenticated;
do $$ begin
 begin perform id from public.agent_actions; raise exception 'browser read allowed'; exception when insufficient_privilege then null; end;
 begin insert into public.agent_runs(workflow,audience,user_id,trigger,mode,request_id,status)
 values ('stream-janitor','admin','00000000-0000-4000-8000-000000000001','manual','preview','00000000-0000-4000-8000-000000000022','running');
 raise exception 'browser write allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if (select count(*) from public.agent_runs where status='succeeded' and mode='preview')<>1 then raise exception 'lost stored preview'; end if;
 if (select count(*) from public.agent_actions where status='rejected')<>1 then raise exception 'incorrect proposal state'; end if;
 if exists(select 1 from public.agent_runs where mode='live') then raise exception 'unexpected executable run'; end if;
end $$;
