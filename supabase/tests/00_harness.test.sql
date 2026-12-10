begin;
select plan(3);
select has_extension('postgis');
select has_function('auth', 'uid', 'auth.uid() exists');
select has_schema('storage');
select * from finish();
rollback;
