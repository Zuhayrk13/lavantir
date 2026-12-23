import type { SponsoredAction, SponsoredPost, Spot } from '@/data/types';

import { distanceMeters } from './geo';

/** At most one ad for every this many posts, and never before the first of them. */
export const POSTS_PER_AD = 8;
/** An ad belongs to a place when it is this close. */
export const NEARBY_M = 10_000;

export const ACTIONS: Record<SponsoredAction, { label: string; icon: string; phone: boolean }> = {
  whatsapp: { label: 'WhatsApp', icon: 'logo-whatsapp', phone: true },
  call: { label: 'Call', icon: 'call-outline', phone: true },
  menu: { label: 'See menu', icon: 'restaurant-outline', phone: false },
  book: { label: 'Book', icon: 'calendar-outline', phone: false },
  website: { label: 'Visit website', icon: 'globe-outline', phone: false },
};
export const ACTION_ORDER = Object.keys(ACTIONS) as SponsoredAction[];

/** Today in Mauritius (UTC+4 all year), as YYYY-MM-DD. */
export const mauritiusDay = (now = Date.now()): string => new Date(now + 4 * 3_600_000).toISOString().slice(0, 10);

export function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

export const showDay = (day: string): string =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export type SponsoredStatus = 'running' | 'paused' | 'planned' | 'over';
export function sponsoredStatus(ad: Pick<SponsoredPost, 'startsOn' | 'endsOn' | 'paused'>, today = mauritiusDay()): SponsoredStatus {
  if (today > ad.endsOn) return 'over';
  if (ad.paused) return 'paused';
  return today < ad.startsOn ? 'planned' : 'running';
}

/** What an admin typed, in the form it is stored, or null when it cannot be right. Local numbers get +230. */
export function cleanTarget(action: SponsoredAction, typed: string): string | null {
  const text = typed.trim();
  if (ACTIONS[action].phone) {
    if (/[^\d\s+().-]/.test(text)) return null;
    let digits = text.replace(/\D/g, '');
    if (!text.startsWith('+')) digits = digits.startsWith('00') ? digits.slice(2) : digits.length <= 8 ? `230${digits}` : digits;
    return /^\d{9,15}$/.test(digits) ? `+${digits}` : null;
  }
  const url = /^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`;
  return /^https:\/\/[^\s/]+\.[^\s]+$/.test(url) ? url : null;
}

/** The link a button opens. */
export function targetUrl({ action, target }: Pick<SponsoredPost, 'action' | 'target'>): string {
  if (action === 'whatsapp') return `https://wa.me/${target.replace(/\D/g, '')}`;
  return action === 'call' ? `tel:${target}` : target;
}

type Located = Pick<Spot, 'id' | 'coordinate'>;

/** The ad closest to this place, if any is close enough. */
export function nearestAd<T extends SponsoredPost>(ads: T[], spot: Located | undefined, spots: Located[]): T | undefined {
  if (!spot) return undefined;
  let best: { ad: T; m: number } | undefined;
  for (const ad of ads) {
    const at = ad.spotId && spots.find((s) => s.id === ad.spotId);
    if (!at) continue;
    const m = distanceMeters(spot.coordinate, at.coordinate);
    if (m <= NEARBY_M && (!best || m < best.m)) best = { ad, m };
  }
  return best?.ad;
}

export type FeedItem<P> = { kind: 'post'; post: P } | { kind: 'ad'; ad: SponsoredPost };

/**
 * Puts ads between posts: one after every POSTS_PER_AD, each at most once. An ad near the place of the post
 * above it goes first; otherwise they take turns, starting at `turn` (0 to 1), so none is always first.
 * Loading more posts never moves the ones already shown.
 */
export function mixFeed<P extends { spotId: string }>(posts: P[], ads: SponsoredPost[], spots: Located[], turn = 0): FeedItem<P>[] {
  const start = Math.floor(turn * ads.length) % (ads.length || 1);
  const left = [...ads.slice(start), ...ads.slice(0, start)];
  const items: FeedItem<P>[] = [];
  posts.forEach((post, i) => {
    items.push({ kind: 'post', post });
    if ((i + 1) % POSTS_PER_AD || !left.length) return;
    const ad = nearestAd(left, spots.find((s) => s.id === post.spotId), spots) ?? left[0];
    left.splice(left.indexOf(ad), 1);
    items.push({ kind: 'ad', ad });
  });
  return items;
}
