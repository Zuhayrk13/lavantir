begin;
select plan(47);

select tests.create_user('alice@example.com', 'Alice') as alice \gset
select tests.create_user('bob@example.com', 'Bob') as bob \gset
select tests.create_user('carol@example.com', 'Carol') as carol \gset
select tests.create_user('admin@example.com', 'Admin') as admin \gset
update public.profiles set is_admin = true where id = :'admin';
insert into public.spots (id, name, category, difficulty, lng, lat, status, source) values
  ('s-north', 'North', 'beach', 'easy', 57.58, -20.00, 'approved', 'seed'),
  ('s-south', 'South', 'beach', 'easy', 57.40, -20.50, 'approved', 'seed'),
  ('s-near', 'Near North', 'beach', 'easy', 57.585, -20.005, 'approved', 'seed');

-- 1. Signed-out callers: no table and no function
select is(
  (select count(*)::int from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'm')
    and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e')
    and (has_table_privilege('anon', c.oid, 'select, insert, update, delete, truncate')
      or has_any_column_privilege('anon', c.oid, 'select, insert, update'))),
  0, 'no table is open to signed-out callers');
select is(
  (select count(*)::int from pg_proc p where p.pronamespace = 'public'::regnamespace
    and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
    and has_function_privilege('anon', p.oid, 'execute')),
  0, 'no function is open to signed-out callers');
select is(
  (select count(*)::int from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
    and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e') and not c.relrowsecurity),
  0, 'every table has row level security');
select is(
  (select count(*)::int from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosecdef
    and not coalesce(array_to_string(p.proconfig, ',') like '%search_path=%', false)),
  0, 'every privileged function has a fixed search_path');
select is(
  (select count(*)::int from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
    and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e')
    and has_table_privilege('authenticated', c.oid, 'truncate')),
  0, 'nobody can empty a table');

-- 2. Hidden columns
select tests.authenticate_as(:'alice');
select throws_ok($$ select is_admin from public.profiles $$, '42501', null, 'nobody can list the admins');
select throws_ok($$ select reviewed_by from public.spots $$, '42501', null, 'nobody can see who reviewed a spot');
select is(public.is_admin(), false, 'the app can ask whether you are an admin');
select throws_ok($$ select * from public.daily_usage $$, '42501', null, 'usage counts are private');

-- 3. Profile values
select lives_ok($$ update public.profiles set avatar_path = auth.uid()::text || '/me-1.jpg' where id = auth.uid() $$, 'your own photo is fine');
select throws_ok(format($$ update public.profiles set avatar_path = '%s/me.jpg' where id = auth.uid() $$, :'bob'), 'P0001', null, 'not someone else''s');
select throws_ok($$ update public.profiles set avatar_path = auth.uid()::text || '/../x/me.jpg' where id = auth.uid() $$, 'P0001', null, 'no path tricks');
select throws_ok($$ update public.profiles set avatar_path = auth.uid()::text || '/..' where id = auth.uid() $$, 'P0001', null, 'no parent folder');
select throws_ok($$ update public.profiles set avatar_color = 'red; x' where id = auth.uid() $$, 'P0001', 'bad_color', 'colours are colours');
update public.profiles set display_name = E'  Ali\u202Ece\n ' where id = auth.uid();
select is((select display_name from public.profiles where id = auth.uid()), 'Alice', 'hidden characters are removed from names');
select throws_ok($$ update public.profiles set display_name = E'\u200B' where id = auth.uid() $$, '23514', null, 'an invisible name is refused');
select tests.as_postgres();
select tests.create_user('private.person@example.com') as dave \gset
select is((select display_name from public.profiles where id = :'dave'), 'Explorer', 'the email address never becomes the public name');

-- 4. Unlocking
select tests.authenticate_as(:'alice');
select throws_ok($$ select public.discover_spot('s-north', null, null) $$, 'P0001', 'too_far', 'no position means no unlock');
select throws_ok($$ select public.discover_spot('s-north', 57.58, null) $$, 'P0001', 'too_far', 'half a position neither');
select lives_ok($$ select public.discover_spot('s-north', 57.58, -20.00) $$, 'the first place unlocks');
select lives_ok($$ select public.discover_spot('s-near', 57.585, -20.005) $$, 'so does one next to it');
select throws_ok($$ select public.discover_spot('s-south', 57.40, -20.50) $$, 'P0001', 'too_fast', 'but not one across the island a moment later');
select tests.as_postgres();
update public.discoveries set discovered_at = now() - interval '1 hour' where user_id = :'alice';
select tests.authenticate_as(:'alice');
select lives_ok($$ select public.discover_spot('s-south', 57.40, -20.50) $$, 'an hour later is fine');
select tests.authenticate_as(:'admin');
select public.discover_spot('s-north', 57.58, -20.00);
select lives_ok($$ select public.discover_spot('s-south', 57.40, -20.50) $$, 'admins can test without travelling');

-- 5. Daily limits
select tests.authenticate_as(:'bob');
do $$ begin
  for i in 1..15 loop
    perform public.submit_spot('Spot ' || i, 'beach', 'easy', '', 57.5, -20.2, 'X', array[auth.uid()::text || '/' || i || '.jpg']);
  end loop;
end $$;
select throws_ok(
  $$ select public.submit_spot('One too many', 'beach', 'easy', '', 57.5, -20.2, 'X', array[auth.uid()::text || '/z.jpg']) $$,
  'P0001', 'daily_limit', 'spot submissions are limited per day');
select throws_ok(
  $$ select public.submit_spot('Long', 'beach', 'easy', '', 57.5, -20.2, repeat('x', 61), array[auth.uid()::text || '/z.jpg']) $$,
  null, null, 'a district name cannot be huge');
select tests.authenticate_as(:'carol');
select lives_ok(
  $$ select public.submit_spot('Mine', 'beach', 'easy', '', 57.5, -20.2, 'X', array[auth.uid()::text || '/ok.jpg']) $$,
  'the limit is per person');
select tests.as_postgres();
update public.daily_usage set day = current_date - 1 where user_id = :'bob';
select tests.authenticate_as(:'bob');
select lives_ok(
  $$ select public.submit_spot('Next day', 'beach', 'easy', '', 57.5, -20.2, 'X', array[auth.uid()::text || '/y.jpg']) $$,
  'and starts again the next day');

-- 6. Photos
select lives_ok($$ insert into storage.objects (bucket_id, name) values ('post-photos', auth.uid()::text || '/new.jpg') $$, 'uploading works');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('spot-photos', auth.uid()::text || '/1.jpg') $$,
  '42501', null, 'a photo name used by a spot cannot be uploaded again');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('post-photos', auth.uid()::text || '/a/b/c.jpg') $$,
  '42501', null, 'no nested folders');
