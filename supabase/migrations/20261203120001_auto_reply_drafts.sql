begin;

create table if not exists public.auto_reply_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null check (platform in ('instagram', 'whatsapp', 'tiktok')),
  trigger_keyword text not null check (char_length(btrim(trigger_keyword)) between 1 and 100),
  reply_message text not null check (char_length(btrim(reply_message)) between 1 and 1000),
  include_link boolean not null default false,
  link_url text,
  is_active boolean not null default false,
  match_type text not null default 'contains' check (match_type in ('contains', 'exact', 'starts_with')),
  created_at timestamptz not null default now(),
  check (
    (not include_link and link_url is null)
    or (include_link and link_url is not null and char_length(link_url) <= 2048 and link_url ~* '^https?://[^[:space:]]+$')
  )
);

alter table public.auto_reply_rules alter column is_active set default false;
alter table public.auto_reply_rules enable row level security;

revoke all on public.auto_reply_rules from public, anon, authenticated;
grant select, insert, update, delete on public.auto_reply_rules to authenticated;

-- Also enforce ownership on installations that provisioned this table separately
-- and may have older permissive policies.
drop policy if exists auto_reply_rules_owner_scope on public.auto_reply_rules;
create policy auto_reply_rules_owner_scope
  on public.auto_reply_rules as restrictive for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists auto_reply_rules_manage_drafts on public.auto_reply_rules;
create policy auto_reply_rules_manage_drafts
  on public.auto_reply_rules for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- This dashboard has no live delivery integration. Older rows remain readable
-- and editable; authenticated clients cannot arm new or updated rules.
drop policy if exists auto_reply_rules_insert_draft_only on public.auto_reply_rules;
create policy auto_reply_rules_insert_draft_only
  on public.auto_reply_rules as restrictive for insert to authenticated
  with check (is_active is false);

drop policy if exists auto_reply_rules_update_draft_only on public.auto_reply_rules;
create policy auto_reply_rules_update_draft_only
  on public.auto_reply_rules as restrictive for update to authenticated
  with check (is_active is false);

create index if not exists auto_reply_rules_owner_date on public.auto_reply_rules (user_id, created_at desc);
commit;
notify pgrst, 'reload schema';
