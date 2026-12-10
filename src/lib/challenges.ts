import type { Challenge } from '@/data/types';

export type ChallengePhase = 'upcoming' | 'running' | 'finished';

export function challengePhase(c: Pick<Challenge, 'startsAt' | 'endsAt'>, now = Date.now()): ChallengePhase {
  if (now < Date.parse(c.startsAt)) return 'upcoming';
  return now < Date.parse(c.endsAt) ? 'running' : 'finished';
}

/** Running challenges I joined where visiting this place would still score. */
export function challengesToScore(challenges: Challenge[], spotId: string, now = Date.now()): Challenge[] {
  return challenges.filter(
    (c) =>
      c.myStatus === 'joined' &&
      challengePhase(c, now) === 'running' &&
      (c.spotIds === null || c.spotIds.includes(spotId)) &&
      !c.visitedIds.includes(spotId),
  );
}

export function formatDuration(ms: number): string {
  const minutes = Math.max(0, Math.ceil(ms / 60_000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  if (days > 0) return hours ? `${days} d ${hours} h` : `${days} d`;
  if (hours > 0) return minutes % 60 ? `${hours} h ${minutes % 60} min` : `${hours} h`;
  return `${minutes} min`;
}

export function challengeTiming(c: Pick<Challenge, 'startsAt' | 'endsAt'>, now = Date.now()): string {
  const phase = challengePhase(c, now);
  if (phase === 'upcoming') return `Starts in ${formatDuration(Date.parse(c.startsAt) - now)}`;
  if (phase === 'running') return `${formatDuration(Date.parse(c.endsAt) - now)} left`;
  return 'Finished';
}

export function challengeGoal(c: Pick<Challenge, 'goal' | 'target'>): string {
  if (c.goal === 'race') return `First to visit ${c.target} ${c.target === 1 ? 'place' : 'places'} wins`;
  return 'Most places visited wins';
}

/** Midnight tonight in Mauritius (UTC+4), as an ISO time. */
export function tomorrowInMauritius(now = Date.now()): string {
  const offset = 4 * 3_600_000;
  const day = 24 * 3_600_000;
  return new Date(Math.floor((now + offset) / day) * day + day - offset).toISOString();
}

/** How the creator limits the places: no limit, by free entry / type / district, or a hand-picked list. */
export type PlaceRule = {
  mode: 'all' | 'filter' | 'pick';
  freeOnly: boolean;
  categories: Set<string>;
  districts: Set<string>;
  picked: Set<string>;
};

/** The ids of the places that count, or null when every place does (also ones added later). */
export function allowedPlaces(
  spots: { id: string; category: string; region: string; entryFee?: string }[],
  rule: PlaceRule,
): string[] | null {
  if (rule.mode === 'pick') return spots.filter((s) => rule.picked.has(s.id)).map((s) => s.id);
  if (rule.mode === 'all' || (!rule.freeOnly && !rule.categories.size && !rule.districts.size)) return null;
  return spots
    .filter(
      (s) =>
        (!rule.freeOnly || s.entryFee === 'free') &&
        (!rule.categories.size || rule.categories.has(s.category)) &&
        (!rule.districts.size || rule.districts.has(s.region)),
    )
    .map((s) => s.id);
}

/** A copy of the set with the value added, or removed if it was there. */
export function toggled<T>(set: Set<T>, value: T): Set<T> {
  const next = new Set(set);
  if (!next.delete(value)) next.add(value);
  return next;
}
