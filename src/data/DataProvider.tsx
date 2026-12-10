import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { createMockRepositories } from './mock/mockRepositories';
import type { Repositories } from './repositories';
import { getSupabaseConfig } from './supabase/config';
import { useDiscoveryStore, useListsStore, useSession } from './session';

const RepositoriesContext = createContext<Repositories | null>(null);

/** The real backend when Supabase is configured in .env, otherwise demo data on this device. */
export function defaultRepositories(): Repositories {
  const config = getSupabaseConfig();
  if (!config) return createMockRepositories();
  // Loaded only when configured, so demo mode and tests never pull in the Supabase client.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createSupabaseRepositories } = require('./supabase/supabaseRepositories') as typeof import('./supabase/supabaseRepositories');
  return createSupabaseRepositories(config);
}

export function DataProvider({ children, repositories }: { children: ReactNode; repositories?: Repositories }) {
  const [repos] = useState(() => repositories ?? defaultRepositories());
  const user = useSession((s) => s.user);
  const setUser = useSession((s) => s.setUser);
  const setDiscovered = useDiscoveryStore((s) => s.setDiscovered);
  const setList = useListsStore((s) => s.setList);

  useEffect(() => {
    repos.auth.current().then(setUser, () => setUser(null));
    return repos.auth.subscribe?.((signedIn) => {
      if (!signedIn) setUser(null);
    });
  }, [repos, setUser]);

  useEffect(() => {
    if (!user) return setDiscovered([]);
    // Offline at start-up: keep going with nothing loaded rather than crash; the next launch retries.
    repos.discoveries.listForUser(user.id).then((ds) => setDiscovered(ds.map((d) => d.spotId)), () => {});
  }, [repos, user, setDiscovered]);

  useEffect(() => {
    for (const name of ['saved', 'liked', 'following'] as const) {
      if (!user) setList(name, []);
      else repos.lists.get(user.id, name).then((ids) => setList(name, ids), () => {});
    }
  }, [repos, user, setList]);

  return <RepositoriesContext.Provider value={repos}>{children}</RepositoriesContext.Provider>;
}

export function useRepositories(): Repositories {
  const repos = useContext(RepositoriesContext);
  if (!repos) throw new Error('useRepositories must be used inside <DataProvider>');
  return repos;
}
