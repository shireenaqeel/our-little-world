import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { supabase } from '@/services/supabase/client';
import { useThemeStore } from '@/stores/theme-store';
import type { ThemeMode } from '@/theme/types';

const workspaceThemeKey = (coupleId: string | undefined) =>
  ['theme', 'workspace', coupleId] as const;

/** Loads the shared workspace theme and applies it to the ThemeProvider. */
export function useWorkspaceThemeSync(coupleId: string | undefined) {
  const setWorkspaceTheme = useThemeStore((s) => s.setWorkspaceTheme);

  const query = useQuery({
    queryKey: workspaceThemeKey(coupleId),
    enabled: !!coupleId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('workspace_theme_preferences')
        .select('mode, themes ( slug )')
        .eq('couple_id', coupleId!)
        .single();
      if (error) throw error;
      return { slug: data.themes?.slug ?? null, mode: data.mode as ThemeMode };
    },
  });

  useEffect(() => {
    if (query.data?.slug) setWorkspaceTheme(query.data.slug, query.data.mode);
  }, [query.data, setWorkspaceTheme]);

  return query;
}

export function useSetWorkspaceMode(coupleId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (mode: ThemeMode) => {
      const { error } = await supabase
        .from('workspace_theme_preferences')
        .update({ mode })
        .eq('couple_id', coupleId!);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: workspaceThemeKey(coupleId) }),
  });
}
