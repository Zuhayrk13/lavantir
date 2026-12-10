-- Laventir social: posts with photos, likes, follows, and the safety tools the app stores require
-- (report, block, admin removal).

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  spot_id text not null references public.spots (id) on delete cascade,
  caption text not null default '' check (char_length(caption) <= 300),
  created_at timestamptz not null default now(),
  removed_at timestamptz,
  removed_reason text
);
create index posts_created_idx on public.posts (created_at desc);
create index posts_author_idx on public.posts (author_id, created_at desc);

create table public.post_photos (
  post_id uuid not null references public.posts (id) on delete cascade,
  position int not null check (position between 0 and 3),
  path text not null,
  primary key (post_id, position)
);

create table public.likes (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index follows_followee_idx on public.follows (followee_id);

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null check (reason in ('spam', 'inappropriate', 'wrong_place', 'other')),
  details text check (char_length(details) <= 500),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles (id) on delete set null,
  unique (post_id, reporter_id)
);

/** True when either person has blocked the other. Internal only: it would reveal other people's blocks. */
create function public.is_blocked_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  )
$$;
revoke execute on function public.is_blocked_between(uuid, uuid) from public, anon, authenticated;

/** True when you and this person have blocked each other (either way). Safe to expose: it only ever asks about you. */
create function public.blocked_with_me(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and public.is_blocked_between(auth.uid(), other)
$$;

-- Row level security ---------------------------------------------------------
alter table public.posts enable row level security;
create policy "visible posts" on public.posts for select using (
  removed_at is null and not public.blocked_with_me(author_id)
);
create policy "authors delete their posts" on public.posts for delete to authenticated using (author_id = auth.uid());
revoke insert, update on public.posts from anon, authenticated;

alter table public.post_photos enable row level security;
create policy "photos follow their post" on public.post_photos
  for select using (exists (select 1 from public.posts p where p.id = post_id));
revoke insert, update, delete on public.post_photos from anon, authenticated;

alter table public.likes enable row level security;
create policy "likes are public" on public.likes for select using (true);
create policy "you like as yourself" on public.likes for insert to authenticated with check (user_id = auth.uid());
create policy "you unlike as yourself" on public.likes for delete to authenticated using (user_id = auth.uid());
revoke update on public.likes from anon, authenticated;

alter table public.follows enable row level security;
create policy "follows are public" on public.follows for select using (true);
create policy "you follow as yourself" on public.follows for insert to authenticated
  with check (follower_id = auth.uid() and not public.blocked_with_me(followee_id));
create policy "you unfollow as yourself" on public.follows for delete to authenticated using (follower_id = auth.uid());
revoke update on public.follows from anon, authenticated;

alter table public.blocks enable row level security;
create policy "you see who you blocked" on public.blocks for select to authenticated using (blocker_id = auth.uid());
create policy "you block as yourself" on public.blocks for insert to authenticated with check (blocker_id = auth.uid());
create policy "you unblock as yourself" on public.blocks for delete to authenticated using (blocker_id = auth.uid());
revoke update on public.blocks from anon, authenticated;

-- Reports are only read through admin_reports(); users file them through report_post().
alter table public.reports enable row level security;
revoke insert, update, delete, select on public.reports from anon, authenticated;

-- Blocking also ends any follow between the two people.
create function public.unfollow_on_block() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.follows
  where (follower_id = new.blocker_id and followee_id = new.blocked_id)
     or (follower_id = new.blocked_id and followee_id = new.blocker_id);
  return new;
end $$;
create trigger blocks_unfollow after insert on public.blocks
  for each row execute function public.unfollow_on_block();

-- Functions -------------------------------------------------------------------

/** Post a discovered spot with 1–4 photos already uploaded to post-photos/<your id>/... */
create function public.create_post(p_spot_id text, p_caption text, p_photo_paths text[])
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  new_id uuid;
begin
  if me is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if not exists (select 1 from public.spots where id = p_spot_id and status = 'approved') then
    raise exception 'spot_not_found';
  end if;
  if not exists (select 1 from public.discoveries where user_id = me and spot_id = p_spot_id) then
    raise exception 'discover_first';
  end if;
  if coalesce(array_length(p_photo_paths, 1), 0) not between 1 and 4 then
    raise exception 'post needs 1 to 4 photos';
  end if;
  perform public.check_own_photo_paths(p_photo_paths);
  insert into public.posts (author_id, spot_id, caption)
  values (me, p_spot_id, trim(coalesce(p_caption, '')))
  returning id into new_id;
  insert into public.post_photos (post_id, position, path)
  select new_id, i - 1, p_photo_paths[i] from generate_subscripts(p_photo_paths, 1) as i;
  return new_id;
end $$;

/**
 * Newest posts first. scope: 'everyone' or 'following'. Pass p_before (the last post's time) to page.
 * p_author limits to one person's posts (profiles), p_spot to one spot (spot pages).
 * Removed posts and blocked people never appear.
 */
create function public.feed(
  p_scope text default 'everyone',
  p_before timestamptz default null,
  p_limit int default 20,
  p_author uuid default null,
  p_spot text default null
)
returns table (
  id uuid, author_id uuid, author_name text, author_avatar_path text, author_avatar_color text,
  spot_id text, spot_name text, caption text, created_at timestamptz,
  like_count int, liked_by_me boolean, photo_paths text[]
)
language sql stable security definer set search_path = '' as $$
  select
    p.id, p.author_id, a.display_name, a.avatar_path, a.avatar_color,
    p.spot_id, s.name, p.caption, p.created_at,
    (select count(*)::int from public.likes l where l.post_id = p.id),
    exists (select 1 from public.likes l where l.post_id = p.id and l.user_id = auth.uid()),
    array(select ph.path from public.post_photos ph where ph.post_id = p.id order by ph.position)
  from public.posts p
  join public.profiles a on a.id = p.author_id
  join public.spots s on s.id = p.spot_id and s.status = 'approved'
  where p.removed_at is null
    and (p_before is null or p.created_at < p_before)
    and (p_author is null or p.author_id = p_author)
    and (p_spot is null or p.spot_id = p_spot)
    and (auth.uid() is null or not public.is_blocked_between(auth.uid(), p.author_id))
    and (
      p_scope <> 'following'
      or exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.followee_id = p.author_id)
    )
  order by p.created_at desc
  limit least(greatest(p_limit, 1), 50)
