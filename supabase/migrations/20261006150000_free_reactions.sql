-- Stickers become free reactions (phase 1 of the coin-economy pivot, 2026-10-06).
--
-- Before: a sticker had to be bought (15–20¢) before it could be used, one reaction
-- per person per post, and :shortcode: text was blocked unless you owned the sticker.
-- After: anyone can react with any sticker, several different stickers per post,
-- tapping the same one again removes it (client-side delete). The sticker shop and
-- the Employee Exchange stay in the code behind two new feature flags, both off.

------------------------------------------------------------------------------
-- 1. Several reactions per person per post (one per sticker).
------------------------------------------------------------------------------
alter table public.post_reactions
  drop constraint if exists post_reactions_user_id_post_id_key;

-- Rows with a deleted sticker (content_id null) can't collide, so a plain unique
-- constraint is enough.
alter table public.post_reactions
  add constraint post_reactions_user_post_sticker_key unique (user_id, post_id, content_id);

------------------------------------------------------------------------------
-- 2. react_to_post: no ownership check, idempotent add.
------------------------------------------------------------------------------
create or replace function public.react_to_post(p_post_id uuid, p_content_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user  uuid := auth.uid();
  v_title text;
  v_url   text;
  v_type  content_type;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  if not exists (select 1 from posts where id = p_post_id) then
    raise exception 'Post not found';
  end if;

  select title, thumbnail_url, content_type
    into v_title, v_url, v_type
    from internal_content where id = p_content_id;

  if v_title is null then
    raise exception 'Sticker not found';
  end if;

  if v_type <> 'sticker' then
    raise exception 'Only stickers can be used as reactions';
  end if;

  insert into post_reactions (user_id, post_id, content_id, sticker_title, sticker_url)
    values (v_user, p_post_id, p_content_id, v_title, v_url)
  on conflict (user_id, post_id, content_id) do nothing;
end;
$$;

------------------------------------------------------------------------------
-- 3. Summary includes content_id so the UI can tell which chip the user tapped.
--    The return type changes, so the function must be dropped first.
------------------------------------------------------------------------------
drop function if exists public.get_post_reaction_summary(uuid[]);

create function public.get_post_reaction_summary(p_post_ids uuid[])
returns table (post_id uuid, content_id uuid, sticker_title text, sticker_url text, reaction_count bigint)
language sql
stable
set search_path = public
as $$
  select r.post_id, r.content_id, r.sticker_title, r.sticker_url, count(*)
  from post_reactions r
  where r.post_id = any (p_post_ids)
  group by r.post_id, r.content_id, r.sticker_title, r.sticker_url
  order by r.post_id, count(*) desc;
$$;

grant execute on function public.get_post_reaction_summary(uuid[]) to authenticated;

------------------------------------------------------------------------------
-- 4. :shortcode: text no longer requires owning the sticker.
------------------------------------------------------------------------------
drop trigger if exists tr_enforce_sticker_ownership_posts on public.posts;
drop trigger if exists tr_enforce_sticker_ownership_comments on public.post_comments;
drop function if exists public.enforce_sticker_ownership();

------------------------------------------------------------------------------
-- 5. Feature flags for the parts that are now hidden. Admins can turn them on.
------------------------------------------------------------------------------
insert into public.platform_features (key, label, category, is_active) values
  ('sticker_shop', 'Sticker Shop', 'explore', false),
  ('exchange', 'Employee Exchange', 'explore', false)
on conflict (key) do update set label = excluded.label;
