-- Slack-style custom sticker art. Animated GIF/WebP/APNG are the point here, so they are
-- explicitly allowed; they animate natively in an <img>, which is what the sticker components
-- already render, so no player or special handling is needed.
--
-- 512KB cap: animated GIFs balloon quickly, and these render in a reaction grid at 40px and in
-- the feed at 20px. Slack itself caps custom emoji at 128KB; 512KB is generous for that size
-- while still keeping the picker from pulling megabytes.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'stickers', 'stickers', true, 524288,
  array['image/gif','image/png','image/jpeg','image/webp','image/apng']
)
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Anyone can view sticker art (it renders on posts for every viewer).
drop policy if exists "Sticker art is publicly readable" on storage.objects;
create policy "Sticker art is publicly readable"
  on storage.objects for select
  using (bucket_id = 'stickers');

-- Only admins can add/replace/remove it — stickers are priced shop stock, not user content.
-- (Contrast with the avatars/post_images buckets, which any authenticated user may write to.)
drop policy if exists "Admins can upload sticker art" on storage.objects;
create policy "Admins can upload sticker art"
  on storage.objects for insert
  with check (bucket_id = 'stickers' and public.is_admin());

drop policy if exists "Admins can replace sticker art" on storage.objects;
create policy "Admins can replace sticker art"
  on storage.objects for update
  using (bucket_id = 'stickers' and public.is_admin());

drop policy if exists "Admins can delete sticker art" on storage.objects;
create policy "Admins can delete sticker art"
  on storage.objects for delete
  using (bucket_id = 'stickers' and public.is_admin());;
