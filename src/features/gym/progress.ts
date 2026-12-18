// Units and progress maths for the gym tracker. Weights are stored in kg.

export type WeightUnit = 'kg' | 'lb';

const LB_PER_KG = 2.2046226218;

/** A typed weight in the person's unit → kg for storage (2 decimals). */
export function toKg(value: number, unit: WeightUnit): number {
  const kg = unit === 'lb' ? value / LB_PER_KG : value;
  return Math.round(kg * 100) / 100;
}

/** Stored kg → the person's unit, rounded to one decimal. */
export function fromKg(kg: number, unit: WeightUnit): number {
  const v = unit === 'lb' ? kg * LB_PER_KG : kg;
  return Math.round(v * 10) / 10;
}

export function formatWeight(kg: number | null | undefined, unit: WeightUnit): string {
  if (kg == null) return '';
  return `${trimNumber(fromKg(kg, unit))} ${unit}`;
}

export function trimNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

/** Parses what someone typed ("42,5", " 40 ") into a number, or null. */
export function parseNumber(text: string): number | null {
  const t = text.trim().replace(',', '.');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Estimated one-rep max (Epley). Only meaningful for 1–12 reps. */
export function estimatedOneRepMax(kg: number, reps: number): number | null {
  if (!(kg > 0) || !(reps >= 1) || reps > 12) return null;
  if (reps === 1) return kg;
  return Math.round(kg * (1 + reps / 30) * 10) / 10;
}

export type HistorySet = {
  workout_id: string;
  performed_on: string;
  position: number;
  weight_kg: number | null;
  reps: number | null;
  duration_seconds: number | null;
  distance_m: number | null;
};

export type Session = {
  workoutId: string;
  date: string;
  sets: HistorySet[];
  bestKg: number | null;
  bestOneRepMax: number | null;
  volumeKg: number;
  totalSeconds: number;
  totalMetres: number;
};

/** Groups sets into sessions, oldest first. */
export function sessions(sets: HistorySet[]): Session[] {
  const byWorkout = new Map<string, HistorySet[]>();
  for (const s of sets) {
    const list = byWorkout.get(s.workout_id) ?? [];
    list.push(s);
    byWorkout.set(s.workout_id, list);
  }
  const out: Session[] = [];
  for (const [workoutId, list] of byWorkout) {
    list.sort((a, b) => a.position - b.position);
    let bestKg: number | null = null;
    let bestOneRepMax: number | null = null;
    let volumeKg = 0;
    let totalSeconds = 0;
    let totalMetres = 0;
    for (const s of list) {
      if (s.weight_kg != null && (bestKg == null || s.weight_kg > bestKg)) bestKg = s.weight_kg;
      if (s.weight_kg != null && s.reps != null) {
        volumeKg += s.weight_kg * s.reps;
        const e = estimatedOneRepMax(s.weight_kg, s.reps);
        if (e != null && (bestOneRepMax == null || e > bestOneRepMax)) bestOneRepMax = e;
      }
      totalSeconds += s.duration_seconds ?? 0;
      totalMetres += s.distance_m ?? 0;
    }
    out.push({
      workoutId,
      date: list[0]!.performed_on,
      sets: list,
      bestKg,
      bestOneRepMax,
      volumeKg: Math.round(volumeKg),
      totalSeconds,
      totalMetres,
    });
  }
  return out.sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? -1 : 1));
}

export type Records = {
  bestKg: { value: number; date: string } | null;
  bestOneRepMax: { value: number; date: string } | null;
  mostReps: { value: number; date: string } | null;
  /** Change in best weight between the first and the latest session. */
  changeKg: number | null;
};

export function records(list: Session[]): Records {
  let bestKg: Records['bestKg'] = null;
  let bestOneRepMax: Records['bestOneRepMax'] = null;
  let mostReps: Records['mostReps'] = null;
  for (const s of list) {
    if (s.bestKg != null && (!bestKg || s.bestKg > bestKg.value))
      bestKg = { value: s.bestKg, date: s.date };
    if (s.bestOneRepMax != null && (!bestOneRepMax || s.bestOneRepMax > bestOneRepMax.value)) {
      bestOneRepMax = { value: s.bestOneRepMax, date: s.date };
    }
    for (const set of s.sets) {
      if (set.reps != null && (!mostReps || set.reps > mostReps.value)) {
        mostReps = { value: set.reps, date: s.date };
      }
    }
  }
  const weighted = list.filter((s) => s.bestKg != null);
  const changeKg =
    weighted.length >= 2
      ? Math.round((weighted[weighted.length - 1]!.bestKg! - weighted[0]!.bestKg!) * 100) / 100
      : null;
  return { bestKg, bestOneRepMax, mostReps, changeKg };
}

