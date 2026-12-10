-- Challenges: a small group competes to visit places during a set time.
--
-- Visits are recorded per challenge, not taken from discoveries: a place you discovered last year can
-- be visited again for a challenge, so people who already know the island start equal with everyone.
-- The tables are closed to the app. Everything goes through the functions below, which check who you are.

create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 3 and 60),
  -- most: whoever visits the most places wins. race: first to visit `target` places wins.
  goal text not null check (goal in ('most', 'race')),
  target int check (target between 1 and 500),
  -- false: every approved place counts, including ones added later.
  limited boolean not null default false,
  code text not null unique,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  check ((goal = 'race') = (target is not null)),
  check (ends_at > starts_at and ends_at <= starts_at + interval '90 days')
);
create index challenges_creator_idx on public.challenges (creator_id);

create table public.challenge_spots (
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  spot_id text not null references public.spots (id) on delete cascade,
  primary key (challenge_id, spot_id)
);

create table public.challenge_members (
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null check (status in ('invited', 'joined')),
  created_at timestamptz not null default now(),
  primary key (challenge_id, user_id)
);
create index challenge_members_user_idx on public.challenge_members (user_id);

create table public.challenge_visits (
  challenge_id uuid not null,
  user_id uuid not null,
  spot_id text not null references public.spots (id) on delete cascade,
  visited_at timestamptz not null default now(),
  primary key (challenge_id, user_id, spot_id),
  -- Leaving a challenge removes your visits too.
  foreign key (challenge_id, user_id) references public.challenge_members (challenge_id, user_id) on delete cascade
);

alter table public.challenges enable row level security;
alter table public.challenge_spots enable row level security;
alter table public.challenge_members enable row level security;
alter table public.challenge_visits enable row level security;
revoke all on public.challenges, public.challenge_spots, public.challenge_members, public.challenge_visits
  from anon, authenticated;

-- Helpers (internal) ----------------------------------------------------------

create function public.signed_in_user() returns uuid
language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  return auth.uid();
end $$;

/** People who may be invited: either of you follows the other, and nobody blocked anybody. */
create function public.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select a <> b and not public.is_blocked_between(a, b) and exists (
    select 1 from public.follows
    where (follower_id = a and followee_id = b) or (follower_id = b and followee_id = a)
  )
$$;

