import { AuthError } from '@/data/repositories';
import {
  authErrorFrom,
  friendlyError,
  postFromFeedRow,
  publicUrl,
  spotFromRow,
  userFromProfile,
} from '@/data/supabase/mappers';

const BASE = 'https://abc.supabase.co';

test('publicUrl builds the storage URL for a path', () => {
  expect(publicUrl(BASE, 'post-photos', 'u1/a b.jpg')).toBe(`${BASE}/storage/v1/object/public/post-photos/u1/a%20b.jpg`);
  expect(publicUrl(BASE, 'avatars', null)).toBeUndefined();
});

test('a spot row becomes an app spot', () => {
  const spot = spotFromRow(BASE, {
    id: 's1', name: 'Secret Pool', region: 'Moka', category: 'waterfall', difficulty: 'moderate', description: 'Hidden.',
    entry_fee: 'paid', fee_note: 'Ticket.', lng: 57.45, lat: -20.35, status: 'pending', rejection_reason: null, verified: false, created_by: 'u1',
    spot_photos: [{ path: 'u1/2.jpg', position: 1 }, { path: 'u1/1.jpg', position: 0 }],
  });
  expect(spot).toMatchObject({
    id: 's1', coordinate: [57.45, -20.35], status: 'pending', verified: false, createdBy: 'u1',
    photoUrls: [`${BASE}/storage/v1/object/public/spot-photos/u1/1.jpg`, `${BASE}/storage/v1/object/public/spot-photos/u1/2.jpg`],
  });
  expect(spot.gradient).toHaveLength(2);
  expect(spot.rejectionReason).toBeUndefined();
});

test('a profile becomes a user', () => {
  expect(
    userFromProfile(BASE, { id: 'u1', display_name: 'Zuhayr', bio: null, avatar_path: 'u1/me.jpg', avatar_color: '#0FB5AE', is_admin: true }, 'z@x.com'),
  ).toEqual({
    id: 'u1', displayName: 'Zuhayr', email: 'z@x.com', avatarColor: '#0FB5AE', bio: undefined,
    avatarUrl: `${BASE}/storage/v1/object/public/avatars/u1/me.jpg`, isAdmin: true,
  });
});

test('feed rows count likes without my own (the screens add it back when liked)', () => {
  const post = postFromFeedRow(BASE, {
    id: 'p1', author_id: 'u1', author_name: 'A', author_avatar_path: null, author_avatar_color: '#000',
    spot_id: 's1', spot_name: 'S', caption: 'Hi', created_at: '2026-12-10T10:00:00Z',
    like_count: 5, liked_by_me: true, photo_paths: ['u1/1.jpg'],
  });
  expect(post.likes).toBe(4);
  expect(post.imageUris).toEqual([`${BASE}/storage/v1/object/public/post-photos/u1/1.jpg`]);
  expect(post.author).toMatchObject({ id: 'u1', displayName: 'A' });
});

test('Supabase auth errors become friendly codes', () => {
  expect(authErrorFrom({ message: 'Invalid login credentials' }).code).toBe('invalid-credentials');
  expect(authErrorFrom({ message: 'Email not confirmed' }).code).toBe('email-not-confirmed');
  expect(authErrorFrom({ message: 'User already registered' }).code).toBe('email-taken');
  expect(authErrorFrom({ message: 'Password should be at least 8 characters', code: 'weak_password' }).code).toBe('weak-password');
  expect(authErrorFrom({ message: 'x', status: 429 }).code).toBe('rate-limited');
  expect(authErrorFrom({ message: 'x' })).toBeInstanceOf(AuthError);
  expect(authErrorFrom({ message: 'Network request failed' }).code).toBe('network');
  expect(authErrorFrom({ message: 'x', name: 'AuthRetryableFetchError', status: 0 }).code).toBe('network');
});

test('database errors become messages people understand', () => {
  expect(friendlyError({ message: 'too_far' }).message).toMatch(/200 m/);
  expect(friendlyError({ message: 'discover_first' }).message).toMatch(/discover/i);
  expect(friendlyError({ message: 'restaurant must be within 5 km of the spot' }).message).toMatch(/5 km/);
  expect(friendlyError({ message: 'something odd' }).message).toBe('Something went wrong. Please try again.');
});
