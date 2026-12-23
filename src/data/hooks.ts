import { useCallback, useEffect, useState } from 'react';

import { useRepositories } from './DataProvider';
import { toast } from '@/ui/Toast';

import { useSyncStore } from './offline/syncStore';
import { OfflineError } from './repositories';
import type { FeedQuery, NewChallenge, NewRestaurantInput, NewSpotInput, ReportReason, Repositories, SponsoredInput, UserListName } from './repositories';
import type { FeedPost, LngLat } from './types';
import { useAdminStore, useChallengeStore, useDiscoveryStore, useFeedStore, useListsStore, useSession, useSponsoredStore } from './session';

export { useRepositories } from './DataProvider';
export { useSession } from './session';

export type AsyncResult<T> = { data: T | undefined; loading: boolean; error: Error | null; refresh(): void };

/** `reload`: load again when this changes, while still showing the current data. */
function useAsync<T>(load: (repos: Repositories) => Promise<T>, deps: unknown[], reload = 0): AsyncResult<T> {
  const repos = useRepositories();
  const [tick, setTick] = useState(0);
  // Results are tagged with the request they belong to, so data from a previous request is never shown.
  const key = JSON.stringify(deps);
  const [state, setState] = useState<{ key: string | null; data: T | undefined; error: Error | null }>({
    key: null,
    data: undefined,
    error: null,
  });

  useEffect(() => {
    let alive = true;
    load(repos).then(
      (data) => alive && setState({ key, data, error: null }),
      (error: Error) => alive && setState({ key, data: undefined, error }),
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repos, tick, key, reload]);

  const refresh = useCallback(() => setTick((t) => t + 1), []);
  const current = state.key === key;
  return {
    data: current ? state.data : undefined,
    error: current ? state.error : null,
    loading: !current,
    refresh,
  };
}

export const useSpots = () => {
  const version = useAdminStore((s) => s.version);
  const newer = useSyncStore((s) => s.version);
  return useAsync((r) => r.spots.list(), [version], newer);
};
export const useSpot = (id: string) => useAsync((r) => r.spots.get(id), [id]);
export const useSpotExplorers = (id: string) => {
  const discovered = useDiscoveryStore((s) => s.discoveredIds.has(id));
  return useAsync((r) => r.spots.explorers(id), [id, discovered]);
};
export const useRestaurants = (spotId: string | undefined) =>
  useAsync((r) => (spotId ? r.restaurants.listForSpot(spotId) : Promise.resolve([])), [spotId]);
export const useFeed = (query: FeedQuery = {}) => {
  const version = useFeedStore((s) => s.version);
  return useAsync((r) => r.feed.list(query), [version, query.scope, query.authorId, query.spotId, query.before]);
};

/** The feed with "load more": older pages are fetched as the list scrolls. */
export function useFeedPager(query: FeedQuery = {}) {
  const repos = useRepositories();
  const first = useFeed(query);
  // Older pages belong to the first page they were loaded after; a fresh first page (refresh, new
  // post, other tab) drops them and starts paging again.
  const [paged, setPaged] = useState<{ base?: FeedPost[]; older: FeedPost[]; done: boolean }>({ older: [], done: false });
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<Error | null>(null);
  const current = paged.base === first.data;
  const older = current ? paged.older : [];
  const done = current && paged.done;

  const posts = [...(first.data ?? []), ...older];
  const last = posts[posts.length - 1];

  const loadMore = useCallback(async () => {
    if (done || loadingMore || !last) return;
    const base = first.data;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const page = await repos.feed.list({ ...query, before: last.createdAt });
      setPaged((p) => {
        const prev = p.base === base ? p.older : [];
        if (!page.length) return { base, older: prev, done: true };
        return { base, older: [...prev, ...page.filter((x) => !prev.some((o) => o.id === x.id))], done: false };
      });
    } catch (e) {
      setMoreError(e instanceof Error ? e : new Error('Could not load more posts.'));
    } finally {
      setLoadingMore(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repos, done, loadingMore, last?.createdAt, first.data, query.scope, query.authorId, query.spotId]);

  return { posts, loading: first.loading, error: first.error ?? moreError, refresh: first.refresh, loadMore, loadingMore, done };
}

export function useCreatePost() {
  const repos = useRepositories();
  const user = useSession((s) => s.user);
  const bump = useFeedStore((s) => s.bump);
  return useCallback(
    async (input: { spotId: string; caption: string; imageUris: string[] }) => {
      if (!user) throw new Error('Not signed in');
      const post = await repos.feed.create({ ...input, author: user });
      bump();
      return post;
    },
    [repos, user, bump],
  );
}
export const useLeaderboard = () => {
  const count = useDiscoveryStore((s) => s.discoveredIds.size);
  const newer = useSyncStore((s) => s.version);
  return useAsync((r) => r.leaderboard.list(), [count], newer);
};

export function useMyDiscoveries() {
  const repos = useRepositories();
  const user = useSession((s) => s.user);
  const discoveredIds = useDiscoveryStore((s) => s.discoveredIds);
  const dates = useDiscoveryStore((s) => s.dates);
  const add = useDiscoveryStore((s) => s.add);
  const discover = useCallback(
    async (spotId: string, at?: LngLat) => {
      if (!user) return;
      add(await repos.discoveries.discover(user.id, spotId, at));
      useChallengeStore.getState().bump();
    },
    [repos, user, add],
  );
  return { discoveredIds, dates, discover };
}

/** A per-user list (saved spots, liked posts, followed users) with optimistic toggling. */
export function useUserList(name: UserListName) {
  const repos = useRepositories();
  const user = useSession((s) => s.user);
  const ids = useListsStore((s) => s.lists[name]);
  const setHas = useListsStore((s) => s.setHas);
  const toggle = useCallback(
    async (id: string) => {
      if (!user) return;
      const next = !useListsStore.getState().lists[name].has(id);
      setHas(name, id, next);
      try {
        const saved = await repos.lists.toggle(user.id, name, id);
        if (saved !== next) setHas(name, id, saved);
      } catch (e) {
        setHas(name, id, !next);
        // Without this the heart or bookmark just jumps back, which looks broken.
        toast(e instanceof OfflineError ? 'You are offline. Try again when you have signal.' : 'That did not work. Please try again.', 'cloud-offline');
      }
    },
    [repos, user, name, setHas],
  );
  return { ids, toggle };
}

export const useUser = (id: string) => useAsync((r) => r.users.get(id), [id]);
export const useUserStats = (id: string) => {
  const followingCount = useListsStore((s) => s.lists.following.size);
  const discovered = useDiscoveryStore((s) => s.discoveredIds.size);
  return useAsync((r) => r.users.stats(id), [id, followingCount, discovered]);
};

export function useAuthActions() {
  const repos = useRepositories();
  const setUser = useSession((s) => s.setUser);
  return {
    /** Throws AuthError('confirm-email') when the account waits for its emailed link. */
    signUp: async (input: Parameters<Repositories['auth']['signUp']>[0]) => setUser(await repos.auth.signUp(input)),
    resetPassword: (email: string) => repos.auth.resetPassword(email),
    /** Returns whether the link was a password reset (then ask for a new password before entering). */
    completeFromLink: async (url: string) => {
      if (!repos.auth.completeFromLink) throw new Error('Email links only work with the real backend.');
      const { user, recovery } = await repos.auth.completeFromLink(url);
      if (!recovery) setUser(user);
      return { user, recovery };
    },
    setNewPassword: async (password: string, user: Parameters<typeof setUser>[0]) => {
      if (!repos.auth.setNewPassword) throw new Error('Not available in demo mode.');
      await repos.auth.setNewPassword(password);
      setUser(user);
    },
    deleteAccount: async (password: string) => {
      const current = useSession.getState().user;
      if (!current || !repos.auth.deleteAccount) throw new Error('Not available in demo mode.');
      await repos.auth.deleteAccount(current.email, password);
      setUser(null);
    },
    updateAvatar: async (localUri: string) => {
      const current = useSession.getState().user;
      if (!current) return;
      setUser(await repos.auth.updateAvatar(current.id, localUri));
    },
    signIn: async (input: Parameters<Repositories['auth']['signIn']>[0]) => setUser(await repos.auth.signIn(input)),
    updateProfile: async (input: { displayName: string; bio: string }) => {
      const current = useSession.getState().user;
      if (!current) return;
      setUser(await repos.auth.updateProfile(current.id, input));
    },
    signOut: async () => {
      await repos.auth.signOut();
      setUser(null);
    },
  };
}

/** Submit spots and restaurants for approval. */
export function useSubmissions() {
  const repos = useRepositories();
  const user = useSession((s) => s.user);
  const bumpAdmin = useAdminStore((s) => s.bump);
  return {
    submitSpot: async (input: NewSpotInput) => {
      if (!user) throw new Error('Not signed in');
      const spot = await repos.submissions.submitSpot(user.id, input);
      bumpAdmin();
      return spot;
    },
    suggestRestaurant: async (input: NewRestaurantInput) => {
      if (!user) throw new Error('Not signed in');
      const r = await repos.submissions.suggestRestaurant(user.id, input);
      bumpAdmin();
      return r;
    },
  };
}

export const useMySubmissions = () => {
  const user = useSession((s) => s.user);
  const version = useAdminStore((s) => s.version);
  return useAsync((r) => (user ? r.submissions.mine(user.id) : Promise.resolve([])), [user?.id, version]);
};

/** Report posts and block people. Blocking reloads every feed. */
export function useModeration() {
  const repos = useRepositories();
  const user = useSession((s) => s.user);
  const bumpFeed = useFeedStore((s) => s.bump);
  const setHas = useListsStore((s) => s.setHas);
  return {
    report: (postId: string, reason: ReportReason, details?: string) => repos.moderation.report(postId, reason, details),
    block: async (otherId: string) => {
      if (!user) return;
      await repos.moderation.block(user.id, otherId);
      setHas('following', otherId, false);
      bumpFeed();
    },
    unblock: async (otherId: string) => {
      if (!user) return;
      await repos.moderation.unblock(user.id, otherId);
      bumpFeed();
    },
    removePost: async (postId: string) => {
      await repos.feed.remove(postId);
      bumpFeed();
    },
  };
}

export const useBlocked = () => {
  const user = useSession((s) => s.user);
  const version = useFeedStore((s) => s.version);
  return useAsync((r) => (user ? r.moderation.blocked(user.id) : Promise.resolve([])), [user?.id, version]);
};

/** The admin queues, reloaded after every review. */
export function useAdminQueues() {
  const version = useAdminStore((s) => s.version);
  const spots = useAsync((r) => r.admin.pendingSpots(), [version]);
  const restaurants = useAsync((r) => r.admin.pendingRestaurants(), [version]);
  const unverified = useAsync((r) => r.admin.unverifiedSpots(), [version]);
  const reports = useAsync((r) => r.admin.reports(), [version]);
  return { spots, restaurants, unverified, reports };
}

export function useAdminActions() {
  const repos = useRepositories();
  const bump = useAdminStore((s) => s.bump);
  const bumpFeed = useFeedStore((s) => s.bump);
  const after = async (work: Promise<void>) => {
    await work;
    bump();
  };
  return {
    reviewSpot: (id: string, approve: boolean, reason?: string) => after(repos.admin.reviewSpot(id, approve, reason)),
    reviewRestaurant: (id: string, approve: boolean, reason?: string) =>
      after(repos.admin.reviewRestaurant(id, approve, reason)),
    resolveReport: async (id: string, removePost: boolean) => {
      await after(repos.admin.resolveReport(id, removePost));
      if (removePost) bumpFeed();
    },
    updateSpot: (id: string, patch: Parameters<Repositories['admin']['updateSpot']>[1]) =>
      after(repos.admin.updateSpot(id, patch)),
  };
}

/** Ads running today. Without them the app is simply free of ads, so errors stay quiet. */
export const useActiveSponsored = () => {
  const version = useSponsoredStore((s) => s.version);
  return useAsync((r) => r.sponsored.active(), [version]);
};

/** For admins: every ad with its numbers. */
export const useAllSponsored = () => {
  const version = useSponsoredStore((s) => s.version);
  return useAsync((r) => r.sponsored.all(), [], version);
};

export function useSponsoredActions() {
  const repos = useRepositories();
  const user = useSession((s) => s.user);
  const bump = useSponsoredStore((s) => s.bump);
  const after = async (work: Promise<void>) => {
    await work;
    bump();
  };
  return {
    save: async (input: SponsoredInput, id?: string) => {
      if (!user) throw new Error('Please log in again.');
      await after(repos.sponsored.save(user.id, input, id));
    },
    setPaused: (id: string, paused: boolean) => after(repos.sponsored.setPaused(id, paused)),
    remove: (id: string) => after(repos.sponsored.remove(id)),
  };
}

export const useMyChallenges = () => {
  const user = useSession((s) => s.user);
  const version = useChallengeStore((s) => s.version);
  return useAsync((r) => (user ? r.challenges.mine(user.id) : Promise.resolve([])), [user?.id], version);
};

export const useChallengeStandings = (id: string) => {
  const user = useSession((s) => s.user);
  const version = useChallengeStore((s) => s.version);
  return useAsync((r) => (user ? r.challenges.standings(user.id, id) : Promise.resolve([])), [user?.id, id], version);
};

export const useFriends = () => {
  const user = useSession((s) => s.user);
  const following = useListsStore((s) => s.lists.following.size);
  return useAsync((r) => (user ? r.challenges.friends(user.id) : Promise.resolve([])), [user?.id, following]);
};

export function useChallengeActions() {
  const repos = useRepositories();
  const user = useSession((s) => s.user);
  const bump = useChallengeStore((s) => s.bump);
  const run = async <T,>(work: (userId: string) => Promise<T>): Promise<T> => {
    if (!user) throw new Error('Please log in again.');
    const result = await work(user.id);
    bump();
    return result;
  };
  return {
    create: (input: NewChallenge) => run((me) => repos.challenges.create(me, input)),
    invite: (id: string, userIds: string[]) => run(() => repos.challenges.invite(id, userIds)),
    join: (code: string) => run((me) => repos.challenges.join(me, code)),
    accept: (id: string) => run((me) => repos.challenges.accept(me, id)),
    leave: (id: string) => run((me) => repos.challenges.leave(me, id)),
    removeMember: (id: string, userId: string) => run(() => repos.challenges.removeMember(id, userId)),
  };
}
