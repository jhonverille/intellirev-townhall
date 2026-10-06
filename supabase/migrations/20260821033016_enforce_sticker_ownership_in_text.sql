-- Typing :fire: must require owning the Fire sticker, or the shop has no purpose.
-- This has to live in the database: a client-side check is bypassable by calling PostgREST
-- directly, exactly the way the earlier RPC actor-spoofing hole was.
--
-- Works for both `posts` and `post_comments` via to_jsonb(NEW), since the two tables name their
-- author column differently (author_id vs user_id) and only `posts` has share_comment.
create or replace function public.enforce_sticker_ownership()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row      jsonb := to_jsonb(NEW);
  v_author   uuid;
  v_text     text;
  v_unowned  text;
begin
  v_author := coalesce(v_row->>'author_id', v_row->>'user_id')::uuid;

  -- Only validate text this user actually wrote. A share copies the ORIGINAL post's content
  -- verbatim, so validating that would block you from sharing a post whose author used a
  -- sticker you don't own — the sharer's own words live in share_comment.
  if (v_row ? 'shared_post_id') and (v_row->>'shared_post_id') is not null then
    v_text := coalesce(v_row->>'share_comment', '');
  else
    v_text := coalesce(v_row->>'content', '') || ' ' || coalesce(v_row->>'share_comment', '');
  end if;

  if v_text is null or v_text = '' then
    return NEW;
  end if;

  with codes as (
    select distinct m[1] as code
    from regexp_matches(lower(v_text), ':([a-z0-9_]+):', 'g') as m
  )
  select string_agg(':' || c.code || ':', ', ' order by ':' || c.code || ':')
    into v_unowned
  from codes c
  join internal_content ic
    on lower(ic.shortcode) = c.code
   and ic.content_type = 'sticker'
  where not exists (
    select 1 from user_inventory ui
    where ui.user_id = v_author and ui.content_id = ic.id
  );

  if v_unowned is not null then
    raise exception 'You do not own % — buy it from the sticker shop to use it.', v_unowned
      using errcode = 'check_violation';
  end if;

  return NEW;
end;
$$;

drop trigger if exists tr_enforce_sticker_ownership_posts on public.posts;
create trigger tr_enforce_sticker_ownership_posts
  before insert or update of content, share_comment on public.posts
  for each row execute function enforce_sticker_ownership();

drop trigger if exists tr_enforce_sticker_ownership_comments on public.post_comments;
create trigger tr_enforce_sticker_ownership_comments
  before insert or update of content on public.post_comments
  for each row execute function enforce_sticker_ownership();;
