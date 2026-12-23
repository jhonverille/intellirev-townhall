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
  update public.profiles set bio = 'hi', full_name = 'Alice A', avatar_url = 'x' where id = auth.uid();
  get diagnostics n = row_count;
  if n = 1 then raise notice 'PASS H1 normal profile edit works'; else raise notice 'FAIL H1 profile edit updated % rows', n; end if;
exception when others then raise notice 'FAIL H1 profile edit error: %', sqlerrm; end $$;

do $$ begin
  insert into public.marketplace_items (seller_id, name, price) values (auth.uid(), 'Fake item', 500);
  raise notice 'FAIL E5 direct listing insert allowed';
exception when others then raise notice 'PASS E5 direct listing insert blocked'; end $$;

do $$ declare v uuid; begin
  v := public.list_inventory_item('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 100);
  perform set_config('test.listing', v::text, false);
  raise notice 'PASS H4 list_inventory_item RPC works';
exception when others then raise notice 'FAIL H4 list RPC error: %', sqlerrm; end $$;

do $$ declare n int; begin
  update public.marketplace_items set price = 999999 where id = current_setting('test.listing')::uuid;
  get diagnostics n = row_count;
  if n = 0 then raise notice 'PASS E6 seller cannot change listing price directly';
  else raise notice 'FAIL E6 seller changed listing price directly'; end if;
exception when others then raise notice 'PASS E6 seller price change blocked'; end $$;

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

-- ---------- as BOB: buy Alice's listing ----------
select set_config('request.jwt.claims', json_build_object('sub', :'bob', 'role', 'authenticated')::text, false) \g /dev/null
select set_config('request.jwt.claim.sub', :'bob', false) \g /dev/null
set role authenticated;
do $$ begin
  perform public.purchase_marketplace_item(current_setting('test.listing')::uuid);
  raise notice 'PASS H5 purchase_marketplace_item RPC works';
exception when others then raise notice 'FAIL H5 purchase error: %', sqlerrm; end $$;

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

-- ---------- as ALICE: seller still sees her sold listing ----------
select set_config('request.jwt.claims', json_build_object('sub', :'alice', 'role', 'authenticated')::text, false) \g /dev/null
select set_config('request.jwt.claim.sub', :'alice', false) \g /dev/null
set role authenticated;
do $$ declare s text; begin
  select status::text into s from public.marketplace_items where id = current_setting('test.listing')::uuid;
  if s = 'sold' then raise notice 'PASS H10 seller can see own sold listing';
  else raise notice 'FAIL H10 seller sees listing status=%', coalesce(s, '<not visible>'); end if;
end $$;
reset role;

-- ---------- as ADMIN ----------
select set_config('request.jwt.claims', json_build_object('sub', :'admin', 'role', 'authenticated')::text, false) \g /dev/null
select set_config('request.jwt.claim.sub', :'admin', false) \g /dev/null
set role authenticated;
do $$ declare n int; begin
  update public.profiles set role = 'admin', balance = 5000, is_active = true where id = '22222222-2222-2222-2222-222222222222';
  get diagnostics n = row_count;
  if n = 1 then raise notice 'PASS H2 admin can edit role/balance/is_active';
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
    $q$purchase_marketplace_item(gen_random_uuid())$q$,
    $q$list_inventory_item('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 1)$q$,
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
  for t in select relname from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'v') loop
    execute format('select count(*) from public.%I', t);
  end loop;
  if (select count(*) from public.posts) > 0 and (select count(*) from public.active_user_badges) > 0
  then raise notice 'PASS H19 active user can still query every table';
  else raise notice 'FAIL H19 active user sees no posts or badges'; end if;
exception when others then raise notice 'FAIL H19 active user query error: %', sqlerrm; end $$;
do $$ begin
  perform public.purchase_perk('cccccccc-cccc-cccc-cccc-cccccccccccc');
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
-- Alice: 1000 start - 100 transfer + 90 sale proceeds (100 minus the 10% fee).
select case when balance = 990 and role = 'employee'
            then 'PASS H12 coin accounting correct (alice = 990, still employee)'
            else 'FAIL H12 alice balance=' || balance || ' role=' || role end
  from public.profiles where id = :'alice';

ROLLBACK;
