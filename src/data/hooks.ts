import { useCallback, useEffect, useState } from 'react';

import { useRepositories } from './DataProvider';
import type { Repositories } from './repositories';
import { useDiscoveryStore, useSession } from './session';

export { useRepositories } from './DataProvider';
export { useSession } from './session';

export type AsyncResult<T> = { data: T | undefined; loading: boolean; error: Error | null; refresh(): void };

function useAsync<T>(load: (repos: Repositories) => Promise<T>, deps: unknown[]): AsyncResult<T> {
  const repos = useRepositories();
  const [state, setState] = useState<{ data: T | undefined; loading: boolean; error: Error | null }>({
    data: undefined,
    loading: true,
    error: null,
  });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true }));
    load(repos).then(
      (data) => alive && setState({ data, loading: false, error: null }),
      (error: Error) => alive && setState((s) => ({ ...s, loading: false, error })),
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repos, tick, ...deps]);

  return { ...state, refresh: () => setTick((t) => t + 1) };
}

export const useSpots = () => useAsync((r) => r.spots.list(), []);
export const useSpot = (id: string) => useAsync((r) => r.spots.get(id), [id]);
export const useRestaurants = (spotId: string | undefined) =>
  useAsync((r) => (spotId ? r.restaurants.listForSpot(spotId) : Promise.resolve([])), [spotId]);
export const useFeed = () => useAsync((r) => r.feed.list(), []);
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

export function useAuthActions() {
  const repos = useRepositories();
  const setUser = useSession((s) => s.setUser);
  return {
    signUp: async (input: Parameters<Repositories['auth']['signUp']>[0]) => setUser(await repos.auth.signUp(input)),
    signIn: async (input: Parameters<Repositories['auth']['signIn']>[0]) => setUser(await repos.auth.signIn(input)),
    signOut: async () => {
      await repos.auth.signOut();
      setUser(null);
    },
  };
}