/** True when this session set a new best weight compared with every earlier one. */
export function isPersonalBest(list: Session[], index: number): boolean {
  const s = list[index];
  if (!s || s.bestKg == null) return false;
  return list.slice(0, index).every((p) => p.bestKg == null || p.bestKg < s.bestKg!);
}

/** "40 kg × 10" / "12 reps" / "20 min · 3.2 km" for one set. */
export function describeSet(
  s: Omit<HistorySet, 'workout_id' | 'performed_on' | 'position'>,
  unit: WeightUnit,
) {
  const parts: string[] = [];
  if (s.weight_kg != null && s.reps != null)
    parts.push(`${formatWeight(s.weight_kg, unit)} × ${s.reps}`);
  else if (s.weight_kg != null) parts.push(formatWeight(s.weight_kg, unit));
  else if (s.reps != null) parts.push(`${s.reps} reps`);
  if (s.duration_seconds) parts.push(`${trimNumber(Math.round(s.duration_seconds / 6) / 10)} min`);
  if (s.distance_m) parts.push(`${trimNumber(Math.round(s.distance_m / 100) / 10)} km`);
  return parts.join(' · ');
}

// ---------------------------------------------------------------- progression coach

export type RepRange = { min: number; max: number };

/** Rep range used when an exercise doesn't have its own. */
export function defaultRepRange(kind: string): RepRange | null {
  if (kind === 'cardio') return null;
  if (kind === 'free_weight') return { min: 6, max: 10 };
  if (kind === 'bodyweight') return { min: 8, max: 15 };
  return { min: 8, max: 12 };
}

/** The usual smallest jump, in the person's unit: plates for free weights, pins for stacks. */
export function weightStep(kind: string, unit: WeightUnit): number {
  const stack = kind === 'machine' || kind === 'cable';
  if (unit === 'lb') return stack ? 10 : 5;
  return stack ? 5 : 2.5;
}

export type Suggestion =
  | { type: 'add_weight'; weightKg: number; reps: number; sets: number; lastReps: number }
  | { type: 'add_reps'; weightKg: number | null; reps: number; sets: number }
  | { type: 'hold'; weightKg: number | null; reps: number; sets: number };

/**
 * Double progression: keep the weight and add reps until every set at the top
 * weight reaches the top of the range, then add one step of weight and start
 * again at the bottom of the range. Returns null when there's nothing to go on.
 */
export function suggestNext(
  last: Pick<HistorySet, 'weight_kg' | 'reps'>[],
  range: RepRange | null,
  kind: string,
  unit: WeightUnit,
): Suggestion | null {
  if (!range) return null;
  const working = last.filter((s) => s.reps != null && s.reps > 0);
  if (!working.length) return null;

  const weights = working.map((s) => s.weight_kg).filter((w): w is number => w != null && w > 0);
  const topKg = weights.length ? Math.max(...weights) : null;
  const atTop = topKg == null ? working : working.filter((s) => s.weight_kg === topKg);
  const reps = atTop.map((s) => s.reps!);
  const lowest = Math.min(...reps);
  const sets = working.length;

  if (topKg == null) {
    // Bodyweight with nothing added: beat last time's best set by a rep.
    return { type: 'add_reps', weightKg: null, reps: Math.max(...reps) + 1, sets };
  }
  if (lowest >= range.max) {
    const step = weightStep(kind, unit);
    const current = fromKg(topKg, unit);
    const next = Math.round((Math.floor(current / step + 1e-9) + 1) * step * 100) / 100;
    return {
      type: 'add_weight',
      weightKg: toKg(next, unit),
      reps: range.min,
      sets,
      lastReps: lowest,
    };
  }
  if (lowest < range.min) {
    return { type: 'hold', weightKg: topKg, reps: range.min, sets };
  }
  return { type: 'add_reps', weightKg: topKg, reps: Math.min(lowest + 1, range.max), sets };
}

/** True when a weight beats the best one on record (and there was one). */
export function beatsBest(weightKg: number | null, bestKg: number | null | undefined): boolean {
  return weightKg != null && bestKg != null && weightKg > bestKg;
}
