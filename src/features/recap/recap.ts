import { ideaById } from '@/features/dates/ideas';
import { activityInfo } from '@/features/world/check-in';
import { MOOD_EMOJI, type Mood } from '@/features/world/mood';
import { addDays } from '@/lib/dates';

/** What weekly_recap() returns. */
export type Recap = {
  week: string;
  memories: number;
  photos: number;
  cover: string | null;
  notes: { me: number; partner: number };
  letters: number;
  questions: number;
  goals_together: number;
  goal_ticks: { me: number; partner: number };
  matches: string[];
  plans: number;
  lists_done: number;
  workouts: { me: number; partner: number };
  moods: { me: (Mood | null)[] | null; partner: (Mood | null)[] | null };
  top_activity: { me: string | null; partner: string | null };
};

/** Monday of the week a day (YYYY-MM-DD) is in. */
export function mondayOf(day: string): string {
  const wd = new Date(`${day}T00:00:00Z`).getUTCDay();
  return addDays(day, -((wd + 6) % 7));
}

/** The week worth looking at: this one from Sunday on, otherwise last week. */
export function defaultWeek(today: string): string {
  const sunday = new Date(`${today}T00:00:00Z`).getUTCDay() === 0;
  return sunday ? mondayOf(today) : addDays(mondayOf(today), -7);
}

/** Whether Home should show the recap card: Sunday evening to Tuesday. */
export function recapSeason(today: string, hour: number): boolean {
  const wd = new Date(`${today}T00:00:00Z`).getUTCDay();
  return (wd === 0 && hour >= 18) || wd === 1 || wd === 2;
}

export function weekLabel(week: string, locale?: string): string {
  const from = new Date(`${week}T00:00:00Z`);
  const to = new Date(`${addDays(week, 6)}T00:00:00Z`);
  const day = (d: Date) => d.toLocaleDateString(locale, { day: 'numeric', timeZone: 'UTC' });
  const month = (d: Date) => d.toLocaleDateString(locale, { month: 'long', timeZone: 'UTC' });
  return month(from) === month(to)
    ? `${day(from)}–${day(to)} ${month(to)}`
    : `${day(from)} ${month(from)} – ${day(to)} ${month(to)}`;
}

/** The week's weather, one emoji a day (a dot for days without a check-in). */
export function weatherStrip(moods: (Mood | null)[] | null): string {
  return (moods ?? Array<null>(7).fill(null)).map((m) => (m ? MOOD_EMOJI[m] : '·')).join(' ');
}

export type Tile = { emoji: string; value: string; label: string };

/** The stats worth showing, biggest moments first; zeros are left out. */
export function recapTiles(r: Recap, partner: string): Tile[] {
  const plural = (n: number, one: string, many: string) => `${n === 1 ? one : many}`;
  const tiles: (Tile & { weight: number })[] = [
    {
      emoji: '📸',
      value: String(r.memories),
      label: plural(r.memories, 'memory saved', 'memories saved'),
      weight: r.memories * 3,
    },
    {
      emoji: '💬',
      value: String(r.questions),
      label: plural(r.questions, 'question answered together', 'questions answered together'),
      weight: r.questions * 2,
    },
    {
      emoji: '💌',
      value: String(r.notes.me + r.notes.partner),
      label: `little notes (you ${r.notes.me}, ${partner} ${r.notes.partner})`,
      weight: r.notes.me + r.notes.partner,
    },
    {
      emoji: '🌱',
      value: String(r.goals_together),
      label: plural(r.goals_together, 'goal kept side by side', 'goals kept side by side'),
      weight: r.goals_together * 2,
    },
    {
      emoji: '💛',
      value: String(r.matches.length),
      label: plural(r.matches.length, 'new date match', 'new date matches'),
      weight: r.matches.length * 3,
    },
    {
      emoji: '🗓️',
      value: String(r.plans),
      label: plural(r.plans, 'plan on the calendar', 'plans on the calendar'),
      weight: r.plans * 2,
    },
    {
      emoji: '✅',
      value: String(r.lists_done),
      label: plural(r.lists_done, 'thing ticked off a list', 'things ticked off lists'),
      weight: r.lists_done,
    },
    {
      emoji: '✉️',
      value: String(r.letters),
      label: plural(r.letters, 'letter written', 'letters written'),
      weight: r.letters * 3,
    },
    {
      emoji: '🏋️',
      value: String(r.workouts.me + r.workouts.partner),
      label: `workouts (you ${r.workouts.me}, ${partner} ${r.workouts.partner})`,
      weight: r.workouts.me + r.workouts.partner,
    },
  ];
  return tiles
    .filter((t) => t.value !== '0')
    .sort((a, b) => b.weight - a.weight)
    .map(({ weight: _w, ...t }) => t);
}

/** A one-line summary of the week. */
export function recapHeadline(r: Recap): string {
  const total =
    r.memories +
    r.questions +
    r.notes.me +
    r.notes.partner +
    r.goals_together +
    r.matches.length +
    r.plans +
    r.letters;
  const moods = [...(r.moods.me ?? []), ...(r.moods.partner ?? [])].filter(Boolean);
  const rough = moods.filter((m) => m === 'rain' || m === 'storm').length;
  if (total === 0) return 'A quiet week. Next week is a fresh page.';
  if (rough >= 4) return 'A tough week, and you showed up for each other.';
  if (r.memories >= 3) return 'A week full of memories.';
  if (r.questions >= 5) return 'You really talked this week.';
  if (r.goals_together >= 5) return 'Growing together, one day at a time.';
  if (r.notes.me + r.notes.partner >= 8) return 'So many little notes this week.';
  if (total >= 10) return 'What a week together!';
  return 'A sweet little week.';
}

export const matchIdeas = (r: Recap) =>
  r.matches.map((id) => ideaById(id)).filter((i): i is NonNullable<typeof i> => !!i);

export const activityLine = (id: string | null) => {
  const a = activityInfo(id);
  return a ? `${a.emoji} ${a.label}` : null;
};
