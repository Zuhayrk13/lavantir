import AsyncStorage from '@react-native-async-storage/async-storage';

import { createMockRepositories } from '@/data/mock/mockRepositories';
import type { NewSpotInput } from '@/data/repositories';
import type { User } from '@/data/types';

beforeEach(async () => {
  await AsyncStorage.clear();
});

const repos = () => createMockRepositories();
async function signUp(email: string): Promise<User> {
  return repos().auth.signUp({ displayName: email.split('@')[0], email, password: 'password123' });
}
const asUser = async (email: string) => repos().auth.signIn({ email, password: 'password123' });

const newSpot: NewSpotInput = {
  name: 'Secret Pool',
  category: 'waterfall',
  difficulty: 'moderate',
  description: 'A hidden pool.',
  region: 'Moka',
  coordinate: [57.45, -20.35],
  photoUris: ['file:///a.jpg'],
};

describe('submitting spots', () => {
  it('shows a submitted spot as pending to its author only, without discovering it', async () => {
    const alice = await signUp('alice@x.com');
    const spot = await repos().submissions.submitSpot(alice.id, newSpot);
    expect(spot.status).toBe('pending');
    expect((await repos().spots.list()).some((s) => s.id === spot.id)).toBe(true);
    expect(await repos().discoveries.listForUser(alice.id)).toEqual([]);

    await signUp('bob@x.com');
    expect((await repos().spots.list()).some((s) => s.id === spot.id)).toBe(false);
  });

  it('needs 1 to 3 photos', async () => {
    const alice = await signUp('alice@x.com');
    await expect(repos().submissions.submitSpot(alice.id, { ...newSpot, photoUris: [] })).rejects.toThrow();
    await expect(repos().submissions.submitSpot(alice.id, { ...newSpot, photoUris: ['a', 'b', 'c', 'd'] })).rejects.toThrow();
  });

  it('becomes public once approved, and shows the reason when rejected', async () => {
    const alice = await signUp('alice@x.com');
    const a = await repos().submissions.submitSpot(alice.id, newSpot);
    const b = await repos().submissions.submitSpot(alice.id, { ...newSpot, name: 'Duplicate' });
    await signUp('admin@x.com');
    expect((await repos().admin.pendingSpots()).map((s) => s.id).sort()).toEqual([a.id, b.id].sort());
    await expect(repos().admin.reviewSpot(b.id, false)).rejects.toThrow();
    await repos().admin.reviewSpot(a.id, true);
    await repos().admin.reviewSpot(b.id, false, 'Already on the map');
    expect(await repos().admin.pendingSpots()).toEqual([]);

    await asUser('alice@x.com');
    const mine = await repos().submissions.mine(alice.id);
    expect(mine.find((s) => s.id === b.id)).toMatchObject({ status: 'rejected', rejectionReason: 'Already on the map' });
    expect(await repos().discoveries.listForUser(alice.id)).toEqual([]);

    await signUp('bob@x.com');
    const visible = (await repos().spots.list()).map((s) => s.id);
    expect(visible).toContain(a.id);
    expect(visible).not.toContain(b.id);
  });
});

describe('restaurants', () => {
  it('rejects a restaurant far from its spot', async () => {
    const alice = await signUp('alice@x.com');
    await expect(
      repos().submissions.suggestRestaurant(alice.id, {
        spotId: 'gris-gris', name: 'Far Cafe', cuisine: 'Café', priceLevel: 1, note: '', coordinate: [57.7, -20.1],
      }),
    ).rejects.toThrow(/5 km/);
  });

  it('waits for approval before others see it', async () => {
    const alice = await signUp('alice@x.com');
    const r = await repos().submissions.suggestRestaurant(alice.id, {
      spotId: 'gris-gris', name: 'Ti Boutik', cuisine: 'Creole', priceLevel: 1, note: 'Great curry', coordinate: [57.53, -20.52],
    });
    expect(r.status).toBe('pending');
    await signUp('bob@x.com');
    expect((await repos().restaurants.listForSpot('gris-gris')).some((x) => x.id === r.id)).toBe(false);
    await repos().admin.reviewRestaurant(r.id, true);
    expect((await repos().restaurants.listForSpot('gris-gris')).some((x) => x.id === r.id)).toBe(true);
  });
});

describe('feed', () => {
  it('needs 1 to 4 photos', async () => {
    const me = await signUp('alice@x.com');
    await expect(repos().feed.create({ author: me, spotId: 'gris-gris', caption: '', imageUris: [] })).rejects.toThrow();
    await expect(
      repos().feed.create({ author: me, spotId: 'gris-gris', caption: '', imageUris: ['1', '2', '3', '4', '5'] }),
    ).rejects.toThrow();
  });

  it('following tab only shows people you follow', async () => {
    const alice = await signUp('alice@x.com');
    const post = await repos().feed.create({ author: alice, spotId: 'gris-gris', caption: 'Hi', imageUris: ['1'] });
    const bob = await signUp('bob@x.com');
    expect((await repos().feed.list({ scope: 'following' })).map((p) => p.id)).not.toContain(post.id);
    await repos().lists.toggle(bob.id, 'following', alice.id);
    expect((await repos().feed.list({ scope: 'following' })).map((p) => p.id)).toEqual([post.id]);
  });

  it('blocking hides their posts', async () => {
    const alice = await signUp('alice@x.com');
    const post = await repos().feed.create({ author: alice, spotId: 'gris-gris', caption: 'Hi', imageUris: ['1'] });
    const bob = await signUp('bob@x.com');
    await repos().moderation.block(bob.id, alice.id);
    expect((await repos().feed.list()).map((p) => p.id)).not.toContain(post.id);
    expect(await repos().moderation.blocked(bob.id)).toEqual([alice.id]);
    await repos().moderation.unblock(bob.id, alice.id);
    expect((await repos().feed.list()).map((p) => p.id)).toContain(post.id);
  });

  it('a reported post goes to the admin, who can remove it', async () => {
    const alice = await signUp('alice@x.com');
    const post = await repos().feed.create({ author: alice, spotId: 'gris-gris', caption: 'Hi', imageUris: ['1'] });
    await signUp('bob@x.com');
    await repos().moderation.report(post.id, 'spam');
    await signUp('admin@x.com');
    const [report] = await repos().admin.reports();
    expect(report).toMatchObject({ postId: post.id, reason: 'spam', reportCount: 1 });
    await repos().admin.resolveReport(report.id, true);
    expect(await repos().admin.reports()).toEqual([]);
    expect((await repos().feed.list()).map((p) => p.id)).not.toContain(post.id);
  });

  it('authors can delete their own posts', async () => {
    const alice = await signUp('alice@x.com');
    const post = await repos().feed.create({ author: alice, spotId: 'gris-gris', caption: 'Hi', imageUris: ['1'] });
    await repos().feed.remove(post.id);
    expect((await repos().feed.list()).map((p) => p.id)).not.toContain(post.id);
  });
});
