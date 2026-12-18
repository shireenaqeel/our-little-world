import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { DateField } from '@/components/form/DateField';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { useToast } from '@/components/feedback/Toast';
import { ExerciseBlock } from '@/components/gym/ExerciseBlock';
import { PersonSwitch } from '@/components/gym/PersonSwitch';
import { RestTimer, useRestTimer } from '@/components/gym/RestTimer';
import { UnitSwitch } from '@/components/gym/UnitSwitch';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import {
  useBests,
  useCreateRoutine,
  useDeleteWorkout,
  useExercises,
  useSaveWorkout,
  useWeightUnit,
  useWorkout,
  useWorkoutSets,
  type GymSet,
} from '@/features/gym/api';
import { confirm } from '@/lib/confirm';
import { toISODate } from '@/lib/dates';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

export default function WorkoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { spacing } = useTheme();
  const toast = useToast((s) => s.show);
  const data = useWorkout(id);
  const exercises = useExercises();
  const save = useSaveWorkout(id);
  const remove = useDeleteWorkout();
  const sets = useWorkoutSets(id);
  const [unit] = useWeightUnit();
  const bests = useBests();
  const rest = useRestTimer();
  const createRoutine = useCreateRoutine();
  // Sets added in quick succession each get their own position.
  const lastPosition = useRef(-1);

  // Exercises in the order they were first added.
  const groups = useMemo(() => {
    const out = new Map<string, GymSet[]>();
    for (const s of data.data?.sets ?? []) {
      out.set(s.exercise_id, [...(out.get(s.exercise_id) ?? []), s]);
    }
    return [...out.entries()];
  }, [data.data?.sets]);

  if (data.isPending) return <ActivityIndicator style={{ marginTop: 48 }} />;
  if (data.isError) return <ErrorState onRetry={() => data.refetch()} />;
  if (!data.data) {
    return (
      <Screen>
        <EmptyState icon="barbell-outline" title="This workout isn’t here any more" />
      </Screen>
    );
  }
  const { workout } = data.data;
  const nextPosition = () => {
    const highest = Math.max(lastPosition.current, ...data.data!.sets.map((s) => s.position));
    lastPosition.current = highest + 1;
    return lastPosition.current;
  };
  const bestFor = (exerciseId: string) =>
    bests.data?.find((b) => b.exercise_id === exerciseId && b.person_id === workout.person_id)
      ?.best_weight_kg ?? null;

  const patch = (p: Parameters<typeof save.mutate>[0]) =>
    save.mutate(p, { onError: (e) => toast(friendlyError(e), 'error') });

  return (
    <Screen edges={['bottom']} footer={<RestTimer rest={rest} />}>
      <Card style={{ gap: spacing.md }}>
        <View style={{ gap: spacing.xs }}>
          <Text variant="small" strong>
            Who trained
          </Text>
          <PersonSwitch value={workout.person_id} onChange={(p) => p && patch({ person_id: p })} />
        </View>
        <DateField
          label="Date"
          value={workout.performed_on}
          max={toISODate()}
          onChange={(d) => d && patch({ performed_on: d })}
        />
        <TitleField initial={workout.title} onSave={(title) => patch({ title })} />
      </Card>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text variant="heading">Exercises</Text>
        <UnitSwitch />
      </View>

      {groups.length === 0 ? (
        <Text tone="muted">Add the first machine or lift you’re doing.</Text>
      ) : null}
      {groups.map(([exerciseId, list]) => {
        const exercise = exercises.data?.find((e) => e.id === exerciseId);
        if (!exercise) return null;
        return (
          <ExerciseBlock
            key={exerciseId}
            exercise={exercise}
            sets={list}
            personId={workout.person_id}
            workoutId={workout.id}
            unit={unit}
            bestKg={bestFor(exerciseId)}
            onSetDone={rest.start}
            onAdd={(values) =>
              sets.add.mutateAsync({
                ...values,
                exercise_id: exerciseId,
                couple_id: workout.couple_id,
                position: nextPosition(),
              })
            }
            onUpdate={(setId, values) =>
              sets.update.mutate(
                { id: setId, values },
                { onError: (e) => toast(friendlyError(e), 'error') },
              )
            }
            onRemove={(ids) =>
              sets.remove.mutate(ids, { onError: (e) => toast(friendlyError(e), 'error') })
            }
          />
        );
      })}

      <Button
        variant="secondary"
        label="Add an exercise"
        onPress={() => router.push({ pathname: '/gym/pick', params: { workout: workout.id } })}
      />

      <Card>
        <NotesField initial={workout.notes} onSave={(notes) => patch({ notes })} />
      </Card>

      <Button label="Done" onPress={() => router.back()} />
      {groups.length ? (
        <Button
          variant="ghost"
          label="Save as a routine"
          loading={createRoutine.isPending}
          onPress={async () => {
            try {
              const r = await createRoutine.mutateAsync({
                name: workout.title || 'My routine',
                items: groups.map(([exercise_id, list]) => ({
                  exercise_id,
                  target_sets: list.length,
                })),
              });
              router.push({ pathname: '/gym/routine/[id]', params: { id: r.id } });
            } catch (e) {
              toast(friendlyError(e), 'error');
            }
          }}
        />
      ) : null}
      <Button
        variant="danger"
        label="Delete workout"
        onPress={async () => {
          if (await confirm('Delete this workout?', 'All its sets are deleted too.', 'Delete')) {
            try {
              await remove.mutateAsync(workout.id);
              router.back();
            } catch (e) {
              toast(friendlyError(e), 'error');
            }
          }
        }}
      />
    </Screen>
  );
}

function TitleField({ initial, onSave }: { initial: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(initial);
  return (
    <TextField
      label="Name (optional)"
      placeholder="Leg day, upper body…"
      value={v}
      maxLength={60}
      onChangeText={setV}
      onBlur={() => v.trim() !== initial && onSave(v.trim())}
    />
  );
}

function NotesField({ initial, onSave }: { initial: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(initial);
  return (
    <TextField
      label="Notes"
      placeholder="How it felt, what to try next time"
      value={v}
      multiline
      maxLength={1000}
      onChangeText={setV}
      onBlur={() => v !== initial && onSave(v)}
    />
  );
}
