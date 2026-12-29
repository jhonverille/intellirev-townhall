-- Security regression suite for the Townhall database. Run with `npm run test:db`.
--
-- Each check prints PASS or FAIL. "E" checks replay an exploit that must be blocked;
-- "H" checks are normal flows that must keep working. Everything runs inside one
-- transaction that is rolled back.
--
-- Identities are switched the way PostgREST does it: SET ROLE authenticated/anon plus
-- request.jwt.claims, so RLS policies and auth.uid() behave as they do for API calls.
\set QUIET on
\pset tuples_only on
\set alice '11111111-1111-1111-1111-111111111111'
\set bob   '22222222-2222-2222-2222-222222222222'
\set admin '33333333-3333-3333-3333-333333333333'
\set evil  '44444444-4444-4444-4444-444444444444'
\set newbie '55555555-5555-5555-5555-555555555555'

BEGIN;

-- ---------- fixtures (as superuser) ----------
insert into auth.users (id, email, raw_user_meta_data) values
  (:'alice', 'alice@test', '{"full_name":"Alice"}'),
  (:'bob',   'bob@test',   '{"full_name":"Bob"}'),
  (:'admin', 'admin@test', '{"full_name":"Admin"}');
update public.profiles set role = 'admin' where id = :'admin';
update public.profiles set is_active = true; -- new accounts start inactive (see E28)

insert into storage.buckets (id, name, public) values
  ('avatars','avatars',true), ('post_images','post_images',true) on conflict do nothing;

insert into public.internal_content (id, title, price, content_type, transferable)
  values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Party Parrot', 100, 'sticker', true);
insert into public.user_inventory (user_id, content_id) values (:'alice', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
insert into public.internal_content (id, title, price, content_type, transferable)
  values ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'Clap', 0, 'sticker', true);
insert into public.internal_content (id, title, price, content_type) values ('a0000000-0000-0000-0000-00000000000a', 'Cheap Game', 10, 'game');
insert into public.perk_links (content_id, url) values ('a0000000-0000-0000-0000-00000000000a', 'https://example.test/game');
insert into public.posts (id, author_id, content) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', :'bob', 'hello');
insert into public.posts (id, author_id, content) values ('bbbbbbbb-0000-0000-0000-bbbbbbbbbbbb', :'bob', 'second post');
insert into public.departments (id, name, head_id) values ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'Ops', :'admin');
insert into public.badges (id, name) values ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'MVP');
insert into public.user_badges (badge_id, user_id) values ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', :'bob');

-- ---------- E4: signup with role=admin in metadata ----------
insert into auth.users (id, email, raw_user_meta_data) values (:'evil', 'evil@test', '{"full_name":"Evil","role":"admin"}');
select case when role = 'employee' then 'PASS E4 signup with role=admin metadata -> employee'
            else 'FAIL E4 signup with role=admin metadata -> ' || role end
  from public.profiles where id = :'evil';
update public.profiles set is_active = true where id = :'evil';

-- ---------- as BOB: create own avatar first ----------
select set_config('request.jwt.claims', json_build_object('sub', :'bob', 'role', 'authenticated')::text, false) \g /dev/null
select set_config('request.jwt.claim.sub', :'bob', false) \g /dev/null
set role authenticated;
do $$ begin
  insert into storage.objects (bucket_id, name, owner_id) values ('avatars', auth.uid()::text || '/avatar.png', auth.uid()::text);
  raise notice 'PASS H8b bob uploads own avatar';
exception when others then raise notice 'FAIL H8b bob own avatar blocked: %', sqlerrm; end $$;
reset role;

-- ---------- as ALICE ----------
select set_config('request.jwt.claims', json_build_object('sub', :'alice', 'role', 'authenticated')::text, false) \g /dev/null
select set_config('request.jwt.claim.sub', :'alice', false) \g /dev/null
set role authenticated;

do $$ begin
  update public.profiles set role = 'admin' where id = auth.uid();
  raise notice 'FAIL E1 user self-promoted to admin';
exception when others then raise notice 'PASS E1 self-promote blocked: %', sqlerrm; end $$;

do $$ begin
  update public.profiles set balance = 1000000000 where id = auth.uid();
  raise notice 'FAIL E2 user set own balance';
exception when others then raise notice 'PASS E2 self-balance blocked'; end $$;

do $$ begin
  update public.profiles set is_active = false where id = auth.uid();
  raise notice 'FAIL E3 user changed own is_active';
exception when others then raise notice 'PASS E3 self is_active blocked'; end $$;

do $$ declare n int; begin
  update public.profiles set bio = 'hi', location = 'Manila', skills = 'SQL',
         avatar_url = 'https://abc.supabase.co/storage/v1/object/public/avatars/' || auth.uid() || '/avatar.png' where id = auth.uid();
  get diagnostics n = row_count;
  if n = 1 then raise notice 'PASS H1 normal profile edit works'; else raise notice 'FAIL H1 profile edit updated % rows', n; end if;
exception when others then raise notice 'FAIL H1 profile edit error: %', sqlerrm; end $$;

do $$ begin
  perform count(*) from public.marketplace_items;
  raise notice 'FAIL E5 the removed Exchange is still reachable';
exception when insufficient_privilege then raise notice 'PASS E5 the removed Exchange is not reachable'; end $$;

do $$ begin
  insert into public.notifications (user_id, type, message) values ('22222222-2222-2222-2222-222222222222', 'transfer', 'Admin sent you 500');
  raise notice 'FAIL E7 forged notification inserted';
exception when others then raise notice 'PASS E7 forged notification blocked'; end $$;

