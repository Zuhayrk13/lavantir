begin;
select plan(32);

select tests.create_user('alice@example.com', 'Alice') as alice \gset
select tests.create_user('bob@example.com', 'Bob') as bob \gset
select tests.create_user('carol@example.com', 'Carol') as carol \gset
select tests.create_user('admin@example.com', 'Admin') as admin \gset
update public.profiles set is_admin = true where id = :'admin';
insert into public.spots (id, name, category, difficulty, lng, lat, status, source)
values ('test-falls', 'Test Falls', 'waterfall', 'easy', 57.40, -20.40, 'approved', 'seed');
insert into public.discoveries (user_id, spot_id) values (:'alice', 'test-falls'), (:'bob', 'test-falls');

-- Posting
select tests.authenticate_as(:'carol');
select throws_ok(
  $$ select public.create_post('test-falls', 'Nice', array[(auth.uid())::text || '/p.jpg']) $$,
  'P0001', 'discover_first', 'you can only post spots you discovered');

select tests.authenticate_as(:'alice');
select throws_ok(
  $$ insert into public.posts (author_id, spot_id, caption) values (auth.uid(), 'test-falls', 'x') $$,
  '42501', null, 'posts cannot be inserted directly');
select throws_ok(
  $$ select public.create_post('test-falls', 'Nice', array[]::text[]) $$,
  'P0001', 'post needs 1 to 4 photos', 'a post needs a photo');
select throws_ok(
  $$ select public.create_post('test-falls', 'Nice', array['a','b','c','d','e']) $$,
  'P0001', 'post needs 1 to 4 photos', 'at most 4 photos');
select throws_ok(
  format($$ select public.create_post('test-falls', 'Nice', array['%s/p.jpg']) $$, :'bob'),
  'P0001', 'photos must be your own uploads', 'photos must be your own');
select throws_ok(
  $$ select public.create_post('test-falls', repeat('x', 301), array[(auth.uid())::text || '/p.jpg']) $$,
  '23514', null, 'captions are at most 300 characters');
select public.create_post('test-falls', 'Roaring today!', array[(auth.uid())::text || '/1.jpg', (auth.uid())::text || '/2.jpg']) as post \gset
select is((select count(*)::int from public.post_photos where post_id = :'post'::uuid), 2, 'photos are attached in order');

-- Feed, likes
select tests.authenticate_as(:'bob');
select is((select count(*)::int from public.feed('everyone')), 1, 'everyone sees the post');
select is((select like_count from public.feed('everyone') where id = :'post'::uuid), 0, 'no likes yet');
insert into public.likes (post_id, user_id) values (:'post'::uuid, auth.uid());
select is((select like_count from public.feed('everyone') where id = :'post'::uuid), 1, 'liking counts');
select is((select liked_by_me from public.feed('everyone') where id = :'post'::uuid), true, 'and shows as liked by me');
select throws_ok(
  format($$ insert into public.likes (post_id, user_id) values (%L, %L) $$, :'post', :'carol'),
  '42501', null, 'you cannot like on someone else''s behalf');
select is((select photo_paths from public.feed('everyone') where id = :'post'::uuid),
  array[(:'alice')::text || '/1.jpg', (:'alice')::text || '/2.jpg'], 'feed returns photo paths in order');
select is((select count(*)::int from public.feed('everyone', null, 20, :'alice'::uuid)), 1, 'a profile shows that person''s posts');
select is((select count(*)::int from public.feed('everyone', null, 20, null, 'test-falls')), 1, 'a spot page shows posts about that spot');

-- Following
select is((select count(*)::int from public.feed('following')), 0, 'following feed is empty before following anyone');
insert into public.follows (follower_id, followee_id) values (auth.uid(), :'alice');
select is((select count(*)::int from public.feed('following')), 1, 'following someone brings their posts in');
select throws_ok(
  $$ insert into public.follows (follower_id, followee_id) values (auth.uid(), auth.uid()) $$,
  '23514', null, 'you cannot follow yourself');
select is((select followers from public.user_stats(:'alice')), 1, 'follower count');
select is((select following from public.user_stats(:'bob')), 1, 'following count');
select is((select discovered from public.user_stats(:'alice')), 1, 'discovered count');

-- Reporting
select lives_ok(format($$ select public.report_post(%L, 'spam') $$, :'post'), 'anyone can report a post');
select throws_ok($$ select * from public.admin_reports() $$, '42501', null, 'only admins see reports');
select throws_ok($$ select count(*) from public.reports $$, '42501', null, 'reports are not readable by users');

-- Blocking hides both ways
select tests.authenticate_as(:'carol');
insert into public.blocks (blocker_id, blocked_id) values (auth.uid(), :'alice');
select is((select count(*)::int from public.feed('everyone')), 0, 'blocking someone hides their posts');
select tests.authenticate_as(:'alice');
select public.create_post('test-falls', 'Again', array[(auth.uid())::text || '/3.jpg']) as post2 \gset
select is((select count(*)::int from public.feed('everyone', null, 20, :'carol'::uuid)), 0, 'and hides you from them');

-- Deleting
select tests.authenticate_as(:'bob');
delete from public.posts where id = :'post2'::uuid;
select tests.authenticate_as(:'alice');
select is((select count(*)::int from public.posts where id = :'post2'::uuid), 1, 'you cannot delete someone else''s post');
select lives_ok(format($$ delete from public.posts where id = %L $$, :'post2'), 'you can delete your own post');
select is((select count(*)::int from public.posts where id = :'post2'::uuid), 0, 'and it is gone');

-- Admin removes a reported post
select tests.authenticate_as(:'admin');
select is((select count(*)::int from public.admin_reports()), 1, 'admins see the report');
select lives_ok(format($$ select public.resolve_report((select report_id from public.admin_reports() limit 1), true) $$), 'admin removes the post');
select tests.authenticate_as(:'bob');
select is((select count(*)::int from public.feed('everyone') where id = :'post'::uuid), 0, 'a removed post leaves the feed');

select * from finish();
rollback;
