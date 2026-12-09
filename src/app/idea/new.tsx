import { router, useLocalSearchParams } from 'expo-router';

import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { IdeaForm } from '@/components/inspiration/IdeaForm';
import { useSaveIdea } from '@/features/inspiration/api';
import { friendlyError } from '@/lib/errors';

export default function NewIdeaScreen() {
  const { url, collection } = useLocalSearchParams<{ url?: string; collection?: string }>();
  const save = useSaveIdea();
  const toast = useToast((s) => s.show);
  return (
    <Screen edges={['bottom']}>
      <IdeaForm
        defaultUrl={url}
        defaultCollection={collection}
        submitLabel="Save to the board"
        submitting={save.isPending}
        onSubmit={async (r) => {
          try {
            const id = await save.mutateAsync(r);
            toast('Saved.', 'success');
            router.replace(`/idea/${id}`);
          } catch (e) {
            toast(friendlyError(e), 'error');
          }
        }}
      />
    </Screen>
  );
}
