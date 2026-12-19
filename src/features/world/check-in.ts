import { currentMood, type Mood } from './mood';

/** What you're up to right now. Ids are stored; keep them stable. */
export const ACTIVITIES = [
  { id: 'working', emoji: '💻', label: 'Working' },
  { id: 'studying', emoji: '📚', label: 'Studying' },
  { id: 'gym', emoji: '🏋️', label: 'At the gym' },
  { id: 'commuting', emoji: '🚌', label: 'On the way' },
  { id: 'eating', emoji: '🍜', label: 'Eating' },
  { id: 'cooking', emoji: '🍳', label: 'Cooking' },
  { id: 'chilling', emoji: '🛋️', label: 'Chilling' },
  { id: 'out', emoji: '🎉', label: 'Out with friends' },
  { id: 'watching', emoji: '🍿', label: 'Watching something' },
  { id: 'reading', emoji: '📖', label: 'Reading' },
  { id: 'gaming', emoji: '🎮', label: 'Gaming' },
  { id: 'shopping', emoji: '🛍️', label: 'Shopping' },
  { id: 'travelling', emoji: '✈️', label: 'Travelling' },
  { id: 'free', emoji: '📞', label: 'Free to talk' },
  { id: 'busy', emoji: '🔕', label: 'Busy, reply later' },
  { id: 'missing_you', emoji: '🥺', label: 'Missing you' },
  { id: 'sleeping', emoji: '😴', label: 'Off to sleep' },
] as const;

export type ActivityId = (typeof ACTIVITIES)[number]['id'];

export const activityInfo = (id: string | null | undefined) =>
  ACTIVITIES.find((a) => a.id === id) ?? null;

export const ENERGY = [
  { level: 1, label: 'Running on empty' },
  { level: 2, label: 'Low battery' },
  { level: 3, label: 'Getting by' },
  { level: 4, label: 'Charged' },
  { level: 5, label: 'Full power' },
] as const;

export const energyLabel = (n: number) => ENERGY.find((e) => e.level === n)?.label ?? '';

/** A battery drawn in text: ▰▰▰▱▱. */
export const energyBar = (n: number) => '▰'.repeat(n) + '▱'.repeat(5 - n);

/** What you're up to wears off after this long. */
export const STATUS_HOURS = 6;

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Today's energy, or null once the day has turned. */
export function currentEnergy(
  energy: number | null,
  setAt: string | null,
  now: Date = new Date(),
): number | null {
  if (!energy || !setAt) return null;
  const at = new Date(setAt);
  if (Number.isNaN(at.getTime())) return null;
  return dayKey(at) === dayKey(now) ? energy : null;
}

/** What they're up to and their line, for six hours after they said it. */
export function currentStatus(
  activity: string | null,
  text: string | null,
  setAt: string | null,
  now: Date = new Date(),
): { activity: (typeof ACTIVITIES)[number] | null; text: string | null } | null {
  if ((!activity && !text) || !setAt) return null;
  const at = new Date(setAt).getTime();
  if (Number.isNaN(at)) return null;
  const age = now.getTime() - at;
  if (age < -60_000 || age > STATUS_HOURS * 3_600_000) return null;
  return { activity: activityInfo(activity), text: text || null };
}

type Shared = {
  mood: Mood | null;
  moodSetAt: string | null;
  energy: number | null;
  energySetAt: string | null;
  activity: string | null;
  statusText: string | null;
  statusSetAt: string | null;
};

/** Everything someone has shared that's still fresh. */
export function snapshot(m: Shared, now: Date = new Date()) {
  return {
    mood: currentMood(m.mood, m.moodSetAt, now),
    energy: currentEnergy(m.energy, m.energySetAt, now),
    status: currentStatus(m.activity, m.statusText, m.statusSetAt, now),
    at:
      [m.moodSetAt, m.statusSetAt]
        .filter((x): x is string => !!x)
        .sort()
        .pop() ?? null,
  };
}
