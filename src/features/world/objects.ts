import type { Href } from 'expo-router';

import type { ObjectId } from './geometry';

export type ObjectInfo = {
  label: string;
  description: string;
  /** Short name for the label tag drawn in the room. */
  tag: string;
  /** Where the feature lives today, until the object opens it directly. */
  tab: { href: Href; name: string } | null;
};

export const OBJECT_INFO: Record<ObjectId, ObjectInfo> = {
  fridge: {
    label: 'Fridge door',
    tag: 'Fridge',
    description: 'Groceries, shared lists and little notes.',
    tab: { href: { pathname: '/plans', params: { view: 'lists' } }, name: 'Lists' },
  },
  deck: {
    label: 'Date deck',
    tag: 'Date deck',
    description: 'Swipe through date ideas. Only the ones you both like are shown together.',
    tab: { href: '/discover', name: 'Discover' },
  },
  letters: {
    label: 'Letters',
    tag: 'Letters',
    description: 'Open-when letters and letters that unlock on a date.',
    tab: null,
  },
  photos: {
    label: 'Photo wall',
    tag: 'Photo wall',
    description: 'Your shared memories, pinned up as polaroids.',
    tab: { href: '/memories', name: 'Memories' },
  },
  calendar: {
    label: 'Calendar',
    tag: 'Calendar',
    description: 'Plans, date nights and countdowns.',
    tab: { href: { pathname: '/plans', params: { view: 'calendar' } }, name: 'Calendar' },
  },
  chores: {
    label: 'Chore board',
    tag: 'Chores',
    description: 'Who does what at home, with a thank-you sticker instead of points.',
    tab: { href: { pathname: '/plans', params: { view: 'lists' } }, name: 'Lists' },
  },
  jar: {
    label: 'Little jar',
    tag: 'Jar',
    description: 'Sweet notes to pull out when you need one.',
    tab: null,
  },
  plant: {
    label: 'Our plant',
    tag: 'Plant',
    description: 'Grows a new leaf as you do things together.',
    tab: null,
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
  'plant',
];

export const TAG_LABELS = Object.fromEntries(
  OBJECT_ORDER.map((id) => [id, OBJECT_INFO[id].tag]),
) as Record<ObjectId, string>;
