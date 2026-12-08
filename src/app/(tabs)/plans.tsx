import { Screen } from '@/components/layout/Screen';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Text } from '@/components/ui/Text';

export default function PlansScreen() {
  return (
    <Screen edges={['top']}>
      <Text variant="title">Plans</Text>
      <EmptyState
        icon="calendar-outline"
        title="Nothing here yet"
        message="Your shared calendar, countdowns and lists will live here."
      />
    </Screen>
  );
}
