import { addDays } from '@/lib/dates';

/** Goals to start from; you can also write your own. */
export const GOAL_IDEAS: { emoji: string; title: string; perWeek: number }[] = [
  { emoji: '📚', title: 'Read 10 pages', perWeek: 7 },
  { emoji: '💧', title: 'Drink 2 litres of water', perWeek: 7 },
  { emoji: '🚶', title: 'Walk for 30 minutes', perWeek: 5 },
  { emoji: '💪', title: 'Work out', perWeek: 3 },
  { emoji: '🧘', title: 'Meditate for 10 minutes', perWeek: 7 },
  { emoji: '🙏', title: 'Tell each other one thing we’re grateful for', perWeek: 7 },
  { emoji: '📵', title: 'No phones at dinner', perWeek: 5 },
  { emoji: '😴', title: 'In bed before midnight', perWeek: 5 },
  { emoji: '🗣️', title: 'Practise a language', perWeek: 5 },
  { emoji: '🍳', title: 'Cook a proper meal', perWeek: 3 },
  { emoji: '💰', title: 'No-spend day', perWeek: 2 },
  { emoji: '💌', title: 'Do something kind for each other', perWeek: 3 },
  { emoji: '🧹', title: 'Ten-minute tidy', perWeek: 5 },
  { emoji: '🌿', title: 'Time outside', perWeek: 5 },
  { emoji: '✍️', title: 'Write in a journal', perWeek: 4 },
  { emoji: '📞', title: 'Call family', perWeek: 1 },
];

export type Check = { goal_id: string; user_id: string; day: string };

/** Monday of the week a day falls in. */
export function weekOf(day: string): string {
  const wd = new Date(`${day}T00:00:00Z`).getUTCDay();
  return addDays(day, -((wd + 6) % 7));
}

/** Where a goal stands for the two of you. */
export function goalProgress(
  goalId: string,
  perWeek: number,
  checks: Check[],
  me: string,
  partner: string | null,
  today: string,
) {
  const mine = new Set<string>();
  const theirs = new Set<string>();
  for (const c of checks) {
    if (c.goal_id !== goalId) continue;
    if (c.user_id === me) mine.add(c.day);
    else if (c.user_id === partner) theirs.add(c.day);
  }
  const week = weekOf(today);
  const inWeek = (days: Set<string>, w: string) =>
    [...days].filter((d) => d >= w && d <= addDays(w, 6)).length;

  let streak = 0;
  if (perWeek >= 7) {
    // Days in a row you both did it; today still counts as "in progress".
    let d = mine.has(today) && theirs.has(today) ? today : addDays(today, -1);
    while (mine.has(d) && theirs.has(d)) {
      streak++;
      d = addDays(d, -1);
    }
  } else {
    // Weeks in a row you both hit the target.
    const met = (w: string) => inWeek(mine, w) >= perWeek && inWeek(theirs, w) >= perWeek;
    let w = met(week) ? week : addDays(week, -7);
    while (met(w)) {
      streak++;
      w = addDays(w, -7);
    }
  }

  return {
    meToday: mine.has(today),
    partnerToday: theirs.has(today),
    myWeek: inWeek(mine, week),
    partnerWeek: inWeek(theirs, week),
    streak,
    unit: perWeek >= 7 ? ('day' as const) : ('week' as const),
  };
}

/** Days in a row you've both answered the question, counting back from today (or yesterday). */
export function questionStreak(bothDays: Set<string>, today: string): number {
  let d = bothDays.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (bothDays.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

/** A point for every day you both answered, and every goal you both did on a day. */
export function growthPoints(bothAnsweredDays: number, checks: Check[], partner: string | null) {
  if (!partner) return bothAnsweredDays;
  const byGoalDay = new Map<string, Set<string>>();
  for (const c of checks) {
    const k = `${c.goal_id}|${c.day}`;
    const s = byGoalDay.get(k) ?? new Set<string>();
    s.add(c.user_id);
    byGoalDay.set(k, s);
  }
  let together = 0;
  for (const s of byGoalDay.values()) if (s.size >= 2) together++;
  return bothAnsweredDays + together;
}

/** How big the plant in your room has grown. */
export function plantStage(points: number) {
  const leaves = Math.min(13, 3 + Math.floor(points / 3));
  const blooms = points >= 30 ? Math.min(6, 1 + Math.floor((points - 30) / 10)) : 0;
  const label =
    points < 3
      ? 'A tiny sprout'
      : points < 12
        ? 'Growing leaves'
        : points < 30
          ? 'Thriving'
          : blooms < 6
            ? 'In bloom'
            : 'In full bloom';
  const next = points < 30 ? 3 - (points % 3) : 10 - ((points - 30) % 10);
  return { leaves, blooms, label, next: blooms >= 6 ? null : next };
}
