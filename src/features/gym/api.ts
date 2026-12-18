import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useMyProfile, useUpdateProfile } from '@/features/profile/api';
import { useMyWorkspace } from '@/features/workspace/api';
import { supabase } from '@/services/supabase/client';
import type { Database } from '@/types/database';

import { libraryEntry, type LibraryExercise } from './library';
import { coupleStreak } from './stats';
import { defaultRepRange, type HistorySet, type RepRange, type WeightUnit } from './progress';

type Tables = Database['public']['Tables'];
export type Exercise = Tables['gym_exercises']['Row'];
export type Workout = Tables['gym_workouts']['Row'];
export type GymSet = Tables['gym_sets']['Row'];
export type ExerciseKind = 'machine' | 'free_weight' | 'cable' | 'bodyweight' | 'cardio';
export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'arms'
  | 'legs'
  | 'glutes'
  | 'core'
  | 'full_body'
  | 'cardio'
  | 'other';

export const KINDS: { value: ExerciseKind; label: string }[] = [
  { value: 'machine', label: 'Machine' },
  { value: 'free_weight', label: 'Free weight' },
  { value: 'cable', label: 'Cable' },
  { value: 'bodyweight', label: 'Bodyweight' },
  { value: 'cardio', label: 'Cardio' },
];

export const MUSCLES: { value: MuscleGroup; label: string }[] = [
  { value: 'chest', label: 'Chest' },
  { value: 'back', label: 'Back' },
  { value: 'shoulders', label: 'Shoulders' },
  { value: 'arms', label: 'Arms' },
  { value: 'legs', label: 'Legs' },
  { value: 'glutes', label: 'Glutes' },
  { value: 'core', label: 'Core' },
  { value: 'full_body', label: 'Full body' },
  { value: 'cardio', label: 'Cardio' },
  { value: 'other', label: 'Other' },
];

export const muscleLabel = (m: string) => MUSCLES.find((x) => x.value === m)?.label ?? 'Other';

export const gymKeys = {
  all: ['gym'] as const,
  exercises: ['gym', 'exercises'] as const,
  workouts: ['gym', 'workouts'] as const,
  workout: (id: string) => ['gym', 'workout', id] as const,
  history: (exerciseId: string, personId: string | undefined) =>
    ['gym', 'history', exerciseId, personId] as const,
  lastTime: (exerciseId: string, personId: string, workoutId: string) =>
    ['gym', 'last', exerciseId, personId, workoutId] as const,
  bests: ['gym', 'bests'] as const,
};

function useCoupleId() {
  return useMyWorkspace().data?.coupleId;
}

// ---------------------------------------------------------------- units

export function useWeightUnit(): [WeightUnit, (u: WeightUnit) => void] {
  const profile = useMyProfile();
  const update = useUpdateProfile();
  const unit = (profile.data?.weight_unit as WeightUnit | undefined) ?? 'kg';
  return [unit, (u) => update.mutate({ weight_unit: u })];
}

// ---------------------------------------------------------------- exercises

export function useExercises() {
  const coupleId = useCoupleId();
  return useQuery({
    queryKey: gymKeys.exercises,
    enabled: !!coupleId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('gym_exercises')
        .select('*')
        .eq('couple_id', coupleId!)
        .order('name');
      if (error) throw error;
      return data;
    },
  });
}

export type ExerciseInput = Pick<Exercise, 'name' | 'kind' | 'muscle_group' | 'setting_note'> &
  Partial<Pick<Exercise, 'rep_min' | 'rep_max'>>;

