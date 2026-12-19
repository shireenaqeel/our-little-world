import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/auth-store';
import { useMyWorkspace } from '@/features/workspace/api';
import { supabase } from '@/services/supabase/client';

export const dateKeys = {
  all: ['dates'] as const,
  votes: ['dates', 'votes'] as const,
  matches: ['dates', 'matches'] as const,
};

/** Your own answers (your partner's stay private). */
export function useMyDateVotes() {
  const userId = useUserId();
  const coupleId = useMyWorkspace().data?.coupleId;
  return useQuery({
    queryKey: dateKeys.votes,
    enabled: !!userId && !!coupleId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('date_votes')
        .select('idea_id, yes')
        .eq('couple_id', coupleId!);
      if (error) throw error;
      return new Map(data.map((v) => [v.idea_id, v.yes]));
    },
  });
}

/** Ideas you both said yes to. */
export function useDateMatches() {
  const coupleId = useMyWorkspace().data?.coupleId;
  return useQuery({
    queryKey: dateKeys.matches,
    enabled: !!coupleId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('date_matches');
      if (error) throw error;
      return data;
    },
  });
}

/** Say yes or no. Resolves to true when this answer made a new match. */
export function useVoteOnDate() {
  const qc = useQueryClient();
  const coupleId = useMyWorkspace().data?.coupleId;
  return useMutation({
    mutationFn: async ({ ideaId, yes }: { ideaId: string; yes: boolean }) => {
      if (!coupleId) throw new Error('Invite your partner first');
      // Only `yes` can change after the first answer, so update first and insert if new.
      const { data: changed, error: updateError } = await supabase
        .from('date_votes')
        .update({ yes })
        .eq('couple_id', coupleId)
        .eq('idea_id', ideaId)
        .select('idea_id');
      if (updateError) throw updateError;
      if (!changed.length) {
        const { error } = await supabase
          .from('date_votes')
          .insert({ couple_id: coupleId, idea_id: ideaId, yes });
        if (error) throw error;
      }
      if (!yes) return false;
      const { data, error: matchError } = await supabase.rpc('date_matches');
      if (matchError) throw matchError;
      return data.some((m) => m.idea_id === ideaId);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: dateKeys.all });
    },
  });
}

/** Forget your answer to an idea, so it can come up again. */
export function useClearDateVote() {
  const qc = useQueryClient();
  const coupleId = useMyWorkspace().data?.coupleId;
  return useMutation({
    mutationFn: async (ideaId: string) => {
      const { error } = await supabase
        .from('date_votes')
        .delete()
        .eq('couple_id', coupleId!)
        .eq('idea_id', ideaId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: dateKeys.all }),
  });
}
