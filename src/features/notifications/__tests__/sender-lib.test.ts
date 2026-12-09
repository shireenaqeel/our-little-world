import {
  decide,
  isPushEndpoint,
  localMinutes,
  quietUntil,
} from '../../../../supabase/functions/send-notifications/lib';

describe('isPushEndpoint', () => {
  it.each([
    'https://fcm.googleapis.com/fcm/send/abc:def',
    'https://updates.push.services.mozilla.com/wpush/v2/xyz',
    'https://web.push.apple.com/QABC',
    'https://wns2-par02p.notify.windows.com/w/?token=1',
  ])('accepts %s', (e) => expect(isPushEndpoint(e)).toBe(true));

  it.each([
    'http://fcm.googleapis.com/fcm/send/x',
    'https://fcm.googleapis.com.evil.test/x',
    'https://10.0.0.1/push',
    'https://localhost/push',
    'https://evil.test/fcm.googleapis.com/x',
    null,
  ])('refuses %s', (e) => expect(isPushEndpoint(e)).toBe(false));
});

describe('quiet hours', () => {
  const at = (iso: string) => new Date(iso);

  it('reads the local clock in the person’s zone', () => {
    expect(localMinutes(at('2026-12-10T18:00:00Z'), 'Asia/Kolkata')).toBe(23 * 60 + 30);
    expect(localMinutes(at('2026-07-01T12:00:00Z'), 'Europe/London')).toBe(13 * 60);
  });

  it('holds overnight notifications until quiet hours end', () => {
    // 23:30 in Kolkata, quiet 22:00–07:30 → 07:30 local = 02:00 UTC.
    expect(
      quietUntil(at('2026-12-10T18:00:00Z'), 'Asia/Kolkata', '22:00', '07:30')?.toISOString(),
    ).toBe('2026-12-11T02:00:00.000Z');
    // 06:00 local, still inside the same window.
    expect(
      quietUntil(at('2026-12-11T00:30:00Z'), 'Asia/Kolkata', '22:00:00', '07:30:00')?.toISOString(),
    ).toBe('2026-12-11T02:00:00.000Z');
  });

  it('lets daytime notifications through', () => {
    expect(quietUntil(at('2026-12-10T08:00:00Z'), 'Asia/Kolkata', '22:00', '07:30')).toBeNull();
    expect(quietUntil(at('2026-12-10T08:00:00Z'), 'UTC', null, null)).toBeNull();
  });

  it('handles windows that don’t cross midnight', () => {
    expect(quietUntil(at('2026-12-10T13:00:00Z'), 'UTC', '12:00', '14:00')?.toISOString()).toBe(
      '2026-12-10T14:00:00.000Z',
    );
    expect(quietUntil(at('2026-12-10T14:00:00Z'), 'UTC', '12:00', '14:00')).toBeNull();
  });
});

describe('decide', () => {
  const prefs = { enabled: true, muted_kinds: ['list_item'], quiet_start: null, quiet_end: null };
  const now = new Date('2026-12-10T12:00:00Z');

  it('sends by default', () => {
    expect(decide('letter', undefined, 'UTC', now)).toEqual({ action: 'send' });
    expect(decide('letter', prefs, 'UTC', now)).toEqual({ action: 'send' });
  });

  it('skips muted kinds and everything when turned off', () => {
    expect(decide('list_item', prefs, 'UTC', now)).toEqual({ action: 'skip' });
    expect(decide('letter', { ...prefs, enabled: false }, 'UTC', now)).toEqual({ action: 'skip' });
  });

  it('defers during quiet hours', () => {
    const d = decide('letter', { ...prefs, quiet_start: '11:00', quiet_end: '13:00' }, 'UTC', now);
    expect(d).toEqual({ action: 'defer', until: new Date('2026-12-10T13:00:00Z') });
  });
});
