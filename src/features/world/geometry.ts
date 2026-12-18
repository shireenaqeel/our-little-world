// Geometry of the isometric room. Everything is in room units (the SVG's own
// coordinates). The floor is a unit square (u, v) seen at an isometric angle:
// u runs from the left corner toward the back corner, v toward the front corner.
// The same numbers drive the drawing and the hit-testing, so what you see is
// what you tap.

export type Pt = [number, number];
export type Rect = { x: number; y: number; w: number; h: number };

export const VIEW: Rect = { x: 40, y: -86, w: 720, h: 700 };
export const WALL_HEIGHT = 300;

/** Floor point (u, v) to room units. */
export const P = (u: number, v: number): Pt => [80 + 320 * u + 320 * v, 410 - 160 * u + 160 * v];

/** Lifts a point straight up by h room units. */
export const up = (p: Pt, h: number): Pt => [p[0], p[1] - h];

/** Room units back to a floor point. Inverse of P. */
export function toFloor(x: number, y: number): { u: number; v: number } {
  const a = (x - 80) / 320;
  const b = (y - 410) / 160;
  return { u: (a - b) / 2, v: (a + b) / 2 };
}

// Walls are drawn as flat pictures sheared onto the wall planes. These give the
// transform for an item whose top-left corner sits at position s along the
// wall (0..1) and h units above the floor.
const SHEAR = 0.894; // cos of the wall angle
const RISE = 0.447; // sin of the wall angle

export function leftWallOrigin(s: number, h: number): Pt {
  const p = P(s, 0);
  return [p[0], p[1] - h];
}
export function rightWallOrigin(s: number, h: number): Pt {
  const p = P(1, s);
  return [p[0], p[1] - h];
}
export const leftWallMatrix = (s: number, h: number) => {
  const [x, y] = leftWallOrigin(s, h);
  return `matrix(${SHEAR},${-RISE},0,1,${x},${y})`;
};
export const rightWallMatrix = (s: number, h: number) => {
  const [x, y] = rightWallOrigin(s, h);
  return `matrix(${SHEAR},${RISE},0,1,${x},${y})`;
};
/** Bounds of a w x h picture placed on a wall. */
function wallBounds(side: 'left' | 'right', s: number, h: number, w: number, ht: number): Rect {
  const [x, y] = side === 'left' ? leftWallOrigin(s, h) : rightWallOrigin(s, h);
  const dy = (side === 'left' ? -RISE : RISE) * w;
  return bounds([
    [x, y],
    [x + SHEAR * w, y + dy],
    [x, y + ht],
    [x + SHEAR * w, y + dy + ht],
  ]);
}

export type Box = { u: number; v: number; w: number; d: number; h: number; z?: number };

/** The three visible faces of a box standing on the floor. */
export function boxFaces({ u, v, w, d, h, z = 0 }: Box) {
  const a = up(P(u, v), z);
  const b = up(P(u + w, v), z);
  const c = up(P(u + w, v + d), z);
  const e = up(P(u, v + d), z);
  return {
    left: [a, e, up(e, h), up(a, h)] as Pt[],
    front: [e, c, up(c, h), up(e, h)] as Pt[],
    top: [up(a, h), up(b, h), up(c, h), up(e, h)] as Pt[],
  };
}

