import { countdownLabel, daysUntil, nextCountdownDate, occurrencesBetween } from '../time';

const iso = (d: Date) => d.toISOString();

describe('occurrencesBetween', () => {
  const dateNight = {
    starts_at: '2026-03-20T19:00:00Z', // 7 pm in London (winter time)
    ends_at: '2026-03-20T21:00:00Z',
    timezone: 'Europe/London',
    repeat: 'weekly' as const,
    repeat_until: null,
  };

  it('returns a one-off event only when it overlaps the window', () => {
    const once = { ...dateNight, repeat: 'none' as const };
    expect(
      occurrencesBetween(once, new Date('2026-03-20T00:00:00Z'), new Date('2026-03-21T00:00:00Z')),
    ).toHaveLength(1);
    expect(
      occurrencesBetween(once, new Date('2026-03-22T00:00:00Z'), new Date('2026-03-30T00:00:00Z')),
    ).toHaveLength(0);
  });

  it('keeps a weekly event at the same local time across daylight saving', () => {
    const list = occurrencesBetween(
      dateNight,
      new Date('2026-03-19T00:00:00Z'),
      new Date('2026-04-04T00:00:00Z'),
    );
    expect(list.map((o) => iso(o.start))).toEqual([
      '2026-03-20T19:00:00.000Z',
      '2026-03-27T19:00:00.000Z',
      '2026-04-03T18:00:00.000Z', // 7 pm British Summer Time
    ]);
    expect(list[2]!.end.getTime() - list[2]!.start.getTime()).toBe(2 * 3600_000);
  });

  it('finds far-future weekly occurrences without walking every week', () => {
    const list = occurrencesBetween(
      dateNight,
      new Date('2030-01-01T00:00:00Z'),
      new Date('2030-01-08T00:00:00Z'),
    );
    expect(list).toHaveLength(1);
  });

  it('stops at the repeat end date', () => {
    const list = occurrencesBetween(
      { ...dateNight, repeat_until: '2026-03-27' },
      new Date('2026-03-01T00:00:00Z'),
      new Date('2026-05-01T00:00:00Z'),
    );
    expect(list).toHaveLength(2);
  });

  it('skips months without the day for monthly repeats', () => {
    const monthly = {
      starts_at: '2026-01-31T10:00:00Z',
      ends_at: '2026-01-31T11:00:00Z',
      timezone: 'UTC',
      repeat: 'monthly' as const,
      repeat_until: null,
    };
    const list = occurrencesBetween(
      monthly,
      new Date('2026-01-01T00:00:00Z'),
      new Date('2026-05-31T23:00:00Z'),
    );
    expect(list.map((o) => iso(o.start).slice(0, 10))).toEqual([
      '2026-01-31',
      '2026-03-31',
      '2026-05-31',
    ]);
  });

  it('includes an occurrence that started before the window but is still going', () => {
    const trip = {
      starts_at: '2026-06-01T08:00:00Z',
      ends_at: '2026-06-05T20:00:00Z',
      timezone: 'UTC',
      repeat: 'none' as const,
      repeat_until: null,
    };
    expect(
      occurrencesBetween(trip, new Date('2026-06-03T00:00:00Z'), new Date('2026-06-04T00:00:00Z')),
    ).toHaveLength(1);
  });
});

describe('countdowns', () => {
  it('rolls yearly dates forward', () => {
    expect(nextCountdownDate('2019-03-14', true, '2026-12-09')).toBe('2027-03-14');
    expect(nextCountdownDate('2019-12-25', true, '2026-12-09')).toBe('2026-12-25');
    expect(nextCountdownDate('2019-12-09', true, '2026-12-09')).toBe('2026-12-09');
    expect(nextCountdownDate('2026-01-01', false, '2026-12-09')).toBe('2026-01-01');
  });

  it('finds the next 29 February for leap-day birthdays', () => {
    expect(nextCountdownDate('2000-02-29', true, '2026-12-09')).toBe('2028-02-29');
  });

  it('counts and labels days', () => {
    expect(daysUntil('2026-12-19', '2026-12-09')).toBe(10);
    expect(countdownLabel(0)).toBe('Today');
    expect(countdownLabel(1)).toBe('Tomorrow');
    expect(countdownLabel(12)).toBe('12 days to go');
    expect(countdownLabel(-3)).toBe('3 days ago');
  });
});
