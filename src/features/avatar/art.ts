// Which rendered parts a look uses, and the colours to paint them.

import { ART_LIGHT, AVATAR_ART } from './avatar-art';
import type { ArtSlot, ItemArt, PartArt } from './avatar-art-types';
import type { AvatarLook } from './look';

/** Colours that don't change with the look. */
const FIXED = {
  cream: '#fbf7f2',
  ink: '#1d1535',
  pink: '#ff4f8b',
  gold: '#ffd23f',
  petal: '#ff8fc7',
  pattern: '#fbf7f2',
  shoe: '#1d1535',
} as const;
const TROUSERS = '#2d2a5a';
const DENIM = '#3b5bdb';

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toSrgb = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

/**
 * The colour to tint a grey part so that, with the shading laid over it, it
 * comes out as `hex` lit by the room's light.
 */
export function litColour(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return (
    '#' +
    rgb
      .map((v, i) => {
        const lit = Math.min(1, toLinear(v / 255) * ART_LIGHT.gain * ART_LIGHT.tint[i]!);
        return Math.round(toSrgb(lit) * 255)
          .toString(16)
          .padStart(2, '0');
      })
      .join('')
  );
}

export type SlotColours = Record<Exclude<ArtSlot, 'light'>, string>;

export function slotColours(look: AvatarLook): SlotColours {
  const raw: SlotColours = {
    ...FIXED,
    skin: look.skin,
    hair: look.hairColor,
    top: look.topColor,
    bottom: look.top === 'overalls' ? DENIM : TROUSERS,
  };
  return Object.fromEntries(
    Object.entries(raw).map(([slot, hex]) => [slot, litColour(hex)]),
  ) as SlotColours;
}

/** A part, with the item (and so the sheet) it belongs to. */
export type PlacedPart = { id: string; item: ItemArt; part: PartArt };

const find = (item: string, part: string): PlacedPart | null => {
  const art = AVATAR_ART[item];
  const p = art?.parts[part];
  return art && p ? { id: item, item: art, part: p } : null;
};

/** Every part the rig draws for a look, by where it goes on the body. */
export function partsFor(look: AvatarLook) {
  const top = `top-${look.top}`;
  const side = (name: string) => ({ L: find(top, `${name}L`), R: find(top, `${name}R`) });
  const leg = (name: string) => ({ L: find('body', `${name}L`), R: find('body', `${name}R`) });
  const headwear =
    look.extra === 'cap'
      ? find(`extra-cap-${look.face}`, 'headwear')
      : look.extra === 'headphones'
        ? find(`extra-headphones-${look.face}`, 'headwear')
        : look.extra === 'flower'
          ? find('extra-flower', 'headwear')
          : null;
  return {
    hairBack: find(`hair-${look.hair}-back`, 'hairBack'),
    hair: find(`hair-${look.hair}-${look.face}`, 'hair'),
    head: find(`face-${look.face}`, 'head'),
    earL: find(`face-${look.face}`, 'earL'),
    earR: find(`face-${look.face}`, 'earR'),
    headwear,
    neck: find('body', 'neck'),
    torso: find(top, 'torso'),
    upper: side('upper'),
    fore: side('fore'),
    hips: find('body', 'hips'),
    thigh: leg('thigh'),
    shin: leg('shin'),
    knee: leg('knee'),
  };
}

export type LookParts = ReturnType<typeof partsFor>;

/** The items a look is made of, to fetch their full sheets. */
export function itemsOf(parts: LookParts): string[] {
  const all: (PlacedPart | null)[] = [];
  for (const v of Object.values(parts)) {
    if (v && 'L' in v) all.push(v.L, v.R);
    else all.push(v as PlacedPart | null);
  }
  return [...new Set(all.filter((p): p is PlacedPart => !!p).map((p) => p.id))].sort();
}
