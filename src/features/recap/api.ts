import { useQuery } from '@tanstack/react-query';

import { useMyWorkspace } from '@/features/workspace/api';
import { signPaths } from '@/lib/media';
import { supabase } from '@/services/supabase/client';

import type { Recap } from './recap';

export const recapKeys = {
  week: (week: string) => ['recap', week] as const,
};

/** The recap for a week (its Monday), with a signed link to the cover photo. */
export function useWeeklyRecap(week: string | null) {
  const coupleId = useMyWorkspace().data?.coupleId;
  return useQuery({
    queryKey: recapKeys.week(week ?? ''),
    enabled: !!week && !!coupleId,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('weekly_recap', { p_week: week! });
      if (error) throw error;
      const recap = data as unknown as Recap;
      const urls = recap.cover ? await signPaths([recap.cover]) : {};
      return { recap, coverUrl: recap.cover ? (urls[recap.cover] ?? null) : null };
    },
  });
}
