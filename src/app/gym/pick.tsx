import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip, ChipRow } from '@/components/ui/Chip';
import { ListRow } from '@/components/ui/ListRow';
import { SearchField } from '@/components/ui/SearchField';
import { Text } from '@/components/ui/Text';
import {
  KINDS,
  MUSCLES,
  muscleLabel,
  useAddFromLibrary,
  useAddToWorkout,
  useExercises,
  useRoutine,
  useRoutineItems,
  useWorkout,
  type Exercise,
  type ExerciseKind,
  type MuscleGroup,
} from '@/features/gym/api';
import { LIBRARY, type LibraryExercise } from '@/features/gym/library';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

const kindLabel = (k: string) => KINDS.find((x) => x.value === k)?.label;

export default function PickExerciseScreen() {
  // Adds to a workout, or (with `routine`) to a routine.
  const { workout, routine } = useLocalSearchParams<{ workout?: string; routine?: string }>();
  const { spacing } = useTheme();
  const toast = useToast((s) => s.show);
  const exercises = useExercises();
  const current = useWorkout(workout);
  const addToWorkout = useAddToWorkout(workout ?? '');
  const targetRoutine = useRoutine(routine);
  const routineItems = useRoutineItems(targetRoutine.data);
  const fromLibrary = useAddFromLibrary();
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<MuscleGroup | null>(null);
  const [kind, setKind] = useState<ExerciseKind | null>(null);
  const [busy, setBusy] = useState(false);

  if (exercises.isPending) return <ActivityIndicator style={{ marginTop: 48 }} />;

  const q = query.trim().toLowerCase();
  const matches = (name: string, m: string, k: string) =>
    (!q || name.toLowerCase().includes(q)) && (!muscle || m === muscle) && (!kind || k === kind);

  const already = new Set(
    routine
      ? (targetRoutine.data?.gym_routine_exercises ?? []).map((i) => i.exercise_id)
      : (current.data?.sets ?? []).map((s) => s.exercise_id),
  );
  const mine = (exercises.data ?? []).filter(
    (e) => !e.is_archived && !already.has(e.id) && matches(e.name, e.muscle_group, e.kind),
  );
  const myNames = new Set((exercises.data ?? []).map((e) => e.name.trim().toLowerCase()));
  const more = LIBRARY.filter(
    (x) => !myNames.has(x.name.toLowerCase()) && matches(x.name, x.muscle, x.kind),
  );

  const pick = async (e: Exercise | LibraryExercise) => {
    if (busy) return;
    setBusy(true);
    try {
      const exercise = 'id' in e ? e : await fromLibrary.mutateAsync(e);
      if (routine) await routineItems.add.mutateAsync(exercise.id);
      else await addToWorkout(exercise);
      router.back();
    } catch (err) {
      toast(friendlyError(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen edges={['bottom']}>
      <SearchField label="Search exercises" onSearch={setQuery} />
      <View style={{ gap: spacing.xs }}>
        <ChipRow label="Muscle">
          <Chip label="All muscles" selected={!muscle} onPress={() => setMuscle(null)} />
          {MUSCLES.filter((m) => m.value !== 'other').map((m) => (
            <Chip
              key={m.value}
              label={m.label}
              selected={muscle === m.value}
              onPress={() => setMuscle(muscle === m.value ? null : m.value)}
            />
          ))}
        </ChipRow>
        <ChipRow label="Equipment">
          <Chip label="Any equipment" selected={!kind} onPress={() => setKind(null)} />
          {KINDS.map((k) => (
            <Chip
              key={k.value}
              label={k.label}
              selected={kind === k.value}
              onPress={() => setKind(kind === k.value ? null : k.value)}
            />
          ))}
        </ChipRow>
      </View>

      {busy ? <ActivityIndicator /> : null}

      {mine.length ? (
        <Section title="Your exercises">
          {mine.map((e) => (
            <ListRow
              key={e.id}
              icon="star-outline"
              label={e.name}
              detail={[muscleLabel(e.muscle_group), kindLabel(e.kind), e.setting_note]
                .filter(Boolean)
                .join(' · ')}
              onPress={() => pick(e)}
            />
          ))}
        </Section>
      ) : null}

      {more.length ? (
        <Section title={mine.length ? 'More exercises' : 'Exercises'}>
          {more.map((x) => (
            <ListRow
              key={x.name}
              icon="add-circle-outline"
              label={x.name}
              detail={`${muscleLabel(x.muscle)} · ${kindLabel(x.kind)}`}
              onPress={() => pick(x)}
            />
          ))}
        </Section>
      ) : null}

      {!mine.length && !more.length ? <Text tone="muted">Nothing matches.</Text> : null}

      <Button
        variant="secondary"
        label={q ? `Make your own: “${query.trim()}”` : 'Make your own exercise'}
        onPress={() =>
          router.push({
            pathname: '/gym/exercise/new',
            params: { ...(routine ? { routine } : { workout }), name: query.trim() },
          })
        }
      />
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing.xs }}>
      <Text variant="small" strong tone="muted">
        {title}
      </Text>
      <Card style={{ paddingVertical: 4 }}>{children}</Card>
    </View>
  );
}