/** The exercise's own rep range, else the built-in list's, else a default for its type. */
export function repRangeOf(exercise: Pick<Exercise, 'name' | 'kind' | 'rep_min' | 'rep_max'>) {
  if (exercise.kind === 'cardio') return null;
  if (exercise.rep_min != null && exercise.rep_max != null) {
    return { min: exercise.rep_min, max: exercise.rep_max } satisfies RepRange;
  }
  const lib = libraryEntry(exercise.name)?.reps;
  return lib ? { min: lib[0], max: lib[1] } : defaultRepRange(exercise.kind);
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Adds a built-in exercise to the shared list, or returns the one you already
 * have with that name (bringing it back if it was hidden).
 */
export function useAddFromLibrary() {
  const qc = useQueryClient();
  const coupleId = useCoupleId();
  return useMutation({
    mutationFn: async (item: LibraryExercise): Promise<Exercise> => {
      const find = async () => {
        const { data, error } = await supabase
          .from('gym_exercises')
          .select('*')
          .eq('couple_id', coupleId!);
        if (error) throw error;
        return data.find((x) => sameName(x.name, item.name));
      };
      let existing = await find();
      if (!existing) {
        const { data, error } = await supabase
          .from('gym_exercises')
          .insert({
            couple_id: coupleId!,
            name: item.name,
            kind: item.kind,
            muscle_group: item.muscle,
            rep_min: item.reps?.[0] ?? null,
            rep_max: item.reps?.[1] ?? null,
          })
          .select('*')
          .single();
        // Your partner may have added it a moment ago.
        if (error?.code === '23505') existing = await find();
        else if (error) throw error;
        else return data;
      }
      if (!existing) throw new Error('Couldn’t add that exercise');
      if (existing.is_archived) {
        const { error } = await supabase
          .from('gym_exercises')
          .update({ is_archived: false })
          .eq('id', existing.id);
        if (error) throw error;
        return { ...existing, is_archived: false };
      }
      return existing;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: gymKeys.exercises }),
  });
}

export function useSaveExercise() {
  const qc = useQueryClient();
  const coupleId = useCoupleId();
  return useMutation({
    mutationFn: async ({
      id,
      input,
    }: {
      id?: string;
      input: ExerciseInput & { is_archived?: boolean };
    }) => {
      const row = { ...input, name: input.name.trim(), setting_note: input.setting_note.trim() };
      const q = id
        ? supabase.from('gym_exercises').update(row).eq('id', id)
        : supabase.from('gym_exercises').insert({ ...row, couple_id: coupleId! });
      const { data, error } = await q.select('*').single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: gymKeys.all }),
  });
}

export function useDeleteExercise() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('gym_exercises').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: gymKeys.all }),
  });
}

// ---------------------------------------------------------------- workouts

export type WorkoutSummary = Workout & {
  gym_sets: Pick<GymSet, 'exercise_id' | 'weight_kg' | 'reps'>[];
};

export function useWorkouts() {
  const coupleId = useCoupleId();
  return useQuery({
    queryKey: gymKeys.workouts,
    enabled: !!coupleId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('gym_workouts')
        .select('*, gym_sets(exercise_id, weight_kg, reps)')
        .eq('couple_id', coupleId!)
        .order('performed_on', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(60);
      if (error) throw error;
      return data as WorkoutSummary[];
    },
  });
}

export function useWorkout(id: string | undefined) {
  return useQuery({
    queryKey: gymKeys.workout(id ?? ''),
    enabled: !!id,
    queryFn: async () => {
      const [w, s] = await Promise.all([
        supabase.from('gym_workouts').select('*').eq('id', id!).maybeSingle(),
        supabase.from('gym_sets').select('*').eq('workout_id', id!).order('position'),
      ]);
      if (w.error) throw w.error;
      if (s.error) throw s.error;
      return w.data ? { workout: w.data, sets: s.data } : null;
    },
  });
}

export function useStartWorkout() {
  const qc = useQueryClient();
  const coupleId = useCoupleId();
  return useMutation({
    mutationFn: async ({ personId, performedOn }: { personId: string; performedOn: string }) => {
      const { data, error } = await supabase
        .from('gym_workouts')
        .insert({ couple_id: coupleId!, person_id: personId, performed_on: performedOn })
        .select('*')
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: gymKeys.workouts }),
  });
}

export type WorkoutPatch = Partial<Pick<Workout, 'title' | 'notes' | 'performed_on' | 'person_id'>>;

