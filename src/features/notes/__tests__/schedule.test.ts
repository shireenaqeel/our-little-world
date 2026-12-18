import { randomLaterToday } from '../schedule';

const at = (h: number, m = 0) => new Date(2026, 11, 18, h, m, 0, 0);
const minutes = (a: Date, b: Date) => (b.getTime() - a.getTime()) / 60_000;

describe('randomLaterToday', () => {
  it('lands between half an hour from now and 9:30 pm', () => {
    const now = at(9, 15);
    expect(randomLaterToday(now, () => 0)).toEqual(at(9, 45));
    const last = randomLaterToday(now, () => 0.999999);
    expect(last.getTime()).toBeLessThanOrEqual(at(21, 30).getTime());
    expect(last.getTime()).toBeGreaterThan(at(21, 0).getTime());
  });

  it('is spread across the window', () => {
    expect(randomLaterToday(at(12), () => 0.5)).toEqual(at(17, 0));
  });

  it('late in the evening, comes within the next two hours', () => {
    const now = at(21, 0);
    for (const r of [0, 0.3, 0.999]) {
      const d = minutes(
        now,
        randomLaterToday(now, () => r),
      );
      expect(d).toBeGreaterThanOrEqual(30);
      expect(d).toBeLessThanOrEqual(120);
    }
  });

  it('just after midnight, still today', () => {
    const now = at(0, 20);
    const d = randomLaterToday(now, () => 0.999);
    expect(d.getDate()).toBe(18);
    expect(minutes(now, d)).toBeLessThan(23 * 60);
  });

  it('rounds to the minute', () => {
    const d = randomLaterToday(new Date(2026, 11, 18, 10, 7, 42, 500), () => 0.123);
    expect(d.getSeconds()).toBe(0);
    expect(d.getMilliseconds()).toBe(0);
  });
});
