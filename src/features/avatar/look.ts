import { z } from 'zod';

// Allowed avatar parts. These lists must match private.is_valid_avatar_look()
// in the avatars migration; a unit test compares the two.
export const AVATAR_OPTIONS = {
  skin: ['#ffe0c7', '#f6c9a3', '#e8b088', '#d39a6a', '#b5774a', '#8d5a35', '#6b4226', '#4a2e1d'],
  face: ['round', 'oval', 'square'],
  hair: ['buzz', 'crop', 'side', 'curly', 'long', 'bun', 'afro', 'braids', 'bob'],
  hairColor: [
    '#1f1a1a',
    '#4a2f1f',
    '#8a5a2b',
    '#d9a441',
    '#b8462f',
    '#c9c9d1',
    '#ff6fa8',
    '#4f7bff',
    '#8a5cf6',
    '#2fbf4a',
    '#e0262f',
  ],
  eyes: ['round', 'happy', 'lashes', 'sleepy'],
  brows: ['soft', 'straight', 'bold', 'raised'],
  mouth: ['smile', 'grin', 'laugh', 'smirk'],
  facial: ['none', 'stubble', 'moustache', 'beard'],
  glasses: ['none', 'round', 'square'],
  top: ['tee', 'hoodie', 'stripes', 'overalls'],
  topColor: [
    '#ff5a5f',
    '#2346ff',
    '#ffd23f',
    '#2fb67c',
    '#ff8fc7',
    '#1d1535',
    '#f4f1ea',
    '#8a5cf6',
  ],
  extra: ['none', 'cap', 'headphones', 'flower', 'earrings'],
} as const;

type Options = typeof AVATAR_OPTIONS;
export type AvatarPart = keyof Options;
export type AvatarLook = { [K in AvatarPart]: Options[K][number] };

export const AVATAR_PARTS = Object.keys(AVATAR_OPTIONS) as AvatarPart[];

/** Parts picked from a palette of colours rather than drawn shapes. */
export const COLOUR_PARTS: ReadonlySet<AvatarPart> = new Set(['skin', 'hairColor', 'topColor']);

export const PART_LABELS: Record<AvatarPart, string> = {
  skin: 'Skin',
  face: 'Face',
  hair: 'Hair',
  hairColor: 'Hair colour',
  eyes: 'Eyes',
  brows: 'Brows',
  mouth: 'Mouth',
  facial: 'Facial hair',
  glasses: 'Glasses',
  top: 'Top',
  topColor: 'Top colour',
  extra: 'Extras',
};

const enumOf = <T extends readonly [string, ...string[]]>(values: T) => z.enum(values);

export const avatarLookSchema = z.strictObject({
  skin: enumOf(AVATAR_OPTIONS.skin),
  face: enumOf(AVATAR_OPTIONS.face),
  hair: enumOf(AVATAR_OPTIONS.hair),
  hairColor: enumOf(AVATAR_OPTIONS.hairColor),
  eyes: enumOf(AVATAR_OPTIONS.eyes),
  brows: enumOf(AVATAR_OPTIONS.brows),
  mouth: enumOf(AVATAR_OPTIONS.mouth),
  facial: enumOf(AVATAR_OPTIONS.facial),
  glasses: enumOf(AVATAR_OPTIONS.glasses),
  top: enumOf(AVATAR_OPTIONS.top),
  topColor: enumOf(AVATAR_OPTIONS.topColor),
  extra: enumOf(AVATAR_OPTIONS.extra),
});

/** Small deterministic generator, so a person's default look never changes. */
function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  let state = h >>> 0 || 1;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

export function randomLook(rand: () => number = Math.random): AvatarLook {
  const pick = <T>(list: readonly T[]) => list[Math.floor(rand() * list.length) % list.length]!;
  return {
    skin: pick(AVATAR_OPTIONS.skin),
    face: pick(AVATAR_OPTIONS.face),
    hair: pick(AVATAR_OPTIONS.hair),
    hairColor: pick(AVATAR_OPTIONS.hairColor),
    eyes: pick(AVATAR_OPTIONS.eyes),
    brows: pick(AVATAR_OPTIONS.brows),
    mouth: pick(AVATAR_OPTIONS.mouth),
    // Defaults stay simple; people add facial hair, glasses and extras themselves.
    facial: 'none',
    glasses: 'none',
    top: pick(AVATAR_OPTIONS.top),
    topColor: pick(AVATAR_OPTIONS.topColor),
    extra: 'none',
  };
}

/** The stored look if it's valid, otherwise a stable default for this person. */
export function resolveLook(stored: unknown, userId: string): AvatarLook {
  const parsed = avatarLookSchema.safeParse(stored);
  return parsed.success ? parsed.data : randomLook(seeded(userId));
}

/** Mixes a hex colour toward black (negative amount) or white (positive). */
export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const target = amount < 0 ? 0 : 255;
  const a = Math.abs(amount);
  const mix = (c: number) => Math.round(c + (target - c) * a);
  const r = mix(n >> 16);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}
