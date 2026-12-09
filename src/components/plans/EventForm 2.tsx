import { useState } from 'react';
import { View } from 'react-native';

import { DateField } from '@/components/form/DateField';
import { MediaPicker } from '@/components/media/MediaPicker';
import { Button } from '@/components/ui/Button';
import { Chip, ChipRow } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { useUserId } from '@/features/auth/auth-store';
import {
  EVENT_KINDS,
  REMINDER_CHOICES,
  type CalendarEvent,
  type EventInput,
  type EventKind,
} from '@/features/plans/api';
import type { Repeat } from '@/features/plans/time';
import { useMyProfile } from '@/features/profile/api';
import { useMyWorkspace } from '@/features/workspace/api';
import { addDays, toISODate } from '@/lib/dates';
import type { PickedAsset } from '@/lib/media';
import { cityName, zonedParts, zonedToUtc } from '@/lib/zoned';
import { useTheme } from '@/theme/ThemeProvider';

export type EventFormResult = {
  input: EventInput;
  invitePartner: boolean;
  reminders: number[];
  cover: PickedAsset | null;
  removeCover: boolean;
};

const REPEATS: { id: Repeat; label: string }[] = [
  { id: 'none', label: 'Once' },
  { id: 'daily', label: 'Every day' },
  { id: 'weekly', label: 'Every week' },
  { id: 'monthly', label: 'Every month' },
  { id: 'yearly', label: 'Every year' },
];

type Props = {
  initial?: { event: CalendarEvent; reminders: number[] };
  defaultDate?: string;
  /** Prefill for a new event, e.g. when planning a saved idea. */
  defaults?: { title?: string; description?: string; kind?: EventKind };
  submitLabel: string;
  submitting: boolean;
  onSubmit: (result: EventFormResult) => void;
};

