import type { Href } from 'expo-router';

import type { ObjectId } from './geometry';

export type ObjectInfo = {
  label: string;
  description: string;
  /** Short name for the label tag drawn in the room. */
  tag: string;
  /** Where the object leads. */
  tab: { href: Href; name: string } | null;
  /** True once the feature is built; otherwise the sheet says it's coming. */
  live?: boolean;
};

export const OBJECT_INFO: Record<ObjectId, ObjectInfo> = {
  fridge: {
    label: 'Fridge door',
    tag: 'Fridge',
    description: 'Groceries, shared lists and little notes.',
    tab: { href: { pathname: '/plans', params: { view: 'lists' } }, name: 'Lists' },
    live: true,
  },
  deck: {
    label: 'Date deck',
    tag: 'Date deck',
    description:
      'Spin for a date idea and say yes or no on your own. The ones you both love become matches.',
    tab: { href: '/dates', name: 'the date deck' },
    live: true,
  },
  letters: {
    label: 'Letters',
    tag: 'Letters',
    description: 'Open-when letters and letters that unlock on a date.',
    tab: { href: '/letters', name: 'Letters' },
    live: true,
  },
  photos: {
    label: 'Photo wall',
    tag: 'Photo wall',
    description: 'Your shared memories, pinned up as polaroids.',
    tab: { href: '/memories', name: 'Memories' },
    live: true,
  },
  calendar: {
    label: 'Calendar',
    tag: 'Calendar',
    description: 'Plans, date nights and countdowns.',
    tab: { href: { pathname: '/plans', params: { view: 'calendar' } }, name: 'Calendar' },
    live: true,
  },
  chores: {
    label: 'Chore board',
    tag: 'Chores',
    description: 'Who does what at home, with a thank-you sticker instead of points.',
    tab: { href: { pathname: '/plans', params: { view: 'lists' } }, name: 'Lists' },
    live: true,
  },
  jar: {
    label: 'Little jar',
    tag: 'Jar',
    description: 'Sweet notes to pull out when you need one.',
    tab: { href: { pathname: '/letters', params: { view: 'jar' } }, name: 'the jar' },
    live: true,
  },
  gym: {
    label: 'Dumbbell rack',
    tag: 'Gym',
    description: 'Log workouts, see your progress and keep your streak going together.',
    tab: { href: '/gym', name: 'the gym' },
    live: true,
  },
  plant: {
    label: 'Our plant',
    tag: 'Plant',
    description:
      'Grows a new leaf as you do things together: the question of the day and your shared goals.',
    tab: { href: '/grow', name: 'Grow together' },
    live: true,
  },
};

export const OBJECT_ORDER: ObjectId[] = [
  'fridge',
  'deck',
  'letters',
  'photos',
  'calendar',
  'chores',
  'jar',
  'gym',
  'plant',
];

export const TAG_LABELS = Object.fromEntries(
  OBJECT_ORDER.map((id) => [id, OBJECT_INFO[id].tag]),
) as Record<ObjectId, string>;
