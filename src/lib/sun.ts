const DAY_MS = 86_400_000;
/** Mauritius is UTC+4 all year. */
const OFFSET_MS = 4 * 3_600_000;
/** The middle of the island: across it, sunset differs by about two minutes. */
const LNG = 57.55;
const LAT = -20.28;
const rad = Math.PI / 180;

/** Midnight at the start of this day in Mauritius. */
const startOfDay = (now: Date) => Math.floor((now.getTime() + OFFSET_MS) / DAY_MS) * DAY_MS - OFFSET_MS;

/**
 * Sunrise and sunset in Mauritius on this day, accurate to a few minutes. Worked out on the phone (the
 * standard sunrise equation), so it needs no connection.
 */
export function sunTimes(now: Date): { sunrise: Date; sunset: Date } {
  const noonUtc = startOfDay(now) + OFFSET_MS + DAY_MS / 2;
  const days = Math.round(noonUtc / DAY_MS - 0.5 - 10_957) + 0.0008;
  const noon = days - LNG / 360;
  const anomaly = (357.5291 + 0.98560028 * noon) % 360;
  const center = 1.9148 * Math.sin(anomaly * rad) + 0.02 * Math.sin(2 * anomaly * rad) + 0.0003 * Math.sin(3 * anomaly * rad);
  const lambda = (anomaly + center + 180 + 102.9372) % 360;
  const transit = noon + 0.0053 * Math.sin(anomaly * rad) - 0.0069 * Math.sin(2 * lambda * rad);
  const sinDec = Math.sin(lambda * rad) * Math.sin(23.4397 * rad);
  const cosDec = Math.cos(Math.asin(sinDec));
  const angle = Math.acos((Math.sin(-0.833 * rad) - Math.sin(LAT * rad) * sinDec) / (Math.cos(LAT * rad) * cosDec)) / rad / 360;
  // Days are counted from noon on 1 January 2000.
  const toDate = (d: number) => new Date((d + 10_957.5) * DAY_MS);
  return { sunrise: toDate(transit - angle), sunset: toDate(transit + angle) };
}

/** Hours and minutes in Mauritius. */
export const clock = (at: Date) => new Date(at.getTime() + OFFSET_MS).toISOString().slice(11, 16);

const MORNING_MS = 8 * 3_600_000;

/** When a day out planned now would start: right away, or at 8 in the morning if it is dark or nearly so. */
export function planStart(now: Date): { at: Date; tomorrow: boolean } {
  const today = startOfDay(now);
  const { sunrise, sunset } = sunTimes(now);
  if (now < sunrise) return { at: new Date(today + MORNING_MS), tomorrow: false };
  if (now.getTime() > sunset.getTime() - 90 * 60_000) return { at: new Date(today + DAY_MS + MORNING_MS), tomorrow: true };
  return { at: now, tomorrow: false };
}
