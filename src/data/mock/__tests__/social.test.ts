import AsyncStorage from '@react-native-async-storage/async-storage';

import { createMockRepositories } from '@/data/mock/mockRepositories';
import { SEED_FEED } from '@/data/mock/seed/feed';
import { SEED_USERS } from '@/data/mock/seed/users';

beforeEach(async () => {
  await AsyncStorage.clear();
});

const signUp = (repos = createMockRepositories(), email = 'me@example.com') =>
  repos.auth.signUp({ displayName: 'Explorer', email, password: 'password123' });

describe('posts', () => {
  it('puts a new post at the top of the feed and keeps it', async () => {
    const repos = createMockRepositories();
    const me = await signUp(repos);
    const post = await repos.feed.create({ author: me, spotId: 'le-morne-brabant', caption: '  Made it!  ', imageUris: ['file:///p.jpg'] });
    expect(post.caption).toBe('Made it!');
    expect(post.likes).toBe(0);

    const feed = await createMockRepositories().feed.list();
    expect(feed[0]).toEqual(post);
    expect(feed).toHaveLength(SEED_FEED.length + 1);
  });
});

describe('user lists', () => {
  it('toggles ids in and out, per user and per list', async () => {
    const repos = createMockRepositories();
    expect(await repos.lists.toggle('u1', 'saved', 'gris-gris')).toBe(true);
    expect(await repos.lists.toggle('u1', 'liked', 'post-1')).toBe(true);
    expect(await repos.lists.get('u1', 'saved')).toEqual(['gris-gris']);
    expect(await repos.lists.get('u2', 'saved')).toEqual([]);
    expect(await repos.lists.toggle('u1', 'saved', 'gris-gris')).toBe(false);
    expect(await repos.lists.get('u1', 'saved')).toEqual([]);
    expect(await repos.lists.get('u1', 'liked')).toEqual(['post-1']);
  });
});

describe('users', () => {
  it('finds sample users and local accounts', async () => {
    const repos = createMockRepositories();
    const me = await signUp(repos);
    expect(await repos.users.get(SEED_USERS[0].id)).toEqual(SEED_USERS[0]);
    expect(await repos.users.get(me.id)).toEqual(me);
    expect(await repos.users.get('nobody')).toBeNull();
  });

  it('counts a follow from a local account', async () => {
    const repos = createMockRepositories();
    const me = await signUp(repos);
    const target = SEED_USERS[2].id;
    const before = (await repos.users.stats(target)).followers;
    await repos.lists.toggle(me.id, 'following', target);
    expect((await repos.users.stats(target)).followers).toBe(before + 1);
    expect((await repos.users.stats(me.id)).following).toBe(1);
  });

  it("reports a local account's discoveries", async () => {
    const repos = createMockRepositories();
    const me = await signUp(repos);
    await repos.discoveries.discover(me.id, 'gris-gris');
    expect((await repos.users.stats(me.id)).discoveredSpotIds).toEqual(['gris-gris']);
  });

  it('updates the profile and keeps it after sign in', async () => {
    const repos = createMockRepositories();
    const me = await signUp(repos);
    const updated = await repos.auth.updateProfile(me.id, { displayName: ' New Name ', bio: 'Hiker' });
    expect(updated).toMatchObject({ displayName: 'New Name', bio: 'Hiker', email: me.email });
    await repos.auth.signOut();
    const again = await repos.auth.signIn({ email: me.email, password: 'password123' });
    expect(again.displayName).toBe('New Name');
  });
});
