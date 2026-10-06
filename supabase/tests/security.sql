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

BEGIN;

-- ---------- fixtures (as superuser) ----------
insert into auth.users (id, email, raw_user_meta_data) values
  (:'alice', 'alice@test', '{"full_name":"Alice"}'),
  (:'bob',   'bob@test',   '{"full_name":"Bob"}'),
  (:'admin', 'admin@test', '{"full_name":"Admin"}');
update public.profiles set role = 'admin' where id = :'admin';

insert into storage.buckets (id, name, public) values
  ('avatars','avatars',true), ('post_images','post_images',true) on conflict do nothing;

insert into public.internal_content (id, title, price, content_type, transferable)
  values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Party Parrot', 100, 'sticker', true);
insert into public.user_inventory (user_id, content_id) values (:'alice', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
insert into public.internal_content (id, title, price, content_type, transferable)
  values ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'Clap', 0, 'sticker', true);
insert into public.posts (id, author_id, content) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', :'bob', 'hello');

-- ---------- E4: signup with role=admin in metadata ----------
insert into auth.users (id, email, raw_user_meta_data) values (:'evil', 'evil@test', '{"full_name":"Evil","role":"admin"}');
select case when role = 'employee' then 'PASS E4 signup with role=admin metadata -> employee'
            else 'FAIL E4 signup with role=admin metadata -> ' || role end
  from public.profiles where id = :'evil';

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

-- ---------- as ANON (no login, public key only) ----------
select set_config('request.jwt.claims', '{"role":"anon"}', false) \g /dev/null
select set_config('request.jwt.claim.sub', '', false) \g /dev/null
set role anon;
do $$ declare n int; begin
  select count(*) into n from public.profiles;
  if n = 0 then raise notice 'PASS E8 anonymous visitor cannot read profiles';
  else raise notice 'FAIL E8 anonymous visitor read % profiles', n; end if;
end $$;
reset role;

-- ---------- final state ----------
-- Alice: 1000 start - 100 transfer + 90 sale proceeds (100 minus the 10% fee).
select case when balance = 990 and role = 'employee'
            then 'PASS H12 coin accounting correct (alice = 990, still employee)'
            else 'FAIL H12 alice balance=' || balance || ' role=' || role end
  from public.profiles where id = :'alice';

ROLLBACK;
