import { clock, planStart, sunTimes } from '@/lib/sun';

const minutes = (d: Date) => ((d.getUTCHours() + 4) % 24) * 60 + d.getUTCMinutes();

test('sunrise and sunset in Mauritius, summer and winter', () => {
  const summer = sunTimes(new Date('2026-12-22T08:00:00Z'));
  expect(Math.abs(minutes(summer.sunset) - (18 * 60 + 53))).toBeLessThanOrEqual(4);
  expect(Math.abs(minutes(summer.sunrise) - (5 * 60 + 32))).toBeLessThanOrEqual(4);
  const winter = sunTimes(new Date('2026-06-21T08:00:00Z'));
  expect(Math.abs(minutes(winter.sunset) - (17 * 60 + 42))).toBeLessThanOrEqual(5);
  expect(Math.abs(minutes(winter.sunrise) - (6 * 60 + 43))).toBeLessThanOrEqual(5);
});

test('late at night it is still about the right day in Mauritius', () => {
  // 01:00 on the 23rd in Mauritius is still the 22nd in London.
  expect(sunTimes(new Date('2026-12-22T21:00:00Z')).sunset.toISOString().slice(0, 10)).toBe('2026-12-23');
});

test('clock shows Mauritius time, wherever the phone is', () => {
  expect(clock(new Date('2026-12-22T14:53:00Z'))).toBe('18:53');
  expect(clock(new Date('2026-12-22T21:05:00Z'))).toBe('01:05');
});

test('a plan starts now, or tomorrow morning when the day is nearly over', () => {
  expect(planStart(new Date('2026-12-22T06:00:00Z'))).toEqual({ at: new Date('2026-12-22T06:00:00Z'), tomorrow: false });
  expect(planStart(new Date('2026-12-22T14:30:00Z'))).toEqual({ at: new Date('2026-12-23T04:00:00Z'), tomorrow: true });
  // Before dawn: wait for the morning, the same day.
  expect(planStart(new Date('2026-12-21T22:00:00Z'))).toEqual({ at: new Date('2026-12-22T04:00:00Z'), tomorrow: false });
});
