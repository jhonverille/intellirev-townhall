-- Slack-style :shortcode: so stickers can be typed inline in posts and comments,
-- not just picked as reactions.
alter table public.internal_content
  add column if not exists shortcode text;

-- Slugify: lowercase, any run of non-alphanumerics becomes a single underscore, trimmed.
-- "Party Parrot!" -> party_parrot
create or replace function public.slugify_shortcode(p_text text)
returns text
language sql
immutable
as $$
  select nullif(btrim(regexp_replace(lower(coalesce(p_text, '')), '[^a-z0-9]+', '_', 'g'), '_'), '');
$$;

-- Backfill existing stickers from their titles.
update public.internal_content
set shortcode = public.slugify_shortcode(title)
where content_type = 'sticker' and shortcode is null;

-- Shortcodes must be unique among stickers or ':fire:' would be ambiguous at render time.
-- Partial index: only stickers participate, and only when a shortcode is actually set.
drop index if exists internal_content_sticker_shortcode_unique;
create unique index internal_content_sticker_shortcode_unique
  on public.internal_content (shortcode)
  where content_type = 'sticker' and shortcode is not null;;
