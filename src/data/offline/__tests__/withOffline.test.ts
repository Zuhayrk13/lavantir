import AsyncStorage from '@react-native-async-storage/async-storage';

import { createMockRepositories } from '@/data/mock/mockRepositories';
import { useSyncStore } from '@/data/offline/syncStore';
import { withOffline } from '@/data/offline/withOffline';
import { OfflineError, RefusedError, type Repositories } from '@/data/repositories';
import type { Discovery, User } from '@/data/types';

const me: User = { id: 'u1', displayName: 'Me', email: 'me@x.com', avatarColor: '#000' };
const HERE: [number, number] = [57.4, -20.5];

/** A backend with a switch: `online = false` makes every call fail like a phone without signal. */
function backend() {
  const base = createMockRepositories();
  const net = { online: true, slow: false, reject: null as Error | null, sent: [] as unknown[][], saved: [] as Discovery[], listCalls: 0 };
  const call = async <T,>(value: () => T): Promise<T> => {
    if (net.slow) await new Promise(() => {});
    if (!net.online) throw new OfflineError();
    if (net.reject) throw net.reject;
    return value();
  };
  const inner: Repositories = {
    ...base,
    auth: { ...base.auth, current: () => call(() => me), signOut: async () => {} },
    spots: { ...base.spots, list: () => call(() => { net.listCalls++; return []; }).then(() => base.spots.list()), get: (id) => call(() => id).then((x) => base.spots.get(x)) },
    lists: { ...base.lists, get: () => call(() => ['gris-gris']) },
    discoveries: {
      listForUser: () => call(() => [...net.saved]),
      discover: (userId, spotId, at, when) =>
        call(() => {
          net.sent.push([spotId, at, when]);
          const d = { userId, spotId, discoveredAt: when ?? new Date().toISOString() };
          net.saved.push(d);
          return d;
        }),
    },
  };
  return { inner, net };
}

/** What happens when the app is closed and opened again: memory is gone, storage is not. */
const reopen = (inner: Repositories) => withOffline(inner, { patienceMs: 20 });

beforeEach(async () => {
  await AsyncStorage.clear();
  useSyncStore.setState({ offline: false, pending: 0, rejected: null, version: 0 });
});

test('opening the app without signal keeps you logged in, with your places', async () => {
  const { inner, net } = backend();
  const first = reopen(inner);
  await first.auth.current();
  expect((await first.spots.list()).length).toBeGreaterThan(10);
  expect(await first.lists.get('u1', 'saved')).toEqual(['gris-gris']);

  net.online = false;
  const again = reopen(inner);
  expect(await again.auth.current()).toEqual(me);
  expect((await again.spots.list()).length).toBeGreaterThan(10);
  expect((await again.spots.get('gris-gris'))?.name).toBe('Gris Gris');
  expect(await again.lists.get('u1', 'saved')).toEqual(['gris-gris']);
  expect(useSyncStore.getState().offline).toBe(true);
});

test('log in at home, close the app, open it for the first time in the gorges: still logged in', async () => {
  const { inner, net } = backend();
  inner.auth.signIn = async () => me;
  await reopen(inner).auth.signIn({ email: 'me@x.com', password: 'password1' });
  net.online = false;
  expect(await reopen(inner).auth.current()).toEqual(me);
});

test('one bar of signal: sending that hangs never blocks the next unlock', async () => {
  const { inner, net } = backend();
  net.online = false;
  const r = withOffline(inner, { patienceMs: 20, unlockPatienceMs: 40 });
  await r.discoveries.discover('u1', 'gris-gris', HERE);
  net.online = true;
  net.slow = true;
  const sending = r.sync('u1');
  await r.discoveries.discover('u1', 'le-pouce', HERE);
  expect(useSyncStore.getState().pending).toBe(2);
  await sending;
  expect(useSyncStore.getState()).toMatchObject({ pending: 2, offline: true });
});

test('deleting the account leaves no trace of where you were, and keeps the unlocks of others', async () => {
  const { inner, net } = backend();
  inner.auth.deleteAccount = async () => {};
  const r = reopen(inner);
  await r.auth.current();
  net.online = false;
  await r.discoveries.discover('u1', 'gris-gris', HERE);
  await r.discoveries.discover('u2', 'le-pouce', HERE);
  await r.auth.deleteAccount!('me@x.com', 'password1');
  const stored = JSON.stringify(await AsyncStorage.multiGet(await AsyncStorage.getAllKeys()));
  expect(stored).not.toContain('u1');
  expect(stored).toContain('u2');
});

test('without signal and nothing saved, the error comes through', async () => {
  const { inner, net } = backend();
  net.online = false;
  await expect(reopen(inner).spots.list()).rejects.toBeInstanceOf(OfflineError);
});

