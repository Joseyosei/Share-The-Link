create table if not exists public.share_agent_oauth (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state_hash text not null,
  expires_at timestamptz not null
);

create table if not exists public.share_agent_linkedin (
  user_id uuid primary key references auth.users(id) on delete cascade,
  member_id text not null,
  display_name text not null,
  encrypted_token text not null,
  expires_at timestamptz not null,
  connection_id uuid not null default gen_random_uuid()
);

create table if not exists public.share_agent_posts (
  user_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  member_id text not null,
  fingerprint text not null,
  status text not null default 'sending' check (status in ('sending','published','rejected','unknown')),
  provider_id text,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);
create unique index if not exists share_agent_no_duplicate
  on public.share_agent_posts(user_id, member_id, fingerprint)
  where status in ('sending','published','unknown');

alter table public.share_agent_oauth enable row level security;
alter table public.share_agent_linkedin enable row level security;
alter table public.share_agent_posts enable row level security;
revoke all on public.share_agent_oauth, public.share_agent_linkedin, public.share_agent_posts from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.share_agent_oauth, public.share_agent_linkedin to service_role;
grant select, insert, update on public.share_agent_posts to service_role;
notify pgrst, 'reload schema';
