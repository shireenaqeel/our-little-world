// Little things the two avatars do together when the room is idle.
// `a` is whoever is on the left, `b` on the right; each faces the other.

import type { Key, Pose } from './rig';

export type Sparkle = 'heart' | 'bigheart' | 'star' | 'note' | 'z';

export type Moment = {
  name: string;
  /** Standing together, both on the sofa, or one of you on your own. */
  where: 'stand' | 'sofa' | 'solo';
  a: Key[];
  b?: Key[];
  /** Little things that float up: from a's head, b's head, or between you. */
  sparkles?: { kind: Sparkle; from: 'a' | 'b' | 'between'; at: number; count?: number }[];
};

/** The same keys with every sideways shift pointing the other way. */
const mirrorDx = (keys: Key[]): Key[] =>
  keys.map(([t, p]) => [t, p.dx === undefined ? p : { ...p, dx: -p.dx }]);

const hug: Key[] = [
  [
    380,
    {
      z: 1,
      dx: 15,
      lean: 6,
      aL: -95,
      eL: -40,
      aR: -70,
      eR: -30,
      eyes: 'closed',
      blush: 1,
      head: 6,
    },
  ],
  [900, { lean: 8, head: 9 }],
  [1400, { lean: 5, head: 5 }],
  [1900, { lean: 8, head: 9 }],
  [2300, { lean: 6 }],
];

const highFive: Key[] = [
  [300, { aR: -165, eR: -12, dx: 4 }],
  [600, { aR: -150, eR: 4, dx: 9, eyes: 'happy', mouth: 'laugh' }],
  [900, { aR: -158 }],
  [1500, {}],
];

function holdHands(lead: 0 | 1): Key[] {
  const keys: Key[] = [
    [300, { turn: lead ? -0.15 : 0.15, aR: -36, eR: -10, gaze: 1, dx: lead ? -5 : 5 }],
  ];
  for (let i = 1; i <= 4; i++) {
    const swing = i % 2 ? 1 : -1;
    keys.push([
      300 + i * 420,
      { aR: -36 + swing * 18, bob: (i + lead) % 2 ? 2 : 0, eyes: 'happy' },
    ]);
  }
  keys.push([2400, { turn: lead ? -0.7 : 0.7, gaze: 0 }]);
  return keys;
}

function feetSwing(offset: number): Key[] {
  const keys: Key[] = [[200, { talk: 1, gaze: 1 }]];
  for (let i = 1; i <= 8; i++)
    keys.push([
      200 + i * 260,
      { kL: (i + offset) % 2 ? 22 : -10, kR: (i + offset) % 2 ? -10 : 22 },
    ]);
  keys.push([2600, { talk: 0, kL: 0, kR: 0, mouth: 'laugh', eyes: 'happy' }], [3100, {}]);
  return keys;
}

function dance(): Key[] {
  const keys: Key[] = [];
  for (let i = 0; i < 6; i++)
    keys.push([
      200 + i * 300,
      {
        lean: i % 2 ? 8 : -8,
        head: i % 2 ? -8 : 8,
        aL: i % 2 ? 60 : 20,
        aR: i % 2 ? -20 : -60,
        bob: i % 2 ? 4 : 0,
        eyes: 'happy',
        mouth: 'grin',
      },
    ]);
  return keys;
}

