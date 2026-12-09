import { AuthError, type Repositories } from '@/data/repositories';
import type { Discovery, LeaderboardEntry, User } from '@/data/types';

import { SEED_FEED } from './seed/feed';
import { SEED_RESTAURANTS } from './seed/restaurants';
import { SEED_SPOTS } from './seed/spots';
import { SEED_USER_DISCOVERIES, SEED_USERS } from './seed/users';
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

  return {
    spots: {
      list: async () => SEED_SPOTS,
      get: async (id) => SEED_SPOTS.find((s) => s.id === id) ?? null,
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
      list: async () => SEED_FEED,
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
