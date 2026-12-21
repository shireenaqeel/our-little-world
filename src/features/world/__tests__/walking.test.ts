import { FURNITURE, OBJECTS, P } from '../geometry';
import { TAG_LABELS } from '../objects';
import {
  OBSTACLES,
  SPOTS,
  figureRect,
  freeSpot,
  isBehind,
  piecesInFront,
  restingSpot,
  seat,
  tagsOver,
  walkPath,
  type Spot,
} from '../walking';

const inside = (s: Spot) =>
  OBSTACLES.some((a) => s.u > a.u0 && s.u < a.u1 && s.v > a.v0 && s.v < a.v1);

/** Checks every step of a path at fine intervals for furniture. */
function walksThroughFurniture(from: Spot, path: Spot[]) {
  let a = from;
  for (const b of path) {
    for (let t = 0.02; t < 1; t += 0.02) {
      if (inside({ u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t })) return true;
    }
    a = b;
  }
  return false;
}

describe('walking', () => {
  it('goes straight when nothing is in the way', () => {
    expect(walkPath({ u: 0.7, v: 0.62 }, { u: 0.8, v: 0.8 })).toEqual([{ u: 0.8, v: 0.8 }]);
  });

  it('walks round the coffee table instead of through it', () => {
    const from = { u: 0.5, v: 0.3 };
    const to = { u: 0.5, v: 0.7 };
    const path = walkPath(from, to);
    expect(path.length).toBeGreaterThan(1);
    expect(path.at(-1)).toEqual(to);
    expect(walksThroughFurniture(from, path)).toBe(false);
  });

  it('never routes through furniture between any two places', () => {
    const places: Spot[] = [SPOTS.me, SPOTS.partner, SPOTS.door, SPOTS.fridge, seat(0), seat(1)];
    for (let u = 0.1; u <= 0.9; u += 0.2)
      for (let v = 0.3; v <= 0.95; v += 0.13) places.push({ u, v });
    const free = places.map((p) => (p.seat ? p : freeSpot(p)));
    for (const a of free)
      for (const b of free) expect(walksThroughFurniture(a, walkPath(a, b))).toBe(false);
  });

  it('steps down from the sofa before walking, and up onto it at the end', () => {
    const path = walkPath(seat(0), seat(1));
    expect(path[0]).toEqual({ u: seat(0).u, v: 0.3 });
    expect(path.at(-2)).toEqual({ u: seat(1).u, v: 0.3 });
    expect(path.at(-1)).toEqual(seat(1));
    expect(walkPath(seat(1), seat(1))).toEqual([seat(1)]);
  });

  it('moves a tap on the table to the floor beside it', () => {
    const s = freeSpot({ u: 0.5, v: 0.5 });
    expect(inside(s)).toBe(false);
    expect(freeSpot({ u: 0.8, v: 0.8 })).toEqual({ u: 0.8, v: 0.8 });
  });

  it("keeps out of each theme's pieces along the right wall", () => {
    // Monsoon's plants, Pastel's pouf, the loft's record crate and the rest.
    for (const v of [0.3, 0.41, 0.47, 0.55]) {
      const s = freeSpot({ u: 0.92, v });
      expect(inside(s)).toBe(false);
      expect(s.u <= 0.84 || s.v >= 0.62).toBe(true);
    }
    expect(walksThroughFurniture(SPOTS.door, walkPath(SPOTS.door, SPOTS.fridge))).toBe(false);
  });

  it('keeps clear of the front and left of the table, so you never stand over it', () => {
    for (const u of [0.34, 0.37]) expect(inside(freeSpot({ u, v: 0.42 }))).toBe(false);
    expect(freeSpot({ u: 0.5, v: 0.55 }).v).toBeGreaterThanOrEqual(0.58);
    // Walking from the gym to the far side goes round, not along the table's edge.
    const from = freeSpot({ u: 0.2, v: 0.42 });
    expect(walksThroughFurniture(from, walkPath(from, { u: 0.75, v: 0.45 }))).toBe(false);
  });

  it('can still reach every object', () => {
    for (const o of OBJECTS) expect(inside(o.stand)).toBe(false);
  });
});

describe('room labels', () => {
  it('knows when someone is standing under a label', () => {
    // Just behind the table, your head is where the date deck label is.
    expect(tagsOver([{ u: 0.5, v: 0.3 }], TAG_LABELS)).toContain('deck');
    expect(tagsOver([SPOTS.me], TAG_LABELS)).toEqual([]);
  });

  it('measures a sitting avatar from the seat, not the floor', () => {
    const sitting = figureRect(seat(0));
    expect(sitting.y + sitting.h).toBeLessThan(P(seat(0).u, seat(0).v)[1]);
  });
});

describe('standing behind furniture', () => {
  it('hides you behind the table only when you are behind it', () => {
    expect(isBehind(0.5, 0.31, FURNITURE.table)).toBe(true);
    expect(isBehind(0.5, 0.6, FURNITURE.table)).toBe(false);
    // Far to the side, the two never overlap on screen.
    expect(isBehind(0.9, 0.31, FURNITURE.table)).toBe(false);
    // Walking along the front edge, you stay in front of it.
    for (let u = 0.37; u <= 0.64; u += 0.03) expect(isBehind(u, 0.52, FURNITURE.table)).toBe(false);
    // And along the back edge, behind it.
    for (let u = 0.42; u <= 0.6; u += 0.05) expect(isBehind(u, 0.3, FURNITURE.table)).toBe(true);
  });

  it('puts someone on the sofa behind the table', () => {
    expect(piecesInFront(seat(1).u, seat(1).v)).toContain('table');
    expect(piecesInFront(0.22, 0.78)).toEqual([]);
  });

  it('hides you behind the gym rack from the back', () => {
    expect(piecesInFront(0.2, 0.42)).toContain('gym');
    expect(piecesInFront(0.2, 0.85)).not.toContain('gym');
  });
});

describe('where avatars rest', () => {
  const day = { evening: false, apart: false };
  const evening = { evening: true, apart: false };

  it('sits you both on the sofa in the evening', () => {
    expect(restingSpot({ isMe: true }, evening)).toEqual({ spot: seat(0), pose: 'sit' });
    expect(restingSpot({ isMe: false }, evening)).toEqual({ spot: seat(1), pose: 'sit' });
  });

  it('puts your partner at the door when you are apart', () => {
    expect(restingSpot({ isMe: false }, { evening: true, apart: true }).spot).toEqual(SPOTS.door);
  });

  it('puts your partner by the fridge when they have left you a note', () => {
    expect(restingSpot({ isMe: false, hasNote: true }, evening)).toEqual({
      spot: SPOTS.fridge,
      pose: 'wave',
    });
  });

  it('stands you both in the room during the day', () => {
    expect(restingSpot({ isMe: true }, day).pose).toBe('stand');
    expect(restingSpot({ isMe: false }, day).pose).toBe('stand');
  });
});
