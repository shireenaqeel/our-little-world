// Pure helpers for send-notifications (no Deno APIs, unit-tested in the app).

export const PUSH_ENDPOINT =
  /^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)\/\S+$/;

export const isPushEndpoint = (e: string | null | undefined) =>
  !!e && e.length <= 2000 && PUSH_ENDPOINT.test(e);

/** Minutes since local midnight in a time zone. */
export function localMinutes(at: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  return h * 60 + m;
}

/** "22:30" or "22:30:00" → minutes. */
export function parseTime(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

/**
 * If `at` falls inside the quiet hours (which may wrap past midnight),
 * returns when they end; otherwise null.
 */
export function quietUntil(
  at: Date,
  tz: string,
  quietStart: string | null,
  quietEnd: string | null,
): Date | null {
  if (!quietStart || !quietEnd) return null;
  const start = parseTime(quietStart);
  const end = parseTime(quietEnd);
  if (start === end) return null;
  const now = localMinutes(at, tz);
  const inside = start < end ? now >= start && now < end : now >= start || now < end;
  if (!inside) return null;
  let wait = end - now;
  if (wait <= 0) wait += 24 * 60;
  // Step in whole minutes, then settle on the minute itself. Daylight-saving
  // changes inside quiet hours can shift this by up to an hour, which is fine
  // for a notification.
  const until = new Date(at.getTime() + wait * 60_000);
  until.setUTCSeconds(0, 0);
  return until;
}

export type Prefs = {
  enabled: boolean;
  muted_kinds: string[];
  quiet_start: string | null;
  quiet_end: string | null;
};

export type Decision = { action: 'send' } | { action: 'skip' } | { action: 'defer'; until: Date };

export function decide(kind: string, prefs: Prefs | undefined, tz: string, now: Date): Decision {
  if (prefs && (!prefs.enabled || prefs.muted_kinds.includes(kind))) return { action: 'skip' };
  const until = prefs ? quietUntil(now, tz, prefs.quiet_start, prefs.quiet_end) : null;
  return until ? { action: 'defer', until } : { action: 'send' };
}
