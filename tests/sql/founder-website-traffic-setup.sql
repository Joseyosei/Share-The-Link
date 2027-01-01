-- Uses only a disposable PostgreSQL CI service. Never run on a live database.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create table public.admin_users (user_id uuid primary key, role text not null);
insert into public.admin_users values ('00000000-0000-4000-8000-000000000001','super_admin'),('00000000-0000-4000-8000-000000000002','admin');
grant usage on schema public to anon,authenticated,service_role;
grant select on public.admin_users to service_role;