export function bounds(points: Pt[]): Rect {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
const boxBounds = (b: Box) => {
  const f = boxFaces(b);
  return bounds([...f.left, ...f.front, ...f.top]);
};
const contains = (r: Rect, x: number, y: number) =>
  x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

// ---------------------------------------------------------------- furniture

export const FURNITURE = {
  fridge: { u: 0.84, v: 0.04, w: 0.13, d: 0.2, h: 178 },
  table: { u: 0.4, v: 0.34, w: 0.21, d: 0.15, h: 30 },
  deck: { u: 0.47, v: 0.39, w: 0.075, d: 0.05, h: 7, z: 30 },
  plantPot: { u: 0.05, v: 0.03, w: 0.07, d: 0.07, h: 34 },
  rack: { u: 0.03, v: 0.36, w: 0.1, d: 0.2, h: 26 },
} satisfies Record<string, Box>;

/** Where the dumbbells sit along the rack, and the kettlebell beside it. */
export const DUMBBELLS = [0.4, 0.445, 0.49, 0.535].map((v) => up(P(0.08, v), 32));
export const KETTLEBELL = P(0.08, 0.68);

export const DOORMAT: Pt[] = [P(0.8, 0.74), P(0.94, 0.74), P(0.94, 0.92), P(0.8, 0.92)];
export const PLANT_TOP = up(P(0.085, 0.065), 36);
export const JAR_ORIGIN: Pt = (() => {
  const t = up(P(0.905, 0.14), FURNITURE.fridge.h);
  return [t[0] - 16, t[1] - 44];
})();
export const WALL_ITEMS = {
  window: { side: 'left', s: 0.07, h: 262, w: 104, ht: 118 },
  photos: { side: 'left', s: 0.47, h: 270, w: 186, ht: 150 },
  calendar: { side: 'right', s: 0.3, h: 262, w: 62, ht: 70 },
  chores: { side: 'right', s: 0.5, h: 240, w: 92, ht: 70 },
  door: { side: 'right', s: 0.74, h: 212, w: 72, ht: 212 },
} as const;

// ---------------------------------------------------------------- objects

export type ObjectId =
  'fridge' | 'deck' | 'letters' | 'photos' | 'calendar' | 'chores' | 'jar' | 'plant' | 'gym';

type RoomObject = {
  id: ObjectId;
  /** Where the label tag points, in room units. */
  tag: Pt;
  /** Where your avatar stands when it walks over. */
  stand: { u: number; v: number };
  area: Rect;
};

const tagAt = (p: Pt, h: number): Pt => up(p, h);
const wall = (k: keyof typeof WALL_ITEMS) => {
  const i = WALL_ITEMS[k];
  return wallBounds(i.side, i.s, i.h, i.w, i.ht);
};

// Order matters: earlier objects win when areas overlap (the jar sits on the fridge).
export const OBJECTS: RoomObject[] = [
  {
    id: 'jar',
    tag: tagAt(P(0.905, 0.14), 236),
    stand: { u: 0.72, v: 0.32 },
    area: { x: JAR_ORIGIN[0] - 4, y: JAR_ORIGIN[1] - 2, w: 40, h: 50 },
  },
  {
    id: 'deck',
    tag: tagAt(P(0.5, 0.42), 62),
    stand: { u: 0.52, v: 0.6 },
    area: boxBounds(FURNITURE.table),
  },
  {
    id: 'letters',
    tag: tagAt(P(0.87, 0.83), 34),
    stand: { u: 0.84, v: 0.68 },
    area: bounds(DOORMAT),
  },
  {
    id: 'plant',
    tag: tagAt(P(0.085, 0.065), 136),
    stand: { u: 0.2, v: 0.26 },
    area: { x: PLANT_TOP[0] - 62, y: PLANT_TOP[1] - 86, w: 124, h: 86 + 50 },
  },
  {
    id: 'fridge',
    tag: tagAt(P(0.91, 0.24), 96),
    stand: { u: 0.74, v: 0.36 },
    area: boxBounds(FURNITURE.fridge),
  },
  {
    id: 'calendar',
    tag: tagAt(P(1, 0.34), 280),
    stand: { u: 0.78, v: 0.44 },
    area: wall('calendar'),
  },
  {
    id: 'gym',
    tag: tagAt(P(0.08, 0.46), 84),
    stand: { u: 0.2, v: 0.5 },
    area: (() => {
      const r = boxBounds(FURNITURE.rack);
      return { x: r.x - 4, y: r.y - 26, w: r.w + 4, h: r.h + 56 };
    })(),
  },
  { id: 'chores', tag: tagAt(P(1, 0.6), 256), stand: { u: 0.8, v: 0.6 }, area: wall('chores') },
  { id: 'photos', tag: tagAt(P(0.68, 0), 292), stand: { u: 0.66, v: 0.24 }, area: wall('photos') },
];

export const TAG_HEIGHT = 24;
export const tagWidth = (label: string) => label.length * 7.4 + 18;

/** A tag's rectangle, so tapping a label opens its object too. */
export function tagRect(at: Pt, label: string): Rect {
  const w = tagWidth(label);
  return { x: at[0] - w / 2, y: at[1] - 13, w, h: TAG_HEIGHT + 6 };
}

// ---------------------------------------------------------------- tapping

// Where avatars may walk: away from the walls and the furniture along them.
export const WALK = { uMin: 0.08, uMax: 0.92, vMin: 0.3, vMax: 0.95 };

export type Hit =
  { kind: 'object'; id: ObjectId } | { kind: 'floor'; u: number; v: number } | { kind: 'none' };

/**
 * What a tap at (x, y) in room units means. Objects (and their labels) are
 * checked first, so an avatar standing in front of one never blocks it.
 */
export function hitTest(x: number, y: number, labels?: Record<ObjectId, string>): Hit {
  for (const o of OBJECTS) {
    if (contains(o.area, x, y)) return { kind: 'object', id: o.id };
    if (labels && contains(tagRect(o.tag, labels[o.id]), x, y)) return { kind: 'object', id: o.id };
  }
  const { u, v } = toFloor(x, y);
  if (u < 0 || u > 1 || v < 0 || v > 1) return { kind: 'none' };
  return {
    kind: 'floor',
    u: Math.min(WALK.uMax, Math.max(WALK.uMin, u)),
    v: Math.min(WALK.vMax, Math.max(WALK.vMin, v)),
  };
}

/** Converts a point inside the drawn room (in pixels) to room units. */
export function pixelToRoom(px: number, py: number, width: number, height: number): Pt {
  // The SVG uses "meet" scaling: uniform scale, centred.
  const s = Math.min(width / VIEW.w, height / VIEW.h);
  const ox = (width - VIEW.w * s) / 2;
  const oy = (height - VIEW.h * s) / 2;
  return [VIEW.x + (px - ox) / s, VIEW.y + (py - oy) / s];
}

/** Converts room units to pixels inside the drawn room. */
export function roomToPixel(x: number, y: number, width: number, height: number) {
  const s = Math.min(width / VIEW.w, height / VIEW.h);
  const ox = (width - VIEW.w * s) / 2;
  const oy = (height - VIEW.h * s) / 2;
  return { x: ox + (x - VIEW.x) * s, y: oy + (y - VIEW.y) * s, scale: s };
}