export function EventForm({
  initial,
  defaultDate,
  defaults,
  submitLabel,
  submitting,
  onSubmit,
}: Props) {
  const { spacing } = useTheme();
  const userId = useUserId();
  const profile = useMyProfile();
  const workspace = useMyWorkspace();
  const partner = workspace.data?.members.find((m) => m.userId !== userId);
  const myZone = profile.data?.timezone ?? 'UTC';
  const e = initial?.event;

  const [zone, setZone] = useState(e?.timezone ?? myZone);
  const startParts = e ? zonedParts(new Date(e.starts_at), e.timezone) : null;
  const endParts = e ? zonedParts(new Date(e.ends_at), e.timezone) : null;
  const firstDay = defaultDate ?? toISODate();

  const [title, setTitle] = useState(e?.title ?? defaults?.title ?? '');
  const [kind, setKind] = useState<EventKind>(e?.kind ?? defaults?.kind ?? 'general');
  const [allDay, setAllDay] = useState(e?.all_day ?? false);
  const [startDate, setStartDate] = useState<string | null>(startParts?.date ?? firstDay);
  const [startTime, setStartTime] = useState<string | null>(
    e?.all_day ? '19:00' : (startParts?.time ?? '19:00'),
  );
  const [endDate, setEndDate] = useState<string | null>(endParts?.date ?? firstDay);
  const [endTime, setEndTime] = useState<string | null>(
    e?.all_day ? '21:00' : (endParts?.time ?? '21:00'),
  );
  const [location, setLocation] = useState(e?.location_name ?? '');
  const [description, setDescription] = useState(e?.description ?? defaults?.description ?? '');
  const [repeat, setRepeat] = useState<Repeat>(e?.repeat ?? 'none');
  const [repeatUntil, setRepeatUntil] = useState<string | null>(e?.repeat_until ?? null);
  const [isPrivate, setPrivate] = useState(e?.visibility === 'private');
  const [invite, setInvite] = useState(
    e ? e.event_participants.some((p) => p.user_id !== userId) : true,
  );
  const [reminders, setReminders] = useState<number[]>(initial?.reminders ?? [60]);
  const [cover, setCover] = useState<PickedAsset[]>([]);
  const [removeCover, setRemoveCover] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isAuthor = !e || e.created_by === userId;

  const submit = () => {
    if (!title.trim()) return setError('Give it a name.');
    if (!startDate || !endDate || (!allDay && (!startTime || !endTime)))
      return setError('Pick when it starts and ends.');
    const starts = zonedToUtc(startDate, allDay ? '00:00' : startTime!, zone);
    const ends = allDay
      ? new Date(zonedToUtc(addDays(endDate, 1), '00:00', zone).getTime() - 60_000)
      : zonedToUtc(endDate, endTime!, zone);
    if (ends < starts) return setError('It can’t end before it starts.');
    setError(null);
    onSubmit({
      input: {
        title: title.trim(),
        description: description.trim(),
        kind,
        starts_at: starts.toISOString(),
        ends_at: ends.toISOString(),
        all_day: allDay,
        timezone: zone,
        location_name: location.trim() || null,
        repeat,
        repeat_until: repeat === 'none' ? null : repeatUntil,
        visibility: isPrivate ? 'private' : 'shared',
      },
      invitePartner: invite && !isPrivate,
      reminders,
      cover: cover[0] ?? null,
      removeCover,
    });
  };

  const zones = [...new Set([myZone, partner?.timezone ?? myZone, zone])];

  return (
    <View style={{ gap: spacing.lg }}>
      <TextField label="What" value={title} onChangeText={setTitle} maxLength={120} />
      <View style={{ gap: spacing.sm }}>
        <Text variant="small" strong>
          Kind
        </Text>
        <ChipRow label="Kind" wrap>
          {EVENT_KINDS.map((k) => (
            <Chip
              key={k.id}
              label={k.label}
              selected={kind === k.id}
              onPress={() => setKind(k.id)}
            />
          ))}
        </ChipRow>
      </View>

      <ToggleRow label="All day" value={allDay} onChange={setAllDay} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
        <DateField
          label="Starts"
          value={startDate}
          onChange={(d) => {
            setStartDate(d);
            if (d && endDate && endDate < d) setEndDate(d);
          }}
        />
        {!allDay ? (
          <DateField label="at" mode="time" value={startTime} onChange={setStartTime} />
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
        <DateField
          label="Ends"
          value={endDate}
          onChange={setEndDate}
          min={startDate ?? undefined}
        />
        {!allDay ? (
          <DateField label="at" mode="time" value={endTime} onChange={setEndTime} />
        ) : null}
      </View>

      {zones.length > 1 ? (
        <View style={{ gap: spacing.sm }}>
          <Text variant="small" strong>
            These times are in
          </Text>
          <ChipRow label="Time zone" wrap>
            {zones.map((z) => (
              <Chip
                key={z}
                label={`${cityName(z)}${z === myZone ? ' (you)' : z === partner?.timezone ? ` (${partner.displayName})` : ''}`}
                selected={zone === z}
                onPress={() => setZone(z)}
              />
            ))}
          </ChipRow>
        </View>
      ) : (
        <Text variant="small" tone="muted">
          Times are in {cityName(zone)} time.
        </Text>
      )}

      <TextField
        label="Where (optional)"
        value={location}
        onChangeText={setLocation}
        maxLength={120}
      />
      <TextField
        label="Notes (optional)"
        value={description}
        onChangeText={setDescription}
        multiline
        maxLength={2000}
        style={{ minHeight: 90, textAlignVertical: 'top' }}
      />

      <View style={{ gap: spacing.sm }}>
        <Text variant="small" strong>
          Repeats
        </Text>
        <ChipRow label="Repeats" wrap>
          {REPEATS.map((r) => (
            <Chip
              key={r.id}
              label={r.label}
              selected={repeat === r.id}
              onPress={() => setRepeat(r.id)}
            />
          ))}
        </ChipRow>
        {repeat !== 'none' ? (
          <DateField
            label="Until (optional)"
            optional
            value={repeatUntil}
            onChange={setRepeatUntil}
            min={startDate ?? undefined}
          />
        ) : null}
      </View>

      <View style={{ gap: spacing.sm }}>
        <Text variant="small" strong>
          Remind me
        </Text>
        <ChipRow label="Remind me" wrap>
          {REMINDER_CHOICES.map((r) => (
            <Chip
              key={r.minutes}
              role="checkbox"
              label={r.label}
              selected={reminders.includes(r.minutes)}
              onPress={() =>
                setReminders((list) =>
                  list.includes(r.minutes)
                    ? list.filter((m) => m !== r.minutes)
                    : [...list, r.minutes].sort((a, b) => a - b),
                )
              }
            />
          ))}
        </ChipRow>
        <Text variant="small" tone="muted">
          Reminders arrive as notifications once they’re turned on in Settings.
        </Text>
      </View>

      {isAuthor ? (
        <ToggleRow
          label="Just for me"
          detail="Your partner won’t see it"
          value={isPrivate}
          onChange={setPrivate}
        />
      ) : null}
      {partner && !isPrivate ? (
        <ToggleRow
          label={`Invite ${partner.displayName}`}
          detail="They can accept or decline"
          value={invite}
          onChange={setInvite}
        />
      ) : null}

      <MediaPicker
        label="Photo (optional)"
        allowVideo={false}
        max={1}
        existing={
          e?.cover_path && !removeCover
            ? [{ id: 'cover', thumbUrl: null, kind: 'image' as const, path: e.cover_path }]
            : []
        }
        onRemoveExisting={() => setRemoveCover(true)}
        picked={cover}
        onChange={setCover}
      />

      {error ? (
        <Text tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <Button label={submitLabel} loading={submitting} onPress={submit} />
    </View>
  );
}
