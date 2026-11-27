-- NOTE v70 profile image storage
-- Run in Supabase Dashboard > SQL Editor before deploying.
-- This creates a public bucket for profile avatars. Public means avatar images can be viewed by anyone with the URL.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('note-avatars', 'note-avatars', true, 10485760, array['image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Authenticated users can manage only the file in their own UUID folder.
drop policy if exists "NOTE avatars are publicly readable" on storage.objects;
create policy "NOTE avatars are publicly readable"
  on storage.objects for select
  using (bucket_id = 'note-avatars');

drop policy if exists "NOTE users upload own avatar" on storage.objects;
create policy "NOTE users upload own avatar"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'note-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "NOTE users update own avatar" on storage.objects;
create policy "NOTE users update own avatar"
  on storage.objects for update to authenticated
  using (bucket_id = 'note-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'note-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "NOTE users delete own avatar" on storage.objects;
create policy "NOTE users delete own avatar"
  on storage.objects for delete to authenticated
  using (bucket_id = 'note-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
