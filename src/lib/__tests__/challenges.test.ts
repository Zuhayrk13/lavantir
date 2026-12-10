import type { Challenge } from '@/data/types';
import { allowedPlaces, challengesToScore, challengeTiming, formatDuration, tomorrowInMauritius } from '@/lib/challenges';

const now = Date.UTC(2026, 11, 10, 8);
const c: Challenge = {
  id: 'c', name: 'Week', goal: 'most', code: 'ABCD1234', creatorId: 'u', creatorName: 'U', myStatus: 'joined', joinedCount: 2,
  startsAt: new Date(now - 3_600_000).toISOString(), endsAt: new Date(now + 26 * 3_600_000).toISOString(),
  spotIds: ['a', 'b'], visitedIds: ['b'],
};

test('a place scores only if it is allowed, not visited yet, and the challenge is running', () => {
  const open = (x: Partial<Challenge>, id = 'a', at = now) => challengesToScore([{ ...c, ...x }], id, at).length === 1;
  expect(open({})).toBe(true);
  expect(open({}, 'b')).toBe(false);
  expect(open({}, 'z')).toBe(false);
  expect(open({ spotIds: null }, 'z')).toBe(true);
  expect(open({ myStatus: 'invited' })).toBe(false);
  expect(open({}, 'a', now - 7_200_000)).toBe(false);
  expect(open({}, 'a', now + 27 * 3_600_000)).toBe(false);
});

test('timing reads naturally', () => {
  expect(challengeTiming(c, now)).toBe('1 d 2 h left');
  expect(challengeTiming(c, now - 2 * 3_600_000)).toBe('Starts in 1 h');
  expect(challengeTiming(c, now + 30 * 3_600_000)).toBe('Finished');
  expect(formatDuration(90 * 60_000)).toBe('1 h 30 min');
});

test('tomorrow starts at midnight in Mauritius', () => {
  expect(tomorrowInMauritius(Date.UTC(2026, 11, 10, 8))).toBe('2026-12-10T20:00:00.000Z');
  expect(tomorrowInMauritius(Date.UTC(2026, 11, 10, 21))).toBe('2026-12-11T20:00:00.000Z');
});

test('the creator can limit which places count', () => {
  const spots = [
    { id: 'a', category: 'beach', region: 'Savanne', entryFee: 'free' },
    { id: 'b', category: 'beach', region: 'Moka', entryFee: 'paid' },
    { id: 'c', category: 'hike', region: 'Moka', entryFee: 'free' },
  ];
  const rule = { mode: 'filter' as const, freeOnly: false, categories: new Set<string>(), districts: new Set<string>(), picked: new Set(['b']) };
  expect(allowedPlaces(spots, { ...rule, mode: 'all' })).toBeNull();
  expect(allowedPlaces(spots, rule)).toBeNull(); // nothing chosen means no limit
  expect(allowedPlaces(spots, { ...rule, freeOnly: true })).toEqual(['a', 'c']);
  expect(allowedPlaces(spots, { ...rule, categories: new Set(['beach']), districts: new Set(['Moka']) })).toEqual(['b']);
  expect(allowedPlaces(spots, { ...rule, mode: 'pick' })).toEqual(['b']);
});
