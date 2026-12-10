import type { ChallengeRepository } from '@/data/repositories';
import type { Challenge, ChallengeStanding, User } from '@/data/types';

import { readJson, writeJson } from './storage';

type Stored = Omit<Challenge, 'creatorName' | 'myStatus' | 'joinedCount' | 'visitedIds'> & {
  members: { userId: string; status: 'invited' | 'joined' }[];
  visits: { userId: string; spotId: string; at: string }[];
};

const KEY = 'challenges';
const MAX_MEMBERS = 20;
const HOUR = 3_600_000;

/** Demo-mode challenges, kept on this device. The real rules are enforced by Supabase (challenges migration). */
export function createMockChallenges(deps: {
  findUser(id: string): Promise<User | null>;
  friendIds(userId: string): Promise<string[]>;
  spotIds(): Promise<string[]>;
}): { repository: ChallengeRepository; recordVisit(userId: string, spotId: string): Promise<void> } {
  const all = async () => {
    const stored = await readJson<Stored[]>(KEY, []);
    return Array.isArray(stored) ? stored : [];
  };
  const save = (list: Stored[]) => writeJson(KEY, list);
  const change = async (id: string, fn: (c: Stored) => Stored) => save((await all()).map((c) => (c.id === id ? fn(c) : c)));
  const find = async (id: string) => {
    const c = (await all()).find((x) => x.id === id);
    if (!c) throw new Error('This challenge does not exist any more.');
    return c;
  };
  const addMember = (c: Stored, userId: string, status: 'invited' | 'joined'): Stored => {
    const existing = c.members.find((m) => m.userId === userId);
    if (existing) {
      return status === 'joined' ? { ...c, members: c.members.map((m) => (m === existing ? { ...m, status } : m)) } : c;
    }
    if (c.members.length >= MAX_MEMBERS) throw new Error('This challenge is full (20 people).');
    return { ...c, members: [...c.members, { userId, status }] };
  };
  const mustBeOpen = (c: Stored) => {
    if (Date.parse(c.endsAt) <= Date.now()) throw new Error('This challenge has already finished.');
  };

  const repository: ChallengeRepository = {
    async friends(userId) {
      const users = await Promise.all((await deps.friendIds(userId)).map(deps.findUser));
      return users.filter((u): u is User => !!u);
    },
    async mine(userId) {
      const mine = (await all()).filter((c) => c.members.some((m) => m.userId === userId));
      const out = await Promise.all(
        mine.map(async ({ members, visits, ...c }): Promise<Challenge> => ({
          ...c,
          creatorName: (await deps.findUser(c.creatorId))?.displayName ?? 'Someone',
          myStatus: members.find((m) => m.userId === userId)!.status,
          joinedCount: members.filter((m) => m.status === 'joined').length,
          visitedIds: visits.filter((v) => v.userId === userId).map((v) => v.spotId),
        })),
      );
      return out
        .filter((c) => c.myStatus === 'joined' || Date.parse(c.endsAt) > Date.now())
        .sort((a, b) => b.endsAt.localeCompare(a.endsAt));
    },
    async standings(userId, id) {
      const c = await find(id);
      if (!c.members.some((m) => m.userId === userId)) throw new Error('This challenge does not exist any more.');
      const rows = await Promise.all(
        c.members.map(async (m) => {
          const times = c.visits.filter((v) => v.userId === m.userId).map((v) => v.at).sort();
          return {
            user: (await deps.findUser(m.userId))!,
            status: m.status,
            visited: times.length,
            finishedAt: c.goal === 'race' && c.target ? times[c.target - 1] : undefined,
            last: times[times.length - 1],
          };
        }),
      );
      const late = '9999';
      const order = (a: (typeof rows)[number], b: (typeof rows)[number]) =>
        Number(b.status === 'joined') - Number(a.status === 'joined') ||
        (a.finishedAt ?? late).localeCompare(b.finishedAt ?? late) ||
        b.visited - a.visited ||
        (a.last ?? late).localeCompare(b.last ?? late);
      rows.sort(order);
      const out: ChallengeStanding[] = [];
      rows.forEach(({ last: _last, ...row }, i) => {
        const tied = i > 0 && order(rows[i - 1], rows[i]) === 0;
        out.push({ ...row, rank: tied ? out[i - 1].rank : i + 1 });
      });
      return out;
    },
    async create(userId, input) {
      const name = input.name.trim();
      if (name.length < 3 || name.length > 60) throw new Error('Give the challenge a name of 3 to 60 characters.');
      const known = await deps.spotIds();
      const spotIds = input.spotIds ? input.spotIds.filter((id) => known.includes(id)) : null;
      const allowed = (spotIds ?? known).length;
      if (!allowed) throw new Error('Choose at least one place.');
      if (input.goal === 'race' && (!input.target || input.target > allowed)) {
        throw new Error('The target is higher than the number of places allowed.');
      }
      const starts = Math.max(Date.now(), input.startsAt ? Date.parse(input.startsAt) : 0);
      const id = `challenge-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      let c: Stored = {
        id,
        name,
        goal: input.goal,
        target: input.goal === 'race' ? input.target : undefined,
        code: Math.random().toString(36).slice(2, 10).toUpperCase().padEnd(8, '0'),
        startsAt: new Date(starts).toISOString(),
        endsAt: new Date(starts + input.hours * HOUR).toISOString(),
        creatorId: userId,
        spotIds,
        members: [{ userId, status: 'joined' }],
        visits: [],
      };
      for (const friend of input.inviteIds) c = addMember(c, friend, 'invited');
      await save([...(await all()), c]);
      return id;
    },
    async invite(id, userIds) {
      mustBeOpen(await find(id));
      await change(id, (c) => userIds.reduce((acc, u) => addMember(acc, u, 'invited'), c));
    },
    async join(userId, code) {
      const c = (await all()).find((x) => x.code === code.trim().toUpperCase());
      if (!c) throw new Error('No challenge has this code. Check it and try again.');
      mustBeOpen(c);
      await change(c.id, (x) => addMember(x, userId, 'joined'));
      return c.id;
    },
    async accept(userId, id) {
      const c = await find(id);
      mustBeOpen(c);
      await change(id, (x) => addMember(x, userId, 'joined'));
    },
    async leave(userId, id) {
      const c = await find(id);
      if (c.creatorId === userId) return save((await all()).filter((x) => x.id !== id));
      await repository.removeMember(id, userId);
    },
    async removeMember(id, userId) {
      await change(id, (c) => ({
        ...c,
        members: c.members.filter((m) => m.userId !== userId),
        visits: c.visits.filter((v) => v.userId !== userId),
      }));
    },
  };

  return {
    repository,
    async recordVisit(userId, spotId) {
      const now = new Date().toISOString();
      const list = await all();
      const next = list.map((c) => {
        const counts =
          c.members.some((m) => m.userId === userId && m.status === 'joined') &&
          c.startsAt <= now && now < c.endsAt &&
          (!c.spotIds || c.spotIds.includes(spotId)) &&
          !c.visits.some((v) => v.userId === userId && v.spotId === spotId);
        return counts ? { ...c, visits: [...c.visits, { userId, spotId, at: now }] } : c;
      });
      if (next.some((c, i) => c !== list[i])) await save(next);
    },
  };
}
