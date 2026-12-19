import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useMyWorkspace } from '@/features/workspace/api';
import { addDays } from '@/lib/dates';
import { zonedParts } from '@/lib/zoned';
import { supabase } from '@/services/supabase/client';
import type { Database } from '@/types/database';

export type DailyAnswer = Database['public']['Tables']['daily_answers']['Row'];
export type GrowthGoal = Database['public']['Tables']['growth_goals']['Row'];

export const growKeys = {
  all: ['grow'] as const,
  answers: ['grow', 'answers'] as const,
  partnerAnswered: (day: string) => ['grow', 'partner-answered', day] as const,
  goals: ['grow', 'goals'] as const,
  checks: ['grow', 'checks'] as const,
};

/** Today on your shared home calendar, the same day for both of you. */
export function useCoupleToday(now: Date = new Date()): string | null {
  const tz = useMyWorkspace().data?.homeTimezone;
  return tz ? zonedParts(now, tz).date : null;
}

/** Your answers, and your partner's on the days you've answered too. */
export function useAnswers() {
  const coupleId = useMyWorkspace().data?.coupleId;
  return useQuery({
    queryKey: growKeys.answers,
    enabled: !!coupleId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('daily_answers')
        .select('*')
        .eq('couple_id', coupleId!)
        .order('day', { ascending: false })
        .limit(800);
      if (error) throw error;
      return data;
    },
  });
}

/** Whether your partner has answered a day's question (without what they said). */
export function usePartnerAnswered(day: string | null) {
  return useQuery({
    queryKey: growKeys.partnerAnswered(day ?? ''),
    enabled: !!day,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('partner_answered', { p_day: day! });
      if (error) throw error;
      return data;
    },
  });
}

export function useAnswerQuestion() {
  const qc = useQueryClient();
  const coupleId = useMyWorkspace().data?.coupleId;
  return useMutation({
    mutationFn: async (a: {
      day: string;
      questionId: string;
      answer: string;
      existing: boolean;
      me: string;
    }) => {
      const answer = a.answer.trim();
      if (!answer) throw new Error('Write a little something first');
      if (a.existing) {
        const { error } = await supabase
          .from('daily_answers')
          .update({ answer })
          .eq('couple_id', coupleId!)
          .eq('day', a.day)
          .eq('user_id', a.me);
        if (error) throw error;
        return;
      }
      const { error } = await supabase
        .from('daily_answers')
        .insert({ couple_id: coupleId!, day: a.day, question_id: a.questionId, answer });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: growKeys.all }),
  });
}

export function useGoals() {
  const coupleId = useMyWorkspace().data?.coupleId;
  return useQuery({
    queryKey: growKeys.goals,
    enabled: !!coupleId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('growth_goals')
        .select('*')
        .eq('couple_id', coupleId!)
        .is('archived_at', null)
        .order('created_at');
      if (error) throw error;
      return data;
    },
  });
}

/** Ticks from the last few months, enough for streaks and the plant. */
export function useChecks(today: string | null) {
  const coupleId = useMyWorkspace().data?.coupleId;
  return useQuery({
    queryKey: growKeys.checks,
    enabled: !!coupleId && !!today,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('growth_checks')
        .select('goal_id, user_id, day')
        .eq('couple_id', coupleId!)
        .gte('day', addDays(today!, -400))
        .limit(5000);
      if (error) throw error;
      return data;
    },
  });
}

export function useAddGoal() {
  const qc = useQueryClient();
  const coupleId = useMyWorkspace().data?.coupleId;
  return useMutation({
    mutationFn: async (g: { emoji: string; title: string; perWeek: number }) => {
      const { error } = await supabase.from('growth_goals').insert({
        couple_id: coupleId!,
        emoji: g.emoji.trim() || '🌱',
        title: g.title.trim(),
        per_week: g.perWeek,
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: growKeys.goals }),
  });
}

export function useArchiveGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('growth_goals')
        .update({ archived_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: growKeys.goals }),
  });
}

export function useToggleCheck() {
  const qc = useQueryClient();
  const coupleId = useMyWorkspace().data?.coupleId;
  return useMutation({
    mutationFn: async (c: { goalId: string; day: string; me: string; done: boolean }) => {
      if (c.done) {
        const { error } = await supabase
          .from('growth_checks')
          .delete()
          .eq('goal_id', c.goalId)
          .eq('day', c.day)
          .eq('user_id', c.me);
        if (error) throw error;
        return;
      }
      const { error } = await supabase
        .from('growth_checks')
        .insert({ goal_id: c.goalId, couple_id: coupleId!, day: c.day });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: growKeys.checks }),
  });
}

/** Everything the plant and streaks need, in one place. */
export function useGrowth() {
  const today = useCoupleToday();
  const answers = useAnswers();
  const checks = useChecks(today);
  return { today, answers, checks };
}
