import { router, useLocalSearchParams } from 'expo-router';

import { useToast } from '@/components/feedback/Toast';
import { ExerciseForm } from '@/components/gym/ExerciseForm';
import { Screen } from '@/components/layout/Screen';
import { useAddToWorkout, useRoutine, useRoutineItems, useSaveExercise } from '@/features/gym/api';
import { friendlyError } from '@/lib/errors';

export default function NewExerciseScreen() {
  const { workout, routine, name } = useLocalSearchParams<{
    workout?: string;
    routine?: string;
    name?: string;
  }>();
  const toast = useToast((s) => s.show);
  const save = useSaveExercise();
  const addToWorkout = useAddToWorkout(workout ?? '');
  const routineItems = useRoutineItems(useRoutine(routine).data);

  return (
    <Screen edges={['bottom']}>
      <ExerciseForm
        initial={{ name: name ?? '' }}
        submitLabel={workout ? 'Add to workout' : routine ? 'Add to routine' : 'Save exercise'}
        saving={save.isPending}
        onSubmit={async (input) => {
          try {
            const exercise = await save.mutateAsync({ input });
            if (routine) {
              await routineItems.add.mutateAsync(exercise.id);
              router.dismissTo({ pathname: '/gym/routine/[id]', params: { id: routine } });
            } else if (workout) {
              await addToWorkout(exercise);
              router.dismissTo({ pathname: '/gym/workout/[id]', params: { id: workout } });
            } else {
              router.replace({ pathname: '/gym/exercise/[id]', params: { id: exercise.id } });
            }
          } catch (e) {
            const message =
              String((e as { code?: string }).code) === '23505'
                ? 'You already have an exercise with that name.'
                : friendlyError(e);
            toast(message, 'error');
          }
        }}
      />
    </Screen>
  );
}