do $$ begin
  insert into public.post_likes (user_id, post_id) values (auth.uid(), 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
  raise notice 'PASS H6a like insert works';
exception when others then raise notice 'FAIL H6a like insert error: %', sqlerrm; end $$;

do $$ begin
  perform public.transfer_coins('22222222-2222-2222-2222-222222222222', 100, 'thanks');
  raise notice 'PASS H3 transfer_coins RPC works';
exception when others then raise notice 'FAIL H3 transfer_coins error: %', sqlerrm; end $$;

do $$ declare n int; begin
  select count(*) into n from public.profiles;
  if n >= 4 then raise notice 'PASS H7 signed-in user can read profiles (% rows)', n;
  else raise notice 'FAIL H7 signed-in user sees % profiles', n; end if;
end $$;

do $$ begin
  insert into storage.objects (bucket_id, name, owner_id) values ('avatars', '22222222-2222-2222-2222-222222222222/evil.png', auth.uid()::text);
  raise notice 'FAIL E9 uploaded into another user''s avatar folder';
exception when others then raise notice 'PASS E9 upload into other user''s avatar folder blocked'; end $$;

do $$ declare n int; begin
  update storage.objects set metadata = '{"hacked":true}' where bucket_id = 'avatars' and name = '22222222-2222-2222-2222-222222222222/avatar.png';
  get diagnostics n = row_count;
  if n = 0 then raise notice 'PASS E11 cannot overwrite another user''s avatar';
  else raise notice 'FAIL E11 overwrote another user''s avatar'; end if;
exception when others then raise notice 'PASS E11 overwrite of other avatar blocked'; end $$;

do $$ declare n int; begin
  insert into storage.objects (bucket_id, name, owner_id) values ('avatars', auth.uid()::text || '/avatar.png', auth.uid()::text);
  update storage.objects set metadata = '{"v":2}' where bucket_id = 'avatars' and name = auth.uid()::text || '/avatar.png';
  get diagnostics n = row_count;
  if n = 1 then raise notice 'PASS H8 own avatar upload + replace works';
  else raise notice 'FAIL H8 own avatar replace updated % rows', n; end if;
exception when others then raise notice 'FAIL H8 own avatar error: %', sqlerrm; end $$;

do $$ begin
  insert into storage.objects (bucket_id, name, owner_id) values ('post_images', auth.uid()::text || '/pic.png', auth.uid()::text);
  raise notice 'PASS H9 post image upload into own folder works';
exception when others then raise notice 'FAIL H9 post image upload error: %', sqlerrm; end $$;

do $$ begin
  insert into storage.objects (bucket_id, name, owner_id) values ('post_images', '22222222-2222-2222-2222-222222222222/pic.png', auth.uid()::text);
  raise notice 'FAIL E10 uploaded post image into another user''s folder';
exception when others then raise notice 'PASS E10 post image into other folder blocked'; end $$;
reset role;

-- ---------- as BOB: reactions ----------
select set_config('request.jwt.claims', json_build_object('sub', :'bob', 'role', 'authenticated')::text, false) \g /dev/null
select set_config('request.jwt.claim.sub', :'bob', false) \g /dev/null
set role authenticated;
-- Reactions are free: bob owns no stickers but can react, with several stickers, idempotently.
do $$ declare n int; begin
  perform public.react_to_post('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
  perform public.react_to_post('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'cccccccc-cccc-cccc-cccc-cccccccccccc');
  perform public.react_to_post('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'cccccccc-cccc-cccc-cccc-cccccccccccc'); -- repeat is a no-op
  select count(*) into n from public.post_reactions where user_id = auth.uid() and post_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  if n = 2 then raise notice 'PASS H13 free reactions: two stickers on one post, repeat ignored';
  else raise notice 'FAIL H13 expected 2 reaction rows, got %', n; end if;
exception when others then raise notice 'FAIL H13 react_to_post error: %', sqlerrm; end $$;
do $$ declare n int; begin
  select count(*) into n from public.get_post_reaction_summary(array['bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb']::uuid[]) s where s.content_id is not null;
  if n = 2 then raise notice 'PASS H14 reaction summary carries content_id';
  else raise notice 'FAIL H14 summary rows with content_id = %', n; end if;
exception when others then raise notice 'FAIL H14 summary error: %', sqlerrm; end $$;
do $$ declare n int; begin
  delete from public.post_reactions where user_id = auth.uid() and post_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb' and content_id = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  get diagnostics n = row_count;
  if n = 1 then raise notice 'PASS H15 user can remove one of their own reactions';
  else raise notice 'FAIL H15 remove affected % rows', n; end if;
end $$;
do $$ begin
  insert into public.posts (author_id, content) values (auth.uid(), 'nice one :clap: :fire:');
  raise notice 'PASS H16 shortcodes no longer require owning the sticker';
exception when others then raise notice 'FAIL H16 shortcode post blocked: %', sqlerrm; end $$;
do $$ declare n int; begin
  select count(*) into n from public.notifications where user_id = auth.uid() and type <> 'transfer';
  if n >= 1 then raise notice 'PASS H6b like notification created by trigger';
  else raise notice 'FAIL H6b no like notification for post author'; end if;
end $$;
reset role;

-- ---------- as ADMIN ----------
select set_config('request.jwt.claims', json_build_object('sub', :'admin', 'role', 'authenticated')::text, false) \g /dev/null
select set_config('request.jwt.claim.sub', :'admin', false) \g /dev/null
set role authenticated;
do $$ declare n int; begin
  update public.profiles set role = 'admin', full_name = 'Bob B', job_title = 'Engineer', is_active = true where id = '22222222-2222-2222-2222-222222222222';
  get diagnostics n = row_count;
  if n = 1 then raise notice 'PASS H2 admin can edit name, title, role and access';
  else raise notice 'FAIL H2 admin edit updated % rows', n; end if;
exception when others then raise notice 'FAIL H2 admin edit error: %', sqlerrm; end $$;
do $$ begin
  update public.profiles set is_active = false where id = '22222222-2222-2222-2222-222222222222';
exception when others then raise notice 'FAIL H11 admin deactivate error: %', sqlerrm; end $$;
reset role;
select case when raw_app_meta_data->>'is_active' = 'false'
            then 'PASS H11 deactivation synced to auth app_metadata (middleware will sign user out)'
            else 'FAIL H11 auth app_metadata is_active = ' || coalesce(raw_app_meta_data->>'is_active', '<unset>') end
  from auth.users where id = :'bob';

-- ---------- as BOB: an admin who has just been deactivated, token still valid ----------
select set_config('request.jwt.claims', json_build_object('sub', :'bob', 'role', 'authenticated')::text, false) \g /dev/null
select set_config('request.jwt.claim.sub', :'bob', false) \g /dev/null
set role authenticated;
do $$ declare t text; n int; seen text := ''; begin
  foreach t in array array['profiles','posts','post_comments','post_likes','post_reactions','internal_content','notifications',
                           'ledger','badges','user_badges','active_user_badges','user_inventory','departments','platform_features'] loop
    execute format('select count(*) from public.%I', t) into n;
    if n > 0 then seen := seen || ' ' || t; end if;
  end loop;
  if seen = '' then raise notice 'PASS E12 deactivated user reads nothing';
  else raise notice 'FAIL E12 deactivated user can still read:%', seen; end if;
end $$;
do $$ begin
  insert into public.posts (author_id, content) values (auth.uid(), 'still here');
  raise notice 'FAIL E13 deactivated user posted';
exception when others then raise notice 'PASS E13 deactivated user cannot post'; end $$;
do $$ declare n int; begin
  update public.profiles set is_active = true where id = auth.uid();
  get diagnostics n = row_count;
  if n = 0 then raise notice 'PASS E14 deactivated admin cannot reactivate themselves';
  else raise notice 'FAIL E14 deactivated admin reactivated themselves'; end if;
exception when others then raise notice 'PASS E14 deactivated admin reactivation blocked'; end $$;
-- Each call must be refused because of the deactivation, not for some unrelated reason.
do $$ declare q text; bad text := ''; begin
  foreach q in array array[
    $q$transfer_coins('11111111-1111-1111-1111-111111111111', 1, 'x')$q$,
    $q$purchase_perk('cccccccc-cccc-cccc-cccc-cccccccccccc')$q$,
    $q$react_to_post('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'cccccccc-cccc-cccc-cccc-cccccccccccc')$q$,
    $q$set_featured_badge(null)$q$,
    $q$grant_badge('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', '11111111-1111-1111-1111-111111111111', 'x')$q$,
    $q$revoke_badge(gen_random_uuid())$q$] loop
    begin
      execute 'select public.' || q;
      raise exception 'call succeeded';
    exception when others then
      if sqlerrm not like '%deactivated%' then bad := bad || ' ' || split_part(q, '(', 1); end if;
    end;
  end loop;
  if bad = '' then raise notice 'PASS E15 deactivated user cannot use any coin, reaction or badge function';
  else raise notice 'FAIL E15 not refused for deactivated user:%', bad; end if;
end $$;
do $$ begin
  insert into storage.objects (bucket_id, name, owner_id) values ('post_images', auth.uid()::text || '/late.png', auth.uid()::text);
  raise notice 'FAIL E16 deactivated user uploaded a file';
exception when others then raise notice 'PASS E16 deactivated user cannot upload'; end $$;
reset role;

-- ---------- as EVIL: an ordinary employee forging requests ----------
select set_config('request.jwt.claims', json_build_object('sub', :'evil', 'role', 'authenticated')::text, false) \g /dev/null
select set_config('request.jwt.claim.sub', :'evil', false) \g /dev/null
set role authenticated;
do $$ begin
  insert into public.department_members (department_id, user_id, status, role) values ('dddddddd-dddd-dddd-dddd-dddddddddddd', auth.uid(), 'pending', 'head');
  delete from public.department_members where user_id = auth.uid();
  raise notice 'FAIL E17 join request asked for the head role';
exception when others then raise notice 'PASS E17 join request cannot ask for the head role'; end $$;
do $$ begin
  insert into public.connections (requester_id, recipient_id, status) values (auth.uid(), '11111111-1111-1111-1111-111111111111', 'accepted');
  delete from public.connections where requester_id = auth.uid();
  raise notice 'FAIL E18 connection created without consent';
exception when others then raise notice 'PASS E18 connection cannot start as accepted'; end $$;
do $$ declare n int; begin
  insert into public.post_likes (user_id, post_id) values (auth.uid(), 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
  update public.post_likes set post_id = 'bbbbbbbb-0000-0000-0000-bbbbbbbbbbbb' where user_id = auth.uid();
  get diagnostics n = row_count;
  if n = 0 then raise notice 'PASS E19 a like cannot be moved to another post';
  else raise notice 'FAIL E19 like moved to another post'; end if;
exception when others then raise notice 'PASS E19 moving a like blocked'; end $$;
do $$ declare n int; begin
  insert into public.post_likes (user_id, post_id) values (auth.uid(), 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb') on conflict do nothing;
  delete from public.post_likes where user_id = auth.uid();
  get diagnostics n = row_count;
  if n = 1 then raise notice 'PASS H17 like and unlike work';
  else raise notice 'FAIL H17 unlike removed % rows', n; end if;
exception when others then raise notice 'FAIL H17 like/unlike error: %', sqlerrm; end $$;
do $$ begin
  insert into public.department_members (department_id, user_id, status) values ('dddddddd-dddd-dddd-dddd-dddddddddddd', auth.uid(), 'pending');
  insert into public.connections (requester_id, recipient_id) values (auth.uid(), '11111111-1111-1111-1111-111111111111');
  raise notice 'PASS H18 join and connection requests work';
exception when others then raise notice 'FAIL H18 request error: %', sqlerrm; end $$;
do $$ declare t text; begin
  for t in select relname from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'v') and relname <> 'marketplace_items' loop
    execute format('select count(*) from public.%I', t);
  end loop;
  if (select count(*) from public.posts) > 0 and (select count(*) from public.active_user_badges) > 0
  then raise notice 'PASS H19 active user can still query every table';
  else raise notice 'FAIL H19 active user sees no posts or badges'; end if;
exception when others then raise notice 'FAIL H19 active user query error: %', sqlerrm; end $$;
do $$ begin
  perform public.purchase_perk('a0000000-0000-0000-0000-00000000000a');
  raise notice 'PASS H20 purchase_perk works';
exception when others then raise notice 'FAIL H20 purchase_perk error: %', sqlerrm; end $$;
reset role;

-- ---------- as ALICE: accept the connection ----------
select set_config('request.jwt.claims', json_build_object('sub', :'alice', 'role', 'authenticated')::text, false) \g /dev/null
select set_config('request.jwt.claim.sub', :'alice', false) \g /dev/null
set role authenticated;
do $$ begin
  update public.connections set requester_id = '33333333-3333-3333-3333-333333333333' where recipient_id = auth.uid();
  update public.connections set requester_id = '44444444-4444-4444-4444-444444444444' where recipient_id = auth.uid();
  raise notice 'FAIL E20 recipient swapped who sent the connection request';
exception when others then raise notice 'PASS E20 connection requester cannot be swapped'; end $$;
do $$ declare n int; begin
  update public.connections set status = 'accepted' where recipient_id = auth.uid();
  get diagnostics n = row_count;
  if n = 1 then raise notice 'PASS H21 accepting a connection works';
  else raise notice 'FAIL H21 accept updated % rows', n; end if;
exception when others then raise notice 'FAIL H21 accept error: %', sqlerrm; end $$;
reset role;

-- ---------- as ADMIN: approve, award, reactivate ----------
select set_config('request.jwt.claims', json_build_object('sub', :'admin', 'role', 'authenticated')::text, false) \g /dev/null
select set_config('request.jwt.claim.sub', :'admin', false) \g /dev/null
set role authenticated;
do $$ begin
  update public.department_members set user_id = '11111111-1111-1111-1111-111111111111' where user_id = '44444444-4444-4444-4444-444444444444';
  update public.department_members set user_id = '44444444-4444-4444-4444-444444444444' where user_id = '11111111-1111-1111-1111-111111111111';
  raise notice 'FAIL E21 membership re-pointed at someone else';
exception when others then raise notice 'PASS E21 membership cannot be re-pointed at someone else'; end $$;
do $$ declare n int; begin
  update public.department_members set status = 'accepted' where user_id = '44444444-4444-4444-4444-444444444444' and role = 'member';
  get diagnostics n = row_count;
  if n = 1 then raise notice 'PASS H22 approving a join request works';
  else raise notice 'FAIL H22 approve updated % rows', n; end if;
exception when others then raise notice 'FAIL H22 approve error: %', sqlerrm; end $$;
do $$ declare v uuid; begin
  v := public.grant_badge('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', '44444444-4444-4444-4444-444444444444');
  perform public.revoke_badge(v);
  raise notice 'PASS H23 admin can grant and revoke badges';
exception when others then raise notice 'FAIL H23 badge error: %', sqlerrm; end $$;
do $$ declare n int; begin
  insert into public.departments (name) values ('New dept');
  insert into public.badges (name) values ('New badge');
  insert into public.internal_content (title, price, content_type) values ('New sticker', 5, 'sticker');
  insert into public.platform_features (key, label, category) values ('test_flag', 'Test flag', 'main');
  update public.platform_features set is_active = false where key = 'test_flag';
  update public.departments set description = 'x' where name = 'New dept';
  update public.internal_content set price = 6 where title = 'New sticker';
  get diagnostics n = row_count;
  if n = 1 then raise notice 'PASS H25 admin can manage departments, badges, perks and flags';
  else raise notice 'FAIL H25 perk edit updated % rows', n; end if;
exception when others then raise notice 'FAIL H25 admin management error: %', sqlerrm; end $$;
do $$ begin
  update public.profiles set is_active = true where id = '22222222-2222-2222-2222-222222222222';
exception when others then raise notice 'FAIL H24 reactivate error: %', sqlerrm; end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', :'bob', 'role', 'authenticated')::text, false) \g /dev/null
select set_config('request.jwt.claim.sub', :'bob', false) \g /dev/null
set role authenticated;
do $$ begin
  perform public.set_featured_badge('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee');
  if (select count(*) from public.posts) > 0 then raise notice 'PASS H24 reactivated user has access again';
  else raise notice 'FAIL H24 reactivated user sees no posts'; end if;
exception when others then raise notice 'FAIL H24 reactivated user error: %', sqlerrm; end $$;
reset role;

-- ---------- coverage: catches a new table that forgets these protections ----------
select case when count(*) = 0 then 'PASS E22 logged-out visitors have no rights on any table'
            else 'FAIL E22 logged-out visitors have rights on: ' || string_agg(relname, ', ') end
  from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'p', 'v', 'm')
   and has_table_privilege('anon', oid, 'select, insert, update, delete');
select case when count(*) = 0 then 'PASS E23 every table refuses deactivated users'
            else 'FAIL E23 no deactivation policy on: ' || string_agg(relname, ', ') end
  from pg_class c where relnamespace = 'public'::regnamespace and relkind in ('r', 'p')
   and not (relrowsecurity and exists (select 1 from pg_policy p where p.polrelid = c.oid and not p.polpermissive
            and pg_get_expr(p.polqual, p.polrelid) like '%is_active_user%'));

-- ---------- a new table starts shut, even when its author forgets RLS (ensure_rls) ----------
create table public.guard_test (id int);
insert into public.guard_test values (1);
create table public.guard_test_as as select 1 as id;
select 1 as id into public.guard_test_into;
select case when count(*) = 3 then 'PASS E63 new tables get row level security by themselves'
            else 'FAIL E63 only ' || count(*) || ' of 3 new tables got row level security' end
  from pg_class where relnamespace = 'public'::regnamespace and relname like 'guard\_test%' and relrowsecurity;
set role authenticated;
do $$ declare n int; begin
  select (select count(*) from public.guard_test) + (select count(*) from public.guard_test_as) + (select count(*) from public.guard_test_into) into n;
  if n = 0 then raise notice 'PASS E64 signed-in user reads nothing from a new table without policies';
  else raise notice 'FAIL E64 signed-in user read % rows from new tables without policies', n; end if;
exception when insufficient_privilege then raise notice 'PASS E64 signed-in user reads nothing from a new table without policies'; end $$;
reset role;
drop table public.guard_test, public.guard_test_as, public.guard_test_into;

-- ---------- new accounts wait for an admin ----------
insert into auth.users (id, email, raw_user_meta_data) values (:'newbie', 'newbie@test', '{"full_name":"Newbie","is_active":true}');
select set_config('request.jwt.claims', json_build_object('sub', :'newbie', 'role', 'authenticated')::text, false) \g /dev/null
select set_config('request.jwt.claim.sub', :'newbie', false) \g /dev/null
set role authenticated;
do $$ declare n int; begin
  select (select count(*) from public.posts) + (select count(*) from public.profiles) + (select count(*) from public.internal_content) into n;
  if n = 0 then raise notice 'PASS E28 new account sees nothing before an admin activates it';
  else raise notice 'FAIL E28 new account read % rows straight after signing up', n; end if;
end $$;
do $$ begin
  update public.profiles set is_active = true where id = auth.uid();
exception when others then null; end $$;
reset role;
select case when is_active = false then 'PASS E29 new account cannot activate itself'
            else 'FAIL E29 new account is active without an admin' end
  from public.profiles where id = :'newbie';

-- ---------- perk links ----------
insert into public.internal_content (id, title, price, content_type)
  values ('ffffffff-ffff-ffff-ffff-ffffffffffff', 'Paid Movie', 500, 'movie');
do $$ begin
  insert into public.perk_links (content_id, url) values ('ffffffff-ffff-ffff-ffff-ffffffffffff', 'https://example.test/movie');
exception when undefined_table then
  update public.internal_content set content_url = 'https://example.test/movie' where id = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
end $$;
-- Reads the link wherever it is stored, so the check also fails if it moves back.
create function pg_temp.visible_link() returns text language plpgsql as $$
declare v text;
begin
  select to_jsonb(c)->>'content_url' into v from public.internal_content c where id = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
  if v is null and to_regclass('public.perk_links') is not null then
    select url into v from public.perk_links where content_id = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
  end if;
  return v;
end $$;

select set_config('request.jwt.claims', json_build_object('sub', :'admin', 'role', 'authenticated')::text, false) \g /dev/null
select set_config('request.jwt.claim.sub', :'admin', false) \g /dev/null
set role authenticated;
do $$ declare n int; begin
  update public.profiles set is_active = true where id = '55555555-5555-5555-5555-555555555555';
  get diagnostics n = row_count;
  if n = 1 then raise notice 'PASS H26 admin can activate a new account';
  else raise notice 'FAIL H26 admin could not activate a new account'; end if;
exception when others then raise notice 'FAIL H26 activation error: %', sqlerrm; end $$;
do $$ begin
  update public.perk_links set url = 'https://example.test/movie2' where content_id = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
  if pg_temp.visible_link() = 'https://example.test/movie2' then raise notice 'PASS H27 admin can read and change a perk link';
  else raise notice 'FAIL H27 admin sees link: %', pg_temp.visible_link(); end if;
exception when others then raise notice 'FAIL H27 admin perk link error: %', sqlerrm; end $$;
reset role;

select set_config('request.jwt.claims', json_build_object('sub', :'newbie', 'role', 'authenticated')::text, false) \g /dev/null
select set_config('request.jwt.claim.sub', :'newbie', false) \g /dev/null
set role authenticated;
do $$ begin
  if pg_temp.visible_link() is null then raise notice 'PASS E30 perk link is hidden until the perk is bought';
  else raise notice 'FAIL E30 perk link readable without buying: %', pg_temp.visible_link(); end if;
end $$;
do $$ declare n int; begin
  begin
    insert into public.perk_links (content_id, url) values ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'https://evil.test');
    raise notice 'FAIL E31 employee added a perk link';
  exception when insufficient_privilege then
    update public.perk_links set url = 'https://evil.test';
    get diagnostics n = row_count;
    if n = 0 then raise notice 'PASS E31 employee cannot add or change perk links';
    else raise notice 'FAIL E31 employee changed % perk links', n; end if;
  end;
exception when others then raise notice 'FAIL E31 unexpected error: %', sqlerrm; end $$;
do $$ begin
  perform public.purchase_perk('ffffffff-ffff-ffff-ffff-ffffffffffff');
  if pg_temp.visible_link() is not null then raise notice 'PASS H28 activated employee buys a perk and gets its link';
  else raise notice 'FAIL H28 buyer cannot see the link'; end if;
exception when others then raise notice 'FAIL H28 purchase error: %', sqlerrm; end $$;
reset role;
delete from public.user_inventory where user_id = :'newbie'; -- what a resale does
set role authenticated;
do $$ begin
  if pg_temp.visible_link() is null then raise notice 'PASS E32 link is hidden again once the perk is given up';
  else raise notice 'FAIL E32 former owner still reads the link'; end if;
end $$;
reset role;

-- ---------- safety and repairs (20261223180000) ----------
-- Shorthand for switching identity; the statements above do the same by hand.
create function pg_temp.act_as(p uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, false),
         set_config('request.jwt.claim.sub', p::text, false);
$$;
create temp table bal as select id, balance from public.profiles;
grant select on bal to authenticated;
update public.profiles set is_active = true, role = 'employee' where id in (:'bob', :'evil', :'newbie');
delete from public.notifications;
insert into public.departments (id, name) values ('d1111111-0000-0000-0000-000000000000', 'Sales'), ('d2222222-0000-0000-0000-000000000000', 'Legal');

select pg_temp.act_as(:'evil') \g /dev/null
set role authenticated;
do $$ begin
  insert into public.posts (author_id, content, likes_count, created_at) values (auth.uid(), 'top post', 9999, '2099-01-01');
  raise notice 'FAIL E33 post with forged likes and date accepted';
exception when others then raise notice 'PASS E33 likes and dates cannot be forged on a post'; end $$;
do $$ begin
  insert into public.post_comments (post_id, user_id, content, likes_count) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', auth.uid(), 'x', 9999);
  raise notice 'FAIL E34 comment with forged likes accepted';
exception when others then raise notice 'PASS E34 likes cannot be forged on a comment'; end $$;
do $$ declare q text; bad text := ''; begin
  foreach q in array array['full_name = ''Admin''', 'job_title = ''CEO''', 'department = ''Executive''', 'avatar_url = ''https://evil.test/track.png'''] loop
    begin
      execute 'update public.profiles set ' || q || ' where id = auth.uid()';
      bad := bad || ' [' || q || ']';
    exception when insufficient_privilege then null; end;
  end loop;
  if bad = '' then raise notice 'PASS E35 employees cannot change their name, title, department or link an outside photo';
  else raise notice 'FAIL E35 accepted:%', bad; end if;
end $$;
do $$ begin
  insert into public.posts (author_id, content, image_url) values (auth.uid(), 'pic', 'https://evil.test/track.png');
  raise notice 'FAIL E36 post image from an outside address accepted';
exception when others then raise notice 'PASS E36 post images must be uploaded'; end $$;
do $$ begin
  insert into public.posts (author_id, content, image_url) values (auth.uid(), 'pic', 'https://abc.supabase.co/storage/v1/object/public/post_images/' || auth.uid() || '/a.png');
  insert into public.posts (author_id, content) values (auth.uid(), 'plain');
  update public.posts set content = 'edited' where author_id = auth.uid() and content = 'plain';
  if found then raise notice 'PASS H29 posting, posting an uploaded image and editing work'; else raise notice 'FAIL H29 edit changed nothing'; end if;
exception when others then raise notice 'FAIL H29 post error: %', sqlerrm; end $$;
-- With the project's address in the sign-in token, only that project's storage counts.
select set_config('request.jwt.claims', json_build_object('sub', auth.uid(), 'role', 'authenticated', 'iss', 'https://abc.supabase.co/auth/v1')::text, false) \g /dev/null
do $$ declare v_path text := '/storage/v1/object/public/post_images/' || auth.uid() || '/a.png'; begin
  if public.is_own_upload('https://abc.supabase.co' || v_path, 'post_images') and not public.is_own_upload('https://other.supabase.co' || v_path, 'post_images')
  then raise notice 'PASS E53 images from another Supabase project are refused'; else raise notice 'FAIL E53 own/other project not told apart'; end if;
end $$;
select pg_temp.act_as(:'evil') \g /dev/null
do $$ begin
  insert into public.posts (author_id, content) values (auth.uid(), repeat('x', 5001));
  raise notice 'FAIL E37 oversized post accepted';
exception when others then raise notice 'PASS E37 oversized post refused'; end $$;
do $$ declare a text; bad text := ''; begin
  foreach a in array array['0', '-5', '0.5', 'null', '''NaN''', '2000000000'] loop
    begin
      execute format('select public.transfer_coins(%L, %s, %L)', '11111111-1111-1111-1111-111111111111', a, 'x');
      bad := bad || ' ' || a;
    exception when others then null; end;
  end loop;
  begin perform public.transfer_coins('11111111-1111-1111-1111-111111111111', 1, repeat('x', 201)); bad := bad || ' long-note'; exception when others then null; end;
  if bad = '' then raise notice 'PASS E38 only whole-coin transfers with a short message are accepted';
  else raise notice 'FAIL E38 accepted:%', bad; end if;
end $$;
do $$ begin
  perform public.purchase_perk('cccccccc-cccc-cccc-cccc-cccccccccccc');
  raise notice 'FAIL E39 a free sticker was sold';
exception when others then
  if sqlerrm like '%free%' then raise notice 'PASS E39 stickers cannot be bought'; else raise notice 'FAIL E39 unexpected: %', sqlerrm; end if; end $$;
do $$ declare q text; bad text := ''; begin
  foreach q in array array[$q$admin_adjust_coins(auth.uid(), 500, 'gift')$q$,
                           $q$admin_transfer_member(auth.uid(), 'd1111111-0000-0000-0000-000000000000')$q$,
                           $q$admin_set_department_head('d1111111-0000-0000-0000-000000000000', auth.uid())$q$] loop
    begin execute 'select public.' || q; bad := bad || ' ' || split_part(q, '(', 1);
    exception when insufficient_privilege then null; end;
  end loop;
  if bad = '' then raise notice 'PASS E40 admin functions refuse employees'; else raise notice 'FAIL E40 employee could call:%', bad; end if;
end $$;
do $$ begin
  for i in 1..20 loop
    insert into public.post_likes (user_id, post_id) values (auth.uid(), 'bbbbbbbb-0000-0000-0000-bbbbbbbbbbbb');
    delete from public.post_likes where user_id = auth.uid() and post_id = 'bbbbbbbb-0000-0000-0000-bbbbbbbbbbbb';
    insert into public.connections (requester_id, recipient_id) values (auth.uid(), '22222222-2222-2222-2222-222222222222');
    delete from public.connections where requester_id = auth.uid() and recipient_id = '22222222-2222-2222-2222-222222222222';
  end loop;
end $$;
do $$ begin
  insert into storage.objects (bucket_id, name, owner_id) values ('post_images', auth.uid()::text || '/a.png', auth.uid()::text), ('post_images', auth.uid()::text || '/b.png', auth.uid()::text);
end $$;
do $$ declare n int; begin
  delete from public.posts where author_id = '22222222-2222-2222-2222-222222222222';
  get diagnostics n = row_count;
  if n = 0 then raise notice 'PASS E41 employees cannot delete other people''s posts'; else raise notice 'FAIL E41 deleted % posts', n; end if;
end $$;
do $$ begin
  insert into public.post_comments (post_id, user_id, content) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', auth.uid(), 'rude comment');
  insert into public.comment_likes (comment_id, user_id) select id, auth.uid() from public.post_comments where content = 'rude comment';
  insert into public.posts (author_id, content, shared_post_id, share_comment) values (auth.uid(), 'copied text', 'bbbbbbbb-0000-0000-0000-bbbbbbbbbbbb', 'look');
  insert into public.posts (author_id, shared_post_id, share_comment) select auth.uid(), id, 'share of a share' from public.posts where share_comment = 'look';
  insert into public.department_members (department_id, user_id, status) values ('d1111111-0000-0000-0000-000000000000', auth.uid(), 'pending');
exception when others then raise notice 'FAIL H30 setup error: %', sqlerrm; end $$;
reset role;
select case when count(*) <= 1 then 'PASS E42 like/unlike and connect/cancel cannot flood notifications' else 'FAIL E42 ' || count(*) || ' notifications from repeats' end
  from public.notifications where user_id = :'bob' and type in ('post_like', 'connection_request');
select case when likes_count = 1 then 'PASS H30 comment likes are counted' else 'FAIL H30 comment likes_count = ' || likes_count end from public.post_comments where content = 'rude comment';
select case when is_share and content is null then 'PASS E43 a share does not copy the original text' else 'FAIL E43 share keeps text: ' || coalesce(content, '-') end from public.posts where share_comment = 'look';
select case when shared_post_id = 'bbbbbbbb-0000-0000-0000-bbbbbbbbbbbb' then 'PASS H41 sharing a share points at the original' else 'FAIL H41 share of a share points at ' || coalesce(shared_post_id::text, '-') end
  from public.posts where share_comment = 'share of a share';
select case when count(*) = 1 then 'PASS H31 a join request with no head reaches the admins' else 'FAIL H31 admins got ' || count(*) || ' requests' end
  from public.notifications where user_id = :'admin' and type = 'dept_request';

select pg_temp.act_as(:'admin') \g /dev/null
set role authenticated;
do $$ begin
  update public.profiles set role = 'employee' where id = auth.uid();
  raise notice 'FAIL E44 the only admin gave up the role';
exception when others then raise notice 'PASS E44 the only admin cannot give up the role: %', sqlerrm; end $$;
do $$ begin
  update public.profiles set is_active = false where id = auth.uid();
  raise notice 'FAIL E45 the only admin deactivated themselves';
exception when others then raise notice 'PASS E45 the only admin cannot be deactivated'; end $$;
do $$ begin
  update public.profiles set balance = 5000 where id = '11111111-1111-1111-1111-111111111111';
  raise notice 'FAIL E46 admin changed a balance without a record';
exception when others then raise notice 'PASS E46 balances cannot be overwritten, even by admins'; end $$;
do $$ declare v numeric; v_before numeric; begin
  select balance into v_before from bal where id = '44444444-4444-4444-4444-444444444444';
  v := public.admin_adjust_coins('44444444-4444-4444-4444-444444444444', 50, 'Helped at the fair');
  v := public.admin_adjust_coins('44444444-4444-4444-4444-444444444444', -20, 'Correction');
  if v = v_before + 30 then raise notice 'PASS H32 admin adds and removes coins';
  else raise notice 'FAIL H32 balance is %, was %', v, v_before; end if;
exception when others then raise notice 'FAIL H32 adjust error: %', sqlerrm; end $$;
do $$ begin
  perform public.admin_adjust_coins('44444444-4444-4444-4444-444444444444', 50, '  ');
  raise notice 'FAIL E47 coin change without a reason accepted';
exception when others then raise notice 'PASS E47 a coin change needs a reason'; end $$;
do $$ begin
  update public.department_members set status = 'accepted' where user_id = '44444444-4444-4444-4444-444444444444' and department_id = 'd1111111-0000-0000-0000-000000000000';
  perform public.admin_set_department_head('d1111111-0000-0000-0000-000000000000', '44444444-4444-4444-4444-444444444444');
  perform public.admin_set_department_head('d1111111-0000-0000-0000-000000000000', '55555555-5555-5555-5555-555555555555');
  if (select string_agg(p.full_name || '=' || m.role, ',' order by p.full_name) from public.department_members m join public.profiles p on p.id = m.user_id where department_id = 'd1111111-0000-0000-0000-000000000000') = 'Evil=member,Newbie=head'
     and (select head_id from public.departments where name = 'Sales') = '55555555-5555-5555-5555-555555555555'
  then raise notice 'PASS H33 choosing and replacing a department head works';
  else raise notice 'FAIL H33 head not replaced'; end if;
exception when others then raise notice 'FAIL H33 head error: %', sqlerrm; end $$;
do $$ begin
  perform public.admin_transfer_member('55555555-5555-5555-5555-555555555555', 'd2222222-0000-0000-0000-000000000000');
  if (select department from public.profiles where id = '55555555-5555-5555-5555-555555555555') = 'Legal'
     and (select count(*) from public.department_members where user_id = '55555555-5555-5555-5555-555555555555') = 1
     and (select head_id from public.departments where name = 'Sales') is null
  then raise notice 'PASS H34 transfer moves the person and clears their old head role';
  else raise notice 'FAIL H34 transfer left things inconsistent'; end if;
exception when others then raise notice 'FAIL H34 transfer error: %', sqlerrm; end $$;
do $$ begin
  begin perform public.admin_transfer_member('55555555-5555-5555-5555-555555555555', gen_random_uuid()); exception when others then null; end;
  if (select department from public.profiles where id = '55555555-5555-5555-5555-555555555555') = 'Legal' then raise notice 'PASS H35 a failed transfer changes nothing';
  else raise notice 'FAIL H35 a failed transfer removed the person'; end if;
end $$;
do $$ begin
  update public.departments set name = 'Legal Team' where name = 'Legal';
  if (select department from public.profiles where id = '55555555-5555-5555-5555-555555555555') is distinct from 'Legal Team' then raise notice 'FAIL H36 profile kept the old department name'; end if;
  update public.departments set is_active = false where name = 'Legal Team';
  if not exists (select 1 from public.department_members where department_id = 'd2222222-0000-0000-0000-000000000000')
     and (select department from public.profiles where id = '55555555-5555-5555-5555-555555555555') is null
  then raise notice 'PASS H36 renaming and closing a department update its members'; else raise notice 'FAIL H36 members left in a closed department'; end if;
exception when others then raise notice 'FAIL H36 department error: %', sqlerrm; end $$;
select set_config('storage.allow_delete_query', 'true', false) \g /dev/null
do $$ declare n int; begin
  delete from storage.objects where name = '44444444-4444-4444-4444-444444444444/a.png'; get diagnostics n = row_count;
  if n = 1 then raise notice 'PASS H42 admin can delete a post''s picture'; else raise notice 'FAIL H42 removed % files', n; end if;
end $$;
do $$ declare n int; m int; begin
  delete from public.post_comments where content = 'rude comment'; get diagnostics n = row_count;
  delete from public.posts where id = 'bbbbbbbb-0000-0000-0000-bbbbbbbbbbbb'; get diagnostics m = row_count;
  if n = 1 and m = 1 then raise notice 'PASS H37 admin can remove anyone''s post or comment'; else raise notice 'FAIL H37 removed % comments, % posts', n, m; end if;
exception when others then raise notice 'FAIL H37 moderation error: %', sqlerrm; end $$;
reset role;
select case when count(*) = 2 and bool_and(description like '%by Admin:%') then 'PASS H38 admin coin changes are in the ledger with name and reason' else 'FAIL H38 ledger entries: ' || count(*) end
  from public.ledger where user_id = :'evil' and transaction_type = 'admin_adjustment';
select case when is_share and shared_post_id is null and content is null then 'PASS E48 after the original is deleted its share keeps none of the text' else 'FAIL E48 text survives in the share' end
  from public.posts where share_comment = 'look';

insert into public.department_members (department_id, user_id, status, role) values
  ('d1111111-0000-0000-0000-000000000000', :'alice', 'accepted', 'head'), ('d1111111-0000-0000-0000-000000000000', :'bob', 'pending', 'member');
select pg_temp.act_as(:'alice') \g /dev/null
set role authenticated;
do $$ begin
  update public.department_members set role = 'head' where user_id = '22222222-2222-2222-2222-222222222222';
  raise notice 'FAIL E49 a head handed the role to someone else';
exception when others then raise notice 'PASS E49 only admins choose who is head'; end $$;
do $$ declare n int; begin
  delete from storage.objects where name = '44444444-4444-4444-4444-444444444444/b.png'; get diagnostics n = row_count;
  if n = 0 then raise notice 'PASS E54 employees cannot delete other people''s pictures'; else raise notice 'FAIL E54 removed % files', n; end if;
end $$;
do $$ declare n int; begin
  update public.department_members set status = 'accepted' where user_id = '22222222-2222-2222-2222-222222222222';
  get diagnostics n = row_count;
  if n = 1 then raise notice 'PASS H39 a head can still approve members'; else raise notice 'FAIL H39 approve changed % rows', n; end if;
exception when others then raise notice 'FAIL H39 approve error: %', sqlerrm; end $$;
do $$ begin
  insert into public.department_members (department_id, user_id) values ('d2222222-0000-0000-0000-000000000000', auth.uid());
  raise notice 'FAIL E50 joined a closed department';
exception when others then raise notice 'PASS E50 closed departments cannot be joined'; end $$;
reset role;
update public.profiles set is_active = false where id = :'bob';
select pg_temp.act_as(:'alice') \g /dev/null
set role authenticated;
do $$ begin
  perform public.transfer_coins('22222222-2222-2222-2222-222222222222', 1, null);
  raise notice 'FAIL E51 coins sent to an inactive account';
exception when others then raise notice 'PASS E51 coins cannot go to an inactive account'; end $$;
reset role;
do $$ begin
  update public.profiles set balance = null where id = '11111111-1111-1111-1111-111111111111';
  raise notice 'FAIL E52 a blank balance was stored';
exception when others then raise notice 'PASS E52 a balance can never be blank'; end $$;
insert into auth.users (id, email, raw_user_meta_data) values ('66666666-6666-6666-6666-666666666666', 'pending@test.dev', '{"full_name": "Pending"}');
select case when approved_at is null and not is_active then 'PASS H43 a new account shows as waiting for approval' else 'FAIL H43 new account looks approved' end from public.profiles where full_name = 'Pending';
update public.profiles set is_active = true where full_name = 'Pending';
update public.profiles set is_active = false where full_name = 'Pending';
select case when approved_at is not null then 'PASS H44 a switched-off account keeps its approval date' else 'FAIL H44 approval date missing' end from public.profiles where full_name = 'Pending';
select case when count(*) = 1 then 'PASS H40 notifications are published for live delivery' else 'FAIL H40 notifications are not published' end
  from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'notifications';

do $$ begin
  insert into public.posts (author_id, shared_post_id) select id, gen_random_uuid() from public.profiles limit 1;
  raise notice 'FAIL E55 shared a post that does not exist';
exception when others then raise notice 'PASS E55 a deleted post cannot be shared'; end $$;
do $$ declare v_boss uuid; v_new uuid; v_admin uuid; v_dept uuid; n int; begin
  select id into v_admin from public.profiles where role = 'admin' and is_active limit 1;
  select id into v_new from public.profiles p where id <> v_admin and is_active and not exists (select 1 from public.department_members where user_id = p.id) limit 1;
  select id into v_boss from public.profiles where id not in (v_admin, v_new) limit 1;
  insert into public.departments (name, head_id) values ('Headless', v_boss) returning id into v_dept;
  update public.profiles set is_active = false where id = v_boss;
  insert into public.department_members (department_id, user_id, status) values (v_dept, v_new, 'pending');
  select count(*) into n from public.notifications where user_id = v_admin and type = 'dept_request' and message like '%Headless';
  if n = 1 then raise notice 'PASS H45 admins get requests when the head is switched off'; else raise notice 'FAIL H45 admin got % requests', n; end if;
end $$;

-- ---------- fixes from the 2026-12-24 feature test ----------
update public.profiles set is_active = true;
insert into public.internal_content (id, title, price, content_type) values
  ('b0000000-0000-0000-0000-00000000000b', 'Linkless', 0, 'game'), ('b1000000-0000-0000-0000-00000000000b', 'Retired', 0, 'game'), ('b2000000-0000-0000-0000-00000000000b', 'Owned and retired', 0, 'game');
insert into public.internal_content (id, title, price, content_type, is_active) values
  ('b3000000-0000-0000-0000-00000000000b', 'Added hidden', 0, 'game', false), ('b4000000-0000-0000-0000-00000000000b', 'Old sticker', 0, 'sticker', false);
insert into public.perk_links (content_id, url) select id, 'https://example.test/' from public.internal_content where title in ('Retired', 'Owned and retired');
insert into public.user_inventory (user_id, content_id) values (:'bob', 'b2000000-0000-0000-0000-00000000000b');
update public.internal_content set is_active = false where title in ('Retired', 'Owned and retired');
delete from public.notifications;
update public.internal_content set is_active = true where title = 'Added hidden';
update public.internal_content set is_active = false where title = 'Added hidden';
update public.internal_content set is_active = true where title = 'Added hidden';
select case when count(*) = 1 then 'PASS H46 a perk added hidden is announced once, when it goes on sale' else 'FAIL H46 announced ' || count(*) || ' times' end
  from public.notifications where user_id = :'bob' and type = 'new_perk';

select pg_temp.act_as(:'bob') \g /dev/null
set role authenticated;
do $$ begin
  perform public.purchase_perk('b0000000-0000-0000-0000-00000000000b');
  raise notice 'FAIL E56 bought a perk with nothing to open';
exception when others then if sqlerrm like '%no link yet%' then raise notice 'PASS E56 a perk without a link cannot be bought'; else raise notice 'FAIL E56 %', sqlerrm; end if; end $$;
do $$ begin
  perform public.purchase_perk('b1000000-0000-0000-0000-00000000000b');
  raise notice 'FAIL E57 bought a perk that is off sale';
exception when others then if sqlerrm like '%no longer available%' then raise notice 'PASS E57 a perk off sale cannot be bought'; else raise notice 'FAIL E57 %', sqlerrm; end if; end $$;
do $$ declare v text; begin
  select string_agg(title, ',') into v from public.internal_content where title in ('Retired', 'Owned and retired');
  if v = 'Owned and retired' then raise notice 'PASS H47 a perk off sale is hidden, except from people who own it'; else raise notice 'FAIL H47 employee sees: %', v; end if;
end $$;
do $$ begin
  perform public.react_to_post((select id from public.posts limit 1), 'b4000000-0000-0000-0000-00000000000b');
  raise notice 'FAIL E58 reacted with a hidden sticker';
exception when others then if sqlerrm like '%no longer available%' then raise notice 'PASS E58 a hidden sticker cannot be used'; else raise notice 'FAIL E58 %', sqlerrm; end if; end $$;
do $$ begin
  perform count(*) from public.admin_list_emails();
  raise notice 'FAIL E59 an employee read everyone''s email';
exception when others then raise notice 'PASS E59 employees cannot list email addresses'; end $$;
do $$ begin
  update public.profiles set bio = repeat('x', 1001) where id = auth.uid();
  raise notice 'FAIL E60 an endless bio was saved';
exception when others then raise notice 'PASS E60 profile text has a limit'; end $$;
reset role;
select pg_temp.act_as(:'admin') \g /dev/null
set role authenticated;
do $$ declare n int; begin
  select count(*) into n from public.admin_list_emails() where email = 'bob@test';
  if n = 1 then raise notice 'PASS H48 admins can see email addresses'; else raise notice 'FAIL H48 found %', n; end if;
exception when others then raise notice 'FAIL H48 %', sqlerrm; end $$;
do $$ declare n int; begin
  select count(*) into n from public.internal_content where title in ('Retired', 'Owned and retired');
  if n = 2 then raise notice 'PASS H49 admins still see perks that are off sale'; else raise notice 'FAIL H49 admin sees %', n; end if;
end $$;
reset role;

insert into auth.users (id, email, raw_user_meta_data) values ('77777777-7777-7777-7777-777777777777', 'waiting@test.dev', '{"full_name": "Wanda"}');
select case when count(*) = 1 then 'PASS H50 admins are told about a new account' else 'FAIL H50 admin got ' || count(*) end
  from public.notifications where user_id = :'admin' and type = 'signup_request' and message like 'Wanda %';
select case when count(*) = 0 then 'PASS E61 employees are not told about new accounts' else 'FAIL E61 ' || count(*) || ' employees were told' end
  from public.notifications n join public.profiles p on p.id = n.user_id where n.type = 'signup_request' and p.role <> 'admin';
select case when sum(l.amount) = p.balance then 'PASS H51 starting coins are in the history' else 'FAIL H51 history adds up to ' || coalesce(sum(l.amount), 0) end
  from public.profiles p left join public.ledger l on l.user_id = p.id where p.full_name = 'Wanda' group by p.balance;
insert into auth.users (id, email, raw_user_meta_data) values ('88888888-8888-8888-8888-888888888888', 'spam@test.dev', '{"full_name": "Spam"}');
do $$ begin
  delete from auth.users where id = '88888888-8888-8888-8888-888888888888';
  if exists (select 1 from public.notifications where message like 'Spam %') then raise notice 'FAIL H54 reminder about a deleted account remains';
  else raise notice 'PASS H54 an unwanted sign-up can be deleted'; end if;
exception when others then raise notice 'FAIL H54 %', sqlerrm; end $$;
do $$ begin
  delete from auth.users where id = '11111111-1111-1111-1111-111111111111';
  raise notice 'FAIL E62 an account with coin history was deleted';
exception when foreign_key_violation then raise notice 'PASS E62 an account with coin history cannot be deleted'; end $$;
update public.profiles set is_active = true where full_name = 'Wanda';
select case when count(*) = 0 then 'PASS H52 approving someone clears the reminder' else 'FAIL H52 reminder still there' end from public.notifications where type = 'signup_request' and message like 'Wanda %';

delete from public.notifications;
insert into public.posts (id, author_id, content) values ('c0000000-0000-0000-0000-00000000000c', :'bob', 'reply test');
insert into public.post_comments (id, post_id, user_id, content) values
  ('c1000000-0000-0000-0000-00000000000c', 'c0000000-0000-0000-0000-00000000000c', :'alice', 'question'), ('c2000000-0000-0000-0000-00000000000c', 'c0000000-0000-0000-0000-00000000000c', :'bob', 'own comment');
delete from public.notifications;
insert into public.post_comments (post_id, user_id, content, parent_id) values
  ('c0000000-0000-0000-0000-00000000000c', :'admin', 'answer', 'c1000000-0000-0000-0000-00000000000c'),
  ('c0000000-0000-0000-0000-00000000000c', :'alice', 'to myself', 'c1000000-0000-0000-0000-00000000000c'),
  ('c0000000-0000-0000-0000-00000000000c', :'admin', 'to the author', 'c2000000-0000-0000-0000-00000000000c');
select case when string_agg(p.full_name || ': ' || message, ' | ' order by p.full_name, message) = 'Alice: Admin replied to your comment | Bob B: Admin commented on your post | Bob B: Alice commented on your post'
            then 'PASS H53 a reply tells the person it answers, once' else 'FAIL H53 ' || coalesce(string_agg(p.full_name || ': ' || message, ' | ' order by p.full_name, message), 'nobody told') end
  from public.notifications n join public.profiles p on p.id = n.user_id;

-- ---------- as ANON (no login, public key only) ----------
select set_config('request.jwt.claims', '{"role":"anon"}', false) \g /dev/null
select set_config('request.jwt.claim.sub', '', false) \g /dev/null
set role anon;
do $$ declare n int; begin
  select count(*) into n from public.profiles;
  if n = 0 then raise notice 'PASS E8 anonymous visitor cannot read profiles';
  else raise notice 'FAIL E8 anonymous visitor read % profiles', n; end if;
exception when insufficient_privilege then raise notice 'PASS E8 anonymous visitor cannot read profiles'; end $$;
do $$ declare n int; begin
  select count(*) into n from public.posts;
  if n = 0 then raise notice 'PASS E24 anonymous visitor cannot read posts';
  else raise notice 'FAIL E24 anonymous visitor read % posts', n; end if;
exception when insufficient_privilege then raise notice 'PASS E24 anonymous visitor cannot read posts'; end $$;
do $$ declare n int; begin
  insert into public.active_user_badges (id, badge_id, user_id, granted_at)
    values (gen_random_uuid(), 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', '11111111-1111-1111-1111-111111111111', now());
  raise notice 'FAIL E25 anonymous visitor awarded a badge';
exception when insufficient_privilege then raise notice 'PASS E25 anonymous visitor cannot award badges'; end $$;
do $$ declare n int; begin
  delete from public.active_user_badges;
  get diagnostics n = row_count;
  raise notice 'FAIL E26 anonymous visitor deleted % badges', n;
exception when insufficient_privilege then raise notice 'PASS E26 anonymous visitor cannot delete badges'; end $$;
do $$ declare n int; begin
  select count(*) into n from storage.objects where bucket_id = 'post_images';
  if n = 0 then raise notice 'PASS E27 anonymous visitor cannot list uploaded images';
  else raise notice 'FAIL E27 anonymous visitor listed % uploaded images', n; end if;
exception when insufficient_privilege then raise notice 'PASS E27 anonymous visitor cannot list uploaded images'; end $$;
reset role;

-- ---------- final state ----------
-- Alice: 1000 start - 100 transfer.
select case when balance = 900 and role = 'employee'
            then 'PASS H12 coin accounting correct (alice = 900, still employee)'
            else 'FAIL H12 alice balance=' || balance || ' role=' || role end
  from public.profiles where id = :'alice';

ROLLBACK;
