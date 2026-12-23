import type { ColorScheme, ThemeColors } from './types';

// Colours worked out from a theme's palette rather than listed in every theme:
// the darker edge under a key-style button, and the soft tints behind the
// daily cards on Home. Keeping them derived means each theme keeps its own
// character without six more hand-tuned colours per palette.

function rgb(hex: string): [number, number, number] {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match?.[1]) throw new Error(`Expected #RRGGBB colour, got ${hex}`);
  const n = parseInt(match[1], 16);
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
}

/** `a` blended over `b`, with `amount` of `a` (0 to 1). */
export function mix(a: string, b: string, amount: number): string {
  const x = rgb(a);
  const y = rgb(b);
  const out = x.map((v, i) => Math.round(v * amount + y[i]! * (1 - amount)));
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

export type TintName = 'pink' | 'lavender' | 'blue';

export type ThemePaint = {
  /** The edge under a primary key; the key sinks onto it when pressed. */
  keyEdge: string;
  /** The edge under a light (secondary) key. */
  softEdge: string;
  /** Card backgrounds for the daily cards. */
  tints: Record<TintName, string>;
};

export function derivePaint(colors: ThemeColors, scheme: ColorScheme): ThemePaint {
  const light = scheme === 'light';
  const tint = (accent: string) => mix(accent, colors.surface, light ? 0.32 : 0.22);
  return {
    keyEdge: mix(colors.primary, '#000000', light ? 0.5 : 0.55),
    softEdge: light ? mix(colors.border, colors.text, 0.8) : mix(colors.border, '#000000', 0.7),
    tints: {
      pink: tint(colors.accentPink),
      lavender: tint(colors.accentLavender),
      blue: tint(colors.accentBlue),
    },
  };
}
