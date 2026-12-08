import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { Envelope } from '@/components/letters/Envelope';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Text } from '@/components/ui/Text';
import { useUserId } from '@/features/auth/auth-store';
import {
  KIND_LABEL,
  envelope,
  isLocked,
  useDeleteLetter,
  useLetter,
  useOpenLetter,
} from '@/features/letters/api';
import { useMyWorkspace } from '@/features/workspace/api';
import { confirm } from '@/lib/confirm';
import { friendlyError } from '@/lib/errors';
import { formatDayTime } from '@/lib/zoned';
import { useTheme } from '@/theme/ThemeProvider';

function timeLeft(until: Date, now: Date) {
  const mins = Math.max(0, Math.round((until.getTime() - now.getTime()) / 60000));
  const days = Math.floor(mins / 1440);
  const hours = Math.floor((mins % 1440) / 60);
  if (days >= 2) return `${days} days`;
  if (days === 1) return hours ? `1 day and ${hours} hours` : '1 day';
  if (hours >= 1) return `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  return `${Math.max(1, mins)} ${mins === 1 ? 'minute' : 'minutes'}`;
}

export default function LetterScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { spacing, radii } = useTheme();
  const userId = useUserId();
  const workspace = useMyWorkspace();
  const query = useLetter(id);
  const open = useOpenLetter();
  const remove = useDeleteLetter();
  const toast = useToast((s) => s.show);
  const [now, setNow] = useState(() => new Date());

  // Tick while sealed so the countdown moves and the letter opens on time.
  const unlockAt = query.data?.letter.unlock_at;
  useEffect(() => {
    if (!unlockAt || new Date(unlockAt) <= new Date()) return;
    const t = setInterval(() => {
      const n = new Date();
      setNow(n);
      if (new Date(unlockAt) <= n) query.refetch();
    }, 30_000);
    return () => clearInterval(t);
  }, [unlockAt, query]);

  if (query.isPending) return <ActivityIndicator style={{ marginTop: 48 }} />;
  if (query.isError) return <ErrorState onRetry={() => query.refetch()} />;
  if (!query.data)
    return (
      <Screen>
        <EmptyState icon="mail-outline" title="This letter isn’t here any more" />
      </Screen>
    );

  const { letter, body } = query.data;
  const e = envelope(letter.envelope);
  const nameOf = (uid: string | null) =>
    workspace.data?.members.find((m) => m.userId === uid)?.displayName ?? 'your partner';
  const isSender = letter.sender_id === userId;
  const locked = isLocked(letter, now);
  const canEdit = isSender && !letter.opened_at;

  const header = (
    <Stack.Screen
      options={{
        title: KIND_LABEL[letter.kind],
        headerRight: canEdit
          ? () => (
              <IconButton
                icon="create-outline"
                tone="primary"
                label="Edit letter"
                onPress={() =>
                  router.push({ pathname: '/letters/write', params: { id: letter.id } })
                }
              />
            )
          : undefined,
      }}
    />
  );

  // The recipient, before opening: just the envelope.
  if (!isSender && (!letter.opened_at || body === null)) {
    return (
      <Screen edges={['bottom']}>
        {header}
        <View style={{ gap: spacing.lg, alignItems: 'center', paddingTop: spacing.xl }}>
          <Envelope style={letter.envelope} label={letter.title} locked={locked} />
          <Text variant="heading" center>
            {letter.title}
          </Text>
          <Text tone="muted" center>
            From {nameOf(letter.sender_id)}
          </Text>
          {locked ? (
            <View
              style={{ gap: spacing.xs, alignItems: 'center' }}
              accessibilityLiveRegion="polite"
            >
              <Text strong center>
                Sealed for {timeLeft(new Date(letter.unlock_at!), now)} more
              </Text>
              <Text variant="small" tone="muted" center>
                It opens {formatDayTime(new Date(letter.unlock_at!))}.
              </Text>
            </View>
          ) : (
            <Button
              label="Open it"
              loading={open.isPending}
              onPress={async () => {
                try {
                  await open.mutateAsync(letter.id);
                } catch (err) {
                  toast(friendlyError(err), 'error');
                }
              }}
            />
          )}
        </View>
      </Screen>
    );
  }

  return (
    <Screen edges={['bottom']}>
      {header}
      <View
        style={{
          backgroundColor: e.paper,
          borderRadius: radii.lg,
          padding: spacing.xl,
          gap: spacing.md,
          borderWidth: 1,
          borderColor: e.seal,
        }}
      >
        <Text variant="title" style={{ color: e.ink }}>
          {letter.title}
        </Text>
        <Text style={{ color: e.ink, fontSize: 18, lineHeight: 28 }} selectable>
          {body}
        </Text>
        <Text variant="small" style={{ color: e.ink, opacity: 0.8, textAlign: 'right' }}>
          {isSender ? 'You' : nameOf(letter.sender_id)},{' '}
          {formatDayTime(new Date(letter.created_at))}
        </Text>
      </View>

      {isSender ? (
        <View style={{ gap: spacing.xs }}>
          <Text variant="small" tone="muted">
            To {nameOf(letter.recipient_id)}.{' '}
            {letter.opened_at
              ? `Opened ${formatDayTime(new Date(letter.opened_at))}.`
              : locked
                ? `Sealed until ${formatDayTime(new Date(letter.unlock_at!))}.`
                : 'Not opened yet.'}
          </Text>
          {canEdit ? (
            <Button
              variant="ghost"
              label="Take it back"
              onPress={async () => {
                const ok = await confirm(
                  'Take this letter back?',
                  `${nameOf(letter.recipient_id)} won’t see it.`,
                  'Delete',
                );
                if (!ok) return;
                try {
                  await remove.mutateAsync(letter.id);
                  router.back();
                } catch (err) {
                  toast(friendlyError(err), 'error');
                }
              }}
            />
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
}
