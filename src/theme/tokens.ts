// Base scales shared by every theme. Themes change colour, type and decoration,
// not the underlying rhythm, so layouts stay stable when switching themes.

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radii = {
  sm: 6,
  md: 12,
  key: 14,
  lg: 18,
  card: 22,
  xl: 28,
  pill: 999,
} as const;

export const typeScale = {
  display: { fontSize: 34, lineHeight: 42 },
  title: { fontSize: 28, lineHeight: 36 },
  heading: { fontSize: 20, lineHeight: 28 },
  body: { fontSize: 16, lineHeight: 24 },
  small: { fontSize: 14, lineHeight: 20 },
  caption: { fontSize: 12, lineHeight: 16 },
  hand: { fontSize: 22, lineHeight: 26 },
} as const;

export const motion = {
  fast: 120,
  normal: 220,
  slow: 360,
} as const;

export const a11y = {
  // Minimum touch target (Android guidance is 48dp; iOS 44pt).
  minTouchSize: 48,
  // WCAG AA for normal text.
  minContrast: 4.5,
} as const;

export const layout = {
  // Content width cap so the web app reads well on wide screens.
  maxContentWidth: 640,
} as const;

export type Spacing = typeof spacing;
export type Radii = typeof radii;
export type TypeScale = typeof typeScale;
export type TypeVariant = keyof TypeScale;
