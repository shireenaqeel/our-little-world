import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator } from 'react-native';

import { EmptyState } from '@/components/feedback/EmptyState';
import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { EventForm } from '@/components/plans/EventForm';
import { useEvent, useSaveEvent } from '@/features/plans/api';
import { friendlyError } from '@/lib/errors';

export default function EditEventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const event = useEvent(id);
  const save = useSaveEvent();
  const toast = useToast((s) => s.show);

  if (event.isPending) return <ActivityIndicator style={{ marginTop: 48 }} />;
  if (!event.data)
    return (
      <Screen>
        <EmptyState icon="calendar-outline" title="This event isn’t here any more" />
      </Screen>
    );

  return (
    <Screen edges={['bottom']}>
      <EventForm
        initial={{ event: event.data.event, reminders: event.data.reminders }}
        submitLabel="Save changes"
        submitting={save.isPending}
        onSubmit={async (r) => {
          try {
            await save.mutateAsync({ ...r, id, previousCover: event.data!.event.cover_path });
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
