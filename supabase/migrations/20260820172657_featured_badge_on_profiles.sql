alter table public.profiles
  add column if not exists featured_badge_id uuid references public.badges(id) on delete set null;


-- profiles carries a permissive "Users can edit their own profiles" UPDATE policy, so a user could
-- otherwise set featured_badge_id to a badge they were never granted — fake recognition, which is
-- exactly what the badge design exists to prevent. Enforce at the table so no write path can bypass
-- it, rather than trusting the RPC to be the only writer.
create or replace function public.validate_featured_badge()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if NEW.featured_badge_id is not null
     and NEW.featured_badge_id is distinct from OLD.featured_badge_id then
    if not exists (
      select 1 from user_badges
      where user_id = NEW.id
        and badge_id = NEW.featured_badge_id
        and revoked_at is null
    ) then
      raise exception 'You can only feature a badge you have been awarded';
    end if;
  end if;
  return NEW;
end;
$$;

drop trigger if exists tr_validate_featured_badge on public.profiles;
create trigger tr_validate_featured_badge
  before update on public.profiles
  for each row execute function validate_featured_badge();


create or replace function public.set_featured_badge(p_badge_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  -- null clears the featured badge; the BEFORE UPDATE trigger validates the non-null case.
  update profiles set featured_badge_id = p_badge_id where id = v_user;
end;
$$;;
