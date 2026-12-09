// Calendar-date helpers. A "day" is a `YYYY-MM-DD` string on this device's
// calendar, which is how the database stores pure dates.

const pad = (n: number) => String(n).padStart(2, '0');

export function toISODate(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Local midnight for a `YYYY-MM-DD` string, or null if it isn't a real date. */
export function parseISODate(iso: string | null | undefined): Date | null {
  const m = iso ? ISO_DATE.exec(iso) : null;
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(y, mo - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
  return date;
}

export function isISODate(iso: string): boolean {
  return parseISODate(iso) !== null;
}

export function addDays(iso: string, days: number): string {
  const d = parseISODate(iso) ?? new Date();
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

/** Whole days from `from` to `to` (negative if `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  const a = parseISODate(from);
  const b = parseISODate(to);
  if (!a || !b) return 0;
  // Date.UTC sidesteps daylight-saving days that are 23 or 25 hours long.
  const ua = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const ub = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((ub - ua) / 86_400_000);
}

export function formatDate(
  iso: string | null | undefined,
  style: 'long' | 'short' | 'weekday' = 'long',
): string {
  const d = parseISODate(iso);
  if (!d) return '';
  const options: Intl.DateTimeFormatOptions =
    style === 'short'
      ? { day: 'numeric', month: 'short' }
      : style === 'weekday'
        ? { weekday: 'long', day: 'numeric', month: 'long' }
        : { day: 'numeric', month: 'long', year: 'numeric' };
  return d.toLocaleDateString(undefined, options);
}

/** `YYYY-MM` for grouping by month. */
export const monthKey = (iso: string) => iso.slice(0, 7);

export function formatMonth(key: string): string {
  const d = parseISODate(`${key}-01`);
  return d ? d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : key;
}

/** "1 year ago", "3 years ago": for On This Day. */
export function yearsAgoLabel(iso: string, today: string = toISODate()): string {
  const years = Number(today.slice(0, 4)) - Number(iso.slice(0, 4));
  return years === 1 ? '1 year ago' : `${years} years ago`;
}
