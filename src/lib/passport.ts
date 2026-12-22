import type { Spot } from '@/data/types';

export type PassportStamp = { spot: Spot; date: string };
export type PassportPage = { key: string; title: string; stamps: PassportStamp[] };

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** The day it was in Mauritius (UTC+4), as YYYY-MM-DD, wherever the phone is now. */
const dayInMauritius = (iso: string) => new Date(Date.parse(iso) + 4 * 3_600_000).toISOString().slice(0, 10);

function stampsOf(spots: Spot[], dates: Map<string, string>): PassportStamp[] {
  return spots
    .flatMap((spot) => {
      const date = dates.get(spot.id);
      return date ? [{ spot, date }] : [];
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** Discoveries as passport pages: one per month, newest first. */
export function passportPages(spots: Spot[], dates: Map<string, string>): PassportPage[] {
  const pages: PassportPage[] = [];
  for (const stamp of stampsOf(spots, dates)) {
    const key = dayInMauritius(stamp.date).slice(0, 7);
    let page = pages[pages.length - 1];
    if (page?.key !== key) {
      const [year, month] = key.split('-');
      page = { key, title: `${MONTHS[Number(month) - 1]} ${year}`, stamps: [] };
      pages.push(page);
    }
    page.stamps.push(stamp);
  }
  return pages;
}

export function passportStats(spots: Spot[], dates: Map<string, string>) {
  const stamps = stampsOf(spots, dates);
  return {
    places: stamps.length,
    districts: new Set(stamps.map((s) => s.spot.region)).size,
    /** Days on which something was discovered. */
    days: new Set(stamps.map((s) => dayInMauritius(s.date))).size,
    since: stamps[stamps.length - 1]?.date ?? null,
  };
}
