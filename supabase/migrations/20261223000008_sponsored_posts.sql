-- Sponsored posts: small ads from local businesses, made by admins. Shown in the feed and on place pages,
-- always marked "Sponsored". We count how often an ad was seen and tapped per day, never by whom.

/** The date in Mauritius: ads start and end at midnight there. */
create function public.mauritius_today() returns date
language sql stable set search_path = '' as $$ select (now() at time zone 'Indian/Mauritius')::date $$;

create table public.sponsored_posts (
  id uuid primary key default gen_random_uuid(),
  business_name text not null check (char_length(business_name) between 2 and 60),
  body text not null check (char_length(body) between 1 and 200),
  photo_path text not null,
  -- What the button does. The app writes the label, so an ad cannot pretend to be something else.
  action text not null check (action in ('website', 'menu', 'book', 'whatsapp', 'call')),
  target text not null check (char_length(target) <= 500),
  -- The place it is near. Without one it only appears in the feed.
  spot_id text references public.spots (id) on update cascade on delete set null,
  starts_on date not null default public.mauritius_today(),
  ends_on date not null,
  paused boolean not null default false,
  created_at timestamptz not null default now(),
  check (ends_on between starts_on and starts_on + 366),
  check (case when action in ('whatsapp', 'call') then target ~ '^\+[0-9]{7,15}$' else target ~ '^https://[^[:space:]/]+\.[^[:space:]]+$' end)
);

create table public.sponsored_daily (
  sponsored_id uuid not null references public.sponsored_posts (id) on delete cascade,
  day date not null,
  views int not null default 0,
  taps int not null default 0,
  primary key (sponsored_id, day)
);

create function public.check_sponsored() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.business_name := public.clean_text(new.business_name);
  new.body := btrim(new.body);
  if auth.uid() is not null and (tg_op = 'INSERT' or new.photo_path <> old.photo_path)
    and not public.is_own_photo(auth.uid(), new.photo_path) then
    raise exception 'photos must be your own uploads';
  end if;
  return new;
end $$;
create trigger sponsored_check before insert or update on public.sponsored_posts
  for each row execute function public.check_sponsored();

alter table public.sponsored_posts enable row level security;
alter table public.sponsored_daily enable row level security;
revoke all on public.sponsored_posts, public.sponsored_daily from anon, authenticated;

create policy "running ads; admins see all" on public.sponsored_posts for select to authenticated
  using ((not paused and public.mauritius_today() between starts_on and ends_on) or public.is_admin());
create policy "admins add ads" on public.sponsored_posts for insert to authenticated with check (public.is_admin());
create policy "admins change ads" on public.sponsored_posts for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "admins delete ads" on public.sponsored_posts for delete to authenticated using (public.is_admin());
create policy "admins see the numbers" on public.sponsored_daily for select to authenticated using (public.is_admin());

/**
 * Adds one view or tap to today's total. Admins do not count, so checking your own ads changes nothing.
 * At most 200 a day per person, so nobody can push the numbers far. Which ad someone saw is not stored.
 */
create function public.count_sponsored(p_id uuid, p_tap boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := public.signed_in_user();
  n int;
begin
  if public.is_admin() then return; end if;
  if not exists (
    select 1 from public.sponsored_posts
    where id = p_id and not paused and public.mauritius_today() between starts_on and ends_on
  ) then return; end if;
  insert into public.daily_usage as u (user_id, action) values (me, 'sponsored')
  on conflict (user_id, action, day) do update set used = u.used + 1
  returning used into n;
  if n = 1 then delete from public.daily_usage where user_id = me and day < current_date; end if;
  if n > 200 then return; end if;
  insert into public.sponsored_daily as d (sponsored_id, day, views, taps)
  values (p_id, public.mauritius_today(), (not coalesce(p_tap, false))::int, coalesce(p_tap, false)::int)
  on conflict (sponsored_id, day) do update set views = d.views + excluded.views, taps = d.taps + excluded.taps;
end $$;

-- A photo an ad uses cannot be swapped for another one, as for spots and posts.
create or replace function public.can_upload(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_own_photo(auth.uid(), p_path)
    and not exists (select 1 from public.spot_photos where path = p_path)
    and not exists (select 1 from public.post_photos where path = p_path)
    and not exists (select 1 from public.sponsored_posts where photo_path = p_path)
    and (
      select count(*) < 3000 and count(*) filter (where o.created_at > now() - interval '1 day') < 150
      from storage.objects o
      where o.bucket_id in ('avatars', 'spot-photos', 'post-photos') and o.name like auth.uid()::text || '/%'
    )
$$;

revoke execute on function public.mauritius_today(), public.check_sponsored(), public.count_sponsored(uuid, boolean)
  from public, anon, authenticated;
grant execute on function public.mauritius_today(), public.count_sponsored(uuid, boolean) to authenticated;
grant select, delete on public.sponsored_posts to authenticated;
grant insert (business_name, body, photo_path, action, target, spot_id, starts_on, ends_on, paused),
  update (business_name, body, photo_path, action, target, spot_id, starts_on, ends_on, paused)
  on public.sponsored_posts to authenticated; -- admins only, through the policies
grant select on public.sponsored_daily to authenticated;
