import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator } from 'react-native';

import { EmptyState } from '@/components/feedback/EmptyState';
import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { IdeaForm } from '@/components/inspiration/IdeaForm';
import { useIdea, useSaveIdea } from '@/features/inspiration/api';
import { friendlyError } from '@/lib/errors';

export default function EditIdeaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const idea = useIdea(id);
  const save = useSaveIdea();
  const toast = useToast((s) => s.show);

  if (idea.isPending) return <ActivityIndicator style={{ marginTop: 48 }} />;
  if (!idea.data)
    return (
      <Screen>
        <EmptyState icon="bulb-outline" title="This idea isn’t here any more" />
      </Screen>
    );

  return (
    <Screen edges={['bottom']}>
      <IdeaForm
        initial={idea.data}
        submitLabel="Save changes"
        submitting={save.isPending}
        onSubmit={async (r) => {
          try {
            await save.mutateAsync({ ...r, id, previousPhoto: idea.data!.photo_path });
            router.back();
          } catch (e) {
            toast(friendlyError(e), 'error');
          }
        }}
      />
    </Screen>
  );
}
