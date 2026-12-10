begin;
select plan(14);

select tests.create_user('alice@example.com', 'Alice') as alice \gset
select tests.create_user('bob@example.com', 'Bob') as bob \gset
select tests.create_user('carol@example.com', 'Carol') as carol \gset
select tests.create_user('admin@example.com', 'Admin') as admin \gset
update public.profiles set is_admin = true where id = :'admin';
insert into public.spots (id, name, category, difficulty, lng, lat, status, source) values
  ('open-spot', 'Open Spot', 'beach', 'easy', 57.40, -20.30, 'approved', 'seed'),
  ('pending-spot', 'Pending Spot', 'beach', 'easy', 57.401, -20.301, 'pending', 'user');
update public.spots set created_by = :'alice' where id = 'pending-spot';
insert into public.discoveries (user_id, spot_id) values (:'alice', 'open-spot'), (:'bob', 'open-spot');
insert into public.blocks (blocker_id, blocked_id) values (:'bob', :'alice');

-- 1. Nobody can look up who blocked whom
select tests.as_anon();
select throws_ok(format($$ select public.is_blocked_between(%L, %L) $$, :'bob', :'alice'), '42501', null,
  'signed-out visitors cannot check blocks between two people');
select tests.authenticate_as(:'carol');
select throws_ok(format($$ select public.is_blocked_between(%L, %L) $$, :'bob', :'alice'), '42501', null,
  'other users cannot check blocks between two people');
select tests.authenticate_as(:'bob');
select is((select count(*)::int from public.blocks), 1, 'you still see your own blocks');

-- 2. Rejected or pending spots do not leak through restaurants, posts or the leaderboard
select tests.as_postgres();
insert into public.restaurants (id, spot_id, name, lng, lat, status, created_by)
values ('r-hidden', 'pending-spot', 'Hidden Cafe', 57.402, -20.302, 'approved', :'alice');
select tests.authenticate_as(:'bob');
select is((select count(*)::int from public.restaurants where id = 'r-hidden'), 0,
  'a restaurant on someone else''s pending spot stays hidden');
select tests.authenticate_as(:'admin');
select throws_ok($$ select public.review_restaurant('r-hidden', true) $$, 'P0001', 'approve the spot first',
  'a restaurant cannot be approved before its spot');

select tests.authenticate_as(:'alice');
select public.create_post('open-spot', 'Hi', array[(auth.uid())::text || '/1.jpg']) as post \gset
select tests.authenticate_as(:'admin');
select public.review_spot('open-spot', false, 'Private land');
select tests.authenticate_as(:'carol');
select is((select count(*)::int from public.feed('everyone')), 0, 'posts about a rejected spot leave the feed');
select tests.authenticate_as(:'alice');
select throws_ok($$ select public.create_post('open-spot', 'Again', array[(auth.uid())::text || '/2.jpg']) $$,
  'P0001', 'spot_not_found', 'you cannot post about a rejected spot');
select is((select count(*)::int from public.leaderboard() where user_id = :'alice'), 0,
  'the leaderboard agrees with profiles: rejected spots do not count');

-- 3. Storage cannot be listed, and admins can delete reported photos
select tests.as_postgres();
insert into storage.objects (bucket_id, name, owner) values
  ('post-photos', (:'alice')::text || '/1.jpg', :'alice'),
  ('post-photos', (:'bob')::text || '/9.jpg', :'bob');
select tests.as_anon();
select is((select count(*)::int from storage.objects), 0, 'signed-out visitors cannot list stored photos');
select tests.authenticate_as(:'carol');
select is((select count(*)::int from storage.objects), 0, 'users cannot list other people''s photos');
select tests.authenticate_as(:'bob');
select is((select count(*)::int from storage.objects), 1, 'you can see your own uploads');
select tests.authenticate_as(:'admin');
delete from storage.objects where name = (:'alice')::text || '/1.jpg';
select tests.as_postgres();
select is((select count(*)::int from storage.objects where name = (:'alice')::text || '/1.jpg'), 0,
  'admins can delete a removed post''s photos');

-- 4. Works without Supabase's automatic table permissions
select tests.authenticate_as(:'carol');
select lives_ok($$ select count(id) from public.spots $$, 'signed-in people can read spots without default grants');

-- 5. Removing a reported post hands back its photos for deletion
select tests.as_postgres();
update public.spots set status = 'approved' where id = 'open-spot';
select tests.authenticate_as(:'bob');
select public.create_post('open-spot', 'Bad', array[(auth.uid())::text || '/bad.jpg']) as badpost \gset
select public.report_post(:'badpost', 'inappropriate');
select tests.authenticate_as(:'admin');
select is(
  public.resolve_report((select report_id from public.admin_reports() where post_id = :'badpost'::uuid), true),
  array[(:'bob')::text || '/bad.jpg'],
  'removing a post returns its photo paths');

select * from finish();
rollback;
