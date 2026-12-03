import { Screen } from '@/components/layout/Screen';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Text } from '@/components/ui/Text';

export default function DiscoverScreen() {
  return (
    <Screen edges={['top']}>
      <Text variant="title">Discover</Text>
      <EmptyState
        icon="compass-outline"
        title="Nothing here yet"
        message="Saved ideas, date nights and inspiration will live here."
      />
    </Screen>
  );
}
