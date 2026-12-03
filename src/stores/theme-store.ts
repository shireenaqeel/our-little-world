import { create } from 'zustand';

import { DEFAULT_THEME_ID } from '@/theme/registry';
import type { ThemeMode } from '@/theme/types';

type ThemeState = {
  /** Shared theme chosen for the workspace (synced from the database). */
  workspaceThemeId: string;
  workspaceMode: ThemeMode;
  /** Optional personal override (synced from the database). */
  personalThemeId: string | null;
  personalMode: ThemeMode | null;
  /** Theme Store preview; never persisted. */
  previewThemeId: string | null;
  setWorkspaceTheme: (themeId: string, mode: ThemeMode) => void;
  setPersonalTheme: (themeId: string | null, mode: ThemeMode | null) => void;
  setPreview: (themeId: string | null) => void;
  reset: () => void;
};

const initial = {
  workspaceThemeId: DEFAULT_THEME_ID,
  workspaceMode: 'system' as ThemeMode,
  personalThemeId: null,
  personalMode: null,
  previewThemeId: null,
};

export const useThemeStore = create<ThemeState>()((set) => ({
  ...initial,
  setWorkspaceTheme: (workspaceThemeId, workspaceMode) => set({ workspaceThemeId, workspaceMode }),
  setPersonalTheme: (personalThemeId, personalMode) => set({ personalThemeId, personalMode }),
  setPreview: (previewThemeId) => set({ previewThemeId }),
  reset: () => set(initial),
}));
