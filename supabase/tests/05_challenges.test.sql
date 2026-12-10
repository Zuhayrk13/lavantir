begin;
select plan(25);

select tests.create_user('alice@example.com', 'Alice') as alice \gset
select tests.create_user('bob@example.com', 'Bob') as bob \gset
select tests.create_user('carol@example.com', 'Carol') as carol \gset
select tests.create_user('dave@example.com', 'Dave') as dave \gset
-- This test moves people between places in one instant; only admins skip the travel-time check (tested in 06).
update public.profiles set is_admin = true where id in (:'bob', :'carol');
insert into public.spots (id, name, category, difficulty, lng, lat, status, source) values
  ('t-one', 'One', 'beach', 'easy', 57.40, -20.30, 'approved', 'seed'),
  ('t-two', 'Two', 'beach', 'easy', 57.45, -20.35, 'approved', 'seed'),
  ('t-off', 'Not allowed', 'beach', 'easy', 57.50, -20.25, 'approved', 'seed'),
  ('t-wait', 'Pending', 'beach', 'easy', 57.51, -20.26, 'pending', 'seed');
insert into public.follows (follower_id, followee_id) values (:'alice', :'bob'), (:'dave', :'alice');
-- Bob already knows place one, long before the challenge.
insert into public.discoveries (user_id, spot_id, discovered_at) values (:'bob', 't-one', now() - interval '1 year');

select is((select entry_fee from public.spots where id = 't-one'), 'unknown', 'a new spot never claims to be free');

-- Creating
select tests.authenticate_as(:'alice');
select is((select array_agg(display_name order by display_name) from public.my_friends()), array['Bob', 'Dave'],
  'friends are people you follow or who follow you');
select public.create_challenge('Beach week', 'most', null, null, 24 * 7, array['t-one', 't-two', 't-wait'], array[:'bob']::uuid[]) as ch \gset
select is((select spot_ids from public.my_challenges()), array['t-one', 't-two'], 'only approved places are allowed');
select throws_ok(format($$ select public.invite_to_challenge(%L, array[%L]::uuid[]) $$, :'ch', :'carol'), 'P0001', 'not_friends',
  'you can only invite friends');
select throws_ok($$ select public.create_challenge('Too far', 'race', 5, null, 24, array['t-one']) $$, 'P0001', 'target_too_high',
  'a race target cannot be more than the places allowed');
select throws_ok($$ select public.create_challenge('Empty', 'most', null, null, 24, array[]::text[]) $$, 'P0001', 'no_places',
  'a challenge needs at least one place');
select throws_ok($$ select public.create_challenge('Forever', 'most', null, null, 24 * 91) $$, 'P0001', 'bad_duration',
  'a challenge lasts 90 days at most');
select throws_ok($$ select * from public.challenges $$, '42501', null, 'the tables are closed to the app');
select (select code from public.my_challenges()) as code \gset

-- Invited people do not score until they accept
select tests.authenticate_as(:'bob');
select is((select my_status from public.my_challenges()), 'invited', 'Bob sees his invitation');
select public.discover_spot('t-one', 57.40, -20.30);
select is((select cardinality(visited_ids) from public.my_challenges()), 0, 'an invitation alone does not score');
select public.accept_challenge(:'ch');
select public.discover_spot('t-one', 57.40, -20.30);
select public.discover_spot('t-one', 57.40, -20.30);
select public.discover_spot('t-off', 57.50, -20.25);
select is((select visited_ids from public.my_challenges()), array['t-one'],
  'a place discovered before counts when you come back, once, and places outside the list do not');
select throws_ok($$ select public.discover_spot('t-two', 57.40, -20.30) $$, 'P0001', 'too_far', 'you still have to be there');

-- Outsiders
select tests.authenticate_as(:'carol');
select throws_ok(format($$ select * from public.challenge_standings(%L) $$, :'ch'), 'P0001', 'challenge_not_found',
  'outsiders cannot see the scoreboard');
select throws_ok(format($$ select public.accept_challenge(%L) $$, :'ch'), 'P0001', 'challenge_not_found',
  'you cannot accept without an invitation');
select is(public.join_challenge(lower(:'code')), :'ch'::uuid, 'anyone with the code can join');
select public.discover_spot('t-one', 57.40, -20.30);
select public.discover_spot('t-two', 57.45, -20.35);
select is((select array_agg(display_name order by rank) from public.challenge_standings(:'ch')), array['Carol', 'Bob', 'Alice'],
  'most places wins');
select throws_ok(format($$ select public.remove_challenge_member(%L, %L) $$, :'ch', :'bob'), 'P0001', 'challenge_not_found',
  'only the creator removes people');

-- Blocked people cannot use the code
select tests.as_postgres();
insert into public.blocks (blocker_id, blocked_id) values (:'alice', :'dave');
select tests.authenticate_as(:'dave');
select throws_ok(format($$ select public.join_challenge(%L) $$, :'code'), 'P0001', 'challenge_not_found',
  'someone the creator blocked cannot join');

-- Race: the first to reach the target stays on top, even if others visit more later
select tests.authenticate_as(:'alice');
select public.create_challenge('First to one', 'race', 1, null, 24, null, array[:'bob']::uuid[]) as race \gset
select tests.authenticate_as(:'bob');
select public.accept_challenge(:'race');
select tests.as_postgres();
insert into public.challenge_visits (challenge_id, user_id, spot_id, visited_at) values
  (:'race', :'alice', 't-one', now() - interval '2 hours'),
  (:'race', :'bob', 't-one', now() - interval '1 hour'), (:'race', :'bob', 't-two', now());
select tests.authenticate_as(:'bob');
select is((select display_name from public.challenge_standings(:'race') where rank = 1), 'Alice', 'the first to finish a race wins');

-- Outside the dates nothing counts
select tests.as_postgres();
update public.challenges set starts_at = now() + interval '1 day', ends_at = now() + interval '2 days' where id = :'ch';
select tests.authenticate_as(:'bob');
select public.discover_spot('t-two', 57.45, -20.35);
select is((select cardinality(visited_ids) from public.my_challenges() where id = :'ch'), 1, 'visits before the start do not count');
select tests.as_postgres();
update public.challenges set starts_at = now() - interval '2 days', ends_at = now() - interval '1 day' where id = :'ch';
select tests.authenticate_as(:'bob');
select public.discover_spot('t-two', 57.45, -20.35);
select is((select cardinality(visited_ids) from public.my_challenges() where id = :'ch'), 1, 'visits after the end do not count');
select throws_ok(format($$ select public.join_challenge(%L) $$, :'code'), 'P0001', 'challenge_over', 'a finished challenge is closed');

-- Leaving
select public.leave_challenge(:'ch');
select is((select count(*)::int from public.my_challenges() where id = :'ch'), 0, 'you can leave');
select tests.authenticate_as(:'alice');
select public.leave_challenge(:'ch');
select tests.authenticate_as(:'carol');
select is((select count(*)::int from public.my_challenges() where id = :'ch'), 0, 'when the creator leaves, the challenge is gone');

select tests.as_anon();
select throws_ok($$ select * from public.my_challenges() $$, '42501', null, 'visitors have no access');

select * from finish();
rollback;
