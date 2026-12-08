import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip, ChipRow } from '@/components/ui/Chip';
import { IconButton } from '@/components/ui/IconButton';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useUserId } from '@/features/auth/auth-store';
import {
  KIND_LABEL,
  OPEN_WHEN,
  envelope,
  isLocked,
  useAddJarNote,
  useDeleteJarNote,
  useDrawJarNote,
  useGratitudeRounds,
  useJar,
  useLetters,
  type JarNote,
  type Letter,
} from '@/features/letters/api';
import { useMyWorkspace } from '@/features/workspace/api';
import { formatDayTime } from '@/lib/zoned';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

type View_ = 'letters' | 'gratitude' | 'jar';
const VIEWS: { id: View_; label: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { id: 'letters', label: 'Letters', icon: 'mail-outline' },
  { id: 'gratitude', label: 'Gratitude', icon: 'flower-outline' },
  { id: 'jar', label: 'Jar', icon: 'beaker-outline' },
];

export default function LettersScreen() {
  const params = useLocalSearchParams<{ view?: string }>();
  const [view, setView] = useState<View_>(
    VIEWS.some((v) => v.id === params.view) ? (params.view as View_) : 'letters',
  );
  const { spacing } = useTheme();

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen
        options={{
          headerRight: () =>
            view === 'jar' ? null : (
              <IconButton
                icon="add"
                tone="primary"
                label={view === 'letters' ? 'Write a letter' : 'Start a gratitude exchange'}
                onPress={() =>
                  router.push(view === 'letters' ? '/letters/write' : '/letters/gratitude/new')
                }
              />
            ),
        }}
      />
      <ChipRow label="Section">
        {VIEWS.map((v) => (
          <Chip
            key={v.id}
            icon={v.icon}
            label={v.label}
            selected={view === v.id}
            onPress={() => setView(v.id)}
          />
        ))}
      </ChipRow>
      <View style={{ gap: spacing.md }}>
        {view === 'letters' ? <LettersSection /> : null}
        {view === 'gratitude' ? <GratitudeSection /> : null}
        {view === 'jar' ? <JarSection /> : null}
      </View>
    </Screen>
  );
}

// ---------------------------------------------------------------------------

function LettersSection() {
  const { spacing } = useTheme();
  const userId = useUserId();
  const letters = useLetters();
  const partner = useMyWorkspace().data?.members.find((m) => m.userId !== userId);

  if (letters.isPending) return <ActivityIndicator style={{ marginTop: 32 }} />;
  if (letters.isError) return <ErrorState onRetry={() => letters.refetch()} />;

  const received = letters.data.filter((l) => l.recipient_id === userId);
  const sent = letters.data.filter((l) => l.sender_id === userId);
  const waiting = received.filter((l) => !l.opened_at && !isLocked(l) && l.kind !== 'open_when');
  const openWhen = received.filter((l) => l.kind === 'open_when');
  const locked = received.filter((l) => isLocked(l));
  const read = received.filter((l) => l.opened_at && l.kind !== 'open_when');

  if (!letters.data.length) {
    return (
      <EmptyState
        icon="mail-outline"
        title="No letters yet"
        message={
          partner
            ? `Write ${partner.displayName} a letter, an open-when letter for a hard day, or one that unlocks on a date.`
            : 'Once your partner joins, you can write each other letters here.'
        }
        actionLabel={partner ? 'Write a letter' : undefined}
        onAction={() => router.push('/letters/write')}
      />
    );
  }

  return (
    <View style={{ gap: spacing.lg }}>
      <Group title="Waiting for you" letters={waiting} />
      <Group title="Open when…" hint="Save these for the moment they’re for." letters={openWhen} />
      <Group title="Still sealed" letters={locked} />
      <Group title="Read" letters={read} />
      <Group title={`From you${partner ? ` to ${partner.displayName}` : ''}`} letters={sent} sent />
    </View>
  );
}

