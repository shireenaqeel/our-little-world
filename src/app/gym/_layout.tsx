import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/components/layout/stack-options';

export default function GymLayout() {
  const options = useStackScreenOptions();
  return (
    <Stack screenOptions={options}>
      <Stack.Screen name="index" options={{ title: 'Gym' }} />
      <Stack.Screen name="workout/[id]" options={{ title: 'Workout' }} />
      <Stack.Screen name="pick" options={{ title: 'Add an exercise' }} />
      <Stack.Screen name="exercises" options={{ title: 'Exercises' }} />
      <Stack.Screen name="exercise/[id]" options={{ title: 'Progress' }} />
      <Stack.Screen name="exercise/new" options={{ title: 'New exercise' }} />
      <Stack.Screen name="exercise/edit/[id]" options={{ title: 'Edit exercise' }} />
      <Stack.Screen name="routine/new" options={{ title: 'New routine' }} />
      <Stack.Screen name="routine/[id]" options={{ title: 'Routine' }} />
      <Stack.Screen name="stats" options={{ title: 'Weekly stats' }} />
    </Stack>
  );
}
