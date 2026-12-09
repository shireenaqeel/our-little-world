import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator } from 'react-native';

import { EmptyState } from '@/components/feedback/EmptyState';
import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { MemoryForm } from '@/components/memories/MemoryForm';
import { useMemory, useUpdateMemory } from '@/features/memories/api';
import { friendlyError } from '@/lib/errors';

export default function EditMemoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const memory = useMemory(id);
  const update = useUpdateMemory(memory.data);
  const toast = useToast((s) => s.show);

  if (memory.isPending) return <ActivityIndicator style={{ marginTop: 48 }} />;
  if (!memory.data)
    return (
      <Screen>
        <EmptyState icon="help-circle-outline" title="This memory isn’t here any more" />
      </Screen>
    );

  return (
    <Screen edges={['bottom']}>
      <MemoryForm
        initial={memory.data}
        submitLabel="Save changes"
        submitting={update.isPending}
        onSubmit={async (result) => {
          try {
            await update.mutateAsync(result);
            toast('Saved.', 'success');
            router.back();
          } catch (e) {
            toast(friendlyError(e), 'error');
          }
        }}
      />
    </Screen>
  );
}
