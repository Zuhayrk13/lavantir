-- Photo storage. The buckets are public, so photos open by their URL (the paths are random), but
-- nobody can list what is stored. You can only upload into and delete from your own folder:
-- <bucket>/<your user id>/<file>. Admins can delete any photo (e.g. of a post they removed).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('spot-photos', 'spot-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('post-photos', 'post-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "see your own photos; admins see all" on storage.objects for select to authenticated
  using (
    bucket_id in ('avatars', 'spot-photos', 'post-photos')
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

create policy "upload into your own folder" on storage.objects for insert to authenticated
  with check (
    bucket_id in ('avatars', 'spot-photos', 'post-photos')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "replace your own photos" on storage.objects for update to authenticated
  using (bucket_id in ('avatars', 'spot-photos', 'post-photos') and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id in ('avatars', 'spot-photos', 'post-photos') and (storage.foldername(name))[1] = auth.uid()::text);

create policy "delete your own photos; admins delete any" on storage.objects for delete to authenticated
  using (
    bucket_id in ('avatars', 'spot-photos', 'post-photos')
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );
