import { classicScrapbook } from './themes/classic-scrapbook';
import type { ThemeDefinition } from './types';

// Bundled themes. Adding a theme = adding a definition file and listing it here
// (plus a row in the `themes` table via migration).
export const bundledThemes: readonly ThemeDefinition[] = [classicScrapbook];

export const DEFAULT_THEME_ID = classicScrapbook.id;

export function getTheme(id: string | null | undefined): ThemeDefinition {
  return bundledThemes.find((t) => t.id === id) ?? classicScrapbook;
}
