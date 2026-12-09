import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/auth-store';
import { useMyWorkspace } from '@/features/workspace/api';
import { supabase } from '@/services/supabase/client';
import type { Database } from '@/types/database';

type Tables = Database['public']['Tables'];
export type Letter = Tables['letters']['Row'];
export type LetterKind = Database['public']['Enums']['letter_kind_t'];
export type GratitudeRound = Tables['gratitude_rounds']['Row'];
export type GratitudeEntry = Tables['gratitude_entries']['Row'];
export type JarNote = Tables['jar_notes']['Row'];

export const letterKeys = {
  all: ['letters'] as const,
  list: ['letters', 'list'] as const,
  letter: (id: string) => ['letters', 'one', id] as const,
  rounds: ['letters', 'gratitude'] as const,
  round: (id: string) => ['letters', 'gratitude', id] as const,
  jar: ['letters', 'jar'] as const,
};

export const OPEN_WHEN: { id: string; label: string; icon: string }[] = [
  { id: 'miss_me', label: 'Open when you miss me', icon: 'heart-outline' },
  { id: 'sad', label: 'Open when you’re sad', icon: 'rainy-outline' },
  { id: 'encouragement', label: 'Open when you need a push', icon: 'rocket-outline' },
  { id: 'celebrating', label: 'Open when we’re celebrating', icon: 'sparkles-outline' },
  { id: 'appreciation', label: 'Open when you feel unappreciated', icon: 'ribbon-outline' },
  { id: 'cant_sleep', label: 'Open when you can’t sleep', icon: 'moon-outline' },
  { id: 'custom', label: 'Something else', icon: 'mail-outline' },
];

export const ENVELOPES: { id: string; label: string; paper: string; ink: string; seal: string }[] =
  [
    { id: 'classic', label: 'Classic', paper: '#fbf3e4', ink: '#5b3a2e', seal: '#b0413e' },
    { id: 'floral', label: 'Floral', paper: '#fde8ee', ink: '#6b2d43', seal: '#d9688b' },
    { id: 'starry', label: 'Starry', paper: '#1f2550', ink: '#f2ecd8', seal: '#e8c260' },
    { id: 'kraft', label: 'Kraft', paper: '#d9b98f', ink: '#3d2a1a', seal: '#3f6b4a' },
  ];

export const envelope = (id: string) => ENVELOPES.find((e) => e.id === id) ?? ENVELOPES[0]!;

export const KIND_LABEL: Record<LetterKind, string> = {
  letter: 'Letter',
  open_when: 'Open-when letter',
  scheduled: 'Letter for later',
  appreciation: 'Appreciation note',
};

function useCoupleId() {
  return useMyWorkspace().data?.coupleId;
}

/** Locked until the server says otherwise; the client only uses this for display. */
export const isLocked = (l: Pick<Letter, 'unlock_at'>, now = new Date()) =>
  !!l.unlock_at && new Date(l.unlock_at) > now;

// ---------------------------------------------------------------------------
// Letters
// ---------------------------------------------------------------------------

export function useLetters() {
  const coupleId = useCoupleId();
  return useQuery({
    queryKey: letterKeys.list,
    enabled: !!coupleId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('letters')
        .select('*')
        .eq('couple_id', coupleId!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

/** The envelope plus its words, if the server lets this person read them yet. */
export function useLetter(id: string | undefined) {
  return useQuery({
    queryKey: letterKeys.letter(id ?? ''),
    enabled: !!id,
    queryFn: async () => {
      const [letter, body] = await Promise.all([
        supabase.from('letters').select('*').eq('id', id!).maybeSingle(),
        supabase.from('letter_contents').select('body').eq('letter_id', id!).maybeSingle(),
      ]);
      if (letter.error) throw letter.error;
      if (body.error) throw body.error;
      if (!letter.data) return null;
      return { letter: letter.data, body: body.data?.body ?? null };
    },
  });
}

export type LetterInput = {
  kind: LetterKind;
  title: string;
  body: string;
  open_when: string | null;
  unlock_at: string | null;
  envelope: string;
};

export function useSaveLetter() {
  const coupleId = useCoupleId();
  const workspace = useMyWorkspace();
  const userId = useUserId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, body, ...input }: LetterInput & { id?: string }) => {
      if (id) {
        const { error } = await supabase.from('letters').update(input).eq('id', id);
        if (error) throw error;
        const { error: bodyError } = await supabase
          .from('letter_contents')
          .update({ body })
          .eq('letter_id', id);
        if (bodyError) throw bodyError;
        return id;
      }
      const partner = workspace.data?.members.find((m) => m.userId !== userId);
      if (!partner) throw new Error('Letters go to your partner once they’ve joined.');
      const { data, error } = await supabase
        .from('letters')
        .insert({ ...input, couple_id: coupleId!, recipient_id: partner.userId })
        .select('id')
        .single();
      if (error) throw error;
      const { error: bodyError } = await supabase
        .from('letter_contents')
        .insert({ letter_id: data.id, body });
      if (bodyError) {
        // Don't leave an empty envelope behind.
        await supabase.from('letters').delete().eq('id', data.id);
        throw bodyError;
      }
      return data.id;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: letterKeys.all }),
  });
}