test('a very weak signal does not keep you waiting for places you already have', async () => {
  const { inner, net } = backend();
  await reopen(inner).spots.list();
  net.slow = true;
  expect((await reopen(inner).spots.list()).length).toBeGreaterThan(10);
});

test('screens share one download of the places', async () => {
  const { inner, net } = backend();
  const r = reopen(inner);
  await Promise.all([r.spots.list(), r.spots.list()]);
  await r.spots.list();
  expect(net.listCalls).toBe(1);
  // Adding a place makes every screen load them again.
  await r.submissions.submitSpot('u1', {
    name: 'New', category: 'beach', difficulty: 'easy', description: '', region: 'Moka', coordinate: HERE, photoUris: ['a.jpg'],
  });
  await r.spots.list();
  expect(net.listCalls).toBe(2);
});

test('unlocking without signal counts at once and is sent later, with the time you were there', async () => {
  const { inner, net } = backend();
  net.online = false;
  const r = reopen(inner);
  const d = await r.discoveries.discover('u1', 'gris-gris', HERE);
  expect(d.spotId).toBe('gris-gris');
  expect(useSyncStore.getState().pending).toBe(1);
  // Still there after closing the app, and still offline.
  const again = reopen(inner);
  expect((await again.discoveries.listForUser('u1')).map((x) => x.spotId)).toEqual(['gris-gris']);

  net.online = true;
  await again.sync('u1');
  expect(net.sent).toEqual([['gris-gris', HERE, d.discoveredAt]]);
  expect(useSyncStore.getState()).toMatchObject({ pending: 0, offline: false });
  await again.sync('u1');
  expect(net.sent).toHaveLength(1);
});

test('unlocking twice without signal keeps the first visit', async () => {
  const { inner, net } = backend();
  net.online = false;
  const r = reopen(inner);
  const a = await r.discoveries.discover('u1', 'gris-gris', HERE);
  const b = await r.discoveries.discover('u1', 'gris-gris', HERE);
  expect(b).toEqual(a);
  expect(useSyncStore.getState().pending).toBe(1);
});

test('a refusal from the database is never saved for later', async () => {
  const { inner, net } = backend();
  net.reject = new Error('You need to be within 200 m of the spot to unlock it.');
  await expect(reopen(inner).discoveries.discover('u1', 'gris-gris', HERE)).rejects.toThrow(/200 m/);
  expect(useSyncStore.getState().pending).toBe(0);
});

test('an unlock the database refuses later is taken back and explained', async () => {
  const { inner, net } = backend();
  net.online = false;
  const r = reopen(inner);
  await r.discoveries.discover('u1', 'gris-gris', HERE);
  net.online = true;
  net.reject = new RefusedError('Too fast.');
  const before = useSyncStore.getState().version;
  await r.sync('u1');
  expect(useSyncStore.getState()).toMatchObject({ pending: 0, rejected: { spotIds: ['gris-gris'], message: 'Too fast.' } });
  expect(useSyncStore.getState().version).toBeGreaterThan(before);
});

test('a server problem never loses a discovery', async () => {
  const { inner, net } = backend();
  net.online = false;
  const r = reopen(inner);
  await r.discoveries.discover('u1', 'gris-gris', HERE);
  net.online = true;
  net.reject = new Error('Something went wrong.');
  await r.sync('u1');
  expect(useSyncStore.getState()).toMatchObject({ pending: 1, rejected: null });
  net.reject = null;
  await r.sync('u1');
  expect(net.saved.map((d) => d.spotId)).toEqual(['gris-gris']);
});

test('one account never sees or sends what another left on the phone', async () => {
  const { inner, net } = backend();
  await reopen(inner).lists.get('u1', 'saved');
  net.online = false;
  const r = reopen(inner);
  await r.discoveries.discover('u1', 'gris-gris', HERE);
  await expect(r.lists.get('u2', 'saved')).rejects.toBeInstanceOf(OfflineError);
  net.online = true;
  await r.sync('u2');
  expect(net.sent).toHaveLength(0);
  expect(await r.discoveries.listForUser('u2')).toEqual([]);
});

test('logging out removes everything saved on the phone, but not unlocks that still have to be sent', async () => {
  const { inner, net } = backend();
  const r = reopen(inner);
  await r.auth.current();
  net.online = false;
  await r.discoveries.discover('u1', 'gris-gris', HERE);
  await r.auth.signOut();
  await expect(reopen(inner).auth.current()).rejects.toBeInstanceOf(OfflineError);
  net.online = true;
  await reopen(inner).sync('u1');
  expect(net.sent).toHaveLength(1);
});
