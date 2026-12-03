-- Disposable test data only. Run AFTER ai_connector_profiles migration in a
-- throwaway DB with the application's table structure. Always rolls back.
begin;
insert into auth.users (id, email) values
  ('ba000000-0000-4000-8000-000000000001', 'mcpfixtureone@example.invalid'),
  ('ba000000-0000-4000-8000-000000000002', 'mcpfixturetwo@example.invalid');
insert into public.profiles (user_id, username, full_name, bio)
values
  ('ba000000-0000-4000-8000-000000000001', 'mcpfixtureone', 'Fixture Workshops', 'Public bio'),
  ('ba000000-0000-4000-8000-000000000002', 'mcpfixturetwo', 'Not Shared', 'Not in connector')
on conflict (username) do update set full_name = excluded.full_name, bio = excluded.bio;

insert into public.links (user_id, title, url, type, is_active, position, schedule_start, schedule_end)
values
  ('ba000000-0000-4000-8000-000000000001', 'Fixture booking', 'https://example.com/workshop', 'standard', true, 1, now() - interval '1 hour', now() + interval '1 hour'),
  ('ba000000-0000-4000-8000-000000000001', 'Fixture replay', 'https://example.com/replay', 'standard', true, 2, null, null),
  ('ba000000-0000-4000-8000-000000000001', 'Future', 'https://example.com/later', 'standard', true, 3, now() + interval '1 hour', null),
  ('ba000000-0000-4000-8000-000000000001', 'Ended', 'https://example.com/ended', 'standard', true, 4, null, now() - interval '1 hour'),
  ('ba000000-0000-4000-8000-000000000001', 'Draft', 'https://example.com/draft', 'standard', false, 5, null, null),
  ('ba000000-0000-4000-8000-000000000001', 'Embed', 'https://example.com/embed', 'video', true, 6, null, null),
  ('ba000000-0000-4000-8000-000000000001', 'Credentials', 'https://user:pass@example.com/', 'standard', true, 7, null, null),
  ('ba000000-0000-4000-8000-000000000001', 'Email', 'mailto:test@example.com', 'standard', true, 8, null, null);

set local role anon;
do $$ begin
  if exists (select from public.get_ai_connector_profile('mcpfixtureone')) then
    raise exception 'Connector sharing must be off by default';
  end if;
  if has_table_privilege(current_user, 'public.ai_connector_profiles', 'select') then
    raise exception 'Anonymous users can list owner IDs';
  end if;
end $$;
reset role;

select set_config('request.jwt.claim.sub', 'ba000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"ba000000-0000-4000-8000-000000000001"}', true);
set local role authenticated;
insert into public.ai_connector_profiles values ('ba000000-0000-4000-8000-000000000001');
do $$ begin
  begin
    insert into public.ai_connector_profiles values ('ba000000-0000-4000-8000-000000000002');
    raise exception 'Owner wrote a different creator’s setting';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

set local role anon;
do $$
declare profile record;
begin
  select * into strict profile from public.get_ai_connector_profile('mcpfixtureone');
  if jsonb_array_length(profile.links) <> 2
    or profile.links->0->>'title' <> 'Fixture booking'
    or profile.links->1->>'title' <> 'Fixture replay'
  then raise exception 'Public link filtering or ordering failed'; end if;
  if exists (select from public.get_ai_connector_profile('mcpfixturetwo'))
    or exists (select from public.get_ai_connector_profile('unknownfixture'))
  then raise exception 'Non-opted-in or unknown profile leaked'; end if;
end $$;
reset role;

set local role authenticated;
delete from public.ai_connector_profiles where user_id = 'ba000000-0000-4000-8000-000000000001';
reset role;

set local role anon;
do $$ begin
  if exists (select from public.get_ai_connector_profile('mcpfixtureone')) then
    raise exception 'Revocation did not stop public lookup';
  end if;
end $$;
reset role;
rollback;
