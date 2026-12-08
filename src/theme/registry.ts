import { classicScrapbook } from './themes/classic-scrapbook';
import { greenhouse } from './themes/greenhouse';
import { lavenderFields } from './themes/lavender-fields';
import { midnightLetters } from './themes/midnight-letters';
import { seasidePostcard } from './themes/seaside-postcard';
import { sunnyPicnic } from './themes/sunny-picnic';
import type { ThemeDefinition } from './types';

// Bundled themes. Adding a theme = adding a definition file and listing it here
// (plus a row in the `themes` table via migration).
export const bundledThemes: readonly ThemeDefinition[] = [
  classicScrapbook,
  sunnyPicnic,
  midnightLetters,
  seasidePostcard,
  lavenderFields,
  greenhouse,
];

export const DEFAULT_THEME_ID = classicScrapbook.id;

export function getTheme(id: string | null | undefined): ThemeDefinition {
  return bundledThemes.find((t) => t.id === id) ?? classicScrapbook;
}