export function useSaveWorkout(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: WorkoutPatch) => {
      const { error } = await supabase.from('gym_workouts').update(patch).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: gymKeys.all }),
  });
}

export function useDeleteWorkout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('gym_workouts').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: gymKeys.all }),
  });
}

// ---------------------------------------------------------------- sets

export type SetValues = Pick<GymSet, 'weight_kg' | 'reps' | 'duration_seconds' | 'distance_m'>;
type WorkoutData = { workout: Workout; sets: GymSet[] } | null;

/** Adds, edits and removes sets in one workout, updating the screen straight away. */
export function useWorkoutSets(workoutId: string) {
  const qc = useQueryClient();
  const key = gymKeys.workout(workoutId);
  const patchCache = (fn: (sets: GymSet[]) => GymSet[]) =>
    qc.setQueryData(key, (old: WorkoutData | undefined) =>
      old ? { ...old, sets: fn(old.sets) } : old,
    );
  const settle = () => {
    qc.invalidateQueries({ queryKey: key });
    qc.invalidateQueries({ queryKey: gymKeys.workouts });
    qc.invalidateQueries({ queryKey: gymKeys.bests });
    qc.invalidateQueries({ queryKey: ['gym', 'history'] });
  };

  const add = useMutation({
    mutationFn: async (
      input: SetValues & { exercise_id: string; position: number; couple_id: string },
    ) => {
      const { data, error } = await supabase
        .from('gym_sets')
        .insert({ ...input, workout_id: workoutId })
        .select('*')
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (row) =>
      patchCache((sets) => [...sets, row].sort((a, b) => a.position - b.position)),
    onSettled: settle,
  });

  const update = useMutation({
    mutationFn: async ({ id, values }: { id: string; values: Partial<SetValues> }) => {
      const { error } = await supabase.from('gym_sets').update(values).eq('id', id);
      if (error) throw error;
    },
    onMutate: ({ id, values }) =>
      patchCache((sets) => sets.map((s) => (s.id === id ? { ...s, ...values } : s))),
    onSettled: settle,
  });

  const remove = useMutation({
    mutationFn: async (ids: string[]) => {
      const { error } = await supabase.from('gym_sets').delete().in('id', ids);
      if (error) throw error;
    },
    onMutate: (ids) => patchCache((sets) => sets.filter((s) => !ids.includes(s.id))),
    onSettled: settle,
  });

  return { add, update, remove };
}

/** Adds an exercise to a workout with one empty set, then goes back to it. */
export function useAddToWorkout(workoutId: string) {
  const workout = useWorkout(workoutId);
  const sets = useWorkoutSets(workoutId);
  return async (exercise: Pick<Exercise, 'id'>) => {
    const data = workout.data ?? (await workout.refetch()).data;
    if (!data) return;
    const position = Math.max(-1, ...data.sets.map((s) => s.position)) + 1;
    await sets.add.mutateAsync({
      exercise_id: exercise.id,
      couple_id: data.workout.couple_id,
      position,
      weight_kg: null,
      reps: null,
      duration_seconds: null,
      distance_m: null,
    });
  };
}

// ---------------------------------------------------------------- history

export function useExerciseHistory(exerciseId: string | undefined, personId: string | undefined) {
  return useQuery({
    queryKey: gymKeys.history(exerciseId ?? '', personId),
    enabled: !!exerciseId && !!personId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('gym_set_history')
        .select('workout_id, performed_on, position, weight_kg, reps, duration_seconds, distance_m')
        .eq('exercise_id', exerciseId!)
        .eq('person_id', personId!)
        .order('performed_on', { ascending: false })
        .limit(1000);
      if (error) throw error;
      return data as HistorySet[];
    },
  });
}

