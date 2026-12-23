import * as SystemUI from 'expo-system-ui';
import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { useThemeStore } from '@/stores/theme-store';

import { derivePaint, type ThemePaint } from './paint';
import { getTheme } from './registry';
import { a11y, layout, motion, radii, spacing, typeScale } from './tokens';
import type { ColorScheme, ThemeColors, ThemeDecor, ThemeFonts } from './types';

export type AppTheme = {
  id: string;
  name: string;
  scheme: ColorScheme;
  colors: ThemeColors;
  paint: ThemePaint;
  fonts: ThemeFonts;
  decor: ThemeDecor;
  spacing: typeof spacing;
  radii: typeof radii;
  type: typeof typeScale;
  motion: typeof motion;
  a11y: typeof a11y;
  layout: typeof layout;
};

const ThemeContext = createContext<AppTheme | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const { workspaceThemeId, workspaceMode, personalThemeId, personalMode, previewThemeId } =
    useThemeStore();

  const theme = useMemo<AppTheme>(() => {
    const definition = getTheme(previewThemeId ?? personalThemeId ?? workspaceThemeId);
    const mode = personalMode ?? workspaceMode;
    const scheme: ColorScheme =
      mode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : mode;

    return {
      id: definition.id,
      name: definition.name,
      scheme,
      colors: definition.palettes[scheme],
      paint: derivePaint(definition.palettes[scheme], scheme),
      fonts: definition.fonts,
      decor: definition.decor,
      spacing,
      radii,
      type: typeScale,
      motion,
      a11y,
      layout,
    };
  }, [
    previewThemeId,
    personalThemeId,
    workspaceThemeId,
    personalMode,
    workspaceMode,
    systemScheme,
  ]);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(theme.colors.background).catch(() => undefined);
  }, [theme.colors.background]);

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): AppTheme {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('useTheme must be used inside ThemeProvider');
  return theme;
}
