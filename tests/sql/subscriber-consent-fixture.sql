-- Isolated CI fixture contains only fictional identities. Never execute against a live project.
do $$ begin
 if not exists(select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
 if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
 if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
end $$;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;
grant usage on schema public,auth to anon,authenticated,service_role;
grant execute on function auth.uid() to authenticated;
create table auth.users(id uuid primary key);
insert into auth.users values ('10000000-0000-0000-0000-000000000001'),('10000000-0000-0000-0000-000000000002');
create table public.profiles(user_id uuid references auth.users,username text unique);
insert into public.profiles values ('10000000-0000-0000-0000-000000000001','fictional-one'),('10000000-0000-0000-0000-000000000002','fictional-two');
grant select on public.profiles to service_role;
create table public.subscribers(
 id uuid default gen_random_uuid() primary key,creator_id uuid not null references auth.users,
 email text not null,name text,source text default 'profile',subscribed_at timestamptz default now(),
 unsubscribed_at timestamptz,is_active boolean default true,tags text[] default '{}',unique(creator_id,email)
);
alter table public.subscribers enable row level security;
create policy "Users can manage their own subscribers" on public.subscribers for all using(auth.uid()=creator_id);
grant all on public.subscribers to anon,authenticated,service_role;
create function public.subscribe_to_creator(creator_username text, subscriber_email text, subscriber_name text default null)
 returns boolean language sql security definer as $$ select true $$;
insert into public.subscribers(creator_id,email,name,is_active) values
 ('10000000-0000-0000-0000-000000000001','Legacy@Example.Invalid','Legacy fixture',true),
 ('10000000-0000-0000-0000-000000000002','two@example.invalid','Other owner',true);