/** The sets from the most recent other workout with this exercise, for "last time" hints. */
export function useLastTime(exerciseId: string, personId: string, workoutId: string) {
  return useQuery({
    queryKey: gymKeys.lastTime(exerciseId, personId, workoutId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('gym_set_history')
        .select('workout_id, performed_on, position, weight_kg, reps, duration_seconds, distance_m')
        .eq('exercise_id', exerciseId)
        .eq('person_id', personId)
        .neq('workout_id', workoutId)
        .order('performed_on', { ascending: false })
        .order('position')
        .limit(40);
      if (error) throw error;
      const rows = data as HistorySet[];
      const latest = rows[0]?.workout_id;
      return latest ? rows.filter((r) => r.workout_id === latest) : [];
    },
  });
}

export type Best = Database['public']['Views']['gym_exercise_bests']['Row'];

export function useBests() {
  const coupleId = useCoupleId();
  return useQuery({
    queryKey: gymKeys.bests,
    enabled: !!coupleId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('gym_exercise_bests')
        .select('*')
        .eq('couple_id', coupleId!);
      if (error) throw error;
      return data;
    },
  });
}

// ---------------------------------------------------------------- routines

export type Routine = Tables['gym_routines']['Row'];
export type RoutineItem = Tables['gym_routine_exercises']['Row'];
export type RoutineWithItems = Routine & { gym_routine_exercises: RoutineItem[] };

const routinesKey = ['gym', 'routines'] as const;

export function useRoutines() {
  const coupleId = useCoupleId();
  return useQuery({
    queryKey: routinesKey,
    enabled: !!coupleId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('gym_routines')
        .select('*, gym_routine_exercises(*)')
        .eq('couple_id', coupleId!)
        .order('name');
      if (error) throw error;
      return (data as RoutineWithItems[]).map((r) => ({
        ...r,
        gym_routine_exercises: [...r.gym_routine_exercises].sort((a, b) => a.position - b.position),
      }));
    },
  });
}

export function useRoutine(id: string | undefined) {
  const all = useRoutines();
  return { ...all, data: all.data?.find((r) => r.id === id) };
}

/** Creates a routine, optionally with exercises and set counts already in it. */
export function useCreateRoutine() {
  const qc = useQueryClient();
  const coupleId = useCoupleId();
  return useMutation({
    mutationFn: async ({
      name,
      items = [],
    }: {
      name: string;
      items?: { exercise_id: string; target_sets: number }[];
    }) => {
      const { data, error } = await supabase
        .from('gym_routines')
        .insert({ couple_id: coupleId!, name: name.trim() })
        .select('*')
        .single();
      if (error) throw error;
      if (items.length) {
        const { error: e2 } = await supabase.from('gym_routine_exercises').insert(
          items.map((it, position) => ({
            routine_id: data.id,
            couple_id: coupleId!,
            exercise_id: it.exercise_id,
            target_sets: Math.min(10, Math.max(1, it.target_sets)),
            position,
          })),
        );
        if (e2) throw e2;
      }
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: routinesKey }),
  });
}

export function useRenameRoutine(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (name: string) => {
      const { error } = await supabase
        .from('gym_routines')
        .update({ name: name.trim() })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: routinesKey }),
  });
}

export function useDeleteRoutine() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('gym_routines').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: routinesKey }),
  });
}

