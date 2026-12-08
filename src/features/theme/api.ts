import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { useUserId } from '@/features/auth/auth-store';
import { supabase } from '@/services/supabase/client';
import { useThemeStore } from '@/stores/theme-store';
import { bundledThemes } from '@/theme/registry';
import type { ThemeMode } from '@/theme/types';

const workspaceThemeKey = (coupleId: string | undefined) =>
  ['theme', 'workspace', coupleId] as const;
const personalThemeKey = (userId: string | null | undefined) =>
  ['theme', 'personal', userId] as const;
const catalogueKey = ['theme', 'catalogue'] as const;
const favouritesKey = ['theme', 'favourites'] as const;

/**
 * Loads the shared workspace theme and applies it to the ThemeProvider.
 * Polls gently so a change made on your partner's phone shows up within
 * seconds without a realtime connection.
 */
export function useWorkspaceThemeSync(coupleId: string | undefined) {
  const setWorkspaceTheme = useThemeStore((s) => s.setWorkspaceTheme);

  const query = useQuery({
    queryKey: workspaceThemeKey(coupleId),
    enabled: !!coupleId,
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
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

/** Loads your own theme override, if you've picked one. */
export function usePersonalThemeSync() {
  const userId = useUserId();
  const setPersonalTheme = useThemeStore((s) => s.setPersonalTheme);
  const query = useQuery({
    queryKey: personalThemeKey(userId),
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('personal_theme_preferences')
        .select('mode, themes ( slug )')
        .eq('user_id', userId!)
        .maybeSingle();
      if (error) throw error;
      return { slug: data?.themes?.slug ?? null, mode: (data?.mode ?? null) as ThemeMode | null };
    },
  });

  useEffect(() => {
    if (query.data) setPersonalTheme(query.data.slug, query.data.mode);
  }, [query.data, setPersonalTheme]);

  return query;
}

export type CatalogueTheme = { dbId: string; slug: string };

/** Themes in the catalogue that this version of the app knows how to draw. */
export function useThemeCatalogue() {
  return useQuery({
    queryKey: catalogueKey,
    staleTime: 60 * 60 * 1000,
    queryFn: async (): Promise<CatalogueTheme[]> => {
      const { data, error } = await supabase
        .from('themes')
        .select('id, slug, sort_order')
        .order('sort_order');
      if (error) throw error;
      const known = new Set(bundledThemes.map((t) => t.id));
      return data.filter((t) => known.has(t.slug)).map((t) => ({ dbId: t.id, slug: t.slug }));
    },
  });
}

function useThemeDbId() {
  const catalogue = useThemeCatalogue();
  return (slug: string) => {
    const id = catalogue.data?.find((t) => t.slug === slug)?.dbId;
    if (!id) throw new Error('That theme isn’t available yet.');
    return id;
  };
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

/** Changes the shared theme for both of you. */
export function useApplyWorkspaceTheme(coupleId: string | undefined) {
  const qc = useQueryClient();
  const dbId = useThemeDbId();
  const mode = useThemeStore((s) => s.workspaceMode);
  const setWorkspaceTheme = useThemeStore((s) => s.setWorkspaceTheme);
  return useMutation({
    mutationFn: async (slug: string) => {
      const { error } = await supabase
        .from('workspace_theme_preferences')
        .update({ theme_id: dbId(slug) })
        .eq('couple_id', coupleId!);
      if (error) throw error;
      return slug;
    },
    onSuccess: (slug) => {
      setWorkspaceTheme(slug, mode);
      qc.invalidateQueries({ queryKey: workspaceThemeKey(coupleId) });
    },
  });
}

/** Sets (or with null, clears) a theme just for you. */
export function useSetPersonalTheme() {
  const qc = useQueryClient();
  const userId = useUserId();
  const dbId = useThemeDbId();
  const setPersonalTheme = useThemeStore((s) => s.setPersonalTheme);
  const personalMode = useThemeStore((s) => s.personalMode);
  return useMutation({
    mutationFn: async (slug: string | null) => {
      const { error } = await supabase
        .from('personal_theme_preferences')
        .upsert({ override_theme_id: slug ? dbId(slug) : null }, { onConflict: 'user_id' });
      if (error) throw error;
      return slug;
    },
    onSuccess: (slug) => {
      setPersonalTheme(slug, personalMode);
      qc.invalidateQueries({ queryKey: personalThemeKey(userId) });
    },
  });
}

export function useThemeFavourites() {
  const catalogue = useThemeCatalogue();
  return useQuery({
    queryKey: favouritesKey,
    enabled: !!catalogue.data,
    queryFn: async (): Promise<Set<string>> => {
      const { data, error } = await supabase.from('theme_favourites').select('theme_id');
      if (error) throw error;
      const ids = new Set(data.map((f) => f.theme_id));
      return new Set(catalogue.data!.filter((t) => ids.has(t.dbId)).map((t) => t.slug));
    },
  });
}

export function useToggleThemeFavourite() {
  const qc = useQueryClient();
  const dbId = useThemeDbId();
  return useMutation({
    mutationFn: async ({ slug, favourite }: { slug: string; favourite: boolean }) => {
      const { error } = favourite
        ? await supabase.from('theme_favourites').insert({ theme_id: dbId(slug) })
        : await supabase.from('theme_favourites').delete().eq('theme_id', dbId(slug));
      if (error) throw error;
    },
    onMutate: ({ slug, favourite }) => {
      qc.setQueryData<Set<string>>(favouritesKey, (old) => {
        const next = new Set(old);
        if (favourite) next.add(slug);
        else next.delete(slug);
        return next;
      });
    },
    onSettled: () => qc.invalidateQueries({ queryKey: favouritesKey }),
  });
}
