import { LIBRARY, libraryEntry, searchLibrary } from '../library';
import { beatsBest, defaultRepRange, fromKg, suggestNext, weightStep } from '../progress';

const s = (weight_kg: number | null, reps: number | null) => ({ weight_kg, reps });
const range = { min: 8, max: 12 };

describe('suggestNext (double progression)', () => {
  it('adds weight once every set reaches the top of the range', () => {
    expect(suggestNext([s(60, 12), s(60, 12), s(60, 13)], range, 'machine', 'kg')).toEqual({
      type: 'add_weight',
      weightKg: 65,
      reps: 8,
      sets: 3,
      lastReps: 12,
    });
  });

  it('uses plate-sized jumps for free weights', () => {
    const next = suggestNext([s(40, 12), s(40, 12)], range, 'free_weight', 'kg');
    expect(next).toMatchObject({ type: 'add_weight', weightKg: 42.5 });
  });

  it('rounds up to the next step from an odd weight', () => {
    expect(suggestNext([s(61, 12)], range, 'machine', 'kg')).toMatchObject({ weightKg: 65 });
  });

  it('steps in pounds for people who lift in pounds', () => {
    const kg100lb = Math.round((100 / 2.2046226218) * 100) / 100;
    const next = suggestNext([s(kg100lb, 12), s(kg100lb, 12)], range, 'cable', 'lb');
    expect(next?.type).toBe('add_weight');
    expect(fromKg(next!.weightKg!, 'lb')).toBe(110);
  });

  it('adds a rep to the weakest set while still in the range', () => {
    expect(suggestNext([s(60, 12), s(60, 10), s(60, 9)], range, 'machine', 'kg')).toEqual({
      type: 'add_reps',
      weightKg: 60,
      reps: 10,
      sets: 3,
    });
  });

  it('only judges the sets at the top weight', () => {
    // A light warm-up set doesn't hold back the jump.
    const next = suggestNext([s(30, 5), s(60, 12), s(60, 12)], range, 'machine', 'kg');
    expect(next).toMatchObject({ type: 'add_weight', weightKg: 65 });
  });

  it('holds the weight when a set fell below the range', () => {
    expect(suggestNext([s(70, 8), s(70, 6)], range, 'machine', 'kg')).toEqual({
      type: 'hold',
      weightKg: 70,
      reps: 8,
      sets: 2,
    });
  });

  it('asks for one more rep on unweighted bodyweight moves', () => {
    expect(suggestNext([s(null, 10), s(null, 8)], range, 'bodyweight', 'kg')).toEqual({
      type: 'add_reps',
      weightKg: null,
      reps: 11,
      sets: 2,
    });
  });

  it('has nothing to say without reps or for cardio', () => {
    expect(suggestNext([s(60, null)], range, 'machine', 'kg')).toBeNull();
    expect(suggestNext([], range, 'machine', 'kg')).toBeNull();
    expect(suggestNext([s(null, 10)], null, 'cardio', 'kg')).toBeNull();
  });
});

describe('ranges, steps and bests', () => {
  it('picks sensible defaults per kind', () => {
    expect(defaultRepRange('cardio')).toBeNull();
    expect(defaultRepRange('free_weight')).toEqual({ min: 6, max: 10 });
    expect(defaultRepRange('machine')).toEqual({ min: 8, max: 12 });
    expect(weightStep('machine', 'kg')).toBe(5);
    expect(weightStep('free_weight', 'lb')).toBe(5);
  });

  it('only celebrates beating an existing best', () => {
    expect(beatsBest(62.5, 60)).toBe(true);
    expect(beatsBest(60, 60)).toBe(false);
    expect(beatsBest(60, null)).toBe(false);
    expect(beatsBest(null, 60)).toBe(false);
  });
});

describe('exercise library', () => {
  it('has unique names that fit the database limits', () => {
    const names = LIBRARY.map((x) => x.name.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
    for (const x of LIBRARY) {
      expect(x.name.length).toBeLessThanOrEqual(60);
      if (x.reps) expect(x.reps[0]).toBeLessThanOrEqual(x.reps[1]);
      if (x.kind === 'cardio') expect(x.reps).toBeUndefined();
    }
    expect(LIBRARY.length).toBeGreaterThanOrEqual(100);
  });

  it('finds entries by part of the name, ignoring case', () => {
    expect(searchLibrary('LEG PRESS').map((x) => x.name)).toContain('Leg press');
    expect(libraryEntry('  lat pulldown ')?.kind).toBe('cable');
  });
});