export function useOpenLetter() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc('mark_letter_opened', { p_letter: id });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: letterKeys.all }),
  });
}

export function useDeleteLetter() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('letters').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: letterKeys.all }),
  });
}

// ---------------------------------------------------------------------------
// Gratitude exchange
// ---------------------------------------------------------------------------

export type RoundSummary = GratitudeRound & { entries: number; revealed: boolean; mine: boolean };

export function useGratitudeRounds() {
  const coupleId = useCoupleId();
  const userId = useUserId();
  return useQuery({
    queryKey: letterKeys.rounds,
    enabled: !!coupleId,
    queryFn: async (): Promise<RoundSummary[]> => {
      const [rounds, mine] = await Promise.all([
        supabase
          .from('gratitude_rounds')
          .select('*')
          .eq('couple_id', coupleId!)
          .order('created_at', { ascending: false }),
        supabase.from('gratitude_entries').select('round_id').eq('author_id', userId!),
      ]);
      if (rounds.error) throw rounds.error;
      if (mine.error) throw mine.error;
      const written = new Set(mine.data.map((e) => e.round_id));
      return Promise.all(
        rounds.data.map(async (r) => {
          const { data, error } = await supabase.rpc('gratitude_progress', { p_round: r.id });
          if (error) throw error;
          const p = data[0];
          return {
            ...r,
            entries: p?.entries ?? 0,
            revealed: !!p?.revealed,
            mine: written.has(r.id),
          };
        }),
      );
    },
  });
}

export function useGratitudeRound(id: string | undefined) {
  return useQuery({
    queryKey: letterKeys.round(id ?? ''),
    enabled: !!id,
    queryFn: async () => {
      const [round, entries, progress] = await Promise.all([
        supabase.from('gratitude_rounds').select('*').eq('id', id!).maybeSingle(),
        supabase.from('gratitude_entries').select('*').eq('round_id', id!).order('created_at'),
        supabase.rpc('gratitude_progress', { p_round: id! }),
      ]);
      if (round.error) throw round.error;
      if (entries.error) throw entries.error;
      if (progress.error) throw progress.error;
      if (!round.data) return null;
      return {
        round: round.data,
        entries: entries.data,
        count: progress.data[0]?.entries ?? 0,
        revealed: !!progress.data[0]?.revealed,
      };
    },
  });
}

export function useStartRound() {
  const coupleId = useCoupleId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { title: string; reveal_at: string | null }) => {
      const { data, error } = await supabase
        .from('gratitude_rounds')
        .insert({
          couple_id: coupleId!,
          title: input.title,
          reveal_mode: input.reveal_at ? 'scheduled' : 'both_submitted',
          reveal_at: input.reveal_at,
        })
        .select('id')
        .single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: letterKeys.rounds }),
  });
}

export function useSaveEntry() {
  const coupleId = useCoupleId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { roundId: string; id?: string; body: string }) => {
      const { error } = input.id
        ? await supabase.from('gratitude_entries').update({ body: input.body }).eq('id', input.id)
        : await supabase
            .from('gratitude_entries')
            .insert({ round_id: input.roundId, couple_id: coupleId!, body: input.body });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: letterKeys.rounds }),
  });
}

export function useDeleteRound() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('gratitude_rounds').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: letterKeys.rounds }),
  });
}

// ---------------------------------------------------------------------------
// The jar
// ---------------------------------------------------------------------------

export function useJar() {
  const coupleId = useCoupleId();
  return useQuery({
    queryKey: letterKeys.jar,
    enabled: !!coupleId,
    queryFn: async () => {
      const [notes, waiting] = await Promise.all([
        supabase
          .from('jar_notes')
          .select('*')
          .eq('couple_id', coupleId!)
          .order('created_at', { ascending: false }),
        supabase.rpc('jar_waiting'),
      ]);
      if (notes.error) throw notes.error;
      if (waiting.error) throw waiting.error;
      return { notes: notes.data, waiting: waiting.data };
    },
  });
}

export function useAddJarNote() {
  const coupleId = useCoupleId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: string) => {
      const { error } = await supabase.from('jar_notes').insert({ couple_id: coupleId!, body });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: letterKeys.jar }),
  });
}

export function useDrawJarNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<JarNote | null> => {
      const { data, error } = await supabase.rpc('draw_jar_note');
      if (error) throw error;
      return data[0] ?? null;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: letterKeys.jar }),
  });
}

export function useDeleteJarNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('jar_notes').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: letterKeys.jar }),
  });
}
