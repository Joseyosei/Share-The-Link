-- Dedicated public storage for opt-in profile wallpapers. Only exact-file URLs are public.
begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('background-images', 'background-images', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif']::text[])
on conflict (id) do update
set file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types
where storage.buckets.public is true;

do $$
begin
  if not exists (select 1 from storage.buckets where id = 'background-images' and public is true) then
    raise exception 'Refusing to change visibility of an existing private background bucket';
  end if;
end $$;

drop policy if exists "STL background media upload guard" on storage.objects;
create policy "STL background media upload guard" on storage.objects
  as restrictive for all to public
  using (bucket_id <> 'background-images')
  with check (
    bucket_id <> 'background-images' or
    ((select auth.uid()) is not null and
     storage.foldername(name) = array['backgrounds', (select auth.uid())::text])
  );

drop policy if exists "STL own background media insert" on storage.objects;
create policy "STL own background media insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'background-images' and (select auth.uid()) is not null and
    storage.foldername(name) = array['backgrounds', (select auth.uid())::text]
  );

commit;