export const MOMENTS: Moment[] = [
  {
    name: 'hug',
    where: 'stand',
    a: hug,
    b: hug.map(([t, p]) => [t, { ...p, dx: -15, z: 0 }]),
    sparkles: [{ kind: 'heart', from: 'between', at: 0, count: 4 }],
  },
  {
    name: 'nose boop',
    where: 'stand',
    a: [
      [300, { z: 1, dx: 12, lean: 6, aR: -112, eR: -28, mouth: 'grin' }],
      [700, { aR: -120, eR: -36 }],
      [1000, { aR: -110, eR: -24, eyes: 'happy' }],
      [1900, {}],
    ],
    b: [
      [300, { dx: -8, lean: 9, head: 8 }],
      [700, { eyes: 'wide' }],
      [1000, { eyes: 'happy', mouth: 'grin', head: -10, sq: 0.06, blush: 1 }],
      [1300, { sq: 0, head: -4 }],
      [1900, {}],
    ],
    sparkles: [{ kind: 'star', from: 'b', at: 900 }],
  },
  { name: 'hold hands', where: 'stand', a: holdHands(0), b: holdHands(1) },
  {
    name: 'cheek kiss',
    where: 'stand',
    a: [
      [400, { z: 1, dx: 17, lean: 10, head: 10, eyes: 'closed', mouth: 'kiss' }],
      [1000, {}],
      [1300, { dx: 0, lean: 0, head: 0, eyes: 'happy', mouth: 'smile' }],
      [2000, {}],
    ],
    b: [
      [500, { dx: -7 }],
      [1000, { eyes: 'happy', blush: 1.6, mouth: 'grin' }],
      [1200, { bob: 8, aL: 40, aR: -40 }],
      [1400, { bob: 0, aL: 8, aR: -8 }],
      [2100, {}],
    ],
    sparkles: [{ kind: 'heart', from: 'b', at: 1000, count: 3 }],
  },
  {
    name: 'high five',
    where: 'stand',
    a: highFive,
    b: mirrorDx(highFive),
    sparkles: [{ kind: 'star', from: 'between', at: 600 }],
  },
  {
    name: 'head on shoulder',
    where: 'sofa',
    a: [
      [600, { lean: 14, head: 20, hx: 6, eyes: 'closed', blush: 1 }],
      [3200, {}],
    ],
    b: [
      [600, { head: -6, eyes: 'closed', mouth: 'smile' }],
      [3200, {}],
    ],
  },
  {
    name: 'arm around',
    where: 'sofa',
    a: [
      [500, { eyes: 'happy', blush: 1, head: 8, lean: 7 }],
      [2600, {}],
    ],
    b: [
      [500, { aR: -100, eR: 28, lean: 4, head: -6, z: 1 }],
      [2600, {}],
    ],
    sparkles: [{ kind: 'heart', from: 'between', at: 0, count: 2 }],
  },
  { name: 'feet swing', where: 'sofa', a: feetSwing(0), b: feetSwing(1) },
  {
    name: 'sleepy cuddle',
    where: 'sofa',
    a: [
      [400, { mouth: 'yawn', eyes: 'closed', aL: 150, aR: -150, eL: 30, eR: -30 }],
      [
        1000,
        {
          mouth: 'smile',
          aL: 8,
          aR: -8,
          eL: -6,
          eR: 6,
          eyes: 'sleepy',
          head: 16,
          lean: 12,
          hx: 6,
        },
      ],
      [3600, {}],
    ],
    b: [
      [800, { head: -12, eyes: 'closed', mouth: 'flat', hx: -4 }],
      [3600, {}],
    ],
    sparkles: [{ kind: 'z', from: 'a', at: 0, count: 3 }],
  },
  {
    name: 'stretch',
    where: 'solo',
    a: [
      [
        500,
        {
          aL: 160,
          aR: -160,
          eL: -25,
          eR: 25,
          eyes: 'closed',
          mouth: 'yawn',
          bob: 3,
          sq: -0.03,
        },
      ],
      [1200, { aL: 172, aR: -172 }],
      [1600, { aL: 8, aR: -8, eyes: 'happy', mouth: 'smile', bob: 0, sq: 0 }],
    ],
  },
  {
    name: 'little dance',
    where: 'solo',
    a: dance(),
    sparkles: [{ kind: 'note', from: 'a', at: 0, count: 4 }],
  },
];

/** Who faces whom while standing together: a on the left looks right. */
export const FACING_TOGETHER: Record<'a' | 'b', Partial<Pose>> = {
  a: { turn: 0.7 },
  b: { turn: -0.7 },
};

/** How long a move lasts, including its return to rest. */
export const momentLength = (m: Moment) =>
  Math.max(...[m.a, m.b ?? []].map((k) => (k.length ? k[k.length - 1]![0] : 0))) + 380;

/** Someone in the room, as far as picking a moment goes. `x` is in avatar units. */
export type InRoom = { id: string; x: number; seated: boolean; free: boolean };
export type Pick = { moment: Moment; a: string; b?: string; reach: number };

/** How far apart (in avatar units) two people can stand and still meet for a hug. */
export const MEET = { min: 38, max: 125 } as const;

/**
 * Chooses something to do: a moment together when you're both free and close
 * enough, otherwise now and then something on your own. `reach` stretches the
 * steps toward each other to fit the gap between you.
 */
export function pickMoment(people: InRoom[], random: () => number = Math.random): Pick | null {
  const free = people.filter((p) => p.free);
  const any = <T>(xs: T[]) => xs[Math.floor(random() * xs.length)]!;
  if (people.length === 2 && free.length === 2) {
    const [l, r] = [...free].sort((p, q) => p.x - q.x) as [InRoom, InRoom];
    const gap = r.x - l.x;
    const where =
      l.seated && r.seated
        ? 'sofa'
        : !l.seated && !r.seated && gap > MEET.min && gap < MEET.max
          ? 'stand'
          : null;
    if (where && random() < 0.75) {
      const moment = any(MOMENTS.filter((m) => m.where === where));
      const reach = where === 'stand' ? Math.min(2.7, Math.max(0, (gap - 44) / 30)) : 1;
      return { moment, a: l.id, b: r.id, reach };
    }
  }
  const standing = free.filter((p) => !p.seated);
  if (!standing.length) return null;
  return { moment: any(MOMENTS.filter((m) => m.where === 'solo')), a: any(standing).id, reach: 1 };
}

/** The keys with each step toward the other person scaled by `reach`. */
export const withReach = (keys: Key[], reach: number): Key[] =>
  keys.map(([t, p]) => [t, p.dx === undefined ? p : { ...p, dx: p.dx * reach }]);
