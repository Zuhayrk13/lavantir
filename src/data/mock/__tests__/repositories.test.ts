import AsyncStorage from '@react-native-async-storage/async-storage';

import { createMockRepositories } from '@/data/mock/mockRepositories';
import { AuthError } from '@/data/repositories';

beforeEach(async () => {
  await AsyncStorage.clear();
});

const newUser = { displayName: 'Zuhayr', email: 'zuhayr@example.com', password: 'password123' };

describe('auth', () => {
  it('keeps the signed-up user as the current user', async () => {
    const repos = createMockRepositories();
    const user = await repos.auth.signUp(newUser);
    expect(await repos.auth.current()).toEqual(user);
  });

  it('rejects an email that is already taken, ignoring case', async () => {
    const repos = createMockRepositories();
    await repos.auth.signUp({ ...newUser, email: 'a@x.com' });
    await expect(repos.auth.signUp({ ...newUser, email: 'A@x.com' })).rejects.toMatchObject({
      code: 'email-taken',
    });
  });

  it('rejects a wrong password', async () => {
    const repos = createMockRepositories();
    await repos.auth.signUp(newUser);
    await repos.auth.signOut();
    const attempt = repos.auth.signIn({ email: newUser.email, password: 'wrong-password' });
    await expect(attempt).rejects.toBeInstanceOf(AuthError);
    await expect(attempt).rejects.toMatchObject({ code: 'invalid-credentials' });
  });

  it('signs back in with the right password and clears session on sign out', async () => {
    const repos = createMockRepositories();
    const user = await repos.auth.signUp(newUser);
    await repos.auth.signOut();
    expect(await repos.auth.current()).toBeNull();
    expect(await repos.auth.signIn({ email: 'ZUHAYR@example.com', password: newUser.password })).toEqual(user);
  });
});

describe('discoveries', () => {
  it('counts the same spot only once', async () => {
    const repos = createMockRepositories();
    await repos.discoveries.discover('u1', 'gris-gris');
    await repos.discoveries.discover('u1', 'gris-gris');
    expect(await repos.discoveries.listForUser('u1')).toHaveLength(1);
  });

  it('survives an app restart', async () => {
    await createMockRepositories().discoveries.discover('u1', 'le-pouce');
    const restarted = createMockRepositories();
    expect((await restarted.discoveries.listForUser('u1')).map((d) => d.spotId)).toEqual(['le-pouce']);
  });

  it('starts empty when stored data is corrupted', async () => {
    await AsyncStorage.setItem('laventir:discoveries', '{not json');
    expect(await createMockRepositories().discoveries.listForUser('u1')).toEqual([]);
  });
});

describe('leaderboard', () => {
  it('includes a new user and ranks by discovered count', async () => {
    const repos = createMockRepositories();
    const me = await repos.auth.signUp(newUser);
    await repos.discoveries.discover(me.id, 'gris-gris');
    const board = await repos.leaderboard.list();
    const mine = board.find((e) => e.user.id === me.id);
    expect(mine?.discoveredCount).toBe(1);
    for (let i = 1; i < board.length; i++) {
      expect(board[i - 1].discoveredCount).toBeGreaterThanOrEqual(board[i].discoveredCount);
      if (board[i - 1].discoveredCount === board[i].discoveredCount)
        expect(board[i].rank).toBe(board[i - 1].rank);
      else expect(board[i].rank).toBe(i + 1);
    }
    expect(board[0].rank).toBe(1);
  });
});

describe('spots and restaurants', () => {
  it('lists 15 spots and finds restaurants for a spot', async () => {
    const repos = createMockRepositories();
    expect(await repos.spots.list()).toHaveLength(15);
    expect(await repos.spots.get('nope')).toBeNull();
    expect((await repos.restaurants.listForSpot('gris-gris')).length).toBeGreaterThanOrEqual(2);
  });
});
