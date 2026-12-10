-- Security hardening. The app requires an account, so nothing is readable without one; daily limits stop
-- spam and scripted abuse; and people can delete their account.

-- ---------------------------------------------------------------------------
-- 1. Signed-out callers get nothing
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke execute on all functions in schema public from public, anon;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges revoke execute on functions from public;
-- Rights nobody needs through the app.
revoke truncate, trigger, references on all tables in schema public from authenticated;

-- ---------------------------------------------------------------------------
-- 2. Hide columns that say more than the app needs (who is an admin, who reviewed what)
-- ---------------------------------------------------------------------------
revoke select on public.profiles, public.spots, public.restaurants from authenticated;
grant select (id, display_name, bio, avatar_path, avatar_color) on public.profiles to authenticated;
grant select (id, name, region, category, difficulty, description, lng, lat, status, rejection_reason, verified,
  source, created_by, created_at, entry_fee, fee_note) on public.spots to authenticated;
grant select (id, spot_id, name, cuisine, price_level, note, lng, lat, status, rejection_reason, created_by, created_at)
  on public.restaurants to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Safe profile values
-- ---------------------------------------------------------------------------

/** Removes invisible characters that can hide or reverse text, and outer spaces. */
create function public.clean_text(t text) returns text
language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(t, '[\u0001-\u001F\u007F-\u009F​‎‏ -‮⁠-⁩﻿]', '', 'g'))
$$;

