/** Quick picks for the note box. */
export const QUICK_NOTES = [
  'Miss you 🥺',
  'Thinking of you 💭',
  'Sending a hug 🤗',
  'Proud of you ✨',
  'Can’t wait to see you 🫶',
  'Drink some water 💧',
  'Good luck today 🍀',
  'You’ve got this 💪',
];

export const NOTE_MAX = 200;

const MIN = 60_000;

/**
 * A random time later today for a surprise note: at least 30 minutes from now
 * and, during the day, before 9:30 pm. Late in the evening it falls within the
 * next two hours instead. Never more than 23 hours ahead (the server allows 24).
 */
export function randomLaterToday(now: Date, random: () => number = Math.random): Date {
  const start = now.getTime() + 30 * MIN;
  const evening = new Date(now);
  evening.setHours(21, 30, 0, 0);
  let end = evening.getTime();
  if (end - start < 60 * MIN) end = start + 90 * MIN;
  end = Math.min(end, now.getTime() + 23 * 60 * MIN);
  const at = start + Math.floor(random() * (end - start));
  return new Date(Math.floor(at / MIN) * MIN);
}
