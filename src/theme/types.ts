export type ColorScheme = 'light' | 'dark';
export type ThemeMode = ColorScheme | 'system';

export type ThemeColors = {
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  onPrimary: string;
  accentPink: string;
  accentLavender: string;
  accentBlue: string;
  success: string;
  danger: string;
  onDanger: string;
  focus: string;
  overlay: string;
  shadow: string;
};

export type ThemeFonts = {
  display: string;
  body: string;
  bodyStrong: string;
  hand: string;
};

export type ThemeDecor = {
  // Card treatments
  cardBorderWidth: number;
  cardShadow: boolean;
  tape: boolean;
  // Background treatment
  paperGrain: boolean;
};

export type ThemeDefinition = {
  id: string; // matches themes.slug in the database
  name: string;
  description: string;
  version: number;
  isPremium: boolean;
  palettes: Record<ColorScheme, ThemeColors>;
  fonts: ThemeFonts;
  decor: ThemeDecor;
};
