import type { Database } from '@/types/database';

export type Mood = Database['public']['Enums']['mood_weather_t'];

/** How you're feeling, drawn as a little weather. */
export const MOODS: { id: Mood; label: string }[] = [
  { id: 'sun', label: 'Great' },
  { id: 'part', label: 'Okay' },
  { id: 'rain', label: 'Low' },
  { id: 'storm', label: 'Stressed' },
  { id: 'rainbow', label: 'Excited' },
  { id: 'sleepy', label: 'Tired' },
];

/** For plain-text places like the home-screen widget. */
export const MOOD_EMOJI: Record<Mood, string> = {
  sun: '☀️',
  part: '⛅',
  rain: '🌧️',
  storm: '⛈️',
  rainbow: '🌈',
  sleepy: '😴',
};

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