function Group({
  title,
  hint,
  letters,
  sent,
}: {
  title: string;
  hint?: string;
  letters: Letter[];
  sent?: boolean;
}) {
  const { spacing } = useTheme();
  if (!letters.length) return null;
  return (
    <View style={{ gap: spacing.sm }}>
      <Text variant="heading">{title}</Text>
      {hint ? (
        <Text variant="small" tone="muted">
          {hint}
        </Text>
      ) : null}
      {letters.map((l) => (
        <LetterRow key={l.id} letter={l} sent={sent} />
      ))}
    </View>
  );
}

function LetterRow({ letter, sent }: { letter: Letter; sent?: boolean }) {
  const { colors, spacing, radii } = useTheme();
  const e = envelope(letter.envelope);
  const locked = isLocked(letter);
  const occasion = OPEN_WHEN.find((o) => o.id === letter.open_when);
  const status = sent
    ? letter.opened_at
      ? `Opened ${formatDayTime(new Date(letter.opened_at))}`
      : locked
        ? `Unlocks ${formatDayTime(new Date(letter.unlock_at!))}`
        : 'Not opened yet'
    : locked
      ? `Unlocks ${formatDayTime(new Date(letter.unlock_at!))}`
      : letter.opened_at
        ? `Opened ${formatDayTime(new Date(letter.opened_at))}`
        : 'Ready to open';
  const icon: React.ComponentProps<typeof Ionicons>['name'] = locked
    ? 'lock-closed'
    : letter.opened_at
      ? 'mail-open-outline'
      : 'mail-unread-outline';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${letter.title}. ${KIND_LABEL[letter.kind]}. ${status}`}
      onPress={() => router.push(`/letters/${letter.id}`)}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        padding: spacing.md,
        borderRadius: radii.lg,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <View
        style={{
          width: 48,
          height: 36,
          borderRadius: 6,
          backgroundColor: e.paper,
          borderWidth: 1,
          borderColor: e.seal,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name={icon} size={20} color={e.seal} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text strong numberOfLines={2}>
          {letter.title}
        </Text>
        <Text variant="caption" tone="muted">
          {occasion && letter.open_when !== 'custom' ? 'Open-when · ' : ''}
          {status}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

// ---------------------------------------------------------------------------

function GratitudeSection() {
  const { spacing } = useTheme();
  const rounds = useGratitudeRounds();

  if (rounds.isPending) return <ActivityIndicator style={{ marginTop: 32 }} />;
  if (rounds.isError) return <ErrorState onRetry={() => rounds.refetch()} />;

  return (
    <View style={{ gap: spacing.sm }}>
      <Text tone="muted">
        You each write what you’re grateful for. Neither of you sees the other’s until you’ve both
        written, or until the day you pick.
      </Text>
      {rounds.data.length === 0 ? (
        <EmptyState
          icon="flower-outline"
          title="No exchanges yet"
          actionLabel="Start one"
          onAction={() => router.push('/letters/gratitude/new')}
        />
      ) : null}
      {rounds.data.map((r) => {
        const status = r.revealed
          ? 'Revealed'
          : r.mine
            ? r.reveal_at
              ? `You’ve written. Reveals ${formatDayTime(new Date(r.reveal_at))}`
              : 'You’ve written. Waiting for your partner'
            : r.entries > 0
              ? 'Your partner has written. Your turn'
              : 'Nobody has written yet';
        return (
          <Card key={r.id} style={{ paddingVertical: 4 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${r.title}. ${status}`}
              onPress={() => router.push(`/letters/gratitude/${r.id}`)}
              style={{ paddingVertical: spacing.sm, gap: 2 }}
            >
              <Text strong>{r.title}</Text>
              <Text variant="caption" tone={!r.mine && !r.revealed ? 'primary' : 'muted'}>
                {status}
              </Text>
            </Pressable>
          </Card>
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------------------

