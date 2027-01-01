-- REVIEW ONLY: fresh additive storage for non-mutating agent previews.
-- Do not use 20261122120000_live_replays_and_agent_workflows.sql for this task.
-- The target currently has no agent_runs or agent_actions; if either exists,
-- stop and reconcile schema instead of replacing it.
begin;
create table public.agent_runs (
 id uuid primary key default gen_random_uuid(),
 workflow text not null check (workflow in ('stream-janitor','support-triage','moderation','daily-digest','post-stream','go-live-prep')),
 audience text not null check (audience in ('admin','creator')),
 user_id uuid not null references auth.users(id) on delete cascade,
 subject_id text,
 trigger text not null check (trigger in ('manual','event','cron')),
 mode text not null check (mode in ('preview','live')),
 request_id uuid not null,
 status text not null check (status in ('running','succeeded','failed')),
 summary text,
 output jsonb not null default '{}'::jsonb,
 steps jsonb not null default '[]'::jsonb,
 error text,
 tokens_in integer not null default 0 check (tokens_in>=0),
 tokens_out integer not null default 0 check (tokens_out>=0),
 created_at timestamptz not null default now(),
 finished_at timestamptz,
 unique(user_id,workflow,request_id)
);
create index agent_runs_user_created_idx on public.agent_runs(user_id,created_at desc);
create index agent_runs_workflow_created_idx on public.agent_runs(workflow,created_at desc);
create table public.agent_actions (
 id uuid primary key default gen_random_uuid(),
 run_id uuid not null references public.agent_runs(id) on delete cascade,
 action text not null,
 target_id text not null,
 payload jsonb not null default '{}'::jsonb,
 reason text,
 status text not null check(status in ('pending','rejected','executed','failed')),
 decided_by uuid references auth.users(id),
 decided_at timestamptz,
 result text,
 created_at timestamptz not null default now()
);
create index agent_actions_status_created_idx on public.agent_actions(status,created_at desc);
alter table public.agent_runs enable row level security;
alter table public.agent_actions enable row level security;
-- No browser role reads or writes. Only authenticated/role-checked server API
-- can access scoped run metadata. No executable actions are enabled.
revoke all on public.agent_runs,public.agent_actions from public,anon,authenticated;
grant select,insert,update on public.agent_runs,public.agent_actions to service_role;
commit;
