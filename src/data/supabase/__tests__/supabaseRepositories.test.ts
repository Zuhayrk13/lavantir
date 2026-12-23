import type { SupabaseClient } from '@supabase/supabase-js';

import { AuthError, OfflineError, RefusedError } from '@/data/repositories';
import { createSupabaseRepositories } from '@/data/supabase/supabaseRepositories';

jest.mock('@/data/supabase/client', () => ({ getSupabase: () => null }));
jest.mock('expo-linking', () => ({ createURL: (path: string) => `laventir://${path}` }));
jest.mock('@/lib/upload', () => ({
  compressPhoto: async (uri: string) => `${uri}.small`,
  readBytes: async () => new ArrayBuffer(4),
  photoPath: (userId: string, i: number) => `${userId}/photo-${i}.jpg`,
}));

const config = { url: 'https://abc.supabase.co', anonKey: 'anon' };
const me = { id: 'u1', displayName: 'Me', email: 'me@x.com', avatarColor: '#000' };

function fakeClient(overrides: { rpc?: jest.Mock; signUp?: jest.Mock } = {}) {
  const upload = jest.fn(async () => ({ data: {}, error: null }));
  const remove = jest.fn(async () => ({ data: {}, error: null }));
  const client = {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: 'u1', email: 'me@x.com' } } } }),
      signUp: overrides.signUp ?? jest.fn(),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
    storage: { from: () => ({ upload, remove }) },
    rpc: overrides.rpc ?? jest.fn(async () => ({ data: null, error: null })),
  };
  return { client: client as unknown as SupabaseClient, upload, remove };
}

test('sign-up that needs email confirmation reports confirm-email', async () => {
  const signUp = jest.fn(async () => ({ data: { user: { id: 'u1' }, session: null }, error: null }));
  const repos = createSupabaseRepositories(config, fakeClient({ signUp }).client);
  const attempt = repos.auth.signUp({ displayName: 'Me', email: 'me@x.com', password: 'password123' });
  await expect(attempt).rejects.toBeInstanceOf(AuthError);
  await expect(attempt).rejects.toMatchObject({ code: 'confirm-email' });
  expect(signUp).toHaveBeenCalledWith(expect.objectContaining({
      options: { data: { display_name: 'Me' }, emailRedirectTo: 'laventir://auth-callback' },
    }));
});

test('unlocking needs a location and sends it to the database check', async () => {
  const rpc = jest.fn(async () => ({ data: { user_id: 'u1', spot_id: 's1', discovered_at: 'now' }, error: null }));
  const repos = createSupabaseRepositories(config, fakeClient({ rpc }).client);
  await expect(repos.discoveries.discover('u1', 's1')).rejects.toThrow(/location/);
  await repos.discoveries.discover('u1', 's1', [57.4, -20.4]);
  expect(rpc).toHaveBeenCalledWith('discover_spot', { p_spot_id: 's1', p_lng: 57.4, p_lat: -20.4 });
});

test('a too-far unlock comes back as a clear message', async () => {
  const rpc = jest.fn(async () => ({ data: null, error: { message: 'too_far' } }));
  const repos = createSupabaseRepositories(config, fakeClient({ rpc }).client);
  await expect(repos.discoveries.discover('u1', 's1', [57.5, -20.4])).rejects.toThrow(/within 200 m/);
});

test('if the post cannot be created, its uploaded photos are deleted', async () => {
  const rpc = jest.fn(async () => ({ data: null, error: { message: 'discover_first' } }));
  const { client, upload, remove } = fakeClient({ rpc });
  const repos = createSupabaseRepositories(config, client);
  await expect(
    repos.feed.create({ author: me, spotId: 's1', caption: 'Hi', imageUris: ['file:///1.jpg', 'file:///2.jpg'] }),
  ).rejects.toThrow(/discovered/);
  expect(upload).toHaveBeenCalledTimes(2);
  expect(remove).toHaveBeenCalledWith(['u1/photo-0.jpg', 'u1/photo-1.jpg']);
});

/** A query builder stand-in: every filter returns itself; awaiting it gives `result(calls)`. */
function query(result: (calls: string[][]) => unknown) {
  const calls: string[][] = [];
  const q: Record<string, unknown> = {};
  for (const m of ['select', 'or', 'eq', 'order', 'limit', 'range', 'delete', 'in']) {
    q[m] = (...args: unknown[]) => {
      calls.push([m, ...args.map(String)]);
      return q;
    };
  }
  q.then = (resolve: (v: unknown) => void) => resolve(result(calls));
  return q;
}

