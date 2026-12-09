import { router, useLocalSearchParams } from 'expo-router';

import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { EventForm } from '@/components/plans/EventForm';
import { linkIdeaToEvent } from '@/features/inspiration/api';
import { useSaveEvent } from '@/features/plans/api';
import { isISODate } from '@/lib/dates';
import { friendlyError } from '@/lib/errors';

export default function NewEventScreen() {
  const { date, title, notes, idea } = useLocalSearchParams<{
    date?: string;
    title?: string;
    notes?: string;
    idea?: string;
  }>();
  const save = useSaveEvent();
  const toast = useToast((s) => s.show);
  return (
    <Screen edges={['bottom']}>
      <EventForm
        defaultDate={date && isISODate(date) ? date : undefined}
        defaults={{ title: title?.slice(0, 120), description: notes?.slice(0, 2000) }}
        submitLabel="Add to calendar"
        submitting={save.isPending}
        onSubmit={async (r) => {
          try {
            const id = await save.mutateAsync(r);
            // Planned from a saved idea: remember the link so the idea shows it's on the calendar.
            if (idea) await linkIdeaToEvent(idea, id).catch(() => undefined);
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
