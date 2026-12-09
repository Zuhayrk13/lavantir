import { distanceMeters, isInMauritius } from '@/lib/geo';
import { SEED_FEED } from '@/data/mock/seed/feed';
import { SEED_RESTAURANTS } from '@/data/mock/seed/restaurants';
import { SEED_SPOTS } from '@/data/mock/seed/spots';
import { SEED_USER_DISCOVERIES, SEED_USERS } from '@/data/mock/seed/users';

const spotIds = new Set(SEED_SPOTS.map((s) => s.id));

test('there are 15 spots with unique ids', () => {
  expect(SEED_SPOTS).toHaveLength(15);
  expect(spotIds.size).toBe(15);
});

test('every spot is in Mauritius', () => {
  for (const s of SEED_SPOTS) expect([s.id, isInMauritius(s.coordinate)]).toEqual([s.id, true]);
});

test('every spot has at least 2 restaurants within 5 km', () => {
  for (const s of SEED_SPOTS) {
    const near = SEED_RESTAURANTS.filter((r) => r.spotId === s.id);
    expect([s.id, near.length >= 2]).toEqual([s.id, true]);
    for (const r of near) expect(distanceMeters(r.coordinate, s.coordinate)).toBeLessThan(5000);
  }
});

test('every restaurant is marked as sample and has a unique id', () => {
  expect(SEED_RESTAURANTS.every((r) => r.isSample === true)).toBe(true);
  expect(new Set(SEED_RESTAURANTS.map((r) => r.id)).size).toBe(SEED_RESTAURANTS.length);
});

test('feed and discoveries only reference existing spots', () => {
  expect(SEED_FEED.length).toBeGreaterThanOrEqual(8);
  for (const p of SEED_FEED) expect(spotIds.has(p.spotId)).toBe(true);
  for (const ids of Object.values(SEED_USER_DISCOVERIES))
    for (const id of ids) expect(spotIds.has(id)).toBe(true);
});

test('10 users with unique emails, each with 1 to 14 discoveries', () => {
  expect(SEED_USERS).toHaveLength(10);
  expect(new Set(SEED_USERS.map((u) => u.email.toLowerCase())).size).toBe(10);
  for (const u of SEED_USERS) {
    const n = SEED_USER_DISCOVERIES[u.id]?.length ?? 0;
    expect(n).toBeGreaterThanOrEqual(1);
    expect(n).toBeLessThanOrEqual(14);
  }
});
