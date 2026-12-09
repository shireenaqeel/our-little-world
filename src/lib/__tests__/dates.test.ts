import {
  addDays,
  daysBetween,
  formatMonth,
  isISODate,
  monthKey,
  parseISODate,
  toISODate,
  yearsAgoLabel,
} from '../dates';

describe('dates', () => {
  it('round-trips a calendar date', () => {
    expect(toISODate(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(toISODate(parseISODate('2024-02-29')!)).toBe('2024-02-29');
  });

  it('rejects dates that do not exist', () => {
    expect(isISODate('2025-02-29')).toBe(false);
    expect(isISODate('2026-13-01')).toBe(false);
    expect(isISODate('not a date')).toBe(false);
    expect(parseISODate(null)).toBeNull();
  });

  it('adds days across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('counts whole days, including across daylight-saving changes', () => {
    expect(daysBetween('2026-03-01', '2026-04-01')).toBe(31);
    expect(daysBetween('2026-10-20', '2026-11-05')).toBe(16);
    expect(daysBetween('2026-01-10', '2026-01-01')).toBe(-9);
  });

  it('groups by month', () => {
    expect(monthKey('2026-07-14')).toBe('2026-07');
    expect(formatMonth('2026-07')).toMatch(/2026/);
  });

  it('says how long ago a year was', () => {
    expect(yearsAgoLabel('2025-12-08', '2026-12-08')).toBe('1 year ago');
    expect(yearsAgoLabel('2021-12-08', '2026-12-08')).toBe('5 years ago');
  });
});
