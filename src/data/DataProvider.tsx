import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { createMockRepositories } from './mock/mockRepositories';
import type { Repositories } from './repositories';
import { useDiscoveryStore, useListsStore, useSession } from './session';

const RepositoriesContext = createContext<Repositories | null>(null);

/** Swap createMockRepositories for the real backend implementation here. */
export function DataProvider({ children, repositories }: { children: ReactNode; repositories?: Repositories }) {
  const [repos] = useState(() => repositories ?? createMockRepositories());
  const user = useSession((s) => s.user);
  const setUser = useSession((s) => s.setUser);
  const setDiscovered = useDiscoveryStore((s) => s.setDiscovered);
  const setList = useListsStore((s) => s.setList);

  useEffect(() => {
    repos.auth.current().then(setUser, () => setUser(null));
  }, [repos, setUser]);

  useEffect(() => {
    if (!user) return setDiscovered([]);
    repos.discoveries.listForUser(user.id).then((ds) => setDiscovered(ds.map((d) => d.spotId)));
  }, [repos, user, setDiscovered]);

  useEffect(() => {
    for (const name of ['saved', 'liked', 'following'] as const) {
      if (!user) setList(name, []);
      else repos.lists.get(user.id, name).then((ids) => setList(name, ids));
    }
  }, [repos, user, setList]);

  return <RepositoriesContext.Provider value={repos}>{children}</RepositoriesContext.Provider>;
}

export function useRepositories(): Repositories {
  const repos = useContext(RepositoriesContext);
  if (!repos) throw new Error('useRepositories must be used inside <DataProvider>');
  return repos;
}
