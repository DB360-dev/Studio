-- =====================================================================
-- Storage buckets. All private; the app serves signed URLs.
-- Path convention:  {product_id}/{kind}/{uuid}.{ext}
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('raw',       'raw',       false, 52428800,  array['image/jpeg','image/png','image/webp','image/tiff']),
  ('masters',   'masters',   false, 52428800,  array['image/jpeg','image/png','image/webp']),
  ('generated', 'generated', false, 26214400,  array['image/jpeg','image/png','image/webp']),
  ('renders',   'renders',   false, 524288000, array['video/mp4','video/quicktime','image/jpeg','image/png'])
on conflict (id) do nothing;

create policy "signed read for members" on storage.objects for select to authenticated
  using (bucket_id in ('raw','masters','generated','renders'));

create policy "editors upload" on storage.objects for insert to authenticated
  with check (bucket_id in ('raw','masters') and public.has_role('editor','retoucher'));

create policy "editors replace" on storage.objects for update to authenticated
  using (bucket_id in ('raw','masters') and public.has_role('editor','retoucher'));

create policy "editors remove" on storage.objects for delete to authenticated
  using (bucket_id in ('raw','masters') and public.has_role('editor','retoucher'));
