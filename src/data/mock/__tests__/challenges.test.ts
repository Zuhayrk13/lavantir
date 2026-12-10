import AsyncStorage from '@react-native-async-storage/async-storage';

import { createMockRepositories } from '@/data/mock/mockRepositories';
import type { NewChallenge } from '@/data/repositories';

beforeEach(() => AsyncStorage.clear());

const signUp = (name: string) =>
  createMockRepositories().auth.signUp({ displayName: name, email: `${name}@x.com`, password: 'password123' });
const base: NewChallenge = { name: 'Beach week', goal: 'most', hours: 24, spotIds: ['gris-gris', 'le-pouce'], inviteIds: [] };

test('friends join with a code and the one with the most allowed places leads', async () => {
  const repos = createMockRepositories();
  const alice = await signUp('alice');
  const bob = await signUp('bob');
  await repos.discoveries.discover(bob.id, 'gris-gris'); // before the challenge
  const id = await repos.challenges.create(alice.id, base);
  const [{ code }] = await repos.challenges.mine(alice.id);
  expect(await repos.challenges.join(bob.id, code.toLowerCase())).toBe(id);

  await repos.discoveries.discover(alice.id, 'eureka-house'); // not allowed here
  await repos.discoveries.discover(bob.id, 'gris-gris'); // known already, but visited again
  await repos.discoveries.discover(bob.id, 'gris-gris');
  const standings = await repos.challenges.standings(alice.id, id);
  expect(standings.map((s) => [s.user.displayName, s.visited, s.rank])).toEqual([['bob', 1, 1], ['alice', 0, 2]]);
});

test('an impossible challenge is refused', async () => {
  const repos = createMockRepositories();
  const alice = await signUp('alice');
  await expect(repos.challenges.create(alice.id, { ...base, goal: 'race', target: 3 })).rejects.toThrow(/target/);
  await expect(repos.challenges.create(alice.id, { ...base, spotIds: [] })).rejects.toThrow(/at least one/);
});

test('when the creator leaves, the challenge is gone for everyone', async () => {
  const repos = createMockRepositories();
  const alice = await signUp('alice');
  const bob = await signUp('bob');
  const id = await repos.challenges.create(alice.id, { ...base, inviteIds: [bob.id] });
  expect((await repos.challenges.mine(bob.id))[0].myStatus).toBe('invited');
  await repos.challenges.accept(bob.id, id);
  await repos.challenges.leave(alice.id, id);
  expect(await repos.challenges.mine(bob.id)).toEqual([]);
});
