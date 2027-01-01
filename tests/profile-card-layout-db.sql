\set ON_ERROR_STOP on
-- Disposable PostgreSQL fixture ONLY; minimal matching schema and auth.uid emulator.
create schema auth;
create role anon nologin;
create role authenticated nologin;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth to anon,authenticated;
grant execute on function auth.uid() to anon,authenticated;
create table public.profiles(user_id uuid primary key,username text not null unique);
create table public.appearance_settings(user_id uuid primary key,layout_mode text);
create table public.links(id uuid primary key,user_id uuid not null,is_active boolean not null,schedule_start timestamptz,schedule_end timestamptz,position integer);
insert into auth.users values ('aaaaaaaa-0000-4000-8000-000000000001'),('bbbbbbbb-0000-4000-8000-000000000002');
insert into public.profiles values ('aaaaaaaa-0000-4000-8000-000000000001','owner-a'),('bbbbbbbb-0000-4000-8000-000000000002','owner-b');
insert into public.appearance_settings values ('aaaaaaaa-0000-4000-8000-000000000001','gallery'),('bbbbbbbb-0000-4000-8000-000000000002','gallery');
insert into public.links values
 ('10000000-0000-4000-8000-000000000001','aaaaaaaa-0000-4000-8000-000000000001',true,null,null,1),
 ('10000000-0000-4000-8000-000000000002','aaaaaaaa-0000-4000-8000-000000000001',true,now()+interval '1 day',null,2),
 ('10000000-0000-4000-8000-000000000003','aaaaaaaa-0000-4000-8000-000000000001',true,null,null,3),
 ('10000000-0000-4000-8000-000000000004','bbbbbbbb-0000-4000-8000-000000000002',true,null,null,1);
\ir ../scripts/profile-card-layout-stage.sql
set role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-0000-4000-8000-000000000001',false);
do $$
declare result jsonb;
begin
 result=public.publish_profile_card_layout('aaaaaaaa-0000-4000-8000-000000000001','gallery',0,'[{"id":"10000000-0000-4000-8000-000000000003","size":"feature"},{"id":"10000000-0000-4000-8000-000000000002","size":"wide"},{"id":"10000000-0000-4000-8000-000000000001","size":"small"}]');
 if result->>'revision'<>'1' then raise exception 'first publish revision wrong';end if;
 if (select count(*) from public.profile_card_layouts)<>1 then raise exception 'owner read denied';end if;
 begin
  perform public.publish_profile_card_layout('aaaaaaaa-0000-4000-8000-000000000001','gallery',0,'[]');raise exception 'stale write accepted';
 exception when serialization_failure then null;end;
 begin
  perform public.publish_profile_card_layout('aaaaaaaa-0000-4000-8000-000000000001','gallery',1,'[{"id":"10000000-0000-4000-8000-000000000004","size":"small"}]');raise exception 'other user card accepted';
 exception when insufficient_privilege then null;end;
 begin
  perform public.publish_profile_card_layout('aaaaaaaa-0000-4000-8000-000000000001','gallery',1,'[{"id":"10000000-0000-4000-8000-000000000003","size":"small"},{"id":"10000000-0000-4000-8000-000000000003","size":"feature"}]');raise exception 'duplicate accepted';
 exception when invalid_parameter_value then null;end;
 begin
  perform public.publish_profile_card_layout('aaaaaaaa-0000-4000-8000-000000000001','business-studio',0,'[]');raise exception 'unselected layout accepted';
 exception when insufficient_privilege then null;end;
 begin
  update public.profile_card_layouts set cards='[]';raise exception 'direct write accepted';
 exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','bbbbbbbb-0000-4000-8000-000000000002',false);
do $$begin
 if (select count(*) from public.profile_card_layouts)<>0 then raise exception 'cross-owner read allowed';end if;
 begin perform public.publish_profile_card_layout('aaaaaaaa-0000-4000-8000-000000000001','gallery',0,'[]');raise exception 'identity race accepted';exception when insufficient_privilege then null;end;
end $$;
reset role;
set role anon;
do $$
declare visible jsonb;
begin
 visible=public.get_public_profile_card_layout('owner-a','gallery');
 if visible<> '[{"id":"10000000-0000-4000-8000-000000000003","size":"feature"},{"id":"10000000-0000-4000-8000-000000000001","size":"small"}]'::jsonb then raise exception 'public order, size or schedule filtering wrong';end if;
 if public.get_public_profile_card_layout('owner-a','business-studio')<>'[]'::jsonb then raise exception 'unselected layout leaked';end if;
 begin perform count(*) from public.profile_card_layouts;raise exception 'anon table read allowed';exception when insufficient_privilege then null;end;
 begin perform public.publish_profile_card_layout('aaaaaaaa-0000-4000-8000-000000000001','gallery',1,'[]');raise exception 'anon publish allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
delete from public.links where id='10000000-0000-4000-8000-000000000003';
insert into public.links values ('10000000-0000-4000-8000-000000000005','aaaaaaaa-0000-4000-8000-000000000001',true,null,null,4);
set role anon;
do $$begin
 if public.get_public_profile_card_layout('owner-a','gallery')<> '[{"id":"10000000-0000-4000-8000-000000000001","size":"small"}]'::jsonb then raise exception 'deleted link leaked';end if;
end $$;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-0000-4000-8000-000000000001',false);
do $$declare r jsonb;begin
 r=public.publish_profile_card_layout('aaaaaaaa-0000-4000-8000-000000000001','gallery',1,'[{"id":"10000000-0000-4000-8000-000000000005","size":"wide"},{"id":"10000000-0000-4000-8000-000000000001","size":"small"}]');
 if r->>'revision'<>'2' then raise exception 'second publish failed';end if;
end $$;
reset role;
do $$begin if (select position from public.links where id='10000000-0000-4000-8000-000000000001')<>1 then raise exception 'legacy order changed';end if;end $$;
select 'CARD LAYOUT DATABASE CONTRACT PASSED' as result;
