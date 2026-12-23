import type { SupabaseClient } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';

import { AuthError, OfflineError, RefusedError, type Repositories, type UserListName } from '@/data/repositories';
import type { Discovery, LeaderboardEntry, User } from '@/data/types';
import { parseAuthLink } from '@/lib/authLink';
import { mauritiusDay } from '@/lib/sponsored';
import { compressPhoto, photoPath, readBytes } from '@/lib/upload';

import { getSupabase } from './client';
import type { SupabaseConfig } from './config';
import {
  authErrorFrom,
  challengeFromRow,
  friendlyError,
  postFromFeedRow,
  reportFromRow,
  restaurantFromRow,
  sponsoredFromRow,
  spotFromRow,
  SPOT_COLUMNS,
  standingFromRow,
  userFromProfile,
  userFromSummary,
  type AdminReportRow,
  type Bucket,
  type ChallengeRow,
  type FeedRow,
  type ProfileRow,
  type RestaurantRow,
  type SponsoredRow,
  type SpotRow,
  type StandingRow,
} from './mappers';

const PROFILE_COLUMNS = 'id, display_name, bio, avatar_path, avatar_color';
const RESTAURANT_COLUMNS = 'id, spot_id, name, cuisine, price_level, note, lng, lat, status, rejection_reason, created_by';
const SPONSORED_COLUMNS = 'id, business_name, body, photo_path, action, target, spot_id, starts_on, ends_on, paused';
const FEED_PAGE = 20;
const SPOT_PAGE = 1000;
/** Where emailed links send people back to (must be in Supabase's allowed redirect URLs). */
const authRedirect = () => Linking.createURL('auth-callback');

type Result<T> = { data: T | null; error: { message: string; code?: string } | null };

/** Unwraps a Supabase result, turning errors into messages people understand. */
function must<T>({ data, error }: Result<T>): T {
  if (error) throw friendlyError(error);
  return data as T;
}

