import AsyncStorage from '@react-native-async-storage/async-storage';

import { readJson, removeKey, writeJson } from '@/data/mock/storage';
import { OfflineError, RefusedError, type Repositories } from '@/data/repositories';
import type { Discovery, LngLat, Spot, User } from '@/data/types';

import { useSyncStore } from './syncStore';

/** An unlock made without signal, waiting on this phone. */
type PendingUnlock = Discovery & { at: LngLat };

const CACHE = 'cache:';
const PENDING = 'pending-unlocks';
/** Screens that show the places share one download for this long. */
const SPOTS_FRESH_MS = 60_000;

/** The result of `work`, or of `instead` when that takes longer than `ms`. */
function within<T>(ms: number, work: Promise<T>, instead: () => T): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      try {
        resolve(instead());
      } catch (e) {
        reject(e);
      }
    }, ms);
    work.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

/**
 * Makes a backend usable without signal, where many of the best places are:
 * - what you loaded before is kept on the phone, and used when the connection is missing or very slow;
 * - unlocks are kept on the phone and sent when the connection is back (see `sync`).
 */
export function withOffline(
  inner: Repositories,
  { patienceMs = 2500, unlockPatienceMs = 7000 }: { patienceMs?: number; unlockPatienceMs?: number } = {},
): Repositories & { sync(userId: string): Promise<void> } {
  const sync = useSyncStore;
  const online = () => sync.getState().offline && sync.setState({ offline: false });
  const failed = (e: unknown) => {
    if (e instanceof OfflineError) sync.setState({ offline: true });
    else online();
  };

  // ---- Reading: the network first, what the phone remembers when that fails or takes too long.
  async function read<T>(key: string, load: () => Promise<T>): Promise<T> {
    const saved = await readJson<{ v: T } | null>(CACHE + key, null);
    let gaveUp = false;
    const fresh = load().then(
      async (v) => {
        online();
        const changed = JSON.stringify(saved?.v) !== JSON.stringify(v);
        if (changed) await writeJson(CACHE + key, { v }).catch(() => {});
        // The screen already shows the older version: tell it there is something newer.
        if (gaveUp && changed) sync.getState().bump();
        return v;
      },
      (e) => {
        failed(e);
        throw e;
      },
    );
    if (!saved) return fresh;
    return within(patienceMs, fresh, () => {
      gaveUp = true;
      return saved.v;
    }).catch(() => saved.v);
  }

  async function forget(): Promise<void> {
    places = null;
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(`laventir:${CACHE}`));
    if (keys.length) await AsyncStorage.multiRemove(keys);
  }

  let places: { at: number; list: Promise<Spot[]> } | null = null;
  function spots(): Promise<Spot[]> {
    if (places && Date.now() - places.at < SPOTS_FRESH_MS) return places.list;
    const list = read('spots', () => inner.spots.list());
    const mine = { at: Date.now(), list };
    places = mine;
    // Only a real answer is worth sharing; after a failure the next screen should try again.
    list.then(
      () => sync.getState().offline && places === mine && (places = null),
      () => places === mine && (places = null),
    );
    return list;
  }
  /** Runs a change to the places, then makes every screen download them again. */
  async function changing<T>(work: Promise<T>): Promise<T> {
    const result = await work;
    places = null;
    return result;
  }

  // ---- Unlocks waiting on this phone. One change at a time, so none is lost.
  let queue: Promise<unknown> = Promise.resolve();
  const inTurn = <T,>(work: () => Promise<T>): Promise<T> => {
    const run = queue.then(work, work);
    queue = run.catch(() => {});
    return run;
  };
  const pending = () => readJson<PendingUnlock[]>(PENDING, []);
  /** Changes the waiting unlocks. `userId`: whose number the app shows. */
  const changePending = (userId: string, change: (all: PendingUnlock[]) => PendingUnlock[]) =>
    inTurn(async () => {
      const all = change(await pending());
      if (all.length) await writeJson(PENDING, all);
      else await removeKey(PENDING);
      sync.setState({ pending: all.filter((p) => p.userId === userId).length });
      return all;
    });

  /** Never waits forever: with one bar of signal a request can hang for minutes. */
  const send = (...args: Parameters<Repositories['discoveries']['discover']>) =>
    within(unlockPatienceMs, inner.discoveries.discover(...args), () => {
      throw new OfflineError();
    });

  const discoveriesKey = (userId: string) => `${userId}:discoveries`;
  async function remember(d: Discovery) {
    const saved = await readJson<{ v: Discovery[] }>(CACHE + discoveriesKey(d.userId), { v: [] });
    if (!saved.v.some((x) => x.spotId === d.spotId)) await writeJson(CACHE + discoveriesKey(d.userId), { v: [...saved.v, d] });
  }

  async function sendPending(userId: string): Promise<void> {
    const mine = (await pending())
      .filter((p) => p.userId === userId)
      .sort((a, b) => a.discoveredAt.localeCompare(b.discoveredAt));
    sync.setState({ pending: mine.length });
    const refused: string[] = [];
    let message = '';
    let sent = 0;
    for (const p of mine) {
      try {
        await remember(await send(userId, p.spotId, p.at, p.discoveredAt));
        online();
        sent++;
      } catch (e) {
        // Only a clear "no" drops a discovery. Anything else (no signal, a server problem) is tried again later.
        if (!(e instanceof RefusedError)) {
          failed(e);
          break;
        }
        refused.push(p.spotId);
        message = e.message;
      }
      await changePending(userId, (all) => all.filter((x) => !(x.userId === userId && x.spotId === p.spotId)));
    }
    if (refused.length) sync.setState({ rejected: { spotIds: refused, message } });
    if (sent || refused.length) sync.getState().bump();
  }

  let sending: Promise<void> | null = null;
  const signedIn = async (user: User) => {
    await forget();
    // Saved right away, so the very next start can already be without signal.
    await writeJson(`${CACHE}me`, { v: user });
    return user;
  };

  return {
    ...inner,
    sync: (userId) => (sending ??= sendPending(userId).finally(() => (sending = null))),

    auth: {
      ...inner.auth,
      current: async () => {
        const user = await read<User | null>('me', () => inner.auth.current());
        if (!user) await forget();
        return user;
      },
      signIn: async (input) => signedIn(await inner.auth.signIn(input)),
      signUp: async (input) => signedIn(await inner.auth.signUp(input)),
      completeFromLink: inner.auth.completeFromLink && (async (url) => {
        const result = await inner.auth.completeFromLink!(url);
        await signedIn(result.user);
        return result;
      }),
      signOut: async () => {
        await inner.auth.signOut();
        await forget();
      },
      updateProfile: async (userId, input) => {
        const user = await inner.auth.updateProfile(userId, input);
        await writeJson(`${CACHE}me`, { v: user });
        return user;
      },
      updateAvatar: async (userId, uri) => {
        const user = await inner.auth.updateAvatar(userId, uri);
        await writeJson(`${CACHE}me`, { v: user });
        return user;
      },
      deleteAccount: inner.auth.deleteAccount && (async (email, password) => {
        const me = (await readJson<{ v: User | null } | null>(`${CACHE}me`, null))?.v?.id;
        await inner.auth.deleteAccount!(email, password);
        await forget();
        // Unlocks say where someone was. Others who use this phone keep theirs.
        if (me) await changePending(me, (all) => all.filter((p) => p.userId !== me));
      }),
      subscribe: inner.auth.subscribe && ((listener) =>
        inner.auth.subscribe!((signedIn) => {
          if (!signedIn) forget().catch(() => {});
          listener(signedIn);
        })),
    },

    spots: {
      ...inner.spots,
      list: spots,
      // The list already has everything about a place, so its page opens at once.
      get: async (id) => (await spots().catch(() => [])).find((s) => s.id === id) ?? inner.spots.get(id),
    },
    submissions: { ...inner.submissions, submitSpot: (userId, input) => changing(inner.submissions.submitSpot(userId, input)) },
    admin: {
      ...inner.admin,
      reviewSpot: (id, approve, reason) => changing(inner.admin.reviewSpot(id, approve, reason)),
      updateSpot: (id, patch) => changing(inner.admin.updateSpot(id, patch)),
    },

    restaurants: { listForSpot: (id) => read(`restaurants:${id}`, () => inner.restaurants.listForSpot(id)) },
    lists: { ...inner.lists, get: (userId, name) => read(`${userId}:list:${name}`, () => inner.lists.get(userId, name)) },
    leaderboard: { list: () => read('leaderboard', () => inner.leaderboard.list()) },
    challenges: { ...inner.challenges, mine: (userId) => read(`${userId}:challenges`, () => inner.challenges.mine(userId)) },
    sponsored: { ...inner.sponsored, active: () => read('sponsored', () => inner.sponsored.active()) },
    feed: {
      ...inner.feed,
      // Only the first page of the two tabs: that is what the feed opens with.
      list: (query = {}) =>
        query.before || query.authorId || query.spotId
          ? inner.feed.list(query)
          : read(`feed:${query.scope ?? 'everyone'}`, () => inner.feed.list(query)),
    },

    discoveries: {
      async listForUser(userId) {
        const waiting = (await pending()).filter((p) => p.userId === userId);
        sync.setState({ pending: waiting.length });
        const known = await read(discoveriesKey(userId), () => inner.discoveries.listForUser(userId)).catch((e) => {
          if (waiting.length) return [];
          throw e;
        });
        const extra = waiting
          .filter((p) => !known.some((d) => d.spotId === p.spotId))
          .map(({ at: _at, ...d }): Discovery => d);
        return [...known, ...extra];
      },
      async discover(userId, spotId, at) {
        const seen = new Date().toISOString();
        try {
          const d = await send(userId, spotId, at);
          online();
          await remember(d);
          return d;
        } catch (e) {
          failed(e);
          if (!(e instanceof OfflineError) || !at) throw e;
          const isThis = (p: PendingUnlock) => p.userId === userId && p.spotId === spotId;
          // Unlocked twice without signal: the first visit counts.
          const all = await changePending(userId, (list) =>
            list.some(isThis) ? list : [...list, { userId, spotId, discoveredAt: seen, at }],
          );
          const { at: _at, ...d } = all.find(isThis)!;
          return d;
        }
      },
    },
  };
}
