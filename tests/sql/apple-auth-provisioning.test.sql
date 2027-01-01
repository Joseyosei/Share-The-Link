\set ON_ERROR_STOP on
-- Isolated PostgreSQL fixture, not a hosted Supabase environment.
create role anon nologin;
create role authenticated nologin;
create schema auth;
create table auth.users (
 id uuid primary key,
 email text,
 raw_user_meta_data jsonb,
 raw_app_meta_data jsonb
);
create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid;
$$;
create function auth.jwt() returns jsonb language sql stable as $$
 select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb);
$$;
grant usage on schema auth, public to anon, authenticated;
grant execute on function auth.uid(), auth.jwt() to anon, authenticated;
create table public.profiles(id uuid default gen_random_uuid() primary key,user_id uuid unique not null references auth.users(id),username text unique,full_name text,avatar_url text,bio text);
alter table public.profiles enable row level security;
create policy view_profiles on public.profiles for select using (true);
create policy insert_own on public.profiles for insert with check (auth.uid()=user_id);
create policy update_own on public.profiles for update using(auth.uid()=user_id) with check(auth.uid()=user_id);
grant select on public.profiles to anon, authenticated;
grant insert,update on public.profiles to authenticated;
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
 INSERT INTO public.profiles (user_id, username, full_name, avatar_url)
 VALUES (NEW.id,LOWER(REPLACE(COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)), ' ', '')),COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),NEW.raw_user_meta_data->>'avatar_url');
 return NEW;
end;
$$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
insert into auth.users values ('11111111-1111-1111-1111-111111111111','existing@example.test','{"full_name":"Existing Owner","avatar_url":"https://example.test/avatar"}','{"provider":"email"}');
update public.profiles set bio='Original profile' where user_id='11111111-1111-1111-1111-111111111111';
\ir ../../docs/sql/apple-auth-provisioning.sql

-- Same Apple name and private relay namespace must not collide or leak.
insert into auth.users values
 ('22222222-2222-2222-2222-222222222222','opaque@privaterelay.example.test','{"full_name":"Existing Owner","username":"existingowner","avatar_url":"https://example.test/private"}','{"provider":"apple","providers":["apple"]}'),
 ('33333333-3333-3333-3333-333333333333',null,'{}','{"provider":"apple","providers":["apple"]}'),
 ('44444444-4444-4444-4444-444444444444','newuser@example.test','{"provider":"apple","full_name":"New Email"}','{"provider":"email","providers":["email"]}');

do $$begin
 if (select count(*) from public.profiles)<>4 then raise exception 'unexpected profile count'; end if;
 if not exists(select 1 from public.profiles where user_id='11111111-1111-1111-1111-111111111111' and username='existingowner' and bio='Original profile' and full_name='Existing Owner') then raise exception 'existing profile overwritten'; end if;
 if (select count(*) from public.profiles where user_id in ('22222222-2222-2222-2222-222222222222','33333333-3333-3333-3333-333333333333') and username is null and full_name is null and avatar_url is null)<>2 then raise exception 'Apple profile leaked or collided'; end if;
 if not exists(select 1 from public.profiles where user_id='44444444-4444-4444-4444-444444444444' and username='newemail' and full_name='New Email') then raise exception 'non-Apple behavior changed or forged provider trusted'; end if;
end$$;
set role anon;
do $$begin
 if not public.apple_signup_ready() then raise exception 'readiness missing'; end if;
 begin
   perform public.complete_apple_profile('attack','Attacker');
   raise exception 'anonymous call unexpectedly allowed';
 exception when insufficient_privilege then null; end;
end$$;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','44444444-4444-4444-4444-444444444444',false);
select set_config('request.jwt.claims','{"app_metadata":{"provider":"email"},"user_metadata":{"provider":"apple"}}',false);
do $$begin
 begin
   perform public.complete_apple_profile('forged','Forged Provider');
   raise exception 'non-Apple RPC unexpectedly allowed';
 exception when insufficient_privilege then null; end;
end$$;
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',false);
select set_config('request.jwt.claims','{"app_metadata":{"provider":"apple","providers":["apple"]}}',false);
do $$begin
 begin perform public.complete_apple_profile('dashboard','Public Name'); raise exception 'reserved handle allowed'; exception when invalid_parameter_value then null; end;
 begin perform public.complete_apple_profile('goodhandle','private@example.test');raise exception 'email allowed as public name'; exception when invalid_parameter_value then null; end;
 begin perform public.complete_apple_profile('existingowner','Other Name');raise exception 'duplicate handle allowed';exception when unique_violation then null; end;
 if public.complete_apple_profile('chosenhandle','Chosen Name')<>'chosenhandle' then raise exception 'valid setup did not confirm'; end if;
 begin perform public.complete_apple_profile('differenthandle','Overwrite');raise exception 'replay allowed';exception when raise_exception then
   if SQLERRM<>'Profile already configured or unavailable' then raise; end if;
 end;
end$$;
select set_config('request.jwt.claim.sub','33333333-3333-3333-3333-333333333333',false);
do $$begin
 begin perform public.complete_apple_profile('chosenhandle','Another User');raise exception 'cross-account handle taken';exception when unique_violation then null; end;
 if public.complete_apple_profile('secondhandle','Second Name')<>'secondhandle' then raise exception 'missing email setup failed'; end if;
end$$;
reset role;
do $$begin
 if not exists(select 1 from public.profiles where user_id='22222222-2222-2222-2222-222222222222' and username='chosenhandle' and full_name='Chosen Name') then raise exception 'original Apple profile mutated'; end if;
 if not exists(select 1 from public.profiles where user_id='11111111-1111-1111-1111-111111111111' and username='existingowner' and bio='Original profile' and full_name='Existing Owner') then raise exception 'existing email profile mutated'; end if;
end$$;
\echo Apple signup trigger and profile RPC fixture assertions passed.
