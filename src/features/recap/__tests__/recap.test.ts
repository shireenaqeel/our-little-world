import {
  defaultWeek,
  mondayOf,
  recapHeadline,
  recapSeason,
  recapTiles,
  weatherStrip,
  weekLabel,
  type Recap,
} from '../recap';

const empty: Recap = {
  week: '2026-12-14',
  memories: 0,
  photos: 0,
  cover: null,
  notes: { me: 0, partner: 0 },
  letters: 0,
  questions: 0,
  goals_together: 0,
  goal_ticks: { me: 0, partner: 0 },
  matches: [],
  plans: 0,
  lists_done: 0,
  workouts: { me: 0, partner: 0 },
  moods: { me: null, partner: null },
  top_activity: { me: null, partner: null },
};

describe('weekly recap', () => {
  it('works in Monday-to-Sunday weeks', () => {
    expect(mondayOf('2026-12-19')).toBe('2026-12-14');
    expect(mondayOf('2026-12-20')).toBe('2026-12-14');
    expect(defaultWeek('2026-12-20')).toBe('2026-12-14'); // Sunday: this week
    expect(defaultWeek('2026-12-22')).toBe('2026-12-14'); // Tuesday: last week
    expect(defaultWeek('2026-12-19')).toBe('2026-12-07'); // Saturday: last week
  });

  it('shows on Home from Sunday evening to Tuesday', () => {
    expect(recapSeason('2026-12-20', 17)).toBe(false);
    expect(recapSeason('2026-12-20', 18)).toBe(true);
    expect(recapSeason('2026-12-21', 9)).toBe(true);
    expect(recapSeason('2026-12-23', 9)).toBe(false);
  });

  it('labels weeks, across months too', () => {
    expect(weekLabel('2026-12-14', 'en-GB')).toBe('14–20 December');
    expect(weekLabel('2026-12-28', 'en-GB')).toBe('28 December – 3 January');
  });

  it('draws the week in weather', () => {
    expect(weatherStrip(['sun', null, 'rain', null, null, null, 'rainbow'])).toBe(
      '☀️ · 🌧️ · · · 🌈',
    );
    expect(weatherStrip(null)).toBe('· · · · · · ·');
  });

  it('leaves out zeros and puts the big moments first', () => {
    const tiles = recapTiles(
      { ...empty, memories: 2, notes: { me: 3, partner: 1 }, matches: ['kayak'] },
      'Alex',
    );
    expect(tiles.map((t) => t.emoji)).toEqual(['📸', '💌', '💛']);
    expect(tiles[1]!.label).toBe('little notes (you 3, Alex 1)');
    expect(tiles[2]!.label).toBe('new date match');
  });

  it('sums the week up', () => {
    expect(recapHeadline(empty)).toBe('A quiet week. Next week is a fresh page.');
    expect(recapHeadline({ ...empty, memories: 3 })).toBe('A week full of memories.');
    expect(
      recapHeadline({
        ...empty,
        questions: 1,
        moods: { me: ['rain', 'storm', 'rain', null, null, null, null], partner: ['rain'] },
      }),
    ).toBe('A tough week, and you showed up for each other.');
  });
});
