import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/auth-store';
import { useMyWorkspace } from '@/features/workspace/api';
import { supabase } from '@/services/supabase/client';
import type { Database } from '@/types/database';

import { randomLaterToday } from './schedule';

export type LittleNote = Database['public']['Tables']['little_notes']['Row'];

export const REACTIONS = ['❤️', '🥹', '😂', '🤗', '🔥'] as const;

export const noteKeys = {
  all: ['notes'] as const,
};

/**
 * The last 100 notes between you, newest first. Refreshes every minute so a
 * surprise note shows up when it arrives.
 */
export function useNotes() {
  const coupleId = useMyWorkspace().data?.coupleId;
  return useQuery({
    queryKey: noteKeys.all,
    enabled: !!coupleId,
    refetchInterval: 60_000,
    queryFn: async (): Promise<LittleNote[]> => {
      const { data, error } = await supabase
        .from('little_notes')
        .select('*')
        .eq('couple_id', coupleId!)
        .order('deliver_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
  });
}

/** Notes your partner left that you haven't opened yet. */
export function useUnreadNotes() {
  const me = useUserId();
  const notes = useNotes();
  return (notes.data ?? []).filter((n) => n.recipient_id === me && !n.read_at);
}

export function useSendNote() {
  const qc = useQueryClient();
  const me = useUserId();
  const workspace = useMyWorkspace().data;
  const partner = workspace?.members.find((m) => m.userId !== me);
  return useMutation({
    mutationFn: async ({ body, later = false }: { body: string; later?: boolean }) => {
      if (!workspace || !partner) throw new Error('Invite your partner first');
      const { data, error } = await supabase
        .from('little_notes')
        .insert({
          couple_id: workspace.coupleId,
          recipient_id: partner.userId,
          body: body.trim(),
          deliver_at: (later ? randomLaterToday(new Date()) : new Date()).toISOString(),
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: noteKeys.all }),
  });
}

export function useMarkNotesRead() {
  const qc = useQueryClient();
  const me = useUserId();
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from('little_notes')
        .update({ read_at: new Date().toISOString() })
        .eq('recipient_id', me!)
        .is('read_at', null);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: noteKeys.all }),
  });
}

/** React to a note you received; the same reaction again takes it off. */
export function useReactToNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, reaction }: { id: string; reaction: string | null }) => {
      const { error } = await supabase.from('little_notes').update({ reaction }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: noteKeys.all }),
  });
}

export function useDeleteNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('little_notes').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: noteKeys.all }),
  });
}
