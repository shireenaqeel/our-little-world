import { coupleStreak, setsByMuscle, weeklyVolume, weekStart } from '../stats';

// 2026-12-18 is a Friday; its week starts Monday 2026-12-14.
const today = '2026-12-18';
const w = (person_id: string, performed_on: string) => ({ person_id, performed_on });

describe('weekStart', () => {
  it('finds the Monday', () => {
    expect(weekStart('2026-12-18')).toBe('2026-12-14');
    expect(weekStart('2026-12-14')).toBe('2026-12-14');
    expect(weekStart('2026-12-20')).toBe('2026-12-14'); // Sunday
  });
});

describe('coupleStreak', () => {
  const people = ['a', 'b'];
  it('counts weeks in a row where you both trained', () => {
    const list = [
      w('a', '2026-12-15'),
      w('b', '2026-12-17'),
      w('a', '2026-12-08'),
      w('b', '2026-12-13'),
      w('a', '2026-12-01'),
      w('b', '2026-12-02'),
    ];
    expect(coupleStreak(list, people, today)).toBe(3);
  });

  it('doesn’t break while this week is still in progress', () => {
    const list = [w('a', '2026-12-15'), w('a', '2026-12-09'), w('b', '2026-12-10')];
    expect(coupleStreak(list, people, today)).toBe(1);
  });

  it('stops at a week one of you missed', () => {
    const list = [
      w('a', '2026-12-15'),
      w('b', '2026-12-16'),
      w('a', '2026-12-09'),
      w('a', '2026-12-02'),
      w('b', '2026-12-03'),
    ];
    expect(coupleStreak(list, people, today)).toBe(1);
  });

  it('is zero with nothing logged or nobody to count', () => {
    expect(coupleStreak([], people, today)).toBe(0);
    expect(coupleStreak([w('a', today)], [], today)).toBe(0);
  });
});

const s = (
  performed_on: string,
  exercise_id: string,
  weight_kg: number | null,
  reps: number | null,
) => ({
  performed_on,
  exercise_id,
  weight_kg,
  reps,
  duration_seconds: null,
});

describe('weeklyVolume', () => {
  it('adds weight × reps into weeks, oldest first, with empty weeks as zero', () => {
    const out = weeklyVolume(
      [
        s('2026-12-15', 'x', 50, 10),
        s('2026-12-16', 'x', 60, 5),
        s('2026-12-01', 'x', 20, 10),
        s('2026-12-15', 'x', null, 10),
      ],
      3,
      today,
    );
    expect(out).toEqual([
      { week: '2026-11-30', kg: 200 },
      { week: '2026-12-07', kg: 0 },
      { week: '2026-12-14', kg: 800 },
    ]);
  });
});

describe('setsByMuscle', () => {
  it('counts this week’s done sets per muscle, most first', () => {
    const muscles = new Map([
      ['bench', 'chest'],
      ['row', 'back'],
    ]);
    const out = setsByMuscle(
      [
        s('2026-12-15', 'bench', 60, 8),
        s('2026-12-15', 'bench', 60, 8),
        s('2026-12-16', 'row', 50, 10),
        s('2026-12-16', 'row', null, null), // not done yet
        s('2026-12-10', 'row', 50, 10), // last week
      ],
      muscles,
      today,
    );
    expect(out).toEqual([
      { muscle: 'chest', sets: 2 },
      { muscle: 'back', sets: 1 },
    ]);
  });
});