/** Adds, re-counts, moves and removes the exercises in one routine. */
export function useRoutineItems(routine: RoutineWithItems | undefined) {
  const qc = useQueryClient();
  const settle = () => qc.invalidateQueries({ queryKey: routinesKey });
  const items = routine?.gym_routine_exercises ?? [];

  const add = useMutation({
    mutationFn: async (exerciseId: string) => {
      if (!routine) return;
      const { error } = await supabase.from('gym_routine_exercises').insert({
        routine_id: routine.id,
        couple_id: routine.couple_id,
        exercise_id: exerciseId,
        position: Math.max(-1, ...items.map((i) => i.position)) + 1,
      });
      if (error) throw error;
    },
    onSettled: settle,
  });
  const setSets = useMutation({
    mutationFn: async ({ id, sets }: { id: string; sets: number }) => {
      const { error } = await supabase
        .from('gym_routine_exercises')
        .update({ target_sets: Math.min(10, Math.max(1, sets)) })
        .eq('id', id);
      if (error) throw error;
    },
    onSettled: settle,
  });
  const move = useMutation({
    mutationFn: async ({ id, by }: { id: string; by: -1 | 1 }) => {
      const i = items.findIndex((x) => x.id === id);
      const other = items[i + by];
      if (i < 0 || !other) return;
      const a = items[i]!;
      const r1 = await supabase
        .from('gym_routine_exercises')
        .update({ position: other.position })
        .eq('id', a.id);
      if (r1.error) throw r1.error;
      const r2 = await supabase
        .from('gym_routine_exercises')
        .update({ position: a.position })
        .eq('id', other.id);
      if (r2.error) throw r2.error;
    },
    onSettled: settle,
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('gym_routine_exercises').delete().eq('id', id);
      if (error) throw error;
    },
    onSettled: settle,
  });
  return { add, setSets, move, remove };
}

/** Starts a workout from a routine: its name, and empty sets for each exercise. */
export function useStartRoutine() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      routine,
      personId,
      performedOn,
    }: {
      routine: RoutineWithItems;
      personId: string;
      performedOn: string;
    }) => {
      const { data: workout, error } = await supabase
        .from('gym_workouts')
        .insert({
          couple_id: routine.couple_id,
          person_id: personId,
          performed_on: performedOn,
          title: routine.name.slice(0, 60),
        })
        .select('*')
        .single();
      if (error) throw error;
      let position = 0;
      const rows = routine.gym_routine_exercises.flatMap((it) =>
        Array.from({ length: it.target_sets }, () => ({
          workout_id: workout.id,
          couple_id: routine.couple_id,
          exercise_id: it.exercise_id,
          position: position++,
        })),
      );
      if (rows.length) {
        const { error: e2 } = await supabase.from('gym_sets').insert(rows);
        if (e2) throw e2;
      }
      return workout;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: gymKeys.workouts }),
  });
}

// ---------------------------------------------------------------- weekly numbers

/** The last eight weeks of sets for one of you (or both), for the weekly charts. */
export function useRecentSets(personId: string | null) {
  const coupleId = useCoupleId();
  return useQuery({
    queryKey: ['gym', 'history', 'recent', personId],
    enabled: !!coupleId,
    queryFn: async () => {
      const since = new Date();
      since.setDate(since.getDate() - 7 * 8);
      let q = supabase
        .from('gym_set_history')
        .select('exercise_id, performed_on, weight_kg, reps, duration_seconds, person_id')
        .eq('couple_id', coupleId!)
        .gte('performed_on', since.toISOString().slice(0, 10))
        .limit(5000);
      if (personId) q = q.eq('person_id', personId);
      const { data, error } = await q;
      if (error) throw error;
      return data.map((s) => ({
        exercise_id: s.exercise_id!,
        performed_on: s.performed_on!,
        weight_kg: s.weight_kg == null ? null : Number(s.weight_kg),
        reps: s.reps,
        duration_seconds: s.duration_seconds,
      }));
    },
  });
}

/** Weeks in a row you've both trained (see `coupleStreak`). */
export function useGymStreak() {
  const workspace = useMyWorkspace();
  const coupleId = workspace.data?.coupleId;
  const people = (workspace.data?.members ?? []).map((m) => m.userId);
  const q = useQuery({
    queryKey: ['gym', 'workouts', 'streak'],
    enabled: !!coupleId,
    queryFn: async () => {
      const since = new Date();
      since.setDate(since.getDate() - 7 * 60);
      const { data, error } = await supabase
        .from('gym_workouts')
        .select('person_id, performed_on')
        .eq('couple_id', coupleId!)
        .gte('performed_on', since.toISOString().slice(0, 10));
      if (error) throw error;
      return data;
    },
  });
  // Both of you have to be here for a streak to mean anything.
  return people.length >= 2 && q.data ? coupleStreak(q.data, people) : 0;
}
