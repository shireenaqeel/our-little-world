import { litColour, partsFor, slotColours } from '../art';
import { AVATAR_ART } from '../avatar-art';
import { AVATAR_OPTIONS, randomLook, type AvatarLook } from '../look';

const base: AvatarLook = randomLook(() => 0);

describe('avatar art', () => {
  it('has every part for every face, hair, top and extra', () => {
    for (const face of AVATAR_OPTIONS.face)
      for (const hair of AVATAR_OPTIONS.hair)
        for (const top of AVATAR_OPTIONS.top)
          for (const extra of AVATAR_OPTIONS.extra) {
            const p = partsFor({ ...base, face, hair, top, extra });
            const needed = [
              p.head,
              p.earL,
              p.earR,
              p.hair,
              p.neck,
              p.torso,
              p.hips,
              p.upper.L,
              p.upper.R,
              p.fore.L,
              p.fore.R,
              p.thigh.L,
              p.thigh.R,
              p.shin.L,
              p.shin.R,
              p.knee.L,
              p.knee.R,
            ];
            expect(needed.every(Boolean)).toBe(true);
            const wearsSomething = ['cap', 'headphones', 'flower'].includes(extra);
            expect(!!p.headwear).toBe(wearsSomething);
          }
  });

  it('only has hair behind the head for styles that hang down', () => {
    const behind = AVATAR_OPTIONS.hair.filter((hair) => partsFor({ ...base, hair }).hairBack);
    expect(behind.sort()).toEqual(['afro', 'bob', 'braids', 'long']);
  });

  it('names a colour, or the shading, for every layer, and has a joint for every limb', () => {
    const slots = new Set(Object.keys(slotColours(base)).concat('light'));
    for (const item of Object.values(AVATAR_ART))
      for (const [name, part] of Object.entries(item.parts)) {
        expect(part.layers[part.layers.length - 1]!.slot).toBe('light');
        for (const l of part.layers) expect(slots.has(l.slot)).toBe(true);
        if (/^(upper|fore|thigh|shin)[LR]$/.test(name)) expect(part.pivot).not.toBeNull();
      }
  });

  it('lights a colour the way the renders were lit', () => {
    expect(litColour('#000000')).toBe('#000000');
    expect(litColour('#ffffff')).toBe('#ffffff');
    // A mid colour comes out a little brighter, to sit under the shading.
    const lit = parseInt(litColour('#808080').slice(1, 3), 16);
    expect(lit).toBeGreaterThan(0x80);
    expect(lit).toBeLessThan(0xa0);
  });

  it('paints overalls in denim and other tops over dark trousers', () => {
    expect(slotColours({ ...base, top: 'overalls' }).bottom).not.toBe(
      slotColours({ ...base, top: 'tee' }).bottom,
    );
    expect(slotColours({ ...base, skin: '#ffe0c7' }).skin).toBe(litColour('#ffe0c7'));
  });
});
