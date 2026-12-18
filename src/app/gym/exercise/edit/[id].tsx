import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator } from 'react-native';

import { EmptyState } from '@/components/feedback/EmptyState';
import { useToast } from '@/components/feedback/Toast';
import { ExerciseForm } from '@/components/gym/ExerciseForm';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { useDeleteExercise, useExercises, useSaveExercise } from '@/features/gym/api';
import { confirm } from '@/lib/confirm';
import { friendlyError } from '@/lib/errors';

export default function EditExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast((s) => s.show);
  const exercises = useExercises();
  const save = useSaveExercise();
  const remove = useDeleteExercise();
  const exercise = exercises.data?.find((e) => e.id === id);

  if (exercises.isPending) return <ActivityIndicator style={{ marginTop: 48 }} />;
  if (!exercise) {
    return (
      <Screen>
        <EmptyState icon="barbell-outline" title="This exercise isn’t here any more" />
      </Screen>
    );
  }

  const input = {
    name: exercise.name,
    kind: exercise.kind,
    muscle_group: exercise.muscle_group,
    setting_note: exercise.setting_note,
    rep_min: exercise.rep_min,
    rep_max: exercise.rep_max,
  };

  return (
    <Screen edges={['bottom']}>
      <ExerciseForm
        initial={input}
        submitLabel="Save"
        saving={save.isPending}
        onSubmit={async (next) => {
          try {
            await save.mutateAsync({ id, input: next });
            router.back();
          } catch (e) {
            toast(
              String((e as { code?: string }).code) === '23505'
                ? 'You already have an exercise with that name.'
                : friendlyError(e),
              'error',
            );
          }
        }}
      />
      <Button
        variant="secondary"
        label={exercise.is_archived ? 'Bring back to the list' : 'Hide from the list'}
        onPress={async () => {
          try {
            await save.mutateAsync({ id, input: { ...input, is_archived: !exercise.is_archived } });
            toast(
              exercise.is_archived ? 'It’s back in the list.' : 'Hidden. Its history is kept.',
              'success',
            );
          } catch (e) {
            toast(friendlyError(e), 'error');
          }
        }}
      />
      <Button
        variant="danger"
        label="Delete exercise and its history"
        onPress={async () => {
          const ok = await confirm(
            `Delete ${exercise.name}?`,
            'Every set either of you logged on it is deleted too. To keep the history, hide it instead.',
            'Delete',
          );
          if (!ok) return;
          try {
            await remove.mutateAsync(id);
            router.dismissTo('/gym/exercises');
          } catch (e) {
            toast(friendlyError(e), 'error');
          }
        }}
      />
    </Screen>
  );
}
