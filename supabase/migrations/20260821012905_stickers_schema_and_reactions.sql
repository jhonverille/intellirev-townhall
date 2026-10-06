-- Stickers have no content_url — it exists for movies/games as a watch/play destination.
alter table public.internal_content
  alter column content_url drop not null;

-- notify_on_new_perk broadcasts one notification per active user on every internal_content insert.
-- Stickers are shop stock, not a headline announcement — guard it before any sticker is created,
-- or seeding a pack fans out a wave of "New Office Perk" notices to the whole company.
create or replace function public.notify_on_new_perk()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if NEW.content_type = 'sticker' then
    return NEW;
  end if;

  insert into public.notifications (user_id, type, message, source_id)
  select id, 'new_perk', 'New Office Perk available: ' || NEW.title, NEW.id
  from public.profiles
  where is_active = true;

  return NEW;
end;
$$;


-- Mirrors post_likes(id, user_id, post_id, created_at) plus a snapshot of the sticker used.
-- content_id is nullable/ON DELETE SET NULL and the sticker's title/url are copied onto the row
-- at react time — the same denormalize-at-write pattern marketplace_items already uses for listings.
-- This means a reaction is a historical event, not an ongoing ownership claim: selling the sticker
-- later does not retroactively invalidate reactions you already made with it.
create table if not exists public.post_reactions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  post_id       uuid not null references public.posts(id)    on delete cascade,
  content_id    uuid references public.internal_content(id)  on delete set null,
  sticker_title text not null,
  sticker_url   text,
  created_at    timestamptz not null default now(),
  unique (user_id, post_id)
);

create index if not exists post_reactions_post_id_idx on public.post_reactions (post_id);
create index if not exists post_reactions_user_id_idx on public.post_reactions (user_id);

alter table public.post_reactions enable row level security;

drop policy if exists "Anyone can view post reactions" on public.post_reactions;
create policy "Anyone can view post reactions"
  on public.post_reactions for select using (true);

-- No INSERT/UPDATE policy — react_to_post is the only write path, since it needs to verify the
-- sticker is actually owned. DELETE is a plain policy (removing your own reaction needs no RPC).
drop policy if exists "Users can remove their own reaction" on public.post_reactions;
create policy "Users can remove their own reaction"
  on public.post_reactions for delete using (auth.uid() = user_id);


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

  if not exists (
    select 1 from user_inventory where user_id = v_user and content_id = p_content_id
  ) then
    raise exception 'You do not own this sticker';
  end if;

  insert into post_reactions (user_id, post_id, content_id, sticker_title, sticker_url)
    values (v_user, p_post_id, p_content_id, v_title, v_url)
  on conflict (user_id, post_id) do update
    set content_id    = excluded.content_id,
        sticker_title = excluded.sticker_title,
        sticker_url   = excluded.sticker_url,
        created_at    = now();
end;
$$;


-- Batched aggregation for a whole page of posts at once — this is what keeps the reaction
-- fetch to one query per page instead of one query per post.
create or replace function public.get_post_reaction_summary(p_post_ids uuid[])
returns table (post_id uuid, sticker_title text, sticker_url text, reaction_count bigint)
language sql
stable
security invoker
set search_path = public
as $$
  select r.post_id, r.sticker_title, r.sticker_url, count(*)
  from post_reactions r
  where r.post_id = any (p_post_ids)
  group by r.post_id, r.sticker_title, r.sticker_url
  order by r.post_id, count(*) desc;
$$;


-- Shaped exactly like notify_on_like: resolve names, self-skip, one insert.
create or replace function public.notify_on_reaction()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_post_author_id uuid;
  v_reactor_name   text;
begin
  select author_id into v_post_author_id from posts where id = NEW.post_id;
  select full_name into v_reactor_name from profiles where id = NEW.user_id;

  if v_post_author_id != NEW.user_id then
    insert into notifications (user_id, type, message, source_id)
    values (
      v_post_author_id,
      'post_reaction',
      coalesce(v_reactor_name, 'Someone') || ' reacted ' || NEW.sticker_title || ' to your post.',
      NEW.post_id
    );
  end if;

  return NEW;
end;
$$;

drop trigger if exists tr_notify_on_reaction on public.post_reactions;
create trigger tr_notify_on_reaction
  after insert on public.post_reactions
  for each row execute function notify_on_reaction();;
