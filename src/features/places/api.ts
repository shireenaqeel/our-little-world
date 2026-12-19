import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useMyWorkspace } from '@/features/workspace/api';
import { supabase } from '@/services/supabase/client';
import type { Database } from '@/types/database';

import type { PlaceKind } from './links';

export type CoupleLink = Database['public']['Tables']['couple_links']['Row'];

export const placeKeys = { all: ['places'] as const };

export function usePlaces() {
  const coupleId = useMyWorkspace().data?.coupleId;
  return useQuery({
    queryKey: placeKeys.all,
    enabled: !!coupleId,
    queryFn: async (): Promise<Partial<Record<PlaceKind, CoupleLink>>> => {
      const { data, error } = await supabase
        .from('couple_links')
        .select('*')
        .eq('couple_id', coupleId!);
      if (error) throw error;
      return Object.fromEntries(data.map((l) => [l.kind, l]));
    },
  });
}

/** Saves the link for a kind, replacing the one that's there. */
export function useSavePlace() {
  const qc = useQueryClient();
  const coupleId = useMyWorkspace().data?.coupleId;
  return useMutation({
    mutationFn: async ({
      kind,
      url,
      existing,
    }: {
      kind: PlaceKind;
      url: string;
      existing?: CoupleLink;
    }) => {
      const { error } = existing
        ? await supabase.from('couple_links').update({ url }).eq('id', existing.id)
        : await supabase.from('couple_links').insert({ couple_id: coupleId!, kind, url });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: placeKeys.all }),
  });
}

export function useRemovePlace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('couple_links').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: placeKeys.all }),
  });
}
