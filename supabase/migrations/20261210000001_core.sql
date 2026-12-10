-- Laventir core schema: profiles, spots, restaurants, discoveries, saved spots.
-- Every permission rule lives here (Row Level Security + functions); the app only asks.

create extension if not exists postgis with schema extensions;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  bio text check (char_length(bio) <= 160),
  avatar_path text,
  avatar_color text not null default '#0FB5AE',
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
create policy "profiles are public" on public.profiles for select using (true);
create policy "users edit their own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Users may only change these columns; is_admin can only be set by the database owner.
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (display_name, bio, avatar_path, avatar_color) on public.profiles to authenticated;

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  colors text[] := array['#0FB5AE', '#FF6F59', '#1F5C46', '#B5654A', '#6C5CE7', '#F2A541', '#D63384', '#00A8A8'];
  name text := nullif(trim(new.raw_user_meta_data ->> 'display_name'), '');
begin
  insert into public.profiles (id, display_name, avatar_color)
  values (
    new.id,
    left(coalesce(name, split_part(coalesce(new.email, 'explorer'), '@', 1)), 40),
    colors[1 + floor(random() * array_length(colors, 1))::int]
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

-- ---------------------------------------------------------------------------
-- Spots
-- ---------------------------------------------------------------------------
create table public.spots (
  id text primary key default gen_random_uuid()::text,
  name text not null check (char_length(name) between 2 and 80),
  region text not null default '',
  category text not null check (category in ('waterfall', 'beach', 'viewpoint', 'hike', 'nature', 'heritage')),
  difficulty text not null default 'easy' check (difficulty in ('easy', 'moderate', 'hard')),
  description text not null default '' check (char_length(description) <= 1000),
  -- Mauritius plus its northern islets.
  lng double precision not null check (lng between 57.2 and 57.9),
  lat double precision not null check (lat between -20.6 and -19.7),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  rejection_reason text,
  verified boolean not null default false,
  source text not null default 'user' check (source in ('seed', 'user')),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles (id) on delete set null
);
create index spots_status_idx on public.spots (status);
create index spots_created_by_idx on public.spots (created_by);

alter table public.spots enable row level security;
create policy "approved spots are public" on public.spots
  for select using (status = 'approved' or created_by = auth.uid() or public.is_admin());
create policy "admins edit spots" on public.spots
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- New spots only come in through submit_spot(); status changes only through review_spot().
revoke insert, update, delete on public.spots from anon, authenticated;
grant update (name, region, category, difficulty, description, lng, lat, verified) on public.spots to authenticated;

create table public.spot_photos (
  spot_id text not null references public.spots (id) on delete cascade,
  position int not null check (position between 0 and 2),
  path text not null,
  primary key (spot_id, position)
);
alter table public.spot_photos enable row level security;
create policy "photos follow their spot" on public.spot_photos
  for select using (exists (select 1 from public.spots s where s.id = spot_id));
revoke insert, update, delete on public.spot_photos from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Restaurants (small local places near a spot)
-- ---------------------------------------------------------------------------
create table public.restaurants (
  id text primary key default gen_random_uuid()::text,
  spot_id text not null references public.spots (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 60),
  cuisine text not null default '' check (char_length(cuisine) <= 40),
  price_level int not null default 1 check (price_level between 1 and 3),
  note text not null default '' check (char_length(note) <= 280),
  lng double precision not null check (lng between 57.2 and 57.9),
  lat double precision not null check (lat between -20.6 and -19.7),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  rejection_reason text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles (id) on delete set null
);
create index restaurants_spot_idx on public.restaurants (spot_id);

alter table public.restaurants enable row level security;
-- Approved restaurants show only while their spot is public (otherwise they would reveal a hidden spot).
create policy "approved restaurants are public" on public.restaurants
  for select using (
    (status = 'approved' and exists (select 1 from public.spots s where s.id = spot_id and s.status = 'approved'))
    or created_by = auth.uid()
    or public.is_admin()
  );
create policy "admins edit restaurants" on public.restaurants
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
revoke insert, update, delete on public.restaurants from anon, authenticated;
grant update (name, cuisine, price_level, note, lng, lat) on public.restaurants to authenticated;

-- ---------------------------------------------------------------------------
-- Distance helper
-- ---------------------------------------------------------------------------
create function public.distance_m(lng1 float8, lat1 float8, lng2 float8, lat2 float8) returns float8
language sql immutable set search_path = public, extensions as $$
  select st_distance(
    st_setsrid(st_makepoint(lng1, lat1), 4326)::geography,
    st_setsrid(st_makepoint(lng2, lat2), 4326)::geography
  )
$$;

create function public.check_restaurant_near_spot() returns trigger
language plpgsql set search_path = '' as $$
declare s record;
begin
  select lng, lat into s from public.spots where id = new.spot_id;
  if public.distance_m(new.lng, new.lat, s.lng, s.lat) > 5000 then
    raise exception 'restaurant must be within 5 km of the spot';
  end if;
  return new;
end $$;
create trigger restaurants_near_spot before insert or update of lng, lat, spot_id on public.restaurants
  for each row execute function public.check_restaurant_near_spot();

-- ---------------------------------------------------------------------------
-- Discoveries and saved spots
-- ---------------------------------------------------------------------------
create table public.discoveries (
  user_id uuid not null references public.profiles (id) on delete cascade,
  spot_id text not null references public.spots (id) on delete cascade,
  discovered_at timestamptz not null default now(),
  primary key (user_id, spot_id)
);
create index discoveries_spot_idx on public.discoveries (spot_id);

-- Your own history (with times) is private; others only see counts and lists through functions below.
alter table public.discoveries enable row level security;
create policy "you see your own discoveries" on public.discoveries for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on public.discoveries from anon, authenticated;

create table public.saved_spots (
  user_id uuid not null references public.profiles (id) on delete cascade,
  spot_id text not null references public.spots (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, spot_id)
);
alter table public.saved_spots enable row level security;
create policy "you manage your saved spots" on public.saved_spots
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Functions the app calls
-- ---------------------------------------------------------------------------

/** Unlock a spot. The database checks you are within 200 m and the spot is approved. */
create function public.discover_spot(p_spot_id text, p_lng float8, p_lat float8)
returns public.discoveries
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  s record;
  d public.discoveries;
begin
  if me is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  select lng, lat into s from public.spots where id = p_spot_id and status = 'approved';
  if not found then raise exception 'spot_not_found'; end if;
  if public.distance_m(p_lng, p_lat, s.lng, s.lat) > 200 then raise exception 'too_far'; end if;
  insert into public.discoveries (user_id, spot_id) values (me, p_spot_id) on conflict do nothing;
  select * into d from public.discoveries where user_id = me and spot_id = p_spot_id;
  return d;
end $$;

create function public.leaderboard(p_limit int default 100)
returns table (user_id uuid, display_name text, avatar_path text, avatar_color text, discovered_count int, rank int)
language sql stable security definer set search_path = '' as $$
  select p.id, p.display_name, p.avatar_path, p.avatar_color, c.n, (rank() over (order by c.n desc))::int
  from (
    select d.user_id, count(*)::int as n
    from public.discoveries d
    join public.spots s on s.id = d.spot_id and s.status = 'approved'
    group by d.user_id
  ) c
  join public.profiles p on p.id = c.user_id
  order by c.n desc, p.display_name
  limit least(greatest(p_limit, 1), 200)
$$;

/** Everyone who has discovered a (visible) spot. */
create function public.spot_explorers(p_spot_id text)
returns table (user_id uuid, display_name text, avatar_path text, avatar_color text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.display_name, p.avatar_path, p.avatar_color
  from public.discoveries d
  join public.profiles p on p.id = d.user_id
  join public.spots s on s.id = d.spot_id
  where d.spot_id = p_spot_id and s.status = 'approved'
  order by d.discovered_at desc
$$;

/** The spot ids someone has discovered (public, without times). */
create function public.user_discoveries(p_user_id uuid)
returns setof text
language sql stable security definer set search_path = '' as $$
  select d.spot_id from public.discoveries d
  join public.spots s on s.id = d.spot_id and s.status = 'approved'
  where d.user_id = p_user_id
$$;

create function public.check_own_photo_paths(paths text[]) returns void
language plpgsql stable set search_path = '' as $$
declare p text;
begin
  foreach p in array coalesce(paths, array[]::text[]) loop
    if split_part(p, '/', 1) <> auth.uid()::text then
      raise exception 'photos must be your own uploads';
    end if;
  end loop;
end $$;

/** Send a new spot for approval. Photos must already be uploaded to spot-photos/<your id>/... */
create function public.submit_spot(
  p_name text, p_category text, p_difficulty text, p_description text,
  p_lng float8, p_lat float8, p_region text, p_photo_paths text[]
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  new_id text;
begin
  if me is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if coalesce(array_length(p_photo_paths, 1), 0) not between 1 and 3 then
    raise exception 'spot needs 1 to 3 photos';
  end if;
  perform public.check_own_photo_paths(p_photo_paths);
  insert into public.spots (name, category, difficulty, description, lng, lat, region, status, source, created_by)
  values (trim(p_name), p_category, p_difficulty, trim(coalesce(p_description, '')), p_lng, p_lat,
          trim(coalesce(p_region, '')), 'pending', 'user', me)
  returning id into new_id;
  insert into public.spot_photos (spot_id, position, path)
  select new_id, i - 1, p_photo_paths[i] from generate_subscripts(p_photo_paths, 1) as i;
  return new_id;
end $$;

/** Suggest a small local restaurant for an approved spot (or your own pending spot). */
create function public.suggest_restaurant(
  p_spot_id text, p_name text, p_cuisine text, p_price_level int, p_note text, p_lng float8, p_lat float8
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  new_id text;
begin
  if me is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if not exists (
    select 1 from public.spots where id = p_spot_id and (status = 'approved' or created_by = me)
  ) then
    raise exception 'spot_not_found';
  end if;
  insert into public.restaurants (spot_id, name, cuisine, price_level, note, lng, lat, created_by)
  values (p_spot_id, trim(p_name), trim(coalesce(p_cuisine, '')), p_price_level, trim(coalesce(p_note, '')), p_lng, p_lat, me)
  returning id into new_id;
  return new_id;
end $$;

create function public.require_admin() returns void
language plpgsql stable set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
end $$;

/** Approve or reject a spot. Approving an imported spot also marks it verified. */
create function public.review_spot(p_spot_id text, p_approve boolean, p_reason text default null)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin();
  if not p_approve and nullif(trim(coalesce(p_reason, '')), '') is null then
    raise exception 'a rejection needs a reason';
  end if;
  update public.spots set
    status = case when p_approve then 'approved' else 'rejected' end,
    verified = p_approve,
    rejection_reason = case when p_approve then null else trim(p_reason) end,
    reviewed_at = now(),
    reviewed_by = auth.uid()
  where id = p_spot_id;
  if not found then raise exception 'spot_not_found'; end if;
end $$;

create function public.review_restaurant(p_restaurant_id text, p_approve boolean, p_reason text default null)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin();
  if p_approve and not exists (
    select 1 from public.restaurants r join public.spots s on s.id = r.spot_id
    where r.id = p_restaurant_id and s.status = 'approved'
  ) then
    raise exception 'approve the spot first';
  end if;
  if not p_approve and nullif(trim(coalesce(p_reason, '')), '') is null then
    raise exception 'a rejection needs a reason';
  end if;
  update public.restaurants set
    status = case when p_approve then 'approved' else 'rejected' end,
    rejection_reason = case when p_approve then null else trim(p_reason) end,
    reviewed_at = now(),
    reviewed_by = auth.uid()
  where id = p_restaurant_id;
  if not found then raise exception 'restaurant_not_found'; end if;
end $$;

-- Functions are callable by signed-in users unless noted; the bodies enforce the rules.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.discover_spot(text, float8, float8) from public, anon;
revoke execute on function public.submit_spot(text, text, text, text, float8, float8, text, text[]) from public, anon;
revoke execute on function public.suggest_restaurant(text, text, text, int, text, float8, float8) from public, anon;
revoke execute on function public.review_spot(text, boolean, text) from public, anon;
revoke execute on function public.review_restaurant(text, boolean, text) from public, anon;

-- Explicit permissions, so the app works even if the project does not expose new tables automatically.
-- Row Level Security above decides which rows each person actually sees.
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.spots, public.spot_photos, public.restaurants to anon, authenticated;
grant select on public.discoveries to authenticated;
grant select, insert, delete on public.saved_spots to authenticated;
grant execute on function public.discover_spot(text, float8, float8) to authenticated;
grant execute on function public.submit_spot(text, text, text, text, float8, float8, text, text[]) to authenticated;
grant execute on function public.suggest_restaurant(text, text, text, int, text, float8, float8) to authenticated;
grant execute on function public.review_spot(text, boolean, text) to authenticated;
grant execute on function public.review_restaurant(text, boolean, text) to authenticated;
grant execute on function public.leaderboard(int), public.spot_explorers(text), public.user_discoveries(uuid),
  public.is_admin(), public.distance_m(float8, float8, float8, float8) to anon, authenticated;
