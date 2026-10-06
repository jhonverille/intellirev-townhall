-- granted_by is NEVER a parameter — deriving it from auth.uid() inside a SECURITY DEFINER
-- function is what makes a grant unforgeable.
create or replace function public.grant_badge(
  p_badge_id uuid,
  p_user_id  uuid,
  p_reason   text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_id    uuid;
begin
  if v_actor is null then
    raise exception 'Not authenticated';
  end if;

  if not exists (select 1 from profiles where id = v_actor and role = 'admin') then
    raise exception 'Only admins can grant badges';
  end if;

  if not exists (select 1 from badges where id = p_badge_id and is_active) then
    raise exception 'Badge not found or inactive';
  end if;

  if not exists (select 1 from profiles where id = p_user_id) then
    raise exception 'Recipient not found';
  end if;

  if exists (
    select 1 from user_badges
    where user_id = p_user_id and badge_id = p_badge_id and revoked_at is null
  ) then
    raise exception 'This employee already holds that badge';
  end if;

  insert into user_badges (badge_id, user_id, granted_by, reason)
    values (p_badge_id, p_user_id, v_actor, nullif(btrim(coalesce(p_reason, '')), ''))
    returning id into v_id;

  return v_id;
end;
$$;


create or replace function public.revoke_badge(p_user_badge_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor   uuid := auth.uid();
  v_user_id uuid;
  v_badge   uuid;
begin
  if v_actor is null then
    raise exception 'Not authenticated';
  end if;

  if not exists (select 1 from profiles where id = v_actor and role = 'admin') then
    raise exception 'Only admins can revoke badges';
  end if;

  update user_badges
     set revoked_at = now(), revoked_by = v_actor
   where id = p_user_badge_id and revoked_at is null
   returning user_id, badge_id into v_user_id, v_badge;

  if not found then
    raise exception 'Grant not found or already revoked';
  end if;

  -- If they were showing this badge next to their name, stop showing it.
  update profiles set featured_badge_id = null
   where id = v_user_id and featured_badge_id = v_badge;
end;
$$;


-- Shaped exactly like the existing notify_on_* triggers: declare locals, SELECT INTO,
-- one insert of (user_id, type, message, source_id).
create or replace function public.notify_on_badge_grant()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_badge_name   text;
  v_granter_name text;
begin
  select name      into v_badge_name   from badges   where id = NEW.badge_id;
  select full_name into v_granter_name from profiles where id = NEW.granted_by;

  insert into notifications (user_id, type, message, source_id)
  values (
    NEW.user_id,
    'badge_granted',
    coalesce(v_granter_name, 'An admin') || ' awarded you the "' || v_badge_name || '" badge!',
    NEW.id
  );

  return NEW;
end;
$$;

drop trigger if exists tr_notify_on_badge_grant on public.user_badges;
create trigger tr_notify_on_badge_grant
  after insert on public.user_badges
  for each row execute function notify_on_badge_grant();;