function JarSection() {
  const { spacing, colors, radii } = useTheme();
  const userId = useUserId();
  const jar = useJar();
  const add = useAddJarNote();
  const draw = useDrawJarNote();
  const remove = useDeleteJarNote();
  const toast = useToast((s) => s.show);
  const [draft, setDraft] = useState('');
  const [drawn, setDrawn] = useState<JarNote | null>(null);
  const [showMine, setShowMine] = useState(false);

  if (jar.isPending) return <ActivityIndicator style={{ marginTop: 32 }} />;
  if (jar.isError) return <ErrorState onRetry={() => jar.refetch()} />;

  const mine = jar.data.notes.filter((n) => n.created_by === userId);
  // The note just drawn is shown on its own above, so leave it out of the list.
  const fromPartner = jar.data.notes.filter((n) => n.created_by !== userId && n.id !== drawn?.id);

  return (
    <View style={{ gap: spacing.lg }}>
      <Card style={{ gap: spacing.sm, alignItems: 'center' }}>
        <Ionicons name="beaker" size={48} color={colors.primary} />
        <Text variant="heading" style={{ textAlign: 'center' }}>
          {jar.data.waiting === 0
            ? 'The jar is empty for now'
            : `${jar.data.waiting} ${jar.data.waiting === 1 ? 'note is' : 'notes are'} waiting for you`}
        </Text>
        {drawn ? (
          <View
            accessibilityLiveRegion="polite"
            style={{
              alignSelf: 'stretch',
              padding: spacing.lg,
              borderRadius: radii.md,
              backgroundColor: '#fff6c9',
              transform: [{ rotate: '-1deg' }],
            }}
          >
            <Text style={{ color: '#3d3320', fontSize: 18, lineHeight: 26 }}>{drawn.body}</Text>
          </View>
        ) : null}
        <Button
          label={drawn ? 'Pull out another' : 'Pull out a note'}
          disabled={jar.data.waiting === 0}
          loading={draw.isPending}
          onPress={async () => {
            try {
              setDrawn(await draw.mutateAsync());
            } catch (e) {
              toast(friendlyError(e), 'error');
            }
          }}
        />
      </Card>

      <View style={{ gap: spacing.sm }}>
        <Text variant="heading">Add a note for your partner</Text>
        <Text variant="small" tone="muted">
          Little things you love about them. They pull them out one at a time, whenever they like.
        </Text>
        <TextField
          label="Your note"
          value={draft}
          onChangeText={setDraft}
          multiline
          maxLength={500}
        />
        <Button
          variant="secondary"
          label="Drop it in the jar"
          disabled={!draft.trim()}
          loading={add.isPending}
          onPress={async () => {
            try {
              await add.mutateAsync(draft.trim());
              setDraft('');
              toast('In the jar.', 'success');
            } catch (e) {
              toast(friendlyError(e), 'error');
            }
          }}
        />
      </View>

      {fromPartner.length ? (
        <View style={{ gap: spacing.sm }}>
          <Text variant="heading">Notes you’ve pulled out</Text>
          {fromPartner.map((n) => (
            <Text key={n.id} style={{ paddingVertical: 4 }}>
              “{n.body}”
            </Text>
          ))}
        </View>
      ) : null}

      {mine.length ? (
        <View style={{ gap: spacing.sm }}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: showMine }}
            onPress={() => setShowMine((v) => !v)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 }}
          >
            <Ionicons
              name={showMine ? 'chevron-down' : 'chevron-forward'}
              size={18}
              color={colors.textMuted}
            />
            <Text tone="muted" strong>
              Notes you’ve written ({mine.length})
            </Text>
          </Pressable>
          {showMine
            ? mine.map((n) => (
                <View
                  key={n.id}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}
                >
                  <Text style={{ flex: 1 }}>{n.body}</Text>
                  {n.drawn_at ? (
                    <Text variant="caption" tone="muted">
                      Read
                    </Text>
                  ) : (
                    <IconButton
                      icon="trash-outline"
                      label="Take this note out"
                      onPress={() => remove.mutate(n.id)}
                    />
                  )}
                </View>
              ))
            : null}
        </View>
      ) : null}
    </View>
  );
}
