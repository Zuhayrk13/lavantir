import type { SupabaseClient } from '@supabase/supabase-js';

import { AuthError } from '@/data/repositories';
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
