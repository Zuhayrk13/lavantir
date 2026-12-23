import { AuthError, type AdminReport, type ReportReason, type Repositories } from '@/data/repositories';
import type { Discovery, FeedPost, LeaderboardEntry, Restaurant, SponsoredReport, Spot, User, UserStats } from '@/data/types';
import { distanceMeters } from '@/lib/geo';
import { sponsoredStatus } from '@/lib/sponsored';

import { createMockChallenges } from './mockChallenges';
import { SEED_FEED } from './seed/feed';
import { SEED_RESTAURANTS } from './seed/restaurants';
import { CATEGORY_GRADIENTS, SEED_SPOTS } from './seed/spots';
import { SEED_FOLLOWERS, SEED_USER_DISCOVERIES, SEED_USERS } from './seed/users';
import { readJson, removeKey, writeJson } from './storage';

type StoredAccount = { user: User; passwordHash: string };

const AVATAR_COLORS = ['#0FB5AE', '#FF6F59', '#1F5C46', '#B5654A', '#6C5CE7', '#F2A541'];

/**
 * NOT secure. Mock accounts only live on the device until real auth replaces this layer.
 */
function weakHash(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(16);
}

const normalizeEmail = (e: string) => e.trim().toLowerCase();
const asArray = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

type StoredReport = { id: string; postId: string; reporterId: string; reason: ReportReason; details?: string; at: string; resolved?: boolean };
type StoredPost = FeedPost & { imageUri?: string; removed?: boolean };

/** Posts saved before multi-photo posts stored a single imageUri. */
const upgradePost = ({ imageUri, removed: _removed, ...p }: StoredPost): FeedPost =>
  imageUri && !p.imageUris ? { ...p, imageUris: [imageUri] } : p;

/**
 * Demo-mode repositories: everything lives on this device. Every local account is an admin here, so
 * the review screens can be tried without a backend. The real rules are enforced by Supabase.
 */

