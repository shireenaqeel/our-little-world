import { VIEW } from '../geometry';
import { MAX_LEAVES, floweredSlots } from '../plant';
import { BLOOM_ART, LAMP_LIT, LEAF_ART, ROOM_ART, type ArtLayer } from '../room-art';
import { ROOM_THEMES } from '../room-themes';

const inside = (l: ArtLayer) =>
  l.x >= VIEW.x && l.y >= VIEW.y && l.x + l.w <= VIEW.x + VIEW.w && l.y + l.h <= VIEW.y + VIEW.h;

describe('rendered room art', () => {
  it('has furniture for every room theme, covering the whole view', () => {
    for (const t of ROOM_THEMES) {
      const art = ROOM_ART[t.id];
      expect(art).toBeDefined();
      expect(art).toMatchObject({ x: VIEW.x, y: VIEW.y, w: VIEW.w, h: VIEW.h });
    }
  });

  it('has one picture per leaf and per flower, all inside the room', () => {
    expect(LEAF_ART.map((l) => l.slot).sort((a, b) => a - b)).toEqual(
      Array.from({ length: MAX_LEAVES }, (_, i) => i),
    );
    expect(BLOOM_ART).toHaveLength(MAX_LEAVES);
    for (const l of [...LEAF_ART, ...BLOOM_ART, LAMP_LIT]) expect(inside(l)).toBe(true);
  });
});

describe('floweredSlots', () => {
  it('puts each flower on a leaf that is showing', () => {
    for (let leaves = 0; leaves <= 15; leaves++) {
      for (let blooms = 0; blooms <= 6; blooms++) {
        const slots = floweredSlots(leaves, blooms);
        const showing = Math.max(2, Math.min(13, leaves));
        expect(slots.size).toBe(Math.min(blooms, showing));
        for (const s of slots) expect(s).toBeLessThan(showing);
      }
    }
  });

  it('spreads flowers out instead of bunching them on the first leaves', () => {
    expect([...floweredSlots(13, 3)]).toEqual([2, 6, 10]);
  });
});
