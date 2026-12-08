import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/components/layout/stack-options';

export default function IdeaLayout() {
  const options = useStackScreenOptions();
  return (
    <Stack screenOptions={options}>
      <Stack.Screen name="new" options={{ title: 'Save an idea' }} />
      <Stack.Screen name="[id]" options={{ title: 'Idea' }} />
      <Stack.Screen name="edit/[id]" options={{ title: 'Edit idea' }} />
      <Stack.Screen name="collections" options={{ title: 'Collections' }} />
    </Stack>
  );
}
