begin;
select plan(17);

select tests.create_user('alice@example.com', 'Alice') as alice \gset
select tests.create_user('bob@example.com', 'Bob') as bob \gset
select tests.create_user('carol@example.com', 'Carol') as carol \gset
insert into public.spots (id, name, category, difficulty, lng, lat, status, source) values
  ('s-north', 'North', 'beach', 'easy', 57.58, -20.00, 'approved', 'seed'),
  ('s-south', 'South', 'beach', 'easy', 57.40, -20.50, 'approved', 'seed'),
  ('s-east', 'East', 'beach', 'easy', 57.78, -20.25, 'approved', 'seed');

-- The app versions already on phones do not send a time
select tests.authenticate_as(:'alice');
select lives_ok($$ select public.discover_spot(p_spot_id => 's-north', p_lng => 57.58, p_lat => -20.00) $$, 'calls without a time still work');
select ok((select discovered_at > now() - interval '1 minute' from public.discoveries where spot_id = 's-north'), 'and count as now');

-- Unlocked without signal, sent later
select tests.authenticate_as(:'bob');
select lives_ok($$ select public.discover_spot('s-south', 57.40, -20.50, now() - interval '5 hours') $$, 'an unlock made hours ago without signal counts');
select is((select discovered_at from public.discoveries where spot_id = 's-south'), now() - interval '5 hours', 'at the time you were there');
select lives_ok($$ select public.discover_spot('s-north', 57.58, -20.00, now() - interval '2 hours') $$, 'a whole day out can arrive at once');
select lives_ok($$ select public.discover_spot('s-south', 57.40, -20.50, now() - interval '1 hour') $$, 'sending one twice is harmless');
select is((select discovered_at from public.discoveries where spot_id = 's-south'), now() - interval '5 hours', 'and keeps the first visit');

-- It is not a way to cheat
select throws_ok($$ select public.discover_spot('s-east', 57.78, -20.25, now() - interval '119 minutes') $$, 'P0001', 'too_fast', 'no teleporting after an earlier visit');
select throws_ok($$ select public.discover_spot('s-east', 57.78, -20.25, now() - interval '121 minutes') $$, 'P0001', 'too_fast', 'nor just before a later one');
select throws_ok($$ select public.discover_spot('s-east', 57.78, -20.25, now() - interval '4 days') $$, 'P0001', 'too_old', 'three days is the limit');
select throws_ok($$ select public.discover_spot('s-east', 57.40, -20.50, now() - interval '30 minutes') $$, 'P0001', 'too_far', 'the 200 m rule still applies');
select lives_ok($$ select public.discover_spot('s-east', 57.78, -20.25, now() + interval '3 hours') $$, 'a phone clock that runs ahead is not punished');
select ok((select discovered_at <= now() from public.discoveries where spot_id = 's-east'), 'but never puts a visit in the future');

-- Challenges
select tests.as_postgres();
insert into public.challenges (id, name, goal, code, creator_id, starts_at, ends_at) values
  ('00000000-0000-0000-0000-0000000000c1', 'Running', 'most', 'RUNNING1', :'carol', now() - interval '3 hours', now() + interval '1 day'),
  ('00000000-0000-0000-0000-0000000000c2', 'Over', 'most', 'OVEROVER', :'carol', now() - interval '9 hours', now() - interval '1 hour');
insert into public.challenge_members (challenge_id, user_id, status) values
  ('00000000-0000-0000-0000-0000000000c1', :'carol', 'joined'), ('00000000-0000-0000-0000-0000000000c2', :'carol', 'joined');
select tests.authenticate_as(:'carol');
select public.discover_spot('s-south', 57.40, -20.50, now() - interval '6 hours');
select public.discover_spot('s-north', 57.58, -20.00, now() - interval '2 hours');
select tests.as_postgres();
select is((select count(*)::int from public.challenge_visits where challenge_id = '00000000-0000-0000-0000-0000000000c1' and spot_id = 's-north'), 1, 'a late visit scores in a running challenge');
select is((select count(*)::int from public.challenge_visits where challenge_id = '00000000-0000-0000-0000-0000000000c1' and spot_id = 's-south'), 0, 'but not one from before it started');
select is((select count(*)::int from public.challenge_visits where challenge_id = '00000000-0000-0000-0000-0000000000c2'), 0, 'finished challenges keep their result');
select is(has_function_privilege('anon', 'public.discover_spot(text, float8, float8, timestamptz)', 'execute'), false, 'signed-out callers still cannot unlock');

select * from finish();
rollback;