test('the map loads every spot, past the 1000-row page limit', async () => {
  const total = 2300;
  const row = (i: number) => ({
    id: `s${i}`, name: `S${i}`, region: '', category: 'beach', difficulty: 'easy', description: '',
    lng: 57.5, lat: -20.2, status: 'approved', rejection_reason: null, verified: true, created_by: null,
  });
  const { client } = fakeClient();
  (client as unknown as { from: unknown }).from = () =>
    query((calls) => {
      const range = calls.find((c) => c[0] === 'range');
      const from = Number(range?.[1] ?? 0);
      const to = Math.min(Number(range?.[2] ?? 999), from + 999, total - 1);
      return { data: Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => row(from + i)), error: null };
    });
  const spots = await createSupabaseRepositories(config, client).spots.list();
  expect(spots).toHaveLength(total);
  expect(new Set(spots.map((s) => s.id)).size).toBe(total);
});

test('deleting your post also deletes its photos', async () => {
  const { client, remove } = fakeClient();
  (client as unknown as { from: unknown }).from = (table: string) =>
    query(() => (table === 'post_photos' ? { data: [{ path: 'u1/a.jpg' }, { path: 'u1/b.jpg' }], error: null } : { data: null, error: null }));
  await createSupabaseRepositories(config, client).feed.remove('p1');
  expect(remove).toHaveBeenCalledWith(['u1/a.jpg', 'u1/b.jpg']);
});

test('removing a reported post deletes its photos', async () => {
  const rpc = jest.fn(async () => ({ data: ['u2/bad.jpg'], error: null }));
  const { client, remove } = fakeClient({ rpc });
  await createSupabaseRepositories(config, client).admin.resolveReport('r1', true);
  expect(rpc).toHaveBeenCalledWith('resolve_report', { p_report_id: 'r1', p_remove_post: true });
  expect(remove).toHaveBeenCalledWith(['u2/bad.jpg']);
});

/** A client whose login calls are recorded, with my profile available. */
function authClient(auth: Record<string, unknown>, rpc = jest.fn(async (name: string) => ({ data: name === 'is_admin' ? false : null, error: null }))) {
  const { client } = fakeClient({ rpc: rpc as unknown as jest.Mock });
  Object.assign((client as unknown as { auth: object }).auth, auth);
  (client as unknown as { from: unknown }).from = () => {
    const q = query(() => ({ data: null, error: null }));
    q.maybeSingle = async () => ({ data: { id: 'u1', display_name: 'Me', bio: null, avatar_path: null, avatar_color: '#000000' }, error: null });
    return q;
  };
  return { client, rpc };
}

test('an emailed link only works with its one-time code, never with a login inside the link', async () => {
  const exchangeCodeForSession = jest.fn(async () => ({ data: { user: { id: 'u1', email: 'me@x.com' }, redirectType: 'recovery' }, error: null }));
  const setSession = jest.fn();
  const { auth } = createSupabaseRepositories(config, authClient({ exchangeCodeForSession, setSession }).client);
  await expect(auth.completeFromLink!('laventir://auth-callback#access_token=evil&refresh_token=evil')).rejects.toThrow(/incomplete/);
  expect(setSession).not.toHaveBeenCalled();
  await expect(auth.completeFromLink!('laventir://auth-callback?error_description=Call+this+number')).rejects.toThrow(/expired/);
  await expect(auth.completeFromLink!('laventir://auth-callback?code=abc')).resolves.toMatchObject({ recovery: true, user: { email: 'me@x.com' } });
});

test('logging out without internet still removes the login from the phone', async () => {
  const signOut = jest.fn(async (o?: { scope: string }) => ({ error: o ? null : { message: 'Network request failed' } }));
  await createSupabaseRepositories(config, authClient({ signOut }).client).auth.signOut();
  expect(signOut).toHaveBeenLastCalledWith({ scope: 'local' });
});

test('deleting the account checks the password first, then removes photos, then the account', async () => {
  const signOut = jest.fn(async () => ({ error: null }));
  const wrong = authClient({ signInWithPassword: async () => ({ data: {}, error: { message: 'Invalid login credentials' } }), signOut });
  await expect(createSupabaseRepositories(config, wrong.client).auth.deleteAccount!('me@x.com', 'no')).rejects.toMatchObject({ code: 'invalid-credentials' });
  expect(wrong.rpc).not.toHaveBeenCalled();

  const right = authClient({ signInWithPassword: async () => ({ data: { user: { id: 'u1' } }, error: null }), signOut });
  const files: Record<string, string[]> = { avatars: ['a.jpg'], 'spot-photos': [], 'post-photos': ['b.jpg', 'c.jpg'] };
  (right.client as unknown as { storage: unknown }).storage = {
    from: (bucket: string) => ({
      list: async () => ({ data: files[bucket].map((name) => ({ name })), error: null }),
      remove: async (paths: string[]) => {
        expect(paths.every((p) => p.startsWith('u1/'))).toBe(true);
        expect(right.rpc).not.toHaveBeenCalled();
        files[bucket] = [];
        return { data: paths, error: null };
      },
    }),
  };
  await createSupabaseRepositories(config, right.client).auth.deleteAccount!('me@x.com', 'yes');
  expect(files).toEqual({ avatars: [], 'spot-photos': [], 'post-photos': [] });
  expect(right.rpc).toHaveBeenCalledWith('delete_my_account');
  expect(signOut).toHaveBeenLastCalledWith({ scope: 'local' });
});

