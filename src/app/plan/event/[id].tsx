import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { MediaImage } from '@/components/media/MediaImage';
import { eventTimeText } from '@/components/plans/EventRow';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { IconButton } from '@/components/ui/IconButton';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useUserId } from '@/features/auth/auth-store';
import {
  EVENT_KINDS,
  REMINDER_CHOICES,
  useAddReflection,
  useDeleteEvent,
  useDeleteReflection,
  useEvent,
  useRsvp,
} from '@/features/plans/api';
import { useMyWorkspace } from '@/features/workspace/api';
import { confirm } from '@/lib/confirm';
import { formatDate, toISODate } from '@/lib/dates';
import { friendlyError } from '@/lib/errors';
import { cityName, formatTime, zonedParts } from '@/lib/zoned';
import { useTheme } from '@/theme/ThemeProvider';

const REPEAT_TEXT = {
  none: null,
  daily: 'Repeats every day',
  weekly: 'Repeats every week',
  monthly: 'Repeats every month',
  yearly: 'Repeats every year',
} as const;

export default function EventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, spacing, radii } = useTheme();
  const userId = useUserId();
  const workspace = useMyWorkspace();
  const query = useEvent(id);
  const rsvp = useRsvp();
  const remove = useDeleteEvent();
  const addReflection = useAddReflection();
  const deleteReflection = useDeleteReflection();
  const toast = useToast((s) => s.show);
  const [reflection, setReflection] = useState('');

  if (query.isPending) return <ActivityIndicator style={{ marginTop: 48 }} />;
  if (query.isError) return <ErrorState onRetry={() => query.refetch()} />;
  if (!query.data)
    return (
      <Screen>
        <EmptyState icon="calendar-outline" title="This event isn’t here any more" />
      </Screen>
    );

  const { event, reflections, reminders } = query.data;
  const start = new Date(event.starts_at);
  const end = new Date(event.ends_at);
  const time = eventTimeText({ start, end, event });
  const kind = EVENT_KINDS.find((k) => k.id === event.kind)!;
  const myInvite = event.event_participants.find((p) => p.user_id === userId);
  const partnerInvite = event.event_participants.find((p) => p.user_id !== userId);
  const nameOf = (uid: string | null) =>
    workspace.data?.members.find((m) => m.userId === uid)?.displayName ?? 'Your partner';
  const isAuthor = event.created_by === userId;
  const canEdit = isAuthor || event.visibility === 'shared';
  const started = start <= new Date();
  const partner = workspace.data?.members.find((m) => m.userId !== userId);

  const answer = async (value: 'accepted' | 'declined') => {
    try {
      await rsvp.mutateAsync({ eventId: event.id, rsvp: value });
      toast(value === 'accepted' ? 'You’re going.' : 'Declined.', 'success');
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  const onDelete = async () => {
    const ok = await confirm(
      'Delete this event?',
      event.repeat !== 'none'
        ? 'Every repeat is deleted too, for both of you.'
        : 'It’s removed for both of you.',
      'Delete',
    );
    if (!ok) return;
    try {
      await remove.mutateAsync(event);
      router.back();
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen
        options={{
          title: kind.label,
          headerRight: canEdit
            ? () => (
                <IconButton
                  icon="create-outline"
                  tone="primary"
                  label="Edit event"
                  onPress={() => router.push(`/plan/event/edit/${event.id}`)}
                />
              )
            : undefined,
        }}
      />
      {event.cover_path ? (
        <MediaImage
          path={event.cover_path}
          label={`Photo for ${event.title}`}
          style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: radii.lg }}
        />
      ) : null}

      <View style={{ gap: spacing.xs }}>
        <Text variant="title">{event.title}</Text>
        <Text tone="muted">
          {formatDate(zonedParts(start, event.timezone).date, 'weekday')}
          {toISODate(start) !== toISODate(end) && !event.all_day
            ? ` – ${formatDate(toISODate(end), 'weekday')}`
            : ''}
        </Text>
        <Text strong>{time.main}</Text>
        {time.zone ? <Text variant="small">{time.zone}</Text> : null}
        {partner && partner.timezone !== event.timezone && !event.all_day ? (
          <Text variant="small" tone="muted">
            For {partner.displayName}: {formatTime(start, partner.timezone)} in{' '}
            {cityName(partner.timezone)}
          </Text>
        ) : null}
        {REPEAT_TEXT[event.repeat] ? (
          <Text variant="small" tone="muted">
            {REPEAT_TEXT[event.repeat]}
            {event.repeat_until ? ` until ${formatDate(event.repeat_until)}` : ''}
          </Text>
        ) : null}
      </View>

      {myInvite ? (
        <Card style={{ gap: spacing.sm }}>
          <Text strong>
            {nameOf(event.created_by)} invited you
            {myInvite.rsvp === 'accepted'
              ? ', and you’re going.'
              : myInvite.rsvp === 'declined'
                ? ', and you declined.'
                : '.'}
          </Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Button
              label="I’m in"
              variant={myInvite.rsvp === 'accepted' ? 'primary' : 'secondary'}
              onPress={() => answer('accepted')}
              disabled={rsvp.isPending}
            />
            <Button
              label="Can’t make it"
              variant={myInvite.rsvp === 'declined' ? 'primary' : 'secondary'}
              onPress={() => answer('declined')}
              disabled={rsvp.isPending}
            />
          </View>
        </Card>
      ) : partnerInvite ? (
        <Text>
          {partnerInvite.rsvp === 'accepted'
            ? `${nameOf(partnerInvite.user_id)} is going.`
            : partnerInvite.rsvp === 'declined'
              ? `${nameOf(partnerInvite.user_id)} can’t make it.`
              : `Waiting for ${nameOf(partnerInvite.user_id)} to answer.`}
        </Text>
      ) : null}

      {event.location_name ? <Meta icon="location-outline" text={event.location_name} /> : null}
      {event.description ? <Text>{event.description}</Text> : null}
      {reminders.length ? (
        <Meta
          icon="notifications-outline"
          text={`Your reminders: ${reminders
            .map((m) => REMINDER_CHOICES.find((r) => r.minutes === m)?.label ?? `${m} min before`)
            .join(', ')}`}
        />
      ) : null}
      {event.visibility === 'private' ? (
        <Meta icon="lock-closed-outline" text="Only you can see this" />
      ) : (
        <Meta icon="person-outline" text={`Added by ${nameOf(event.created_by)}`} />
      )}

      <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
        <Text variant="heading">Afterwards</Text>
        {reflections.map((r) => (
          <View
            key={r.id}
            style={{
              padding: spacing.md,
              borderRadius: radii.lg,
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.border,
              gap: 4,
            }}
          >
            <Text>{r.body}</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text variant="caption" tone="muted">
                {nameOf(r.created_by)}
              </Text>
              {r.created_by === userId ? (
                <Chip role="button" label="Delete" onPress={() => deleteReflection.mutate(r.id)} />
              ) : null}
            </View>
          </View>
        ))}
        {started ? (
          <View style={{ gap: spacing.sm }}>
            <TextField
              label="How was it?"
              value={reflection}
              onChangeText={setReflection}
              multiline
              maxLength={2000}
            />
            <Button
              variant="secondary"
              label="Save reflection"
              disabled={!reflection.trim()}
              loading={addReflection.isPending}
              onPress={async () => {
                try {
                  await addReflection.mutateAsync({ eventId: event.id, body: reflection.trim() });
                  setReflection('');
                } catch (e) {
                  toast(friendlyError(e), 'error');
                }
              }}
            />
          </View>
        ) : (
          <Text variant="small" tone="muted">
            Once it’s happened, you can both write a few words about it here.
          </Text>
        )}
      </View>

      {canEdit ? (
        <View style={{ marginTop: spacing.lg }}>
          <Chip role="button" icon="trash-outline" label="Delete event" onPress={onDelete} />
        </View>
      ) : null}
    </Screen>
  );
}

function Meta({
  icon,
  text,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  text: string;
}) {
  const { colors, spacing } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
      <Ionicons name={icon} size={18} color={colors.textMuted} />
      <Text variant="small" tone="muted" style={{ flex: 1 }}>
        {text}
      </Text>
    </View>
  );
}
