import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useUserId } from '@/features/auth/auth-store';
import { useDeleteRound, useGratitudeRound, useSaveEntry } from '@/features/letters/api';
import { useMyWorkspace } from '@/features/workspace/api';
import { confirm } from '@/lib/confirm';
import { friendlyError } from '@/lib/errors';
import { formatDayTime } from '@/lib/zoned';
import { useTheme } from '@/theme/ThemeProvider';

export default function RoundScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useGratitudeRound(id);
  if (query.isPending) return <ActivityIndicator style={{ marginTop: 48 }} />;
  if (query.isError) return <ErrorState onRetry={() => query.refetch()} />;
  if (!query.data)
    return (
      <Screen>
        <EmptyState icon="flower-outline" title="This exchange isn’t here any more" />
      </Screen>
    );
  return <Round key={query.data.entries.length} data={query.data} />;
}

function Round({ data }: { data: NonNullable<ReturnType<typeof useGratitudeRound>['data']> }) {
  const { spacing } = useTheme();
  const userId = useUserId();
  const members = useMyWorkspace().data?.members ?? [];
  const save = useSaveEntry();
  const remove = useDeleteRound();
  const toast = useToast((s) => s.show);
  const { round, entries, count, revealed } = data;
  const mine = entries.find((e) => e.author_id === userId);
  const [draft, setDraft] = useState(mine?.body ?? '');
  const partner = members.find((m) => m.userId !== userId);
  const partnerWrote = count - (mine ? 1 : 0) > 0;

  return (
    <Screen edges={['bottom']}>
      <Text variant="title">{round.title}</Text>
      <Text tone="muted">
        {revealed
          ? 'Revealed.'
          : round.reveal_at
            ? `Revealed ${formatDayTime(new Date(round.reveal_at))}.`
            : 'Revealed once you’ve both written.'}{' '}
        {!revealed && partner
          ? partnerWrote
            ? `${partner.displayName} has written.`
            : `${partner.displayName} hasn’t written yet.`
          : ''}
      </Text>

      {revealed ? (
        <View style={{ gap: spacing.md }}>
          {entries.map((e) => (
            <Card key={e.id} style={{ gap: spacing.xs }}>
              <Text variant="caption" tone="muted">
                {e.author_id === userId
                  ? 'You'
                  : (members.find((m) => m.userId === e.author_id)?.displayName ?? 'Your partner')}
              </Text>
              <Text style={{ fontSize: 17, lineHeight: 26 }}>{e.body}</Text>
            </Card>
          ))}
          {entries.length < 2 ? (
            <Text variant="small" tone="muted">
              Only one of you wrote for this one.
            </Text>
          ) : null}
        </View>
      ) : (
        <View style={{ gap: spacing.sm }}>
          <TextField
            label={mine ? 'What you wrote (you can still change it)' : 'What you’re grateful for'}
            value={draft}
            onChangeText={setDraft}
            multiline
            maxLength={4000}
            style={{ minHeight: 160, textAlignVertical: 'top' }}
          />
          <Button
            label={mine ? 'Save' : 'Done'}
            disabled={!draft.trim() || draft.trim() === mine?.body}
            loading={save.isPending}
            onPress={async () => {
              try {
                await save.mutateAsync({ roundId: round.id, id: mine?.id, body: draft.trim() });
                toast(mine ? 'Saved.' : 'Written. It stays hidden until the reveal.', 'success');
              } catch (e) {
                toast(friendlyError(e), 'error');
              }
            }}
          />
        </View>
      )}

      {round.created_by === userId ? (
        <Button
          variant="ghost"
          label="Delete this exchange"
          onPress={async () => {
            if (
              !(await confirm('Delete this exchange?', 'What you both wrote goes too.', 'Delete'))
            )
              return;
            await remove.mutateAsync(round.id);
            router.back();
          }}
        />
      ) : null}
    </Screen>
  );
}
