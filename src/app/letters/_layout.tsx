import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/components/layout/stack-options';

export default function LettersLayout() {
  const options = useStackScreenOptions();
  return (
    <Stack screenOptions={options}>
      <Stack.Screen name="index" options={{ title: 'Letters & notes' }} />
      <Stack.Screen name="write" options={{ title: 'Write a letter' }} />
      <Stack.Screen name="[id]" options={{ title: 'Letter' }} />
      <Stack.Screen name="gratitude/new" options={{ title: 'Gratitude exchange' }} />
      <Stack.Screen name="gratitude/[id]" options={{ title: 'Gratitude exchange' }} />
    </Stack>
  );
}
