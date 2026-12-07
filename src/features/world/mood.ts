import type { Database } from '@/types/database';

export type Mood = Database['public']['Enums']['mood_weather_t'];

export const MOODS: { id: Mood; label: string }[] = [
  { id: 'sun', label: 'Sunny' },
  { id: 'part', label: 'A bit cloudy' },
  { id: 'rain', label: 'Rainy' },
  { id: 'storm', label: 'Stormy' },
  { id: 'rainbow', label: 'Rainbow' },
  { id: 'sleepy', label: 'Sleepy' },
];

export const moodLabel = (m: Mood) => MOODS.find((x) => x.id === m)?.label ?? m;

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/**
 * Today's mood, or null. A mood set on an earlier day (on this device's
 * calendar) has worn off and counts as unset.
 */
export function currentMood(
  mood: Mood | null,
  setAt: string | null,
  now: Date = new Date(),
): Mood | null {
  if (!mood || !setAt) return null;
  const at = new Date(setAt);
  if (Number.isNaN(at.getTime())) return null;
  return dayKey(at) === dayKey(now) ? mood : null;
}
