// Weekly numbers for the gym home and the room: streak, volume and sets per muscle.
import { addDays, parseISODate, toISODate } from '@/lib/dates';

/** Monday of the week containing `date` (`YYYY-MM-DD`). */
export function weekStart(date: string = toISODate()): string {
  const d = parseISODate(date) ?? new Date();
  return addDays(date, -((d.getDay() + 6) % 7));
}

/**
 * Weeks in a row in which every one of you trained at least once. This week
 * counts once you both have; until then the streak runs to last week.
 */
export function coupleStreak(
  workouts: { person_id: string; performed_on: string }[],
  people: string[],
  today: string = toISODate(),
): number {
  if (!people.length) return 0;
  const trained = new Map<string, Set<string>>();
  for (const w of workouts) {
    const wk = weekStart(w.performed_on);
    if (!trained.has(wk)) trained.set(wk, new Set());
    trained.get(wk)!.add(w.person_id);
  }
  const everyone = (wk: string) => people.every((p) => trained.get(wk)?.has(p));
  let wk = weekStart(today);
  if (!everyone(wk)) wk = addDays(wk, -7);
  let n = 0;
  while (everyone(wk)) {
    n++;
    wk = addDays(wk, -7);
  }
  return n;
}

type StatSet = {
  performed_on: string;
  exercise_id: string;
  weight_kg: number | null;
  reps: number | null;
  duration_seconds: number | null;
};

/** Total weight × reps per week, oldest first, for the last `weeks` weeks. */
export function weeklyVolume(
  sets: StatSet[],
  weeks: number,
  today: string = toISODate(),
): { week: string; kg: number }[] {
  const first = addDays(weekStart(today), -7 * (weeks - 1));
  const out = Array.from({ length: weeks }, (_, i) => ({ week: addDays(first, 7 * i), kg: 0 }));
  for (const s of sets) {
    if (s.weight_kg == null || s.reps == null) continue;
    const i = out.findIndex((w) => w.week === weekStart(s.performed_on));
    if (i >= 0) out[i]!.kg += s.weight_kg * s.reps;
  }
  return out.map((w) => ({ ...w, kg: Math.round(w.kg) }));
}

/** Sets done this week per muscle group, most first. Sets need reps or time to count. */
export function setsByMuscle(
  sets: StatSet[],
  muscleOf: Map<string, string>,
  today: string = toISODate(),
): { muscle: string; sets: number }[] {
  const from = weekStart(today);
  const counts = new Map<string, number>();
  for (const s of sets) {
    if (s.performed_on < from || s.performed_on > today) continue;
    if (!(s.reps || s.duration_seconds)) continue;
    const m = muscleOf.get(s.exercise_id) ?? 'other';
    counts.set(m, (counts.get(m) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([muscle, n]) => ({ muscle, sets: n }))
    .sort((a, b) => b.sets - a.sets);
}
