import { addDays, daysBetween, parseISODate, toISODate } from '@/lib/dates';
import { zonedParts, zonedToUtc } from '@/lib/zoned';
import type { Database } from '@/types/database';

export type Repeat = Database['public']['Enums']['repeat_t'];

export type Recurring = {
  starts_at: string;
  ends_at: string;
  timezone: string;
  repeat: Repeat;
  repeat_until: string | null;
};

export type Occurrence = { start: Date; end: Date; index: number };

function addMonths(iso: string, months: number): string | null {
  const d = parseISODate(iso);
  if (!d) return null;
  const day = d.getDate();
  const target = new Date(d.getFullYear(), d.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  // A monthly event on the 31st skips months without one, like most calendars.
  if (day > lastDay) return null;
  target.setDate(day);
  return toISODate(target);
}

const MAX = 1000;

/**
 * Every occurrence that overlaps [from, to]. Repeats keep the same wall-clock
 * time in the event's own zone, so a 7 pm date night stays at 7 pm across
 * daylight-saving changes.
 */
export function occurrencesBetween(event: Recurring, from: Date, to: Date): Occurrence[] {
  const start = new Date(event.starts_at);
  const end = new Date(event.ends_at);
  const length = end.getTime() - start.getTime();
  if (event.repeat === 'none') {
    return end >= from && start <= to ? [{ start, end, index: 0 }] : [];
  }

  const base = zonedParts(start, event.timezone);
  const until = event.repeat_until
    ? zonedToUtc(addDays(event.repeat_until, 1), '00:00', event.timezone)
    : null;
  const out: Occurrence[] = [];

  // Jump close to the window for daily and weekly repeats instead of walking there.
  const stepDays = event.repeat === 'daily' ? 1 : event.repeat === 'weekly' ? 7 : 0;
  let n = 0;
  if (stepDays) {
    const gap = Math.floor((from.getTime() - length - start.getTime()) / 86_400_000 / stepDays) - 1;
    n = Math.max(0, gap);
  }

  for (let guard = 0; guard < 5000 && out.length < MAX; guard++, n++) {
    const date =
      event.repeat === 'daily' || event.repeat === 'weekly'
        ? addDays(base.date, n * stepDays)
        : addMonths(base.date, event.repeat === 'monthly' ? n : n * 12);
    if (date === null) continue;
    const s = zonedToUtc(date, base.time, event.timezone);
    if (s > to || (until && s >= until)) break;
    const e = new Date(s.getTime() + length);
    if (e >= from) out.push({ start: s, end: e, index: n });
  }
  return out;
}

/** The next date a countdown points at, today included. */
export function nextCountdownDate(
  target: string,
  repeatsYearly: boolean,
  today: string = toISODate(),
) {
  if (!repeatsYearly || target >= today) return target;
  const [, month, day] = target.split('-');
  let year = Number(today.slice(0, 4));
  for (let i = 0; i < 8; i++, year++) {
    const candidate = `${year}-${month}-${day}`;
    if (parseISODate(candidate) && candidate >= today) return candidate;
  }
  return target;
}

export function daysUntil(target: string, today: string = toISODate()) {
  return daysBetween(today, target);
}

export function countdownLabel(days: number): string {
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days > 1) return `${days} days to go`;
  if (days === -1) return 'Yesterday';
  return `${-days} days ago`;
}
