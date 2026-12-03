-- Checkout stays test-only until the Stripe Connect flow is verified separately.
alter table public.tips
  add column if not exists stripe_session_id text,
  add column if not exists stripe_connected_account_id text,
  add column if not exists is_test boolean not null default false;

create unique index if not exists idx_tips_checkout_session
  on public.tips (stripe_session_id) where stripe_session_id is not null;
create index if not exists idx_tips_connect_payment
  on public.tips (stripe_connected_account_id, stripe_payment_id) where stripe_payment_id is not null;

-- Only the server may insert/change/remove a payment record. Creators still see
-- their own records via the existing RLS select policy.
revoke insert, update, delete on public.tips from anon, authenticated;
grant select, insert, update, delete on public.tips to service_role;