$$;

create function public.user_stats(p_user_id uuid)
returns table (discovered int, followers int, following int, posts int)
language sql stable security definer set search_path = '' as $$
  select
    (select count(*)::int from public.discoveries d join public.spots s on s.id = d.spot_id and s.status = 'approved'
      where d.user_id = p_user_id),
    (select count(*)::int from public.follows where followee_id = p_user_id),
    (select count(*)::int from public.follows where follower_id = p_user_id),
    (select count(*)::int from public.posts where author_id = p_user_id and removed_at is null)
$$;

create function public.report_post(p_post_id uuid, p_reason text, p_details text default null)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  insert into public.reports (post_id, reporter_id, reason, details)
  values (p_post_id, auth.uid(), p_reason, nullif(trim(coalesce(p_details, '')), ''))
  on conflict (post_id, reporter_id) do update set reason = excluded.reason, details = excluded.details;
end $$;

/** Open reports, grouped per post, for the admin screen. */
create function public.admin_reports()
returns table (
  report_id uuid, post_id uuid, reason text, details text, reported_at timestamptz, report_count int,
  post_caption text, post_author_id uuid, post_author_name text, spot_id text, photo_paths text[]
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_admin();
  return query
    select distinct on (r.post_id)
      r.id, r.post_id, r.reason, r.details, r.created_at,
      (select count(*)::int from public.reports r2 where r2.post_id = r.post_id and r2.resolved_at is null),
      p.caption, p.author_id, a.display_name, p.spot_id,
      array(select ph.path from public.post_photos ph where ph.post_id = p.id order by ph.position)
    from public.reports r
    join public.posts p on p.id = r.post_id
    join public.profiles a on a.id = p.author_id
    where r.resolved_at is null and p.removed_at is null
    order by r.post_id, r.created_at;
end $$;

/** Close a post's reports; optionally remove the post. Returns the removed post's photo paths so the app can delete them. */
create function public.resolve_report(p_report_id uuid, p_remove_post boolean)
returns text[]
language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
  paths text[] := array[]::text[];
begin
  perform public.require_admin();
  select post_id into target from public.reports where id = p_report_id;
  if target is null then raise exception 'report_not_found'; end if;
  if p_remove_post then
    update public.posts set removed_at = now(), removed_reason = 'reported' where id = target;
    select coalesce(array_agg(path order by position), array[]::text[]) into paths
    from public.post_photos where post_id = target;
  end if;
  update public.reports set resolved_at = now(), resolved_by = auth.uid()
  where post_id = target and resolved_at is null;
  return paths;
end $$;

revoke execute on function public.create_post(text, text, text[]) from public, anon;
revoke execute on function public.report_post(uuid, text, text) from public, anon;
revoke execute on function public.admin_reports() from public, anon;
revoke execute on function public.resolve_report(uuid, boolean) from public, anon;
revoke execute on function public.unfollow_on_block() from public, anon, authenticated;

-- Explicit permissions (see the core migration).
grant select on public.posts, public.post_photos, public.likes, public.follows to anon, authenticated;
grant delete on public.posts to authenticated;
grant select, insert, delete on public.likes, public.follows, public.blocks to authenticated;
grant execute on function public.create_post(text, text, text[]), public.report_post(uuid, text, text),
  public.admin_reports(), public.resolve_report(uuid, boolean) to authenticated;
grant execute on function public.feed(text, timestamptz, int, uuid, text), public.user_stats(uuid),
  public.blocked_with_me(uuid) to anon, authenticated;