/** Photos live in the owner's folder under a plain file name: no extra folders, "..", or links. */
create function public.is_own_photo(p_owner uuid, p_path text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(p_path ~ ('^' || p_owner::text || '/[A-Za-z0-9][A-Za-z0-9._-]{0,99}$'), false)
$$;

create function public.check_profile() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.display_name := public.clean_text(new.display_name);
  new.bio := nullif(btrim(new.bio), '');
  if new.avatar_path is not null and not public.is_own_photo(new.id, new.avatar_path) then
    raise exception 'photos must be your own uploads';
  end if;
  if new.avatar_color !~ '^#[0-9A-Fa-f]{6}$' then raise exception 'bad_color'; end if;
  return new;
end $$;
create trigger profiles_check before insert or update on public.profiles
  for each row execute function public.check_profile();

-- Without a name at sign-up, the old version used the first part of the email address, which everyone could see.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  colors text[] := array['#0FB5AE', '#FF6F59', '#1F5C46', '#B5654A', '#6C5CE7', '#F2A541', '#D63384', '#00A8A8'];
begin
  insert into public.profiles (id, display_name, avatar_color)
  values (
    new.id,
    coalesce(nullif(btrim(left(public.clean_text(new.raw_user_meta_data ->> 'display_name'), 40)), ''), 'Explorer'),
    colors[1 + floor(random() * array_length(colors, 1))::int]
  );
  return new;
end $$;

create or replace function public.check_own_photo_paths(paths text[]) returns void
language plpgsql stable set search_path = '' as $$
declare p text;
begin
  foreach p in array coalesce(paths, array[]::text[]) loop
    if not public.is_own_photo(auth.uid(), p) then raise exception 'photos must be your own uploads'; end if;
  end loop;
end $$;

alter table public.spots add constraint spots_region_length check (char_length(region) <= 60);

-- ---------------------------------------------------------------------------
-- 4. Daily limits per person
-- ---------------------------------------------------------------------------
create table public.daily_usage (
  user_id uuid not null references public.profiles (id) on delete cascade,
  action text not null,
  day date not null default current_date,
  used int not null default 1,
  primary key (user_id, action, day)
);
alter table public.daily_usage enable row level security;
revoke all on public.daily_usage from anon, authenticated;

/** Trigger arguments: action name, most per day. Inserts made by the database owner (no login) do not count. */
create function public.limit_per_day() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  n int;
begin
  if me is null then return new; end if;
  insert into public.daily_usage as u (user_id, action) values (me, tg_argv[0])
  on conflict (user_id, action, day) do update set used = u.used + 1
  returning used into n;
  if n > tg_argv[1]::int then raise exception 'daily_limit'; end if;
  if n = 1 then delete from public.daily_usage where user_id = me and day < current_date; end if;
  return new;
end $$;

create trigger limit_spots before insert on public.spots for each row execute function public.limit_per_day('spot', '15');
create trigger limit_restaurants before insert on public.restaurants for each row execute function public.limit_per_day('restaurant', '20');
create trigger limit_posts before insert on public.posts for each row execute function public.limit_per_day('post', '30');
create trigger limit_reports before insert on public.reports for each row execute function public.limit_per_day('report', '30');
create trigger limit_likes before insert on public.likes for each row execute function public.limit_per_day('like', '500');
create trigger limit_follows before insert on public.follows for each row execute function public.limit_per_day('follow', '200');
create trigger limit_blocks before insert on public.blocks for each row execute function public.limit_per_day('block', '200');
create trigger limit_saved before insert on public.saved_spots for each row execute function public.limit_per_day('save', '500');
create trigger limit_challenges before insert on public.challenges for each row execute function public.limit_per_day('challenge', '20');
create trigger limit_invites before insert on public.challenge_members for each row
  when (new.status = 'invited') execute function public.limit_per_day('invite', '100');

-- ---------------------------------------------------------------------------
-- 5. Unlocking places: no missing positions, no teleporting
-- ---------------------------------------------------------------------------
create or replace function public.discover_spot(p_spot_id text, p_lng float8, p_lat float8)
returns public.discoveries
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  s record;
  last record;
  d public.discoveries;
begin
  if me is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  -- One unlock at a time per person, so the travel check cannot be raced.
  perform pg_advisory_xact_lock(hashtextextended('discover:' || me::text, 0));
  select lng, lat into s from public.spots where id = p_spot_id and status = 'approved';
  if not found then raise exception 'spot_not_found'; end if;
  -- A missing position makes the distance unknown, which must count as too far.
  if coalesce(public.distance_m(p_lng, p_lat, s.lng, s.lat) > 200, true) then raise exception 'too_far'; end if;

  -- Nobody crosses the island in a minute: 180 km/h in a straight line, plus 2 km for places close together.
  -- Admins are exempt, so they can test.
  select v.at, p.lng, p.lat into last
  from (
    select spot_id, discovered_at as at from public.discoveries where user_id = me
    union all
    select spot_id, visited_at from public.challenge_visits where user_id = me
  ) v join public.spots p on p.id = v.spot_id
  order by v.at desc limit 1;
  if found and not public.is_admin()
    and public.distance_m(last.lng, last.lat, s.lng, s.lat) > 2000 + 50 * extract(epoch from now() - last.at) then
    raise exception 'too_fast';
  end if;

  insert into public.discoveries (user_id, spot_id) values (me, p_spot_id) on conflict do nothing;

  insert into public.challenge_visits (challenge_id, user_id, spot_id)
  select c.id, me, p_spot_id
  from public.challenge_members m
  join public.challenges c on c.id = m.challenge_id
  where m.user_id = me and m.status = 'joined' and now() >= c.starts_at and now() < c.ends_at
    and (not c.limited or exists (
      select 1 from public.challenge_spots cs where cs.challenge_id = c.id and cs.spot_id = p_spot_id))
  on conflict do nothing;

  select * into d from public.discoveries where user_id = me and spot_id = p_spot_id;
  return d;
end $$;

-- ---------------------------------------------------------------------------
-- 6. Blocking covers profiles, discoveries and likes; likes and follows are private lists
-- ---------------------------------------------------------------------------

/** True when this person blocked you. You can still see people you blocked, to unblock them. */
create function public.has_blocked_me(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks where blocker_id = other and blocked_id = auth.uid())
$$;

drop policy "profiles are public" on public.profiles;
create policy "profiles, unless they blocked you" on public.profiles for select to authenticated
  using (id = auth.uid() or not public.has_blocked_me(id));

drop policy "likes are public" on public.likes;
create policy "you see your own likes" on public.likes for select to authenticated using (user_id = auth.uid());
drop policy "you like as yourself" on public.likes;
create policy "you like posts you can see, as yourself" on public.likes for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.posts p where p.id = post_id));

drop policy "follows are public" on public.follows;
create policy "you see your own follows" on public.follows for select to authenticated
  using (follower_id = auth.uid() or followee_id = auth.uid());

