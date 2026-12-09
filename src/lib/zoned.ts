// Time zone helpers built on Intl, so they work the same on phones and the web.
// An event stores an instant (UTC) plus the IANA zone its times were picked in.

export type ZonedParts = {
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  weekday: number; // 0 = Sunday
};

const formatters = new Map<string, Intl.DateTimeFormat>();
function partsFormatter(tz: string) {
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      weekday: 'short',
    });
    formatters.set(tz, f);
  }
  return f;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function rawParts(instant: Date, tz: string) {
  const out: Record<string, string> = {};
  for (const p of partsFormatter(tz).formatToParts(instant)) out[p.type] = p.value;
  return out;
}

export function isValidTimeZone(tz: string): boolean {
  try {
    partsFormatter(tz);
    return true;
  } catch {
    return false;
  }
}

/** The wall-clock date and time of an instant in a zone. */
export function zonedParts(instant: Date, tz: string): ZonedParts {
  const p = rawParts(instant, tz);
  const hour = p.hour === '24' ? '00' : p.hour;
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    time: `${hour}:${p.minute}`,
    weekday: WEEKDAYS.indexOf(p.weekday ?? 'Sun'),
  };
}

/** Minutes the zone is ahead of UTC at that instant (India: 330). */
export function offsetMinutes(tz: string, instant: Date): number {
  const p = rawParts(instant, tz);
  const asUtc = Date.UTC(
    Number(p.year),
    Number(p.month) - 1,
    Number(p.day),
    Number(p.hour === '24' ? 0 : p.hour),
    Number(p.minute),
    Number(p.second),
  );
  return Math.round((asUtc - Math.floor(instant.getTime() / 1000) * 1000) / 60_000);
}

/**
 * The instant at which it's `date` `time` on the wall clock in `tz`.
 * In a daylight-saving gap (a time that never happens) it lands just after.
 */
export function zonedToUtc(date: string, time: string, tz: string): Date {
  const [y, mo, d] = date.split('-').map(Number) as [number, number, number];
  const [h, mi] = time.split(':').map(Number) as [number, number];
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  let instant = new Date(guess - offsetMinutes(tz, new Date(guess)) * 60_000);
  // A second pass settles instants near a daylight-saving change.
  const corrected = new Date(guess - offsetMinutes(tz, instant) * 60_000);
  if (corrected.getTime() !== instant.getTime()) instant = corrected;
  return instant;
}

export function formatTime(instant: Date, tz?: string): string {
  return instant.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    ...(tz ? { timeZone: tz } : {}),
  });
}

export function formatDayTime(instant: Date, tz?: string): string {
  return instant.toLocaleString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    ...(tz ? { timeZone: tz } : {}),
  });
}

/** A short label for a zone at an instant, like "GMT+5:30" or "BST". */
export function zoneLabel(tz: string, instant: Date = new Date()): string {
  try {
    const part = new Intl.DateTimeFormat('en-GB', { timeZone: tz, timeZoneName: 'short' })
      .formatToParts(instant)
      .find((p) => p.type === 'timeZoneName');
    return part?.value ?? tz;
  } catch {
    return tz;
  }
}

/** "Kolkata" from "Asia/Kolkata". */
export function cityName(tz: string): string {
  return (tz.split('/').pop() ?? tz).replace(/_/g, ' ');
}
