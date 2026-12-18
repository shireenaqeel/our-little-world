import { offsetMinutes, zonedParts } from '@/lib/zoned';

const MIN = 60_000;

/** Great-circle distance in kilometres. */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Hours as a decimal on the wall clock in a zone (14:30 → 14.5). */
export function localHour(tz: string, at: Date) {
  const [h, m] = zonedParts(at, tz).time.split(':').map(Number) as [number, number];
  return h + m / 60;
}

/** How far ahead `theirs` is of `mine`, in minutes (negative when behind). */
export function aheadBy(mine: string, theirs: string, at: Date) {
  return offsetMinutes(theirs, at) - offsetMinutes(mine, at);
}

/** "4 h 30 m ahead", "2 h behind", or "the same time". */
export function aheadLabel(minutes: number) {
  if (minutes === 0) return 'the same time';
  const abs = Math.abs(minutes);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  const span = [h ? `${h} h` : '', m ? `${m} m` : ''].filter(Boolean).join(' ');
  return `${span} ${minutes > 0 ? 'ahead' : 'behind'}`;
}

export type SkyPhase = 'night' | 'dawn' | 'day' | 'dusk';

export function skyPhase(hour: number): SkyPhase {
  if (hour < 5 || hour >= 21) return 'night';
  if (hour < 7.5) return 'dawn';
  if (hour < 18) return 'day';
  return 'dusk';
}

/** Hours of the day someone is usually up for a call. */
export const AWAKE = { from: 8, to: 23 };

const awake = (tz: string, at: Date) => {
  const h = localHour(tz, at);
  return h >= AWAKE.from && h < AWAKE.to;
};

export type CallWindow = { start: Date; end: Date; now: boolean };

/**
 * The next stretch when you're both awake (8 am to 11 pm in each of your
 * zones), looking ahead two days in 15-minute steps. Null if there's none.
 */
export function nextCallWindow(mine: string, theirs: string, now: Date): CallWindow | null {
  const step = 15 * MIN;
  const both = (t: Date) => awake(mine, t) && awake(theirs, t);
  const limit = now.getTime() + 48 * 60 * MIN;
  let t = now.getTime();
  const nowOk = both(now);
  if (!nowOk) {
    // Start looking from the next quarter hour.
    t = Math.ceil(t / step) * step;
    while (t < limit && !both(new Date(t))) t += step;
    if (t >= limit) return null;
  }
  const start = new Date(t);
  let end = Math.floor(t / step) * step + step;
  while (end < limit && both(new Date(end))) end += step;
  return { start, end: new Date(end), now: nowOk };
}

/** Whole days from today until `date` (YYYY-MM-DD), both in the given zone. */
export function daysUntil(date: string, tz: string, now: Date) {
  const today = zonedParts(now, tz).date;
  const ms = Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`);
  return Math.round(ms / (24 * 60 * MIN));
}