update storage.objects set name = auth.uid()::text || '/changed.jpg' where name = auth.uid()::text || '/new.jpg';
select is((select count(*)::int from storage.objects where name like '%/changed.jpg'), 0, 'a stored photo cannot be changed');
select tests.as_postgres();
insert into storage.objects (bucket_id, name) select 'post-photos', :'bob' || '/many-' || i || '.jpg' from generate_series(1, 150) i;
select tests.authenticate_as(:'bob');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('post-photos', auth.uid()::text || '/more.jpg') $$,
  '42501', null, 'uploads are limited per day');

-- 7. Blocking and private lists
select tests.authenticate_as(:'alice');
select public.create_post('s-north', 'Hello', array[auth.uid()::text || '/p.jpg']) as post \gset
insert into public.follows (follower_id, followee_id) values (auth.uid(), :'carol');
select tests.authenticate_as(:'bob');
insert into public.likes (post_id, user_id) values (:'post', auth.uid());
select is((select count(*)::int from public.follows), 0, 'you cannot see who follows whom');
select tests.authenticate_as(:'carol');
select is((select count(*)::int from public.likes), 0, 'or who liked what');
select is((select count(*)::int from public.follows), 1, 'but you do see your own followers');
select tests.authenticate_as(:'alice');
insert into public.blocks (blocker_id, blocked_id) values (auth.uid(), :'bob');
select is((select count(id)::int from public.profiles where id = :'bob'), 1, 'you still see someone you blocked, to unblock them');
select tests.authenticate_as(:'bob');
select is((select count(id)::int from public.profiles where id = :'alice'), 0, 'they do not see your profile');
select is((select count(*)::int from public.user_discoveries(:'alice')), 0, 'or where you have been');
select is((select count(*)::int from public.spot_explorers('s-north') where user_id = :'alice'), 0, 'or your name at a place');
select throws_ok(format($$ select public.report_post(%L, 'spam') $$, :'post'), 'P0001', 'post_not_found', 'or your posts');

-- 8. Challenge codes
select tests.authenticate_as(:'alice');
select public.create_challenge('Codes', 'most', null, null, 24, null, array[:'carol']::uuid[]) as ch \gset
select code as old_code from public.my_challenges() \gset
select is(length(:'old_code'), 10, 'codes are long enough not to be guessed');
select public.remove_challenge_member(:'ch', :'carol');
select tests.authenticate_as(:'carol');
select throws_ok(format($$ select public.join_challenge(%L) $$, :'old_code'), 'P0001', 'challenge_not_found',
  'someone who was removed cannot come back with the old code');

-- 9. Deleting your account
select tests.authenticate_as(:'alice');
select throws_ok($$ select public.delete_my_account() $$, 'P0001', 'login_again', 'deleting needs a recent login');
select set_config('request.jwt.claims', json_build_object('sub', :'alice', 'role', 'authenticated',
  'amr', json_build_array(json_build_object('method', 'password', 'timestamp', extract(epoch from now() - interval '1 hour')::bigint)))::text, true);
select throws_ok($$ select public.delete_my_account() $$, 'P0001', 'login_again', 'an hour-old login is not recent');
select set_config('request.jwt.claims', json_build_object('sub', :'alice', 'role', 'authenticated',
  'amr', json_build_array(json_build_object('method', 'password', 'timestamp', extract(epoch from now())::bigint)))::text, true);
select lives_ok($$ select public.delete_my_account() $$, 'it works right after logging in');
select tests.as_postgres();
select is((select count(*)::int from auth.users where id = :'alice')
  + (select count(*)::int from public.profiles where id = :'alice')
  + (select count(*)::int from public.discoveries where user_id = :'alice')
  + (select count(*)::int from public.posts where author_id = :'alice'), 0, 'and nothing personal is left');

select * from finish();
rollback;
