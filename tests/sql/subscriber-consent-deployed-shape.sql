-- Adjust the synthetic repository fixture to match read-only deployed schema metadata.
alter table public.subscribers drop column unsubscribed_at;
alter table public.subscribers alter column creator_id drop not null;
drop function public.subscribe_to_creator(text,text,text);
drop policy "Users can manage their own subscribers" on public.subscribers;
create policy "Anyone can subscribe" on public.subscribers for insert with check (true);
create policy "Creators delete own subscribers" on public.subscribers for delete using(creator_id=auth.uid());
create policy "Creators read own subscribers" on public.subscribers for select using(creator_id=auth.uid());