/** Locks the challenge, so two people joining at the same moment cannot both take the last place. */
create function public.add_challenge_member(p_challenge uuid, p_user uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.challenges where id = p_challenge for update;
  if exists (select 1 from public.challenge_members where challenge_id = p_challenge and user_id = p_user) then
    if p_status = 'joined' then
      update public.challenge_members set status = 'joined' where challenge_id = p_challenge and user_id = p_user;
    end if;
    return;
  end if;
  if (select count(*) from public.challenge_members where challenge_id = p_challenge) >= 20 then
    raise exception 'challenge_full';
  end if;
  insert into public.challenge_members (challenge_id, user_id, status) values (p_challenge, p_user, p_status);
end $$;

-- Functions the app calls -------------------------------------------------------

/** People you can invite. */
create function public.my_friends()
returns table (user_id uuid, display_name text, avatar_path text, avatar_color text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.display_name, p.avatar_path, p.avatar_color
  from public.profiles p
  where p.id in (
    select followee_id from public.follows where follower_id = auth.uid()
    union
    select follower_id from public.follows where followee_id = auth.uid()
  ) and public.are_friends(auth.uid(), p.id)
  order by p.display_name
$$;

create function public.invite_to_challenge(p_challenge_id uuid, p_user_ids uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := public.signed_in_user();
  friend uuid;
begin
  if not exists (select 1 from public.challenges where id = p_challenge_id and creator_id = me) then
    raise exception 'challenge_not_found';
  end if;
  if exists (select 1 from public.challenges where id = p_challenge_id and ends_at <= now()) then
    raise exception 'challenge_over';
  end if;
  foreach friend in array coalesce(p_user_ids, array[]::uuid[]) loop
    if not public.are_friends(me, friend) then raise exception 'not_friends'; end if;
    perform public.add_challenge_member(p_challenge_id, friend, 'invited');
  end loop;
end $$;

/** Create a challenge and invite friends. p_spot_ids null means every place counts. */
create function public.create_challenge(
  p_name text, p_goal text, p_target int, p_starts_at timestamptz, p_hours int,
  p_spot_ids text[] default null, p_invite uuid[] default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := public.signed_in_user();
  starts timestamptz := greatest(coalesce(p_starts_at, now()), now());
  allowed int;
  new_id uuid;
begin
  if p_hours is null or p_hours not between 1 and 24 * 90 then raise exception 'bad_duration'; end if;
  if starts > now() + interval '30 days' then raise exception 'bad_start'; end if;
  if (select count(*) from public.challenges where creator_id = me and ends_at > now()) >= 10 then
    raise exception 'too_many_challenges';
  end if;

  insert into public.challenges (creator_id, name, goal, target, limited, code, starts_at, ends_at)
  values (me, trim(p_name), p_goal, case when p_goal = 'race' then p_target end, p_spot_ids is not null,
          upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)), starts, starts + make_interval(hours => p_hours))
  returning id into new_id;

  if p_spot_ids is not null then
    insert into public.challenge_spots (challenge_id, spot_id)
    select new_id, s.id from public.spots s where s.id = any (p_spot_ids) and s.status = 'approved';
    get diagnostics allowed = row_count;
  else
    select count(*) into allowed from public.spots where status = 'approved';
  end if;
  if allowed = 0 then raise exception 'no_places'; end if;
  if p_goal = 'race' and p_target > allowed then raise exception 'target_too_high'; end if;

  perform public.add_challenge_member(new_id, me, 'joined');
  perform public.invite_to_challenge(new_id, p_invite);
  return new_id;
end $$;

/** Everything I am in or invited to, with the places that count and the ones I have already visited for it. */
create function public.my_challenges()
returns table (
  id uuid, name text, goal text, target int, code text, starts_at timestamptz, ends_at timestamptz,
  creator_id uuid, creator_name text, my_status text, joined_count int, spot_ids text[], visited_ids text[]
)
language sql stable security definer set search_path = '' as $$
  select c.id, c.name, c.goal, c.target, c.code, c.starts_at, c.ends_at, c.creator_id, p.display_name, m.status,
    (select count(*)::int from public.challenge_members x where x.challenge_id = c.id and x.status = 'joined'),
    case when c.limited then array(
      select cs.spot_id from public.challenge_spots cs
      join public.spots s on s.id = cs.spot_id and s.status = 'approved'
      where cs.challenge_id = c.id order by cs.spot_id
    ) end,
    array(select v.spot_id from public.challenge_visits v where v.challenge_id = c.id and v.user_id = m.user_id)
  from public.challenge_members m
  join public.challenges c on c.id = m.challenge_id
  join public.profiles p on p.id = c.creator_id
  where m.user_id = auth.uid()
    and (m.status = 'joined' or (c.ends_at > now() and not public.is_blocked_between(c.creator_id, m.user_id)))
  order by c.ends_at desc
$$;

/**
 * The scoreboard, for people in the challenge. In a race, whoever reached the target first is on top.
 * Otherwise more places win; on a tie, whoever got there first.
 */
create function public.challenge_standings(p_challenge_id uuid)
returns table (
  user_id uuid, display_name text, avatar_path text, avatar_color text,
  status text, visited int, finished_at timestamptz, rank int
)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  me uuid := public.signed_in_user();
begin
  if not exists (select 1 from public.challenge_members m where m.challenge_id = p_challenge_id and m.user_id = me) then
    raise exception 'challenge_not_found';
  end if;
  return query
    with scores as (
      select m.user_id, m.status, count(v.spot_id)::int as visited, max(v.visited_at) as last_at,
        case when c.goal = 'race' then (
          select v2.visited_at from public.challenge_visits v2
          where v2.challenge_id = m.challenge_id and v2.user_id = m.user_id
          order by v2.visited_at offset c.target - 1 limit 1
        ) end as done_at
      from public.challenge_members m
      join public.challenges c on c.id = m.challenge_id
      left join public.challenge_visits v on v.challenge_id = m.challenge_id and v.user_id = m.user_id
      where m.challenge_id = p_challenge_id
      group by m.challenge_id, m.user_id, m.status, c.goal, c.target
    )
    select p.id, p.display_name, p.avatar_path, p.avatar_color, s.status, s.visited, s.done_at,
      (rank() over (order by (s.status = 'joined') desc, s.done_at asc nulls last,
        s.visited desc, s.last_at asc nulls last))::int
    from scores s
    join public.profiles p on p.id = s.user_id
    order by 8, p.display_name;
end $$;

/** Join with the code a friend shared. Returns the challenge id. */
create function public.join_challenge(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := public.signed_in_user();
  c record;
begin
  select id, creator_id, ends_at into c from public.challenges where code = upper(trim(p_code));
  -- Someone the creator blocked gets the same answer as a wrong code.
  if not found or public.is_blocked_between(c.creator_id, me) then raise exception 'challenge_not_found'; end if;
  if c.ends_at <= now() then raise exception 'challenge_over'; end if;
  perform public.add_challenge_member(c.id, me, 'joined');
  return c.id;
end $$;

/** Accept an invitation. */
create function public.accept_challenge(p_challenge_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.signed_in_user();
begin
  if exists (select 1 from public.challenges where id = p_challenge_id and ends_at <= now()) then
    raise exception 'challenge_over';
  end if;
  update public.challenge_members set status = 'joined' where challenge_id = p_challenge_id and user_id = me;
  if not found then raise exception 'challenge_not_found'; end if;
end $$;

/** Decline or leave. When the creator leaves, the challenge is deleted for everyone. */
create function public.leave_challenge(p_challenge_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.signed_in_user();
begin
  delete from public.challenges where id = p_challenge_id and creator_id = me;
  if not found then
    delete from public.challenge_members where challenge_id = p_challenge_id and user_id = me;
  end if;
end $$;

/** The creator can remove someone. */
create function public.remove_challenge_member(p_challenge_id uuid, p_user_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.signed_in_user();
begin
  if p_user_id = me or not exists (select 1 from public.challenges where id = p_challenge_id and creator_id = me) then
    raise exception 'challenge_not_found';
  end if;
  delete from public.challenge_members where challenge_id = p_challenge_id and user_id = p_user_id;
end $$;

-- Unlocking a place (or coming back to one) now also counts for your running challenges.
create or replace function public.discover_spot(p_spot_id text, p_lng float8, p_lat float8)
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

-- Permissions -----------------------------------------------------------------
revoke execute on function public.are_friends(uuid, uuid), public.add_challenge_member(uuid, uuid, text),
  public.signed_in_user() from public, anon, authenticated;
revoke execute on function public.my_friends(), public.invite_to_challenge(uuid, uuid[]),
  public.create_challenge(text, text, int, timestamptz, int, text[], uuid[]), public.my_challenges(),
  public.challenge_standings(uuid), public.join_challenge(text), public.accept_challenge(uuid),
  public.leave_challenge(uuid), public.remove_challenge_member(uuid, uuid) from public, anon;
grant execute on function public.my_friends(), public.invite_to_challenge(uuid, uuid[]),
  public.create_challenge(text, text, int, timestamptz, int, text[], uuid[]), public.my_challenges(),
  public.challenge_standings(uuid), public.join_challenge(text), public.accept_challenge(uuid),
  public.leave_challenge(uuid), public.remove_challenge_member(uuid, uuid) to authenticated;
