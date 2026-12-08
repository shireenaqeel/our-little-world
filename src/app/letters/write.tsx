import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { DateField } from '@/components/form/DateField';
import { EmptyState } from '@/components/feedback/EmptyState';
import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { Envelope } from '@/components/letters/Envelope';
import { Button } from '@/components/ui/Button';
import { Chip, ChipRow } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useUserId } from '@/features/auth/auth-store';
import {
  ENVELOPES,
  KIND_LABEL,
  OPEN_WHEN,
  useLetter,
  useSaveLetter,
  type Letter,
  type LetterKind,
} from '@/features/letters/api';
import { useMyWorkspace } from '@/features/workspace/api';
import { addDays, toISODate } from '@/lib/dates';
import { friendlyError } from '@/lib/errors';
import { formatDayTime, zonedParts, zonedToUtc } from '@/lib/zoned';
import { useTheme } from '@/theme/ThemeProvider';

const KINDS: { id: LetterKind; hint: string }[] = [
  { id: 'letter', hint: 'They can open it straight away.' },
  { id: 'open_when', hint: 'For a particular moment. They choose when.' },
  { id: 'scheduled', hint: 'Sealed until the date and time you pick.' },
  { id: 'appreciation', hint: 'A short thank-you or something you noticed.' },
];

const deviceZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export default function WriteLetterScreen() {
  const { id, kind } = useLocalSearchParams<{ id?: string; kind?: string }>();
  const existing = useLetter(id);
  if (id && existing.isPending) return <ActivityIndicator style={{ marginTop: 48 }} />;
  if (id && (!existing.data || existing.data.letter.opened_at))
    return (
      <Screen>
        <EmptyState
          icon="mail-open-outline"
          title="This letter can’t be changed"
          message="Letters can be edited until they’re opened."
        />
      </Screen>
    );
  return (
    <LetterForm
      key={id ?? 'new'}
      existing={existing.data ?? undefined}
      initialKind={KINDS.some((k) => k.id === kind) ? (kind as LetterKind) : 'letter'}
    />
  );
}

function LetterForm({
  existing,
  initialKind,
}: {
  existing?: { letter: Letter; body: string | null };
  initialKind: LetterKind;
}) {
  const { spacing, colors, radii } = useTheme();
  const userId = useUserId();
  const partner = useMyWorkspace().data?.members.find((m) => m.userId !== userId);
  const save = useSaveLetter();
  const toast = useToast((s) => s.show);
  const l = existing?.letter;
  const zone = deviceZone();
  const unlock = l?.unlock_at ? zonedParts(new Date(l.unlock_at), zone) : null;

  const [kind, setKind] = useState<LetterKind>(l?.kind ?? initialKind);
  const [occasion, setOccasion] = useState<string>(l?.open_when ?? 'miss_me');
  const [title, setTitle] = useState(l?.title ?? '');
  const [body, setBody] = useState(existing?.body ?? '');
  const [date, setDate] = useState<string | null>(unlock?.date ?? addDays(toISODate(), 7));
  const [time, setTime] = useState<string | null>(unlock?.time ?? '09:00');
  const [style, setStyle] = useState(l?.envelope ?? 'classic');

  if (!partner) {
    return (
      <Screen>
        <EmptyState
          icon="mail-outline"
          title="Letters go to your partner"
          message="Once they’ve joined your little world, you can write to them here."
        />
      </Screen>
    );
  }

  const occasionLabel = OPEN_WHEN.find((o) => o.id === occasion)?.label ?? '';
  const effectiveTitle =
    title.trim() ||
    (kind === 'open_when' && occasion !== 'custom' ? occasionLabel : '') ||
    (kind === 'appreciation' ? 'Thank you' : '');
  const unlockAt = kind === 'scheduled' && date && time ? zonedToUtc(date, time, zone) : null;
  const unlockInPast = !!unlockAt && unlockAt <= new Date();

  const problem = !effectiveTitle
    ? 'Give it a title.'
    : !body.trim()
      ? 'Write something first.'
      : kind === 'scheduled' && !unlockAt
        ? 'Pick when it unlocks.'
        : unlockInPast
          ? 'Pick a time in the future.'
          : null;

  const submit = async () => {
    if (problem) return;
    try {
      const id = await save.mutateAsync({
        id: l?.id,
        kind,
        title: effectiveTitle,
        body: body.trim(),
        open_when: kind === 'open_when' ? occasion : null,
        unlock_at: unlockAt ? unlockAt.toISOString() : null,
        envelope: style,
      });
      toast(l ? 'Saved.' : `Sent to ${partner.displayName}.`, 'success');
      router.replace(`/letters/${id}`);
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: l ? 'Edit letter' : `To ${partner.displayName}` }} />
      <View style={{ gap: spacing.sm }}>
        <Text variant="small" strong>
          Kind of letter
        </Text>
        <ChipRow label="Kind of letter" wrap>
          {KINDS.map((k) => (
            <Chip
              key={k.id}
              label={KIND_LABEL[k.id]}
              selected={kind === k.id}
              onPress={() => setKind(k.id)}
            />
          ))}
        </ChipRow>
        <Text variant="small" tone="muted">
          {KINDS.find((k) => k.id === kind)!.hint}
        </Text>
      </View>

      {kind === 'open_when' ? (
        <View style={{ gap: spacing.sm }}>
          <Text variant="small" strong>
            Open when…
          </Text>
          <ChipRow label="Open when" wrap>
            {OPEN_WHEN.map((o) => (
              <Chip
                key={o.id}
                label={o.label.replace('Open when ', '')}
                selected={occasion === o.id}
                onPress={() => setOccasion(o.id)}
              />
            ))}
          </ChipRow>
        </View>
      ) : null}

      <TextField
        label="Title"
        value={title}
        onChangeText={setTitle}
        placeholder={effectiveTitle || undefined}
        maxLength={120}
      />
      <TextField
        label="Your letter"
        value={body}
        onChangeText={setBody}
        multiline
        maxLength={10000}
        style={{ minHeight: 220, textAlignVertical: 'top' }}
      />

      {kind === 'scheduled' ? (
        <View style={{ gap: spacing.sm }}>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <DateField label="Unlocks on" value={date} onChange={setDate} min={toISODate()} />
            </View>
            <View style={{ flex: 1 }}>
              <DateField label="At" mode="time" value={time} onChange={setTime} />
            </View>
          </View>
          {unlockAt ? (
            <Text variant="small" tone={unlockInPast ? 'danger' : 'muted'}>
              {unlockInPast
                ? 'That time has already passed.'
                : `${partner.displayName} can open it from ${formatDayTime(unlockAt, partner.timezone)} their time.`}
            </Text>
          ) : null}
        </View>
      ) : null}

      <View style={{ gap: spacing.sm }}>
        <Text variant="small" strong>
          Envelope
        </Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
          {ENVELOPES.map((e) => (
            <Pressable
              key={e.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: style === e.id }}
              accessibilityLabel={`${e.label} envelope`}
              onPress={() => setStyle(e.id)}
              style={{
                padding: 4,
                borderRadius: radii.md,
                borderWidth: 2,
                borderColor: style === e.id ? colors.primary : 'transparent',
              }}
            >
              <Envelope style={e.id} width={72} />
            </Pressable>
          ))}
        </View>
      </View>

      {problem && (body || title) ? (
        <Text variant="small" tone="muted">
          {problem}
        </Text>
      ) : null}
      <Button
        label={l ? 'Save changes' : kind === 'scheduled' ? 'Seal and send' : 'Send'}
        disabled={!!problem}
        loading={save.isPending}
        onPress={submit}
      />
    </Screen>
  );
}
