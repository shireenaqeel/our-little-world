import { CITIES, cityByName, searchCities } from '../cities';
import {
  aheadBy,
  aheadLabel,
  daysUntil,
  distanceKm,
  localHour,
  nextCallWindow,
  skyPhase,
} from '../time';

const utc = (iso: string) => new Date(`${iso}Z`);
const hm = (d: Date, tz: string) =>
  d.toLocaleTimeString('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit' });

describe('cities', () => {
  it('every city has a zone the device understands and a real point', () => {
    for (const c of CITIES) {
      expect(() => new Intl.DateTimeFormat('en', { timeZone: c.tz })).not.toThrow();
      expect(Math.abs(c.lat)).toBeLessThanOrEqual(90);
      expect(Math.abs(c.lng)).toBeLessThanOrEqual(180);
    }
    expect(new Set(CITIES.map((c) => c.name)).size).toBe(CITIES.length);
  });

  it('finds cities by name, ignoring accents, and by country', () => {
    expect(searchCities('sao')[0]?.name).toBe('São Paulo');
    expect(searchCities('lon')[0]?.name).toBe('London');
    expect(searchCities('india').map((c) => c.country)).toEqual(Array(8).fill('India'));
    expect(searchCities('york')[0]?.name).toBe('New York');
    expect(searchCities('  ')).toEqual([]);
  });
});

describe('distance and time', () => {
  it('measures the distance between cities', () => {
    const km = distanceKm(cityByName('London')!, cityByName('Delhi')!);
    expect(km).toBeGreaterThan(6650);
    expect(km).toBeLessThan(6800);
    expect(distanceKm(cityByName('Paris')!, cityByName('Paris')!)).toBe(0);
  });

  it('says how far ahead the other zone is', () => {
    const winter = utc('2026-12-18T12:00:00');
    expect(aheadBy('Europe/London', 'Asia/Kolkata', winter)).toBe(330);
    expect(aheadLabel(330)).toBe('5 h 30 m ahead');
    expect(aheadLabel(-480)).toBe('8 h behind');
    expect(aheadLabel(0)).toBe('the same time');
    expect(localHour('Asia/Kolkata', winter)).toBe(17.5);
  });

  it('picks a sky for the hour', () => {
    expect([2, 6, 12, 19, 22].map(skyPhase)).toEqual(['night', 'dawn', 'day', 'dusk', 'night']);
  });

  it('finds when you are both awake', () => {
    // 07:00 in London is 12:30 in Delhi: London is still asleep until 8.
    const w = nextCallWindow('Europe/London', 'Asia/Kolkata', utc('2026-12-18T07:00:00'))!;
    expect(w.now).toBe(false);
    expect(hm(w.start, 'Europe/London')).toBe('08:00');
    // Delhi goes to bed at 23:00 there, 17:30 in London.
    expect(hm(w.end, 'Europe/London')).toBe('17:30');
  });

  it('says so when right now works', () => {
    const w = nextCallWindow('Europe/London', 'Asia/Kolkata', utc('2026-12-18T10:07:00'))!;
    expect(w.now).toBe(true);
    expect(w.start).toEqual(utc('2026-12-18T10:07:00'));
    expect(hm(w.end, 'Europe/London')).toBe('17:30');
  });

  it('handles zones with almost no overlap', () => {
    // Honolulu and Delhi: 15 h 30 m apart, so only short windows.
    const w = nextCallWindow('Pacific/Honolulu', 'Asia/Kolkata', utc('2026-12-18T00:00:00'));
    expect(w).not.toBeNull();
    const span = (w!.end.getTime() - w!.start.getTime()) / 3_600_000;
    expect(span).toBeGreaterThan(0);
    expect(span).toBeLessThanOrEqual(7.5);
  });

  it('counts days until you meet in your own zone', () => {
    // 23:30 on the 18th in London is already the 19th in Delhi.
    const now = utc('2026-12-18T23:30:00');
    expect(daysUntil('2026-12-25', 'Europe/London', now)).toBe(7);
    expect(daysUntil('2026-12-25', 'Asia/Kolkata', now)).toBe(6);
    expect(daysUntil('2026-12-18', 'Europe/London', now)).toBe(0);
  });
});
