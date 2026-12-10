begin;
select plan(36);

-- Fixtures (as the database owner)
select tests.create_user('alice@example.com', 'Alice') as alice \gset
select tests.create_user('bob@example.com', 'Bob') as bob \gset
select tests.create_user('admin@example.com', 'Admin') as admin \gset
update public.profiles set is_admin = true where id = :'admin';
insert into public.spots (id, name, region, category, difficulty, description, lng, lat, status, verified, source)
values ('test-falls', 'Test Falls', 'Savanne', 'waterfall', 'easy', 'A test waterfall.', 57.40, -20.40, 'approved', true, 'seed');

-- Profiles
select is((select display_name from public.profiles where id = :'alice'), 'Alice', 'signing up creates a profile with the chosen name');
select is((select display_name from public.profiles p join auth.users u on u.id = p.id where u.email = 'admin@example.com'), 'Admin', 'profile per user');

select tests.authenticate_as(:'alice');
select lives_ok($$ update public.profiles set bio = 'Hi!' where id = auth.uid() $$, 'users can edit their own bio');
select throws_ok($$ update public.profiles set is_admin = true where id = auth.uid() $$, '42501', null, 'users cannot make themselves admin');
update public.profiles set bio = 'hacked' where id = :'bob';
select tests.as_postgres();
select is((select bio from public.profiles where id = :'bob'), null, 'users cannot edit someone else''s profile');

-- Submitting a spot
select tests.authenticate_as(:'alice');
select throws_ok(
  $$ insert into public.spots (name, category, difficulty, lng, lat, status) values ('Sneaky', 'beach', 'easy', 57.5, -20.2, 'approved') $$,
  '42501', null, 'spots cannot be inserted directly');
select public.submit_spot('Secret Pool', 'waterfall', 'moderate', 'A hidden pool.', 57.45, -20.35, 'Moka',
  array[(auth.uid())::text || '/a.jpg']) as secret \gset
select is((select status from public.spots where id = :'secret'), 'pending', 'a submitted spot waits for approval');
select is((select count(*)::int from public.spot_photos where spot_id = :'secret'), 1, 'its photo is attached');
select is((select count(*)::int from public.discoveries where spot_id = :'secret'), 0, 'submitting does not count as discovering');
select throws_ok(
  $$ select public.submit_spot('No photo', 'beach', 'easy', '', 57.5, -20.2, 'X', array[]::text[]) $$,
  'P0001', 'spot needs 1 to 3 photos', 'a submission needs at least one photo');
select throws_ok(
  format($$ select public.submit_spot('Bad photo', 'beach', 'easy', '', 57.5, -20.2, 'X', array['%s/a.jpg']) $$, :'bob'),
  'P0001', 'photos must be your own uploads', 'photos must be in your own folder');
select throws_ok(
  $$ select public.submit_spot('Paris', 'beach', 'easy', '', 2.35, 48.85, 'X', array[(auth.uid())::text || '/a.jpg']) $$,
  '23514', null, 'spots must be in Mauritius');

select tests.authenticate_as(:'bob');
select is((select count(*)::int from public.spots where id = :'secret'), 0, 'other users cannot see a pending spot');
select is((select count(*)::int from public.spots where id = 'test-falls'), 1, 'everyone sees approved spots');
select throws_ok(format($$ select public.review_spot(%L, true) $$, :'secret'), '42501', null, 'only admins can review spots');

select tests.as_anon();
select is((select count(*)::int from public.spots where id = 'test-falls'), 1, 'signed-out visitors see approved spots too');

-- Admin review
select tests.authenticate_as(:'admin');
select is((select count(*)::int from public.spots where status = 'pending'), 1, 'admins see the pending queue');
select throws_ok(format($$ select public.review_spot(%L, false) $$, :'secret'), 'P0001', 'a rejection needs a reason', 'rejecting needs a reason');
select lives_ok(format($$ select public.review_spot(%L, true) $$, :'secret'), 'admin approves');
select tests.authenticate_as(:'bob');
select is((select count(*)::int from public.spots where id = :'secret'), 1, 'an approved spot is visible to everyone');
select tests.authenticate_as(:'alice');
select is((select count(*)::int from public.discoveries where spot_id = :'secret'), 0, 'approval does not discover it for the submitter');

-- Discovering
select tests.authenticate_as(:'bob');
select throws_ok($$ select public.discover_spot('test-falls', 57.4025, -20.40) $$, 'P0001', 'too_far', 'cannot discover from 250 m away');
select lives_ok($$ select public.discover_spot('test-falls', 57.4014, -20.40) $$, 'discovers from 150 m away');
select lives_ok($$ select public.discover_spot('test-falls', 57.4014, -20.40) $$, 'discovering twice is fine');
select is((select count(*)::int from public.discoveries where spot_id = 'test-falls'), 1, 'but counts once');
select throws_ok($$ insert into public.discoveries (user_id, spot_id) values (auth.uid(), 'test-falls') $$, '42501', null, 'discoveries cannot be inserted directly');

-- Pending spots cannot be discovered
select tests.authenticate_as(:'alice');
select public.submit_spot('Another', 'beach', 'easy', '', 57.5, -20.2, 'X', array[(auth.uid())::text || '/b.jpg']) as another \gset
select tests.authenticate_as(:'bob');
select throws_ok(format($$ select public.discover_spot(%L, 57.5, -20.2) $$, :'another'), 'P0001', 'spot_not_found', 'cannot discover a pending spot');

-- Leaderboard
select is((select discovered_count from public.leaderboard() where user_id = :'bob'), 1, 'leaderboard counts discoveries');
select is((select rank from public.leaderboard() where user_id = :'bob'), 1, 'and ranks people');

-- Restaurants
select throws_ok(
  $$ select public.suggest_restaurant('test-falls', 'Far Away Cafe', 'Café', 1, '', 57.50, -20.30) $$,
  'P0001', 'restaurant must be within 5 km of the spot', 'restaurants must be near their spot');

select public.suggest_restaurant('test-falls', 'Ti Boutik', 'Creole', 1, 'Great curry', 57.41, -20.41) as resto \gset
select is((select status from public.restaurants where id = :'resto'), 'pending', 'a suggested restaurant waits for approval');
select tests.authenticate_as(:'alice');
select is((select count(*)::int from public.restaurants where id = :'resto'), 0, 'others cannot see it yet');
select tests.authenticate_as(:'admin');
select lives_ok(format($$ select public.review_restaurant(%L, true) $$, :'resto'), 'admin approves the restaurant');
select tests.authenticate_as(:'alice');
select is((select count(*)::int from public.restaurants where id = :'resto'), 1, 'then everyone sees it');

-- Saved spots are private
insert into public.saved_spots (user_id, spot_id) values (auth.uid(), 'test-falls');
select tests.authenticate_as(:'bob');
select is((select count(*)::int from public.saved_spots), 0, 'you cannot see what others saved');
select throws_ok(
  format($$ insert into public.saved_spots (user_id, spot_id) values (%L, 'test-falls') $$, :'alice'),
  '42501', null, 'you cannot save spots for someone else');

select * from finish();
rollback;
