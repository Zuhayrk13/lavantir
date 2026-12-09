import { useCallback, useEffect, useState } from 'react';

import { useRepositories } from './DataProvider';
import type { Repositories, UserListName } from './repositories';
import { useDiscoveryStore, useFeedStore, useListsStore, useSession } from './session';

export { useRepositories } from './DataProvider';
export { useSession } from './session';

export type AsyncResult<T> = { data: T | undefined; loading: boolean; error: Error | null; refresh(): void };

function useAsync<T>(load: (repos: Repositories) => Promise<T>, deps: unknown[]): AsyncResult<T> {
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
  }, [repos, tick, key]);

  const refresh = useCallback(() => setTick((t) => t + 1), []);
  const current = state.key === key;
  return {
    data: current ? state.data : undefined,
    error: current ? state.error : null,
    loading: !current,
    refresh,
  };
}

export const useSpots = () => useAsync((r) => r.spots.list(), []);
export const useSpot = (id: string) => useAsync((r) => r.spots.get(id), [id]);
export const useSpotExplorers = (id: string) => {
  const discovered = useDiscoveryStore((s) => s.discoveredIds.has(id));
  return useAsync((r) => r.spots.explorers(id), [id, discovered]);
};
export const useRestaurants = (spotId: string | undefined) =>
  useAsync((r) => (spotId ? r.restaurants.listForSpot(spotId) : Promise.resolve([])), [spotId]);
export const useFeed = () => {
  const version = useFeedStore((s) => s.version);
  return useAsync((r) => r.feed.list(), [version]);
};

export function useCreatePost() {
  const repos = useRepositories();
  const user = useSession((s) => s.user);
  const bump = useFeedStore((s) => s.bump);
  return useCallback(
    async (input: { spotId: string; caption: string; imageUri: string }) => {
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
  return useAsync((r) => r.leaderboard.list(), [count]);
};

export function useMyDiscoveries() {
  const repos = useRepositories();
  const user = useSession((s) => s.user);
  const discoveredIds = useDiscoveryStore((s) => s.discoveredIds);
  const add = useDiscoveryStore((s) => s.add);
  const discover = useCallback(
    async (spotId: string) => {
      if (!user) return;
      await repos.discoveries.discover(user.id, spotId);
      add(spotId);
    },
    [repos, user, add],
  );
  return { discoveredIds, discover };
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
      } catch {
        setHas(name, id, !next);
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
    signUp: async (input: Parameters<Repositories['auth']['signUp']>[0]) => setUser(await repos.auth.signUp(input)),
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
