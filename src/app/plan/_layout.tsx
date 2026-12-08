import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/components/layout/stack-options';

export default function PlanLayout() {
  const options = useStackScreenOptions();
  return (
    <Stack screenOptions={options}>
      <Stack.Screen name="event/new" options={{ title: 'New event' }} />
      <Stack.Screen name="event/[id]" options={{ title: 'Event' }} />
      <Stack.Screen name="event/edit/[id]" options={{ title: 'Edit event' }} />
      <Stack.Screen name="list/new" options={{ title: 'New list' }} />
      <Stack.Screen name="list/[id]" options={{ title: 'List' }} />
      <Stack.Screen name="item" options={{ title: 'Item' }} />
      <Stack.Screen name="countdown" options={{ title: 'Countdown' }} />
    </Stack>
  );
}
