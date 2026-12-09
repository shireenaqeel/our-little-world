import { cityName, offsetMinutes, zonedParts, zonedToUtc } from '../zoned';

describe('zoned time', () => {
  it('reads the wall clock in another zone', () => {
    const instant = new Date('2026-12-09T13:30:00Z');
    expect(zonedParts(instant, 'Asia/Kolkata')).toEqual({
      date: '2026-12-09',
      time: '19:00',
      weekday: 3,
    });
    expect(zonedParts(instant, 'America/New_York').time).toBe('08:30');
  });

  it('knows half-hour and daylight-saving offsets', () => {
    expect(offsetMinutes('Asia/Kolkata', new Date('2026-06-01T00:00:00Z'))).toBe(330);
    expect(offsetMinutes('Europe/London', new Date('2026-01-15T12:00:00Z'))).toBe(0);
    expect(offsetMinutes('Europe/London', new Date('2026-07-15T12:00:00Z'))).toBe(60);
  });

  it('turns a wall-clock time in a zone into the right instant', () => {
    expect(zonedToUtc('2026-12-09', '19:00', 'Asia/Kolkata').toISOString()).toBe(
      '2026-12-09T13:30:00.000Z',
    );
    expect(zonedToUtc('2026-07-01', '09:00', 'Europe/London').toISOString()).toBe(
      '2026-07-01T08:00:00.000Z',
    );
    expect(zonedToUtc('2026-01-01', '09:00', 'Europe/London').toISOString()).toBe(
      '2026-01-01T09:00:00.000Z',
    );
  });

  it('handles the daylight-saving switch days', () => {
    // London springs forward at 01:00 UTC on 29 March 2026.
    expect(zonedToUtc('2026-03-29', '12:00', 'Europe/London').toISOString()).toBe(
      '2026-03-29T11:00:00.000Z',
    );
    expect(zonedToUtc('2026-03-28', '12:00', 'Europe/London').toISOString()).toBe(
      '2026-03-28T12:00:00.000Z',
    );
  });

  it('names the city', () => {
    expect(cityName('America/Los_Angeles')).toBe('Los Angeles');
  });
});
