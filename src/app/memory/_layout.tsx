import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/components/layout/stack-options';

export default function MemoryLayout() {
  const options = useStackScreenOptions();
  return (
    <Stack screenOptions={options}>
      <Stack.Screen name="new" options={{ title: 'New memory' }} />
      <Stack.Screen name="[id]" options={{ title: 'Memory' }} />
      <Stack.Screen name="edit/[id]" options={{ title: 'Edit memory' }} />
      <Stack.Screen name="albums" options={{ title: 'Albums' }} />
      <Stack.Screen name="album/[id]" options={{ title: 'Album' }} />
      <Stack.Screen name="timeline" options={{ title: 'Our timeline' }} />
      <Stack.Screen name="milestone" options={{ title: 'Milestone' }} />
    </Stack>
  );
}
