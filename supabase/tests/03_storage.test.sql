begin;
select plan(6);

select tests.create_user('alice@example.com', 'Alice') as alice \gset
select tests.create_user('bob@example.com', 'Bob') as bob \gset
insert into storage.buckets (id, name, public) values ('other-bucket', 'other-bucket', true);

select is((select count(*)::int from storage.buckets where id in ('avatars', 'spot-photos', 'post-photos') and public), 3,
  'photo buckets exist and are public to read');

select tests.authenticate_as(:'alice');
select lives_ok(format($$ insert into storage.objects (bucket_id, name, owner) values ('post-photos', '%s/a.jpg', auth.uid()) $$, :'alice'),
  'you can upload into your own folder');
select throws_ok(format($$ insert into storage.objects (bucket_id, name, owner) values ('post-photos', '%s/a.jpg', auth.uid()) $$, :'bob'),
  '42501', null, 'you cannot upload into someone else''s folder');
select throws_ok(format($$ insert into storage.objects (bucket_id, name, owner) values ('other-bucket', '%s/a.jpg', auth.uid()) $$, :'alice'),
  '42501', null, 'only the app''s buckets accept uploads');

select tests.as_postgres();
insert into storage.objects (bucket_id, name, owner) values ('avatars', (:'bob')::text || '/me.jpg', :'bob');
select tests.authenticate_as(:'alice');
delete from storage.objects where name = (:'bob')::text || '/me.jpg';
select tests.as_postgres();
select is((select count(*)::int from storage.objects where name = (:'bob')::text || '/me.jpg'), 1, 'you cannot delete someone else''s photo');

select is((select count(*)::int from public.spots where source = 'seed' and status = 'approved'), 162, 'preset spots are loaded');

select * from finish();
rollback;
