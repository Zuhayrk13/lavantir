import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { createMockRepositories } from './mock/mockRepositories';
import { useSyncStore } from './offline/syncStore';
import { withOffline } from './offline/withOffline';
import type { Repositories } from './repositories';
import { getSupabaseConfig } from './supabase/config';
import { useDiscoveryStore, useListsStore, useSession } from './session';

/** How often waiting unlocks are tried again while the app is open. */
const RETRY_MS = 30_000;

const RepositoriesContext = createContext<Repositories | null>(null);

/** The real backend when Supabase is configured in .env, otherwise demo data on this device. */
export function defaultRepositories(): Repositories {
  const config = getSupabaseConfig();
  if (!config) return createMockRepositories();
  // Loaded only when configured, so demo mode and tests never pull in the Supabase client.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createSupabaseRepositories } = require('./supabase/supabaseRepositories') as typeof import('./supabase/supabaseRepositories');
  return withOffline(createSupabaseRepositories(config));
}

export function DataProvider({ children, repositories }: { children: ReactNode; repositories?: Repositories }) {
  const [repos] = useState(() => repositories ?? defaultRepositories());
  const user = useSession((s) => s.user);
  const setUser = useSession((s) => s.setUser);
  const setDiscovered = useDiscoveryStore((s) => s.setDiscovered);
  const setList = useListsStore((s) => s.setList);
  const userId = user?.id;
  const { pending, version } = useSyncStore();

  useEffect(() => {
    repos.auth.current().then(setUser, () => setUser(null));
    return repos.auth.subscribe?.((signedIn) => {
      if (!signedIn) setUser(null);
    });
  }, [repos, setUser]);

  useEffect(() => {
    if (!userId) return setDiscovered([]);
    // Offline with nothing saved yet: keep going with nothing loaded; it is tried again when the app syncs.
    let current = true;
    repos.discoveries.listForUser(userId).then((ds) => current && setDiscovered(ds), () => {});
    return () => {
      current = false;
    };
  }, [repos, userId, version, setDiscovered]);

  useEffect(() => {
    for (const name of ['saved', 'liked', 'following'] as const) {
      if (!userId) setList(name, []);
      else repos.lists.get(userId, name).then((ids) => setList(name, ids), () => {});
    }
  }, [repos, userId, version, setList]);

  // Send unlocks made without signal: when the app opens, when it comes back, and every so often while any wait.
  useEffect(() => {
    if (!userId || !repos.sync) return;
    const send = () => void repos.sync!(userId).catch(() => {});
    send();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && send());
    return () => sub.remove();
  }, [repos, userId]);
  useEffect(() => {
    if (!userId || !repos.sync || pending === 0) return;
    const timer = setInterval(() => void repos.sync!(userId).catch(() => {}), RETRY_MS);
    return () => clearInterval(timer);
  }, [repos, userId, pending]);

  return <RepositoriesContext.Provider value={repos}>{children}</RepositoriesContext.Provider>;
}

export function useRepositories(): Repositories {
  const repos = useContext(RepositoriesContext);
  if (!repos) throw new Error('useRepositories must be used inside <DataProvider>');
  return repos;
}