test('an old login that cannot be renewed without signal is offline, not logged out', async () => {
  const { client } = fakeClient();
  client.auth.getSession = (async () => ({
    data: { session: null }, error: { name: 'AuthRetryableFetchError', message: 'Network request failed', status: 0 },
  })) as never;
  await expect(createSupabaseRepositories(config, client).auth.current()).rejects.toBeInstanceOf(OfflineError);
});

test('an unlock sent later carries the time you were there', async () => {
  const rpc = jest.fn(async () => ({ data: { user_id: 'u1', spot_id: 's1', discovered_at: 'then' }, error: null }));
  await createSupabaseRepositories(config, fakeClient({ rpc }).client).discoveries.discover('u1', 's1', [57.4, -20.4], 'then');
  expect(rpc).toHaveBeenCalledWith('discover_spot', { p_spot_id: 's1', p_lng: 57.4, p_lat: -20.4, p_at: 'then' });
});

test('a database without the offline update never makes the app drop an unlock', async () => {
  const rpc = jest.fn()
    .mockResolvedValueOnce({ data: null, error: { code: 'PGRST202', message: 'Could not find the function' } })
    .mockResolvedValueOnce({ data: null, error: { message: 'too_fast' } });
  const attempt = createSupabaseRepositories(config, fakeClient({ rpc }).client).discoveries.discover('u1', 's1', [57.4, -20.4], 'then');
  await expect(attempt).rejects.not.toBeInstanceOf(RefusedError);
});

test('no signal and a clear refusal are told apart', async () => {
  const rpc = jest.fn()
    .mockResolvedValueOnce({ data: null, error: { message: 'TypeError: Network request failed' } })
    .mockResolvedValueOnce({ data: null, error: { message: 'too_far' } });
  const { discoveries } = createSupabaseRepositories(config, fakeClient({ rpc }).client);
  await expect(discoveries.discover('u1', 's1', [57.4, -20.4])).rejects.toBeInstanceOf(OfflineError);
  await expect(discoveries.discover('u1', 's1', [57.4, -20.4])).rejects.toBeInstanceOf(RefusedError);
});

describe('sponsored posts', () => {
  const input = {
    businessName: 'Tantine', body: 'Mine frit', action: 'whatsapp' as const, target: '+23051234567',
    startsOn: '2026-12-23', endsOn: '2027-01-21',
  };
  /** A table whose every call ends in `result`. */
  function setup(result: { data: unknown; error: { message: string } | null }) {
    const { client, upload, remove } = fakeClient();
    const calls: [string, unknown][] = [];
    const query: Record<string, unknown> = { then: (ok: (r: unknown) => unknown) => Promise.resolve(result).then(ok) };
    for (const m of ['select', 'insert', 'update', 'delete', 'eq', 'lte', 'gte', 'order', 'single']) {
      query[m] = (arg: unknown) => (calls.push([m, arg]), query);
    }
    (client as unknown as { from: unknown }).from = () => query;
    return { ads: createSupabaseRepositories(config, client).sponsored, calls, upload, remove };
  }

  test('a new ad uploads its photo first', async () => {
    const { ads, calls, upload } = setup({ data: null, error: null });
    await ads.save('u1', { ...input, photoUri: 'file://a.jpg' });
    expect(upload).toHaveBeenCalledTimes(1);
    expect(calls).toContainEqual(['insert', expect.objectContaining({ business_name: 'Tantine', photo_path: 'u1/photo-0.jpg', spot_id: null })]);
    await expect(ads.save('u1', input)).rejects.toThrow('Add a photo.');
  });

  test('a refused ad leaves no photo behind', async () => {
    const { ads, remove } = setup({ data: null, error: { message: 'new row violates row-level security policy' } });
    await expect(ads.save('u1', { ...input, photoUri: 'file://a.jpg' })).rejects.toThrow();
    expect(remove).toHaveBeenCalledWith(['u1/photo-0.jpg']);
  });

  test('a new photo replaces the old one; without one the old photo stays', async () => {
    const { ads, calls, remove } = setup({ data: { photo_path: 'u1/old.jpg' }, error: null });
    await ads.save('u1', input, 'ad1');
    expect(remove).not.toHaveBeenCalled();
    expect(calls.find(([m]) => m === 'update')?.[1]).not.toHaveProperty('photo_path');
    await ads.save('u1', { ...input, photoUri: 'file://b.jpg' }, 'ad1');
    expect(remove).toHaveBeenCalledWith(['u1/old.jpg']);
  });

  test('before the database update, the admin page says what to do', async () => {
    const { ads } = setup({ data: null, error: { message: "Could not find the table 'public.sponsored_posts' in the schema cache" } });
    await expect(ads.all()).rejects.toThrow(/latest update/);
  });
});
