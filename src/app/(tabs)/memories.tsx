import { Screen } from '@/components/layout/Screen';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Text } from '@/components/ui/Text';

export default function MemoriesScreen() {
  return (
    <Screen edges={['top']}>
      <Text variant="title">Memories</Text>
      <EmptyState
        icon="images-outline"
        title="Nothing here yet"
        message="Photos, albums and keepsakes you share will live here."
      />
    </Screen>
  );
}
