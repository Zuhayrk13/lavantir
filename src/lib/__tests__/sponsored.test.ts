import type { SponsoredPost } from '@/data/types';

import { addDays, cleanTarget, mauritiusDay, mixFeed, nearestAd, POSTS_PER_AD, sponsoredStatus, targetUrl } from '../sponsored';

const ad = (id: string, spotId?: string): SponsoredPost => ({
  id, spotId, businessName: id, body: '', photoUrl: '', action: 'website', target: 'https://a.mu', startsOn: '2026-12-01', endsOn: '2026-12-31', paused: false,
});
const spots = [
  { id: 'morne', coordinate: [57.32, -20.45] as [number, number] },
  { id: 'near-morne', coordinate: [57.36, -20.45] as [number, number] },
  { id: 'north', coordinate: [57.58, -20.0] as [number, number] },
];
const posts = (n: number, spotId = 'north') => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, spotId }));

test('one ad per eight posts, never first, never twice, and nothing in a short feed', () => {
  expect(mixFeed(posts(7), [ad('a')], spots).every((i) => i.kind === 'post')).toBe(true);
  const items = mixFeed(posts(40), [ad('a'), ad('b')], spots);
  expect(items.map((i, n) => (i.kind === 'ad' ? n : -1)).filter((n) => n >= 0)).toEqual([POSTS_PER_AD, 2 * POSTS_PER_AD + 1]);
  expect(items.filter((i) => i.kind === 'post')).toHaveLength(40);
});

test('loading more posts does not move what is already there', () => {
  const ads = [ad('a'), ad('b'), ad('c', 'morne')];
  const before = mixFeed(posts(20), ads, spots, 0.5);
  expect(mixFeed(posts(40), ads, spots, 0.5).slice(0, before.length)).toEqual(before);
});

test('ads near the place go first, others take turns', () => {
  const first = (list: SponsoredPost[], turn: number, spotId?: string) =>
    mixFeed(posts(8, spotId), list, spots, turn).flatMap((i) => (i.kind === 'ad' ? [i.ad.id] : []))[0];
  expect(first([ad('a'), ad('b', 'morne')], 0, 'near-morne')).toBe('b');
  expect([0, 0.4, 0.99].map((t) => first([ad('a'), ad('b'), ad('c')], t))).toEqual(['a', 'b', 'c']);
  expect(nearestAd([ad('b', 'morne')], spots[2], spots)).toBeUndefined();
});

test('dates follow Mauritius', () => {
  expect(mauritiusDay(Date.parse('2026-12-31T19:59:00Z'))).toBe('2026-12-31');
  expect(mauritiusDay(Date.parse('2026-12-31T20:00:00Z'))).toBe('2027-01-01');
  expect(addDays('2026-12-24', 29)).toBe('2027-01-22');
  expect(['2026-11-30', '2026-12-01', '2026-12-31', '2027-01-01'].map((d) => sponsoredStatus(ad('a'), d))).toEqual(['planned', 'running', 'running', 'over']);
});

test('numbers and addresses are cleaned, and unsafe ones refused', () => {
  expect(['5123 4567', '+230 5123 4567', '0023051234567', '230-5123-4567', '456 7890'].map((t) => cleanTarget('whatsapp', t))).toEqual([
    '+23051234567', '+23051234567', '+23051234567', '+23051234567', '+2304567890',
  ]);
  expect(cleanTarget('call', 'ask Marie')).toBeNull();
  expect(cleanTarget('menu', 'tantine.mu/menu')).toBe('https://tantine.mu/menu');
  for (const bad of ['', 'http://a.mu', 'javascript:alert(1)', 'https://nodot', 'not a link']) expect(cleanTarget('website', bad)).toBeNull();
  expect(targetUrl({ action: 'whatsapp', target: '+23051234567' })).toBe('https://wa.me/23051234567');
});