/** The real backend. Every rule is enforced by the database; this only asks. */
export function createSupabaseRepositories(config: SupabaseConfig, client: SupabaseClient = getSupabase(config)): Repositories {
  const db = client;
  const base = config.url;

  async function myId(): Promise<string | null> {
    const { data } = await db.auth.getSession();
    return data.session?.user.id ?? null;
  }

  async function profile(id: string): Promise<User | null> {
    const row = must(await db.from('profiles').select(PROFILE_COLUMNS).eq('id', id).maybeSingle()) as ProfileRow | null;
    return row ? userFromProfile(base, row) : null;
  }

  /** My own profile, with the parts nobody else can see. */
  async function myProfile(id: string, email = ''): Promise<User | null> {
    const [user, admin] = await Promise.all([profile(id), db.rpc('is_admin')]);
    return user && { ...user, email, isAdmin: must(admin as Result<boolean>) === true };
  }

  /** Removes every photo this person uploaded. Only their own folder is allowed by the database. */
  async function deletePhotos(userId: string): Promise<void> {
    for (const bucket of ['avatars', 'spot-photos', 'post-photos'] as const) {
      for (;;) {
        const files = must(await db.storage.from(bucket).list(userId, { limit: 100 })) ?? [];
        if (!files.length) break;
        const gone = must(await db.storage.from(bucket).remove(files.map((f) => `${userId}/${f.name}`)));
        if (!gone?.length) throw new Error('Could not delete your photos. Please try again.');
      }
    }
  }

  async function uploadPhotos(bucket: Bucket, userId: string, uris: string[]): Promise<string[]> {
    const paths: string[] = [];
    try {
      for (const [i, uri] of uris.entries()) {
        const small = await compressPhoto(uri);
        const path = photoPath(userId, i);
        must(await db.storage.from(bucket).upload(path, await readBytes(small), { contentType: 'image/jpeg' }));
        paths.push(path);
      }
      return paths;
    } catch (e) {
      // Do not leave half an upload behind.
      if (paths.length) await db.storage.from(bucket).remove(paths);
      throw e instanceof Error && e.message !== '' ? e : new Error('Could not upload the photo. Please try again.');
    }
  }

  async function spotById(id: string) {
    const row = must(await db.from('spots').select(SPOT_COLUMNS).eq('id', id).maybeSingle()) as SpotRow | null;
    return row ? spotFromRow(base, row) : null;
  }

  return {
    spots: {
      async list() {
        const me = await myId();
        // Approved spots, plus my own waiting ones (admins can read more, but the map shows only these).
        const filter = me ? `status.eq.approved,and(created_by.eq.${me},status.eq.pending)` : 'status.eq.approved';
        // Supabase returns at most 1000 rows per request, so read the island page by page.
        const rows: SpotRow[] = [];
        for (let from = 0; ; from += SPOT_PAGE) {
          const page = must(
            await db.from('spots').select(SPOT_COLUMNS).or(filter).order('name').order('id').range(from, from + SPOT_PAGE - 1),
          ) as SpotRow[];
          rows.push(...page);
          if (page.length < SPOT_PAGE) break;
        }
        return rows.map((r) => spotFromRow(base, r));
      },
      get: spotById,
      async explorers(id) {
        const rows = must(await db.rpc('spot_explorers', { p_spot_id: id })) as {
          user_id: string; display_name: string; avatar_path: string | null; avatar_color: string;
        }[];
        return rows.map((r) => userFromSummary(base, r));
      },
    },

    restaurants: {
      async listForSpot(spotId) {
        const me = await myId();
        const filter = me ? `status.eq.approved,and(created_by.eq.${me},status.eq.pending)` : 'status.eq.approved';
        const rows = must(await db.from('restaurants').select(RESTAURANT_COLUMNS).eq('spot_id', spotId).or(filter).order('name')) as RestaurantRow[];
        return rows.map(restaurantFromRow);
      },
    },

    auth: {
      async current() {
        const { data, error } = await db.auth.getSession();
        const session = data.session;
        // An old login has to be renewed online. Without signal that fails, which is not the same as being logged out.
        if (!session && error && authErrorFrom(error).code === 'network') throw new OfflineError();
        if (!session) return null;
        return myProfile(session.user.id, session.user.email ?? '');
      },
      async signUp({ displayName, email, password }) {
        const { data, error } = await db.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: displayName.trim() }, emailRedirectTo: authRedirect() },
        });
        if (error) throw authErrorFrom(error);
        // With email confirmation on, there is no session until the emailed link is opened.
        if (!data.session || !data.user) throw new AuthError('confirm-email');
        const user = await myProfile(data.user.id, data.user.email ?? '');
        if (!user) throw new Error('Your account was created but your profile is missing. Please log in.');
        return user;
      },
      async signIn({ email, password }) {
        const { data, error } = await db.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw authErrorFrom(error);
        const user = await myProfile(data.user.id, data.user.email ?? '');
        if (!user) throw new AuthError('invalid-credentials');
        return user;
      },
      async signOut() {
        // Logs out every device. Offline that fails and would keep the login on this phone, so remove it here at least.
        const { error } = await db.auth.signOut();
        if (error) await db.auth.signOut({ scope: 'local' });
      },
      async updateProfile(userId, { displayName, bio }) {
        must(await db.from('profiles').update({ display_name: displayName.trim(), bio: bio.trim() || null }).eq('id', userId));
        return (await myProfile(userId, (await db.auth.getSession()).data.session?.user.email ?? ''))!;
      },
      async updateAvatar(userId, localUri) {
        const [path] = await uploadPhotos('avatars', userId, [localUri]);
        const { data: old } = await db.from('profiles').select('avatar_path').eq('id', userId).maybeSingle();
        must(await db.from('profiles').update({ avatar_path: path }).eq('id', userId));
        if (old?.avatar_path) await db.storage.from('avatars').remove([old.avatar_path]);
        return (await myProfile(userId, (await db.auth.getSession()).data.session?.user.email ?? ''))!;
      },
      async completeFromLink(url) {
        const link = parseAuthLink(url);
        // Never show text from the link itself: anyone can write a link.
        if (link.error) throw new Error('This link has expired or was already used. Ask for a new email and try again.');
        if (!link.code) throw new Error('This link is incomplete. Open it again from the email.');
        // The code only works together with a secret saved on this phone, so a link made by someone else,
        // or opened by another app, cannot log anybody in.
        const { data, error } = await db.auth.exchangeCodeForSession(link.code);
        if (error) {
          if (authErrorFrom(error).code === 'network') throw authErrorFrom(error);
          throw new Error(
            'We could not log you in with this link. If you just confirmed your email, log in with your password. To reset your password, ask for the email again on this phone.',
          );
        }
        const user = await myProfile(data.user.id, data.user.email ?? '');
        if (!user) throw new Error('Could not log you in from this link. Please log in with your password.');
        return { user, recovery: (data as { redirectType?: string | null }).redirectType === 'recovery' };
      },
      async setNewPassword(password) {
        const { error } = await db.auth.updateUser({ password });
        if (error) throw authErrorFrom(error);
        // Whoever knew the old password is logged out everywhere else.
        await db.auth.signOut({ scope: 'others' });
      },
      async deleteAccount(email, password) {
        // Asks for the password again, so someone holding an unlocked phone cannot do this.
        const { data, error } = await db.auth.signInWithPassword({ email, password });
        if (error) throw authErrorFrom(error);
        await deletePhotos(data.user.id);
        must(await db.rpc('delete_my_account'));
        await db.auth.signOut({ scope: 'local' });
      },
      subscribe(listener) {
        const { data } = db.auth.onAuthStateChange((event, session) => {
          if (event === 'SIGNED_OUT' || (event === 'TOKEN_REFRESHED' && !session)) listener(false);
        });
        return () => data.subscription.unsubscribe();
      },
      async resetPassword(email) {
        const { error } = await db.auth.resetPasswordForEmail(email.trim(), { redirectTo: authRedirect() });
        if (error) throw authErrorFrom(error);
      },
    },

    discoveries: {
      async listForUser(userId) {
        const rows = must(await db.from('discoveries').select('user_id, spot_id, discovered_at').eq('user_id', userId)) as {
          user_id: string; spot_id: string; discovered_at: string;
        }[];
        return rows.map((r) => ({ userId: r.user_id, spotId: r.spot_id, discoveredAt: r.discovered_at }));
      },
      async discover(userId, spotId, at, when): Promise<Discovery> {
        if (!at) throw new Error('Turn on location to unlock spots.');
        const place = { p_spot_id: spotId, p_lng: at[0], p_lat: at[1] };
        let result = await db.rpc('discover_spot', when ? { ...place, p_at: when } : place);
        if (when && result.error?.code === 'PGRST202') {
          // The database does not know p_at yet (migration 7 not applied): send it as a visit made now.
          result = await db.rpc('discover_spot', place);
          // Without the real time a "no" may be wrong, so keep the unlock and try again later.
          if (result.error && friendlyError(result.error) instanceof RefusedError) throw new Error('Could not send this unlock yet.');
        }
        const row = must(result) as { user_id: string; spot_id: string; discovered_at: string };
        return { userId: row.user_id ?? userId, spotId: row.spot_id ?? spotId, discoveredAt: row.discovered_at };
      },
    },

    feed: {
      async list({ scope = 'everyone', before, authorId, spotId } = {}) {
        const rows = must(
          await db.rpc('feed', {
            p_scope: scope,
            p_before: before ?? null,
            p_limit: FEED_PAGE,
            p_author: authorId ?? null,
            p_spot: spotId ?? null,
          }),
        ) as FeedRow[];
        return rows.map((r) => postFromFeedRow(base, r));
      },
      async create({ author, spotId, caption, imageUris }) {
        if (imageUris.length < 1 || imageUris.length > 4) throw new Error('Add between 1 and 4 photos.');
        const paths = await uploadPhotos('post-photos', author.id, imageUris);
        const { data, error } = await db.rpc('create_post', { p_spot_id: spotId, p_caption: caption, p_photo_paths: paths });
        if (error) {
          await db.storage.from('post-photos').remove(paths);
          throw friendlyError(error);
        }
        const [row] = must(await db.rpc('feed', { p_scope: 'everyone', p_limit: 1, p_author: author.id })) as FeedRow[];
        if (row?.id === data) return postFromFeedRow(base, row);
        return {
          id: data as string, author, spotId, caption: caption.trim(), createdAt: new Date().toISOString(), likes: 0,
          gradient: ['#0FB5AE', '#08797A'], imageUris,
        };
      },
      async remove(postId) {
        const photos = must(await db.from('post_photos').select('path').eq('post_id', postId)) as { path: string }[] | null;
        must(await db.from('posts').delete().eq('id', postId));
        // Free the storage too (only your own files can be deleted, which is exactly these).
        if (photos?.length) await db.storage.from('post-photos').remove(photos.map((p) => p.path));
      },
    },

    leaderboard: {
      async list() {
        const rows = must(await db.rpc('leaderboard', { p_limit: 100 })) as {
          user_id: string; display_name: string; avatar_path: string | null; avatar_color: string; discovered_count: number; rank: number;
        }[];
        return rows.map((r): LeaderboardEntry => ({ user: userFromSummary(base, r), discoveredCount: r.discovered_count, rank: r.rank }));
      },
    },

    lists: {
      async get(userId, list) {
        const q: Record<UserListName, () => PromiseLike<Result<Record<string, string>[]>>> = {
          saved: () => db.from('saved_spots').select('spot_id').eq('user_id', userId),
          liked: () => db.from('likes').select('post_id').eq('user_id', userId),
          following: () => db.from('follows').select('followee_id').eq('follower_id', userId),
        };
        const column = { saved: 'spot_id', liked: 'post_id', following: 'followee_id' }[list];
        return (must(await q[list]()) ?? []).map((r) => r[column]);
      },
      async toggle(userId, list, id) {
        const table = { saved: 'saved_spots', liked: 'likes', following: 'follows' }[list];
        const row: Record<string, string> =
          list === 'saved' ? { user_id: userId, spot_id: id }
          : list === 'liked' ? { user_id: userId, post_id: id }
          : { follower_id: userId, followee_id: id };
        let existing = db.from(table).select('*', { count: 'exact', head: true });
        for (const [k, v] of Object.entries(row)) existing = existing.eq(k, v);
        const { count, error } = await existing;
        if (error) throw friendlyError(error);
        if (count) {
          let del = db.from(table).delete();
          for (const [k, v] of Object.entries(row)) del = del.eq(k, v);
          must(await del);
          return false;
        }
        must(await db.from(table).insert(row));
        return true;
      },
    },

    users: {
      get: (id) => profile(id),
      async stats(id) {
        const [stats] = must(await db.rpc('user_stats', { p_user_id: id })) as { discovered: number; followers: number; following: number; posts: number }[];
        const spotIds = must(await db.rpc('user_discoveries', { p_user_id: id })) as string[];
        return {
          discoveredSpotIds: spotIds,
          followers: stats?.followers ?? 0,
          following: stats?.following ?? 0,
          posts: stats?.posts ?? 0,
        };
      },
    },

    submissions: {
      async submitSpot(userId, input) {
        if (input.photoUris.length < 1 || input.photoUris.length > 3) throw new Error('Add between 1 and 3 photos.');
        const paths = await uploadPhotos('spot-photos', userId, input.photoUris);
        const { data, error } = await db.rpc('submit_spot', {
          p_name: input.name,
          p_category: input.category,
          p_difficulty: input.difficulty,
          p_description: input.description,
          p_lng: input.coordinate[0],
          p_lat: input.coordinate[1],
          p_region: input.region,
          p_photo_paths: paths,
        });
        if (error) {
          await db.storage.from('spot-photos').remove(paths);
          throw friendlyError(error);
        }
        return (await spotById(data as string))!;
      },
      async suggestRestaurant(_userId, input) {
        const id = must(
          await db.rpc('suggest_restaurant', {
            p_spot_id: input.spotId,
            p_name: input.name,
            p_cuisine: input.cuisine,
            p_price_level: input.priceLevel,
            p_note: input.note,
            p_lng: input.coordinate[0],
            p_lat: input.coordinate[1],
          }),
        ) as string;
        const row = must(await db.from('restaurants').select(RESTAURANT_COLUMNS).eq('id', id).single()) as RestaurantRow;
        return restaurantFromRow(row);
      },
      async mine(userId) {
        const rows = must(
          await db.from('spots').select(SPOT_COLUMNS).eq('created_by', userId).order('created_at', { ascending: false }),
        ) as SpotRow[];
        return rows.map((r) => spotFromRow(base, r));
      },
    },

    moderation: {
      async report(postId, reason, details) {
        must(await db.rpc('report_post', { p_post_id: postId, p_reason: reason, p_details: details ?? null }));
      },
      async block(userId, otherId) {
        must(await db.from('blocks').upsert({ blocker_id: userId, blocked_id: otherId }, { ignoreDuplicates: true }));
      },
      async unblock(userId, otherId) {
        must(await db.from('blocks').delete().eq('blocker_id', userId).eq('blocked_id', otherId));
      },
      async blocked(userId) {
        const rows = must(await db.from('blocks').select('blocked_id').eq('blocker_id', userId)) as { blocked_id: string }[];
        return rows.map((r) => r.blocked_id);
      },
    },

    admin: {
      async pendingSpots() {
        const rows = must(await db.from('spots').select(SPOT_COLUMNS).eq('status', 'pending').order('created_at')) as SpotRow[];
        return rows.map((r) => spotFromRow(base, r));
      },
      async pendingRestaurants() {
        const rows = must(await db.from('restaurants').select(RESTAURANT_COLUMNS).eq('status', 'pending').order('created_at')) as RestaurantRow[];
        return rows.map(restaurantFromRow);
      },
      async unverifiedSpots() {
        const rows = must(
          await db.from('spots').select(SPOT_COLUMNS).eq('status', 'approved').eq('verified', false).order('region').order('name').limit(500),
        ) as SpotRow[];
        return rows.map((r) => spotFromRow(base, r));
      },
      async reports() {
        const rows = must(await db.rpc('admin_reports')) as AdminReportRow[];
        return rows.map((r) => reportFromRow(base, r));
      },
      async reviewSpot(spotId, approve, reason) {
        must(await db.rpc('review_spot', { p_spot_id: spotId, p_approve: approve, p_reason: reason ?? null }));
      },
      async reviewRestaurant(restaurantId, approve, reason) {
        must(await db.rpc('review_restaurant', { p_restaurant_id: restaurantId, p_approve: approve, p_reason: reason ?? null }));
      },
      async resolveReport(reportId, removePost) {
        const paths = must(await db.rpc('resolve_report', { p_report_id: reportId, p_remove_post: removePost })) as string[] | null;
        // A removed post's photos must stop being reachable, not just hidden from the feed.
        if (paths?.length) await db.storage.from('post-photos').remove(paths);
      },
      async updateSpot(spotId, patch) {
        const { coordinate, entryFee, feeNote, ...rest } = patch;
        const update: Record<string, unknown> = { ...rest };
        if (entryFee) update.entry_fee = entryFee;
        if (feeNote !== undefined) update.fee_note = feeNote;
        if (coordinate) {
          update.lng = coordinate[0];
          update.lat = coordinate[1];
        }
        must(await db.from('spots').update(update).eq('id', spotId));
      },
    },

    sponsored: {
      async active() {
        const today = mauritiusDay();
        // Admins can read every ad, so ask for the running ones only.
        const rows = must(
          await db.from('sponsored_posts').select(SPONSORED_COLUMNS).eq('paused', false).lte('starts_on', today).gte('ends_on', today).order('created_at'),
        ) as SponsoredRow[];
        return rows.map((r) => sponsoredFromRow(base, r));
      },
      async count(id, tapped) {
        must(await db.rpc('count_sponsored', { p_id: id, p_tap: tapped }));
      },
      async all() {
        const rows = must(
          await db.from('sponsored_posts').select(`${SPONSORED_COLUMNS}, sponsored_daily(views, taps)`).order('created_at', { ascending: false }),
        ) as (SponsoredRow & { sponsored_daily: { views: number; taps: number }[] })[];
        return rows.map((r) => ({
          ...sponsoredFromRow(base, r),
          views: r.sponsored_daily.reduce((n, d) => n + d.views, 0),
          taps: r.sponsored_daily.reduce((n, d) => n + d.taps, 0),
        }));
      },
      async save(userId, { photoUri, ...input }, id) {
        const [path] = photoUri ? await uploadPhotos('post-photos', userId, [photoUri]) : [];
        if (!path && !id) throw new Error('Add a photo.');
        const row = {
          business_name: input.businessName,
          body: input.body,
          action: input.action,
          target: input.target,
          spot_id: input.spotId ?? null,
          starts_on: input.startsOn,
          ends_on: input.endsOn,
          ...(path ? { photo_path: path } : null),
        };
        try {
          if (!id) return void must(await db.from('sponsored_posts').insert(row));
          const before = must(await db.from('sponsored_posts').select('photo_path').eq('id', id).single()) as { photo_path: string };
          must(await db.from('sponsored_posts').update(row).eq('id', id));
          if (path) await db.storage.from('post-photos').remove([before.photo_path]);
        } catch (e) {
          if (path) await db.storage.from('post-photos').remove([path]);
          throw e;
        }
      },
      async setPaused(id, paused) {
        must(await db.from('sponsored_posts').update({ paused }).eq('id', id));
      },
      async remove(id) {
        const gone = must(await db.from('sponsored_posts').delete().eq('id', id).select('photo_path')) as { photo_path: string }[];
        if (gone.length) await db.storage.from('post-photos').remove(gone.map((g) => g.photo_path));
      },
    },

    challenges: {
      async friends() {
        const rows = must(await db.rpc('my_friends')) as Parameters<typeof userFromSummary>[1][];
        return rows.map((r) => userFromSummary(base, r));
      },
      async mine() {
        return (must(await db.rpc('my_challenges')) as ChallengeRow[]).map(challengeFromRow);
      },
      async standings(_userId, id) {
        const rows = must(await db.rpc('challenge_standings', { p_challenge_id: id })) as StandingRow[];
        return rows.map((r) => standingFromRow(base, r));
      },
      async create(_userId, input) {
        return must(
          await db.rpc('create_challenge', {
            p_name: input.name,
            p_goal: input.goal,
            p_target: input.target ?? null,
            p_starts_at: input.startsAt ?? null,
            p_hours: input.hours,
            p_spot_ids: input.spotIds,
            p_invite: input.inviteIds,
          }),
        ) as string;
      },
      async invite(id, userIds) {
        must(await db.rpc('invite_to_challenge', { p_challenge_id: id, p_user_ids: userIds }));
      },
      async join(_userId, code) {
        return must(await db.rpc('join_challenge', { p_code: code })) as string;
      },
      async accept(_userId, id) {
        must(await db.rpc('accept_challenge', { p_challenge_id: id }));
      },
      async leave(_userId, id) {
        must(await db.rpc('leave_challenge', { p_challenge_id: id }));
      },
      async removeMember(id, userId) {
        must(await db.rpc('remove_challenge_member', { p_challenge_id: id, p_user_id: userId }));
      },
    },
  };
}
