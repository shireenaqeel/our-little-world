import { router, useLocalSearchParams } from 'expo-router';

import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { EventForm } from '@/components/plans/EventForm';
import { useSaveEvent } from '@/features/plans/api';
import { isISODate } from '@/lib/dates';
import { friendlyError } from '@/lib/errors';

export default function NewEventScreen() {
  const { date } = useLocalSearchParams<{ date?: string }>();
  const save = useSaveEvent();
  const toast = useToast((s) => s.show);
  return (
    <Screen edges={['bottom']}>
      <EventForm
        defaultDate={date && isISODate(date) ? date : undefined}
        submitLabel="Add to calendar"
        submitting={save.isPending}
        onSubmit={async (r) => {
          try {
            const id = await save.mutateAsync(r);
            toast('Added to your calendar.', 'success');
            router.replace(`/plan/event/${id}`);
          } catch (e) {
            toast(friendlyError(e), 'error');
          }
        }}
      />
    </Screen>
  );
}
