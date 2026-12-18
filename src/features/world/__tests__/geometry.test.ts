import {
  FURNITURE,
  OBJECTS,
  P,
  VIEW,
  WALK,
  boxFaces,
  bounds,
  hitTest,
  pixelToRoom,
  roomToPixel,
  tagRect,
  toFloor,
  type ObjectId,
} from '../geometry';
import { OBJECT_ORDER, TAG_LABELS } from '../objects';

const centre = (id: ObjectId) => {
  const a = OBJECTS.find((o) => o.id === id)!.area;
  return [a.x + a.w / 2, a.y + a.h / 2] as const;
};

describe('room geometry', () => {
  it('converts floor points to room units and back', () => {
    for (const [u, v] of [
      [0, 0],
      [1, 1],
      [0.3, 0.7],
      [0.9, 0.1],
    ] as const) {
      const [x, y] = P(u, v);
      const back = toFloor(x, y);
      expect(back.u).toBeCloseTo(u, 9);
      expect(back.v).toBeCloseTo(v, 9);
    }
  });

  it.each(OBJECT_ORDER)('a tap on the %s opens it', (id) => {
    const [x, y] = centre(id);
    expect(hitTest(x, y)).toEqual({ kind: 'object', id });
  });

  it('the dumbbell rack doesn’t overlap anything else you can tap', () => {
    const gym = OBJECTS.find((o) => o.id === 'gym')!.area;
    for (const o of OBJECTS.filter((x) => x.id !== 'gym')) {
      const a = o.area;
      const apart =
        a.x > gym.x + gym.w || gym.x > a.x + a.w || a.y > gym.y + gym.h || gym.y > a.y + a.h;
      expect([o.id, apart]).toEqual([o.id, true]);
    }
  });

  it.each(OBJECT_ORDER)('a tap on the %s label opens it', (id) => {
    const o = OBJECTS.find((x) => x.id === id)!;
    const r = tagRect(o.tag, TAG_LABELS[id]);
    expect(hitTest(r.x + r.w / 2, r.y + r.h / 2, TAG_LABELS)).toEqual({ kind: 'object', id });
  });

  it('the jar wins over the fridge it sits on', () => {
    const [x, y] = centre('jar');
    const fridge = bounds(Object.values(boxFaces(FURNITURE.fridge)).flat());
    expect(x >= fridge.x && x <= fridge.x + fridge.w).toBe(true);
    expect(hitTest(x, y)).toEqual({ kind: 'object', id: 'jar' });
  });

  it('a tap on open floor walks there, kept inside the walking area', () => {
    const [x, y] = P(0.3, 0.85);
    const hit = hitTest(x, y);
    expect(hit.kind).toBe('floor');
    if (hit.kind === 'floor') {
      expect(hit.u).toBeCloseTo(0.3, 6);
      expect(hit.v).toBeCloseTo(0.85, 6);
    }
    const [bx, by] = P(0.5, 0.05);
    const back = hitTest(bx, by);
    expect(back.kind === 'floor' && back.v).toBe(WALK.vMin);
  });

  it('a tap outside the floor does nothing', () => {
    expect(hitTest(VIEW.x + 5, VIEW.y + 5)).toEqual({ kind: 'none' });
  });

  it('maps pixels to room units and back at any size', () => {
    for (const [w, h] of [
      [360, 350],
      [600, 400],
      [300, 700],
    ] as const) {
      const [rx, ry] = pixelToRoom(123, 210, w, h);
      const px = roomToPixel(rx, ry, w, h);
      expect(px.x).toBeCloseTo(123, 6);
      expect(px.y).toBeCloseTo(210, 6);
    }
  });
});
