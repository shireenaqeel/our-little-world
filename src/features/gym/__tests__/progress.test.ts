import {
  describeSet,
  estimatedOneRepMax,
  formatWeight,
  fromKg,
  isPersonalBest,
  parseNumber,
  records,
  sessions,
  toKg,
  type HistorySet,
} from '../progress';

const set = (over: Partial<HistorySet>): HistorySet => ({
  workout_id: 'w1',
  performed_on: '2026-12-01',
  position: 0,
  weight_kg: null,
  reps: null,
  duration_seconds: null,
  distance_m: null,
  ...over,
});

describe('units', () => {
  it('round-trips pounds without drift', () => {
    expect(toKg(100, 'lb')).toBe(45.36);
    expect(fromKg(toKg(100, 'lb'), 'lb')).toBe(100);
    expect(fromKg(toKg(225, 'lb'), 'lb')).toBe(225);
    expect(toKg(42.5, 'kg')).toBe(42.5);
  });

  it('formats for display', () => {
    expect(formatWeight(40, 'kg')).toBe('40 kg');
    expect(formatWeight(42.5, 'kg')).toBe('42.5 kg');
    expect(formatWeight(20, 'lb')).toBe('44.1 lb');
    expect(formatWeight(null, 'kg')).toBe('');
  });

  it('reads what people type', () => {
    expect(parseNumber(' 42,5 ')).toBe(42.5);
    expect(parseNumber('40')).toBe(40);
    expect(parseNumber('')).toBeNull();
    expect(parseNumber('abc')).toBeNull();
    expect(parseNumber('-3')).toBeNull();
  });
});

describe('estimatedOneRepMax', () => {
  it('uses Epley for a sensible rep range', () => {
    expect(estimatedOneRepMax(100, 1)).toBe(100);
    expect(estimatedOneRepMax(100, 10)).toBe(133.3);
    expect(estimatedOneRepMax(100, 20)).toBeNull();
    expect(estimatedOneRepMax(0, 5)).toBeNull();
  });
});

describe('sessions and records', () => {
  const history = [
    set({ workout_id: 'b', performed_on: '2026-12-08', position: 1, weight_kg: 95, reps: 6 }),
    set({ workout_id: 'a', performed_on: '2026-12-01', position: 0, weight_kg: 80, reps: 10 }),
    set({ workout_id: 'a', performed_on: '2026-12-01', position: 1, weight_kg: 90, reps: 8 }),
    set({ workout_id: 'b', performed_on: '2026-12-08', position: 0, weight_kg: 85, reps: 12 }),
    set({ workout_id: 'c', performed_on: '2026-12-05', position: 0, weight_kg: 85, reps: 10 }),
  ];
  const list = sessions(history);

  it('groups by workout, oldest first, sets in order', () => {
    expect(list.map((s) => s.date)).toEqual(['2026-12-01', '2026-12-05', '2026-12-08']);
    expect(list[2]!.sets.map((s) => s.weight_kg)).toEqual([85, 95]);
    expect(list[0]!.bestKg).toBe(90);
    expect(list[0]!.volumeKg).toBe(80 * 10 + 90 * 8);
  });

  it('finds records and progress', () => {
    const r = records(list);
    expect(r.bestKg).toEqual({ value: 95, date: '2026-12-08' });
    expect(r.mostReps).toEqual({ value: 12, date: '2026-12-08' });
    expect(r.bestOneRepMax?.value).toBe(119); // 85 × (1 + 12/30)
    expect(r.changeKg).toBe(5);
  });

  it('marks sessions that beat every earlier one', () => {
    expect(list.map((_, i) => isPersonalBest(list, i))).toEqual([true, false, true]);
  });

  it('handles cardio and bodyweight', () => {
    const c = sessions([
      set({ duration_seconds: 1200, distance_m: 3200 }),
      set({ position: 1, reps: 15 }),
    ]);
    expect(c[0]!.bestKg).toBeNull();
    expect(c[0]!.totalSeconds).toBe(1200);
    expect(records(c).changeKg).toBeNull();
  });
});

describe('describeSet', () => {
  it('reads naturally', () => {
    expect(describeSet(set({ weight_kg: 40, reps: 10 }), 'kg')).toBe('40 kg × 10');
    expect(describeSet(set({ reps: 12 }), 'kg')).toBe('12 reps');
    expect(describeSet(set({ duration_seconds: 1200, distance_m: 3200 }), 'kg')).toBe(
      '20 min · 3.2 km',
    );
  });
});
