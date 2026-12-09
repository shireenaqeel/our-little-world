import { router, useLocalSearchParams } from 'expo-router';

import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { MemoryForm } from '@/components/memories/MemoryForm';
import { useCreateMemory } from '@/features/memories/api';
import { friendlyError } from '@/lib/errors';

export default function NewMemoryScreen() {
  const { album } = useLocalSearchParams<{ album?: string }>();
  const create = useCreateMemory();
  const toast = useToast((s) => s.show);

  return (
    <Screen edges={['bottom']}>
      <MemoryForm
        defaultAlbumId={album}
        submitLabel="Save memory"
        submitting={create.isPending}
        onSubmit={async ({ input, addAssets }) => {
          try {
            const id = await create.mutateAsync({ input, assets: addAssets });
            toast('Memory saved.', 'success');
            router.replace(`/memory/${id}`);
          } catch (e) {
            toast(friendlyError(e), 'error');
          }
        }}
      />
    </Screen>
  );
}
