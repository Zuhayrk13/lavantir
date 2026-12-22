import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { DataProvider } from '@/data/DataProvider';
import { useMyDiscoveries, useSession, useSpots } from '@/data/hooks';
import { createMockRepositories } from '@/data/mock/mockRepositories';
import { useSyncStore } from '@/data/offline/syncStore';
import { withOffline } from '@/data/offline/withOffline';
import { OfflineError, type Repositories } from '@/data/repositories';

/** Every backend call fails, like a phone in the Black River Gorges. */
function noSignal(repos: Repositories): Repositories {
  const fail = async () => {
    throw new OfflineError();
  };
  return {
    ...repos,
    auth: { ...repos.auth, current: fail },
    spots: { list: fail, get: fail, explorers: fail },
    discoveries: { listForUser: fail, discover: fail },
    lists: { get: fail, toggle: fail },
  };
}

test('a hike: open the app at home, open it again without signal, unlock, and it is all there', async () => {
  await AsyncStorage.clear();
  const home = createMockRepositories();
  const me = await home.auth.signUp({ displayName: 'Me', email: 'me@x.com', password: 'password1' });
  const atHome = withOffline(home, { patienceMs: 20 });
  await atHome.auth.current();
  await atHome.spots.list();

  const inTheGorges = withOffline(noSignal(home), { patienceMs: 20 });
  const wrapper = ({ children }: { children: ReactNode }) => <DataProvider repositories={inTheGorges}>{children}</DataProvider>;
  const { result } = await renderHook(
    () => ({ status: useSession((s) => s.status), spots: useSpots().data, mine: useMyDiscoveries() }),
    { wrapper },
  );
  await waitFor(() => expect(result.current.status).toBe('signed-in'));
  await waitFor(() => expect(result.current.spots?.length).toBe(15));

  await act(async () => result.current.mine.discover('tamarind-falls', [57.46352, -20.351525]));
  expect(result.current.mine.discoveredIds.has('tamarind-falls')).toBe(true);
  expect(result.current.mine.dates.get('tamarind-falls')).toBeTruthy();
  expect(useSyncStore.getState().pending).toBe(1);

  // Back in town.
  const backHome = withOffline(home, { patienceMs: 20 });
  await backHome.sync!(me.id);
  expect((await home.discoveries.listForUser(me.id)).map((d) => d.spotId)).toEqual(['tamarind-falls']);
});
