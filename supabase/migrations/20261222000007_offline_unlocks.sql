-- Many of the best places have no signal. The app then keeps an unlock on the phone and sends it later,
-- with the time you were really there (p_at). App versions that do not send a time keep working.
drop function public.discover_spot(text, float8, float8);

create function public.discover_spot(p_spot_id text, p_lng float8, p_lat float8, p_at timestamptz default null)
returns public.discoveries
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  -- A phone clock that runs ahead must not put a visit in the future.
  seen timestamptz := least(coalesce(p_at, now()), now());
  s record;
  near record;
  d public.discoveries;
begin
  if me is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  -- One unlock at a time per person, so the travel check cannot be raced.
  perform pg_advisory_xact_lock(hashtextextended('discover:' || me::text, 0));
  select lng, lat into s from public.spots where id = p_spot_id and status = 'approved';
  if not found then raise exception 'spot_not_found'; end if;
  -- A missing position makes the distance unknown, which must count as too far.
  if coalesce(public.distance_m(p_lng, p_lat, s.lng, s.lat) > 200, true) then raise exception 'too_far'; end if;
  if seen < now() - interval '3 days' then raise exception 'too_old'; end if;

  -- Nobody crosses the island in a minute: 180 km/h in a straight line, plus 2 km for places close together.
  -- Checked against the visit just before and the one just after, so a time in the past is no way around it.
  -- Admins are exempt, so they can test.
  if not public.is_admin() then
    for near in
      with v as (
        select x.at, p.lng, p.lat
        from (
          select spot_id, discovered_at as at from public.discoveries where user_id = me
          union all
          select spot_id, visited_at from public.challenge_visits where user_id = me
        ) x join public.spots p on p.id = x.spot_id
      )
      (select * from v where at <= seen order by at desc limit 1)
      union all
      (select * from v where at > seen order by at limit 1)
    loop
      if public.distance_m(near.lng, near.lat, s.lng, s.lat) > 2000 + 50 * abs(extract(epoch from seen - near.at)) then
        raise exception 'too_fast';
      end if;
    end loop;
  end if;

  insert into public.discoveries (user_id, spot_id, discovered_at) values (me, p_spot_id, seen) on conflict do nothing;

  -- Scores if you were there during the challenge. Once a challenge is over its result stays as it is.
  insert into public.challenge_visits (challenge_id, user_id, spot_id, visited_at)
  select c.id, me, p_spot_id, seen
  from public.challenge_members m
  join public.challenges c on c.id = m.challenge_id
  where m.user_id = me and m.status = 'joined' and seen >= c.starts_at and now() < c.ends_at
    and (not c.limited or exists (
      select 1 from public.challenge_spots cs where cs.challenge_id = c.id and cs.spot_id = p_spot_id))
  on conflict do nothing;

  select * into d from public.discoveries where user_id = me and spot_id = p_spot_id;
  return d;
end $$;

revoke execute on function public.discover_spot(text, float8, float8, timestamptz) from public, anon;
grant execute on function public.discover_spot(text, float8, float8, timestamptz) to authenticated;
