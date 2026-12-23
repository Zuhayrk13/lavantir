begin;
select plan(27);

select tests.create_user('admin@example.com', 'Admin') as admin \gset
select tests.create_user('alice@example.com', 'Alice') as alice \gset
update public.profiles set is_admin = true where id = :'admin';
insert into public.spots (id, name, category, difficulty, lng, lat, status, source) values
  ('s-morne', 'Morne', 'hike', 'hard', 57.32, -20.45, 'approved', 'seed');
insert into public.sponsored_posts (id, business_name, body, photo_path, action, target, spot_id, starts_on, ends_on, paused) values
  ('00000000-0000-0000-0000-0000000000a1', 'Running', 'x', 'a/1.jpg', 'whatsapp', '+23051234567', 's-morne', public.mauritius_today(), public.mauritius_today(), false),
  ('00000000-0000-0000-0000-0000000000a2', 'Paused', 'x', 'a/2.jpg', 'call', '+2304567890', null, public.mauritius_today(), public.mauritius_today() + 7, true),
  ('00000000-0000-0000-0000-0000000000a3', 'Later', 'x', 'a/3.jpg', 'menu', 'https://later.mu/menu', null, public.mauritius_today() + 1, public.mauritius_today() + 7, false),
  ('00000000-0000-0000-0000-0000000000a4', 'Over', 'x', 'a/4.jpg', 'website', 'https://over.mu', null, public.mauritius_today() - 9, public.mauritius_today() - 1, false);

-- Everyone signed in sees running ads only
select tests.authenticate_as(:'alice');
select results_eq($$ select business_name from public.sponsored_posts $$, array['Running'], 'only running ads, first and last day included');
select is((select count(*)::int from public.sponsored_daily), 0, 'the numbers are hidden');
select throws_ok(format($$ insert into public.sponsored_posts (business_name, body, photo_path, action, target, ends_on) values ('Mine', 'x', '%s/x.jpg', 'website', 'https://a.mu', public.mauritius_today() + 3) $$, :'alice'), '42501', null, 'only admins add ads');
update public.sponsored_posts set paused = true;
delete from public.sponsored_posts;
select is((select count(*)::int from public.sponsored_posts), 1, 'others cannot pause or delete ads');

-- Counting
select lives_ok($$ select public.count_sponsored('00000000-0000-0000-0000-0000000000a1', false) $$, 'a view counts');
select lives_ok($$ select public.count_sponsored('00000000-0000-0000-0000-0000000000a1', false) $$, 'another view');
select lives_ok($$ select public.count_sponsored('00000000-0000-0000-0000-0000000000a1', true) $$, 'a tap counts');
select lives_ok($$ select public.count_sponsored('00000000-0000-0000-0000-0000000000a2', false) $$, 'a paused ad is ignored without an error');
select lives_ok($$ select public.count_sponsored(gen_random_uuid(), true) $$, 'so is one that was just deleted');
select throws_ok($$ insert into public.sponsored_daily values ('00000000-0000-0000-0000-0000000000a1', current_date, 999, 999) $$, '42501', null, 'nobody writes the numbers directly');

select tests.authenticate_as(:'admin');
select is((select count(*)::int from public.sponsored_posts), 4, 'admins see every ad');
select public.count_sponsored('00000000-0000-0000-0000-0000000000a1', false);
select results_eq($$ select views, taps from public.sponsored_daily $$, $$ values (2, 1) $$, 'totals are right, and an admin looking does not count');

-- One person cannot push the numbers far
select tests.authenticate_as(:'alice');
select count(public.count_sponsored('00000000-0000-0000-0000-0000000000a1', false)) from generate_series(1, 400);
select tests.as_postgres();
select ok((select views from public.sponsored_daily) <= 200, 'at most 200 a day per person');
select is((select count(*)::int from information_schema.columns where table_name = 'sponsored_daily' and column_name like '%user%'), 0, 'who saw an ad is not stored');

-- Admins manage ads, within the rules
select tests.authenticate_as(:'admin');
select lives_ok(format($$ insert into public.sponsored_posts (business_name, body, photo_path, action, target, ends_on) values ('  Chez Tantine ', ' Mine frit ', '%s/ad.jpg', 'whatsapp', '+23051234567', public.mauritius_today() + 30) $$, :'admin'), 'an admin adds an ad');
select is((select business_name || '|' || body from public.sponsored_posts where photo_path like '%/ad.jpg'), 'Chez Tantine|Mine frit', 'texts are cleaned');
select throws_ok(format($$ insert into public.sponsored_posts (business_name, body, photo_path, action, target, ends_on) values ('Bad', 'x', '%s/b.jpg', 'website', 'javascript:alert(1)', public.mauritius_today() + 3) $$, :'admin'), '23514', null, 'only secure web addresses');
select throws_ok(format($$ insert into public.sponsored_posts (business_name, body, photo_path, action, target, ends_on) values ('Bad', 'x', '%s/b.jpg', 'call', 'https://a.mu', public.mauritius_today() + 3) $$, :'admin'), '23514', null, 'calling needs a number');
select throws_ok(format($$ insert into public.sponsored_posts (business_name, body, photo_path, action, target, starts_on, ends_on) values ('Bad', 'x', '%s/b.jpg', 'website', 'https://a.mu', public.mauritius_today(), public.mauritius_today() - 1) $$, :'admin'), '23514', null, 'an ad cannot end before it starts');
select throws_ok($$ insert into public.sponsored_posts (business_name, body, photo_path, action, target, ends_on) values ('Bad', 'x', 'someone/b.jpg', 'website', 'https://a.mu', public.mauritius_today() + 3) $$, 'P0001', 'photos must be your own uploads', 'the photo must be an upload');
select is(public.can_upload(:'admin' || '/ad.jpg'), false, 'a photo in use cannot be swapped');
select is(public.can_upload(:'admin' || '/new.jpg'), true, 'new photos still upload');
select lives_ok($$ update public.sponsored_posts set paused = true where business_name = 'Running' $$, 'an admin pauses an ad');
select tests.authenticate_as(:'alice');
select is((select count(*)::int from public.sponsored_posts where business_name = 'Running'), 0, 'and it is gone for everyone');
select tests.authenticate_as(:'admin');
select lives_ok($$ delete from public.sponsored_posts where business_name = 'Running' $$, 'an admin deletes an ad with its numbers');

-- Signed out
select tests.as_anon();
select throws_ok($$ select * from public.sponsored_posts $$, '42501', null, 'signed-out callers see no ads');
select throws_ok($$ select public.count_sponsored(gen_random_uuid(), false) $$, '42501', null, 'and cannot count');

select * from finish();
rollback;