export function createMockRepositories(): Repositories {
  const accounts = async () => asArray<StoredAccount>(await readJson('accounts', []));
  const discoveries = async () => asArray<Discovery>(await readJson('discoveries', []));
  const posts = async () => asArray<StoredPost>(await readJson('posts', []));
  const submitted = async () => asArray<Spot>(await readJson('submitted-spots', []));
  const suggested = async () => asArray<Restaurant>(await readJson('suggested-restaurants', []));
  const reports = async () => asArray<StoredReport>(await readJson('reports', []));
  const sponsored = async () => asArray<SponsoredReport>(await readJson('sponsored', []));
  const setSponsored = async (id: string, change: (ad: SponsoredReport) => SponsoredReport) =>
    writeJson('sponsored', (await sponsored()).map((ad) => (ad.id === id ? change(ad) : ad)));
  const me = async () => readJson<string | null>('session', null);
  const blockedBy = async (userId: string) => asArray<string>(await readJson(`blocks:${userId}`, []));
  const blockedEitherWay = async (userId: string | null, otherId: string) =>
    !!userId && ((await blockedBy(userId)).includes(otherId) || (await blockedBy(otherId)).includes(userId));

  const visibleSpots = async () => {
    const userId = await me();
    return [
      ...SEED_SPOTS,
      ...(await submitted()).filter((s) => s.status === 'approved' || (s.createdBy === userId && s.status === 'pending')),
    ];
  };
  const allSpots = async () => [...SEED_SPOTS, ...(await submitted())];
  const setSpot = async (id: string, patch: Partial<Spot>) => {
    const all = await submitted();
    if (!all.some((s) => s.id === id)) throw new Error('Spot not found');
    await writeJson('submitted-spots', all.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const findUser = async (id: string) =>
    SEED_USERS.find((u) => u.id === id) ?? (await accounts()).find((a) => a.user.id === id)?.user ?? null;
  const challenges = createMockChallenges({
    findUser,
    friendIds: async (userId) => asArray<string>(await readJson(`list:following:${userId}`, [])),
    spotIds: async () => (await allSpots()).filter((s) => (s.status ?? 'approved') === 'approved').map((s) => s.id),
  });

  return {
    challenges: challenges.repository,
    sponsored: {
      active: async () => (await sponsored()).filter((ad) => sponsoredStatus(ad) === 'running'),
      count: (id, tapped) => setSponsored(id, (ad) => (tapped ? { ...ad, taps: ad.taps + 1 } : { ...ad, views: ad.views + 1 })),
      all: sponsored,
      async save(_userId, { photoUri, ...input }, id) {
        if (id) return setSponsored(id, (ad) => ({ ...ad, ...input, photoUrl: photoUri ?? ad.photoUrl }));
        if (!photoUri) throw new Error('Add a photo.');
        const ad: SponsoredReport = { ...input, id: newId('ad'), photoUrl: photoUri, paused: false, views: 0, taps: 0 };
        await writeJson('sponsored', [ad, ...(await sponsored())]);
      },
      setPaused: (id, paused) => setSponsored(id, (ad) => ({ ...ad, paused })),
      remove: async (id) => writeJson('sponsored', (await sponsored()).filter((ad) => ad.id !== id)),
    },
    spots: {
      list: visibleSpots,
      get: async (id) => (await allSpots()).find((s) => s.id === id) ?? null,
      async explorers(id) {
        const local = await discoveries();
        return [
          ...SEED_USERS.filter((u) => SEED_USER_DISCOVERIES[u.id]?.includes(id)),
          ...(await accounts()).map((a) => a.user).filter((u) => local.some((d) => d.userId === u.id && d.spotId === id)),
        ];
      },
    },
    restaurants: {
      async listForSpot(spotId) {
        const userId = await me();
        return [
          ...SEED_RESTAURANTS,
          ...(await suggested()).filter((r) => r.status === 'approved' || (r.createdBy === userId && r.status === 'pending')),
        ].filter((r) => r.spotId === spotId);
      },
    },
    auth: {
      async current() {
        const userId = await readJson<string | null>('session', null);
        return (await accounts()).find((a) => a.user.id === userId)?.user ?? null;
      },
      async signUp({ displayName, email, password }) {
        const all = await accounts();
        const normalized = normalizeEmail(email);
        if (all.some((a) => a.user.email === normalized)) throw new AuthError('email-taken');
        const user: User = {
          id: `user-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
          displayName: displayName.trim(),
          email: normalized,
          avatarColor: AVATAR_COLORS[all.length % AVATAR_COLORS.length],
          isAdmin: true,
        };
        await writeJson('accounts', [...all, { user, passwordHash: weakHash(password) }]);
        await writeJson('session', user.id);
        return user;
      },
      async signIn({ email, password }) {
        const account = (await accounts()).find((a) => a.user.email === normalizeEmail(email));
        if (!account || account.passwordHash !== weakHash(password)) throw new AuthError('invalid-credentials');
        await writeJson('session', account.user.id);
        return account.user;
      },
      signOut: () => removeKey('session'),
      async updateProfile(userId, { displayName, bio }) {
        const all = await accounts();
        const account = all.find((a) => a.user.id === userId);
        if (!account) throw new Error('Account not found');
        const user: User = { ...account.user, displayName: displayName.trim(), bio: bio.trim() || undefined };
        await writeJson(
          'accounts',
          all.map((a) => (a.user.id === userId ? { ...a, user } : a)),
        );
        return user;
      },
      async updateAvatar(userId, localUri) {
        const all = await accounts();
        const account = all.find((a) => a.user.id === userId);
        if (!account) throw new Error('Account not found');
        const user: User = { ...account.user, avatarUrl: localUri };
        await writeJson('accounts', all.map((a) => (a.user.id === userId ? { ...a, user } : a)));
        return user;
      },
      // Demo mode has no email: nothing to send.
      resetPassword: async () => {},
    },
    lists: {
      get: async (userId, list) => asArray<string>(await readJson(`list:${list}:${userId}`, [])),
      async toggle(userId, list, id) {
        const key = `list:${list}:${userId}`;
        const current = asArray<string>(await readJson(key, []));
        const has = current.includes(id);
        await writeJson(key, has ? current.filter((x) => x !== id) : [...current, id]);
        return !has;
      },
    },
    users: {
      get: findUser,
      async stats(id): Promise<UserStats> {
        const seedSpots = SEED_USER_DISCOVERIES[id];
        const discoveredSpotIds = seedSpots ?? (await discoveries()).filter((d) => d.userId === id).map((d) => d.spotId);
        // Followers: the sample base count plus every local account that follows this user.
        let followers = SEED_FOLLOWERS[id] ?? 0;
        for (const { user } of await accounts()) {
          if (asArray<string>(await readJson(`list:following:${user.id}`, [])).includes(id)) followers++;
        }
        const following = seedSpots ? 3 + (discoveredSpotIds.length % 5) : asArray<string>(await readJson(`list:following:${id}`, [])).length;
        const postCount = (await posts()).filter((p) => p.author.id === id && !p.removed).length;
        return { discoveredSpotIds, followers, following, posts: postCount };
      },
    },
    discoveries: {
      listForUser: async (userId) => (await discoveries()).filter((d) => d.userId === userId),
      async discover(userId, spotId) {
        await challenges.recordVisit(userId, spotId);
        const all = await discoveries();
        const existing = all.find((d) => d.userId === userId && d.spotId === spotId);
        if (existing) return existing;
        const discovery: Discovery = { userId, spotId, discoveredAt: new Date().toISOString() };
        await writeJson('discoveries', [...all, discovery]);
        return discovery;
      },
    },
    feed: {
      async list({ scope = 'everyone', before, authorId, spotId } = {}) {
        const userId = await me();
        const following = userId ? asArray<string>(await readJson(`list:following:${userId}`, [])) : [];
        const all = [...(await posts()).filter((p) => !p.removed).map(upgradePost), ...SEED_FEED];
        const out: FeedPost[] = [];
        for (const p of all) {
          if (before && p.createdAt >= before) continue;
          if (authorId && p.author.id !== authorId) continue;
          if (spotId && p.spotId !== spotId) continue;
          if (scope === 'following' && !following.includes(p.author.id)) continue;
          if (await blockedEitherWay(userId, p.author.id)) continue;
          out.push(p);
        }
        return out;
      },
      async create({ author, spotId, caption, imageUris }) {
        if (imageUris.length < 1 || imageUris.length > 4) throw new Error('A post needs 1 to 4 photos.');
        const spot = (await allSpots()).find((s) => s.id === spotId);
        const post: FeedPost = {
          id: newId('post'),
          author,
          spotId,
          caption: caption.trim(),
          createdAt: new Date().toISOString(),
          likes: 0,
          gradient: spot?.gradient ?? ['#0FB5AE', '#08797A'],
          imageUris,
        };
        await writeJson('posts', [post, ...(await posts())]);
        return post;
      },
      async remove(postId) {
        const userId = await me();
        const all = await posts();
        await writeJson('posts', all.filter((p) => !(p.id === postId && p.author.id === userId)));
      },
    },
    submissions: {
      async submitSpot(userId, input) {
        if (input.photoUris.length < 1 || input.photoUris.length > 3) throw new Error('A spot needs 1 to 3 photos.');
        const spot: Spot = {
          id: newId('spot'),
          name: input.name.trim(),
          region: input.region.trim(),
          category: input.category,
          description: input.description.trim(),
          coordinate: input.coordinate,
          difficulty: input.difficulty,
          gradient: CATEGORY_GRADIENTS[input.category],
          status: 'pending',
          verified: false,
          createdBy: userId,
          photoUrls: input.photoUris,
        };
        await writeJson('submitted-spots', [...(await submitted()), spot]);
        return spot;
      },
      async suggestRestaurant(userId, input) {
        const spot = (await allSpots()).find((s) => s.id === input.spotId);
        if (!spot) throw new Error('Spot not found');
        if (distanceMeters(spot.coordinate, input.coordinate) > 5000) {
          throw new Error('The restaurant must be within 5 km of the spot.');
        }
        const restaurant: Restaurant = {
          id: newId('restaurant'),
          spotId: input.spotId,
          name: input.name.trim(),
          cuisine: input.cuisine.trim(),
          priceLevel: input.priceLevel,
          note: input.note.trim(),
          coordinate: input.coordinate,
          status: 'pending',
          createdBy: userId,
        };
        await writeJson('suggested-restaurants', [...(await suggested()), restaurant]);
        return restaurant;
      },
      mine: async (userId) => (await submitted()).filter((s) => s.createdBy === userId),
    },
    moderation: {
      async report(postId, reason, details) {
        const reporterId = (await me()) ?? 'anonymous';
        const others = (await reports()).filter((r) => !(r.postId === postId && r.reporterId === reporterId));
        await writeJson('reports', [...others, { id: newId('report'), postId, reporterId, reason, details, at: new Date().toISOString() }]);
      },
      async block(userId, otherId) {
        const list = await blockedBy(userId);
        if (!list.includes(otherId)) await writeJson(`blocks:${userId}`, [...list, otherId]);
        // Blocking also ends the follow both ways.
        for (const [a, b] of [[userId, otherId], [otherId, userId]]) {
          const key = `list:following:${a}`;
          await writeJson(key, asArray<string>(await readJson(key, [])).filter((x) => x !== b));
        }
      },
      async unblock(userId, otherId) {
        await writeJson(`blocks:${userId}`, (await blockedBy(userId)).filter((x) => x !== otherId));
      },
      blocked: blockedBy,
    },
    admin: {
      pendingSpots: async () => (await submitted()).filter((s) => s.status === 'pending'),
      pendingRestaurants: async () => (await suggested()).filter((r) => r.status === 'pending'),
      unverifiedSpots: async () => (await submitted()).filter((s) => s.status === 'approved' && !s.verified),
      async reports() {
        const open = (await reports()).filter((r) => !r.resolved);
        const all = (await posts()).filter((p) => !p.removed).map(upgradePost);
        const byPost = new Map<string, AdminReport>();
        for (const r of open) {
          const post = all.find((p) => p.id === r.postId);
          if (!post) continue;
          const existing = byPost.get(r.postId);
          if (existing) {
            existing.reportCount++;
            continue;
          }
          byPost.set(r.postId, {
            id: r.id,
            postId: r.postId,
            reason: r.reason,
            details: r.details,
            reportCount: 1,
            reportedAt: r.at,
            caption: post.caption,
            author: { id: post.author.id, displayName: post.author.displayName },
            spotId: post.spotId,
            imageUris: post.imageUris ?? [],
          });
        }
        return [...byPost.values()];
      },
      async reviewSpot(spotId, approve, reason) {
        if (!approve && !reason?.trim()) throw new Error('A rejection needs a reason.');
        await setSpot(spotId, approve
          ? { status: 'approved', verified: true, rejectionReason: undefined }
          : { status: 'rejected', verified: false, rejectionReason: reason!.trim() });
      },
      async reviewRestaurant(restaurantId, approve, reason) {
        if (!approve && !reason?.trim()) throw new Error('A rejection needs a reason.');
        const all = await suggested();
        await writeJson('suggested-restaurants', all.map((r) =>
          r.id === restaurantId
            ? { ...r, status: approve ? 'approved' : 'rejected', rejectionReason: approve ? undefined : reason!.trim() }
            : r));
      },
      async resolveReport(reportId, removePost) {
        const all = await reports();
        const target = all.find((r) => r.id === reportId);
        if (!target) throw new Error('Report not found');
        await writeJson('reports', all.map((r) => (r.postId === target.postId ? { ...r, resolved: true } : r)));
        if (removePost) {
          await writeJson('posts', (await posts()).map((p) => (p.id === target.postId ? { ...p, removed: true } : p)));
        }
      },
      async updateSpot(spotId, patch) {
        await setSpot(spotId, patch);
      },
    },
    leaderboard: {
      async list() {
        const stored = await discoveries();
        const rows = [
          ...SEED_USERS.map((user) => ({ user, discoveredCount: SEED_USER_DISCOVERIES[user.id]?.length ?? 0 })),
          ...(await accounts()).map(({ user }) => ({
            user,
            discoveredCount: stored.filter((d) => d.userId === user.id).length,
          })),
        ].sort((a, b) => b.discoveredCount - a.discoveredCount || a.user.displayName.localeCompare(b.user.displayName));
        const entries: LeaderboardEntry[] = [];
        rows.forEach((row, i) => {
          const prev = entries[i - 1];
          const rank = prev && prev.discoveredCount === row.discoveredCount ? prev.rank : i + 1;
          entries.push({ ...row, rank });
        });
        return entries;
      },
    },
  };
}
