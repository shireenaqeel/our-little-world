import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useUserId } from '@/features/auth/auth-store';
import { eventIcon, type EventOccurrence } from '@/features/plans/api';
import { formatDate, toISODate } from '@/lib/dates';
import { cityName, formatTime, offsetMinutes, zonedParts } from '@/lib/zoned';
import { useTheme } from '@/theme/ThemeProvider';

/** "7:00 pm – 9:00 pm", plus the event's own zone when it differs from this device's. */
export function eventTimeText(o: Pick<EventOccurrence, 'start' | 'end' | 'event'>): {
  main: string;
  zone: string | null;
} {
  const { event } = o;
  if (event.all_day) {
    const first = zonedParts(o.start, event.timezone).date;
    const last = zonedParts(o.end, event.timezone).date;
    return {
      main: first === last ? 'All day' : `All day, until ${formatDate(last, 'short')}`,
      zone: null,
    };
  }
  const sameDay = toISODate(o.start) === toISODate(o.end);
  const main = sameDay
    ? `${formatTime(o.start)} – ${formatTime(o.end)}`
    : `${formatTime(o.start)} – ${formatDate(toISODate(o.end), 'short')}, ${formatTime(o.end)}`;
  // Compare clocks, not names: a device may call the same zone by an older name
  // (Asia/Calcutta for Asia/Kolkata).
  const sameClock = offsetMinutes(event.timezone, o.start) === -o.start.getTimezoneOffset();
  const zone = sameClock
    ? null
    : `${formatTime(o.start, event.timezone)} in ${cityName(event.timezone)}`;
  return { main, zone };
}

export function EventRow({ occurrence }: { occurrence: EventOccurrence }) {
  const { colors, spacing, radii } = useTheme();
  const userId = useUserId();
  const { event } = occurrence;
  const time = eventTimeText(occurrence);
  const invite = event.event_participants.find((p) => p.user_id === userId);
  const partnerInvite = event.event_participants.find((p) => p.user_id !== userId);
  const status =
    invite?.rsvp === 'pending'
      ? 'You’re invited, tap to answer'
      : partnerInvite?.rsvp === 'accepted' || invite?.rsvp === 'accepted'
        ? 'Both going'
        : partnerInvite?.rsvp === 'declined' || invite?.rsvp === 'declined'
          ? 'Declined'
          : null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${event.title}, ${time.main}${time.zone ? `, ${time.zone}` : ''}${
        status ? `, ${status}` : ''
      }${event.visibility === 'private' ? ', only you can see this' : ''}`}
      onPress={() => router.push(`/plan/event/${event.id}`)}
      style={({ pressed }) => ({
        flexDirection: 'row',
        gap: spacing.md,
        alignItems: 'center',
        padding: spacing.md,
        borderRadius: radii.lg,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: invite?.rsvp === 'pending' ? colors.primary : colors.border,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 20,
          backgroundColor: colors.surfaceAlt,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons
          name={eventIcon(event.kind) as React.ComponentProps<typeof Ionicons>['name']}
          size={20}
          color={colors.primary}
        />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text strong numberOfLines={1}>
          {event.title}
        </Text>
        <Text variant="small" tone="muted">
          {time.main}
          {event.location_name ? ` · ${event.location_name}` : ''}
        </Text>
        {time.zone ? (
          <Text variant="caption" tone="muted">
            {time.zone}
          </Text>
        ) : null}
        {status ? (
          <Text variant="caption" tone="primary" strong>
            {status}
          </Text>
        ) : null}
      </View>
      {event.visibility === 'private' ? (
        <Ionicons name="lock-closed" size={16} color={colors.textMuted} />
      ) : null}
      {event.repeat !== 'none' ? (
        <Ionicons name="repeat" size={16} color={colors.textMuted} />
      ) : null}
    </Pressable>
  );
}
