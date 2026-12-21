// Where avatars go in the room, how they get there, and what they stand behind.
// Everything is in floor units (u, v), like geometry.ts.

import {
  FURNITURE,
  OBJECTS,
  P,
  WALK,
  boxFaces,
  tagRect,
  up,
  type Box,
  type ObjectId,
  type Pt,
  type Rect,
} from './geometry';

/** A place in the room. `seat` means sitting on the sofa at that u. */
export type Spot = { u: number; v: number; seat?: boolean };
export type Pose = 'stand' | 'sit' | 'wave';

export const SOFA: Box = { u: 0.24, v: 0, w: 0.49, d: 0.16, h: 86 };
export const SEAT_H = 34;
/** The front edge of the seat; a sitting avatar's knees are here. */
export const SEAT_FRONT_V = 0.155;
/** Two places to sit, left and right of the throw. */
export const SEATS = [0.385, 0.585] as const;
export const seat = (i: 0 | 1): Spot => ({ u: SEATS[i], v: SEAT_FRONT_V, seat: true });

/** Spots that mean something for the partner's avatar. */
export const SPOTS = {
  me: { u: 0.22, v: 0.78 },
  partner: { u: 0.7, v: 0.62 },
  /** Just inside the front door, for when you're apart. */
  door: { u: 0.9, v: 0.64 },
  /** Beside the fridge, where notes are left. */
  fridge: { u: 0.7, v: 0.31 },
} satisfies Record<string, Spot>;

type Area = { u0: number; u1: number; v0: number; v1: number };
const around = (b: Box, m: number, extra: Partial<Area> = {}): Area => ({
  u0: b.u - m,
  u1: b.u + b.w + m,
  v0: b.v - m,
  v1: b.v + b.d + m,
  ...extra,
});

// Floor you can't stand on.
const MARGIN = 0.03;
export const OBSTACLES: Area[] = [
  // The table is low and an avatar is tall: standing close in front of it or to
  // its left, the body would be drawn across the table top. Keep more room there.
  around(FURNITURE.table, MARGIN, {
    u0: FURNITURE.table.u - 0.07,
    v1: FURNITURE.table.v + FURNITURE.table.d + 0.09,
  }),
  // The gym rack with its kettlebell.
  around(FURNITURE.rack, MARGIN, { u0: 0, v1: 0.72 }),
  // Every theme puts its own floor pieces along the right wall under the calendar
  // (plants, a pouf, a beanbag, a record crate, a surfboard, a reading nook; see
  // build_signature_pieces in tools/room-art). They're part of the room picture,
  // so an avatar standing among them would be drawn over them.
  { u0: 0.84, u1: 1, v0: 0.22, v1: 0.62 },
];

const inside = (a: Area, u: number, v: number) => u > a.u0 && u < a.u1 && v > a.v0 && v < a.v1;
const clampWalk = (u: number, v: number): Spot => ({
  u: Math.min(WALK.uMax, Math.max(WALK.uMin, u)),
  v: Math.min(WALK.vMax, Math.max(WALK.vMin, v)),
});

/** Moves a spot out of any furniture to the nearest free edge. */
export function freeSpot(s: Spot): Spot {
  for (const a of OBSTACLES) {
    if (!inside(a, s.u, s.v)) continue;
    const options = [
      { u: a.u0, v: s.v },
      { u: a.u1, v: s.v },
      { u: s.u, v: a.v0 },
      { u: s.u, v: a.v1 },
    ]
      .map((o) => clampWalk(o.u, o.v))
      .filter((o) => !OBSTACLES.some((b) => inside(b, o.u, o.v)));
    const best = options.sort((p, q) => dist(p, s) - dist(q, s))[0];
    if (best) return best;
  }
  return s;
}

/** Distance on screen, in room units. */
export function dist(a: Spot, b: Spot) {
  const [ax, ay] = P(a.u, a.v);
  const [bx, by] = P(b.u, b.v);
  return Math.hypot(bx - ax, by - ay);
}

/** Does the segment a→b pass through the inside of the area? */
function crosses(a: Spot, b: Spot, r: Area) {
  let t0 = 0;
  let t1 = 1;
  const du = b.u - a.u;
  const dv = b.v - a.v;
  for (const [p, q] of [
    [-du, a.u - r.u0],
    [du, r.u1 - a.u],
    [-dv, a.v - r.v0],
    [dv, r.v1 - a.v],
  ] as const) {
    if (p === 0) {
      if (q <= 0) return false;
      continue;
    }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
    if (t0 >= t1) return false;
  }
  return t1 - t0 > 1e-9;
}

const clear = (path: Spot[]) =>
  path.every((p, i) => i === 0 || OBSTACLES.every((r) => !crosses(path[i - 1]!, p, r)));
const length = (path: Spot[]) => path.reduce((n, p, i) => (i ? n + dist(path[i - 1]!, p) : 0), 0);

