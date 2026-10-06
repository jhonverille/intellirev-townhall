create or replace function public.increment_shares_count(post_id uuid)
returns integer
language sql
security invoker
set search_path = public
as $$
  update public.posts
  set shares_count = coalesce(shares_count, 0) + 1
  where id = post_id
  returning shares_count;
$$;;