create or replace function public.spot_explorers(p_spot_id text)
returns table (user_id uuid, display_name text, avatar_path text, avatar_color text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.display_name, p.avatar_path, p.avatar_color
  from public.discoveries d
  join public.profiles p on p.id = d.user_id
  join public.spots s on s.id = d.spot_id
  where d.spot_id = p_spot_id and s.status = 'approved' and not public.is_blocked_between(auth.uid(), d.user_id)
  order by d.discovered_at desc
  limit 500
$$;

create or replace function public.user_discoveries(p_user_id uuid)
returns setof text
language sql stable security definer set search_path = '' as $$
  select d.spot_id from public.discoveries d
  join public.spots s on s.id = d.spot_id and s.status = 'approved'
  where d.user_id = p_user_id and not public.is_blocked_between(auth.uid(), p_user_id)
$$;

create or replace function public.report_post(p_post_id uuid, p_reason text, p_details text default null)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if not exists (
    select 1 from public.posts
    where id = p_post_id and removed_at is null and not public.is_blocked_between(auth.uid(), author_id)
  ) then
    raise exception 'post_not_found';
  end if;
  insert into public.reports (post_id, reporter_id, reason, details)
  values (p_post_id, auth.uid(), p_reason, nullif(trim(coalesce(p_details, '')), ''))
  on conflict (post_id, reporter_id) do update set reason = excluded.reason, details = excluded.details;
end $$;

-- ---------------------------------------------------------------------------
-- 7. Challenge codes: longer, and replaced when the creator removes someone
-- ---------------------------------------------------------------------------
create function public.new_challenge_code() returns text
language sql volatile set search_path = '' as $$
  select upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))
$$;

create function public.set_challenge_code() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.code := public.new_challenge_code();
  return new;
end $$;
create trigger challenges_code before insert on public.challenges
  for each row execute function public.set_challenge_code();
update public.challenges set code = public.new_challenge_code();

create or replace function public.remove_challenge_member(p_challenge_id uuid, p_user_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.signed_in_user();
begin
  if p_user_id = me or not exists (select 1 from public.challenges where id = p_challenge_id and creator_id = me) then
    raise exception 'challenge_not_found';
  end if;
  delete from public.challenge_members where challenge_id = p_challenge_id and user_id = p_user_id;
  -- The old code would let them straight back in.
  update public.challenges set code = public.new_challenge_code() where id = p_challenge_id;
end $$;

-- ---------------------------------------------------------------------------
-- 8. Photo storage
-- ---------------------------------------------------------------------------

/**
 * Plain file names in your own folder, up to 150 photos a day and 3000 in total. A name that a spot or post
 * already uses is refused, so a photo cannot be swapped for another one after it was approved.
 */
create function public.can_upload(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_own_photo(auth.uid(), p_path)
    and not exists (select 1 from public.spot_photos where path = p_path)
    and not exists (select 1 from public.post_photos where path = p_path)
    and (
      select count(*) < 3000 and count(*) filter (where o.created_at > now() - interval '1 day') < 150
      from storage.objects o
      where o.bucket_id in ('avatars', 'spot-photos', 'post-photos') and o.name like auth.uid()::text || '/%'
    )
$$;
create index spot_photos_path_idx on public.spot_photos (path);
create index post_photos_path_idx on public.post_photos (path);

drop policy "upload into your own folder" on storage.objects;
create policy "upload into your own folder" on storage.objects for insert to authenticated
  with check (bucket_id in ('avatars', 'spot-photos', 'post-photos') and public.can_upload(name));
-- Replacing a file in place would change a photo after review. The app always uploads a new one.
drop policy "replace your own photos" on storage.objects;

-- ---------------------------------------------------------------------------
-- 9. Deleting your account
-- ---------------------------------------------------------------------------

/**
 * Deletes your account and everything personal: profile, discoveries, posts, likes, follows, challenges.
 * Approved places you added stay on the map, without your name or photos. The app deletes your photo files
 * first. Needs a login from the last 10 minutes, so a stolen phone session is not enough.
 */
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := public.signed_in_user();
  logged_in_at timestamptz;
begin
  select to_timestamp(max((m ->> 'timestamp')::float8)) into logged_in_at
  from jsonb_array_elements(coalesce(current_setting('request.jwt.claims', true)::jsonb -> 'amr', '[]'::jsonb)) m;
  if logged_in_at is null or logged_in_at < now() - interval '10 minutes' then raise exception 'login_again'; end if;
  delete from public.spot_photos where path like me::text || '/%';
  delete from public.spots where created_by = me and status <> 'approved';
  delete from public.restaurants where created_by = me and status <> 'approved';
  delete from auth.users where id = me;
end $$;

-- ---------------------------------------------------------------------------
-- 10. Who may call what (functions above are closed to everyone until granted)
-- ---------------------------------------------------------------------------
revoke execute on function public.clean_text(text), public.is_own_photo(uuid, text), public.check_profile(),
  public.limit_per_day(), public.has_blocked_me(uuid), public.new_challenge_code(), public.set_challenge_code(),
  public.can_upload(text), public.delete_my_account() from public, anon, authenticated;
-- Used by rules that run as the signed-in person.
grant execute on function public.clean_text(text), public.is_own_photo(uuid, text), public.has_blocked_me(uuid),
  public.can_upload(text), public.delete_my_account() to authenticated;