/** Floor route from a to b that goes round the furniture. Excludes a. */
function route(a: Spot, b: Spot): Spot[] {
  if (clear([a, b])) return [b];
  const corners = OBSTACLES.flatMap((r) => {
    const e = 0.01;
    return [
      { u: r.u0 - e, v: r.v0 - e },
      { u: r.u1 + e, v: r.v0 - e },
      { u: r.u1 + e, v: r.v1 + e },
      { u: r.u0 - e, v: r.v1 + e },
    ];
  }).filter((c) => c.u >= WALK.uMin && c.u <= WALK.uMax && c.v >= WALK.vMin && c.v <= WALK.vMax);
  const tries = [
    ...corners.map((c) => [a, c, b]),
    ...corners.flatMap((c) => corners.filter((d) => d !== c).map((d) => [a, c, d, b])),
  ].filter(clear);
  tries.sort((p, q) => length(p) - length(q));
  return tries[0] ? tries[0].slice(1) : [b];
}

/** The steps an avatar takes from one spot to another, ending at `to`. */
export function walkPath(from: Spot, to: Spot): Spot[] {
  if (from.seat && to.seat && from.u === to.u) return [to];
  const steps: Spot[] = [];
  let at = from;
  if (from.seat) {
    // Hop down in front of the sofa first.
    at = { u: from.u, v: WALK.vMin };
    steps.push(at);
  }
  steps.push(...route(at, to.seat ? { u: to.u, v: WALK.vMin } : to));
  if (to.seat) steps.push(to);
  return steps;
}

/** Milliseconds to walk a path at a relaxed pace. */
export function pathTime(from: Spot, path: Spot[]) {
  return path.reduce((ms, p, i) => ms + stepTime(i ? path[i - 1]! : from, p), 0);
}
export const stepTime = (a: Spot, b: Spot) =>
  Math.min(1600, Math.max(a.seat || b.seat ? 300 : 250, (dist(a, b) / 240) * 1000));

/** How tall a standing avatar is drawn, in room units. */
export const FIGURE_H = 113;

/** Roughly where an avatar's body is on screen, in room units. */
export function figureRect(s: Spot): Rect {
  const w = FIGURE_H * 0.6;
  // A sitting avatar's feet hang over the front of the seat.
  const [x, bottom] = s.seat ? up(P(s.u, s.v), SEAT_H - FIGURE_H * 0.12) : P(s.u, s.v);
  return { x: x - w / 2, y: bottom - FIGURE_H, w, h: FIGURE_H };
}

const overlap = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** The room labels an avatar is standing under, so they can step back. */
export function tagsOver(spots: Spot[], labels: Record<ObjectId, string>): ObjectId[] {
  const bodies = spots.map(figureRect);
  return OBJECTS.filter((o) => bodies.some((b) => overlap(b, tagRect(o.tag, labels[o.id])))).map(
    (o) => o.id,
  );
}

/** Half an avatar's body width, in floor units along the screen. */
const HALF_BODY = 0.09;

/**
 * Is an avatar standing at (u, v) hidden behind the piece where they overlap?
 * You're in front if you're past its front or left face (the two faces you
 * can see); otherwise you're behind it, if you overlap on screen at all.
 */
export function isBehind(u: number, v: number, b: Box) {
  const s = u + v;
  const overlaps = s + HALF_BODY > b.u + b.v && s - HALF_BODY < b.u + b.w + b.v + b.d;
  return overlaps && v < b.v + b.d && u > b.u;
}

/** The pieces drawn over an avatar when it walks behind them. */
export const FRONT_PIECES = {
  table: FURNITURE.table,
  gym: { ...FURNITURE.rack, d: 0.68 - FURNITURE.rack.v + 0.04 },
} satisfies Record<string, Box>;
export type FrontPiece = keyof typeof FRONT_PIECES;

export function piecesInFront(u: number, v: number): FrontPiece[] {
  return (Object.keys(FRONT_PIECES) as FrontPiece[]).filter((k) => isBehind(u, v, FRONT_PIECES[k]));
}

/** Where someone's avatar should be when you haven't moved it yourself. */
export function restingSpot(
  who: { isMe: boolean; hasNote?: boolean },
  room: { evening: boolean; apart: boolean },
): { spot: Spot; pose: Pose } {
  if (who.isMe)
    return room.evening ? { spot: seat(0), pose: 'sit' } : { spot: SPOTS.me, pose: 'stand' };
  if (who.hasNote) return { spot: SPOTS.fridge, pose: 'wave' };
  if (room.apart) return { spot: SPOTS.door, pose: 'wave' };
  if (room.evening) return { spot: seat(1), pose: 'sit' };
  return { spot: SPOTS.partner, pose: 'stand' };
}

function inPolygon([x, y]: Pt, poly: Pt[]) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!;
    const [xj, yj] = poly[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** Which seat a tap on the sofa (in room units) is nearest, or null if it missed. */
export function seatAt(x: number, y: number): 0 | 1 | null {
  const f = boxFaces(SOFA);
  if (![f.left, f.front, f.top].some((poly) => inPolygon([x, y], poly))) return null;
  const sx = (i: 0 | 1) => P(SEATS[i], SEAT_FRONT_V)[0];
  return Math.abs(x - sx(0)) <= Math.abs(x - sx(1)) ? 0 : 1;
}
