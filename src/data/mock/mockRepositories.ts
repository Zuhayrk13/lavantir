import { AuthError, type Repositories } from '@/data/repositories';
import type { Discovery, FeedPost, LeaderboardEntry, User, UserStats } from '@/data/types';

import { SEED_FEED } from './seed/feed';
import { SEED_RESTAURANTS } from './seed/restaurants';
import { SEED_SPOTS } from './seed/spots';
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

export function createMockRepositories(): Repositories {
  const accounts = async () => asArray<StoredAccount>(await readJson('accounts', []));
  const discoveries = async () => asArray<Discovery>(await readJson('discoveries', []));
  const posts = async () => asArray<FeedPost>(await readJson('posts', []));

  return {
    spots: {
      list: async () => SEED_SPOTS,
      get: async (id) => SEED_SPOTS.find((s) => s.id === id) ?? null,
      async explorers(id) {
        const local = await discoveries();
        return [
          ...SEED_USERS.filter((u) => SEED_USER_DISCOVERIES[u.id]?.includes(id)),
          ...(await accounts()).map((a) => a.user).filter((u) => local.some((d) => d.userId === u.id && d.spotId === id)),
        ];
      },
    },
    restaurants: {
      listForSpot: async (spotId) => SEED_RESTAURANTS.filter((r) => r.spotId === spotId),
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
      async get(id) {
        return SEED_USERS.find((u) => u.id === id) ?? (await accounts()).find((a) => a.user.id === id)?.user ?? null;
      },
      async stats(id): Promise<UserStats> {
        const seedSpots = SEED_USER_DISCOVERIES[id];
        const discoveredSpotIds = seedSpots ?? (await discoveries()).filter((d) => d.userId === id).map((d) => d.spotId);
        // Followers: the sample base count plus every local account that follows this user.
        let followers = SEED_FOLLOWERS[id] ?? 0;
        for (const { user } of await accounts()) {
          if (asArray<string>(await readJson(`list:following:${user.id}`, [])).includes(id)) followers++;
        }
        const following = seedSpots ? 3 + (discoveredSpotIds.length % 5) : asArray<string>(await readJson(`list:following:${id}`, [])).length;
        return { discoveredSpotIds, followers, following };
      },
    },
    discoveries: {
      listForUser: async (userId) => (await discoveries()).filter((d) => d.userId === userId),
      async discover(userId, spotId) {
        const all = await discoveries();
        const existing = all.find((d) => d.userId === userId && d.spotId === spotId);
        if (existing) return existing;
        const discovery: Discovery = { userId, spotId, discoveredAt: new Date().toISOString() };
        await writeJson('discoveries', [...all, discovery]);
        return discovery;
      },
    },
    feed: {
      list: async () => [...(await posts()), ...SEED_FEED],
      async create({ author, spotId, caption, imageUri }) {
        const spot = SEED_SPOTS.find((s) => s.id === spotId);
        const post: FeedPost = {
          id: `post-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
          author,
          spotId,
          caption: caption.trim(),
          createdAt: new Date().toISOString(),
          likes: 0,
          gradient: spot?.gradient ?? ['#0FB5AE', '#08797A'],
          imageUri,
        };
        await writeJson('posts', [post, ...(await posts())]);
        return post;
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
