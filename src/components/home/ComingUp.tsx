import { router } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { CountdownCard, countdownInfo } from '@/components/plans/CountdownCard';
import { EventRow } from '@/components/plans/EventRow';
import { Card } from '@/components/ui/Card';
import { ListRow } from '@/components/ui/ListRow';
import { Text } from '@/components/ui/Text';
import { useCountdowns, useOccurrences, usePendingInvites } from '@/features/plans/api';
import { addDays, parseISODate, toISODate } from '@/lib/dates';
import { useTheme } from '@/theme/ThemeProvider';

/** Home's summary: pinned countdowns, the next few plans and unanswered invitations. */
export function ComingUp() {
  const { spacing } = useTheme();
  const today = toISODate();
  const range = useMemo(
    () => ({ from: new Date(), to: parseISODate(addDays(today, 15))! }),
    // Recomputed per day, not per render, so the query key stays stable.
    [today],
  );
  const events = useOccurrences(range.from, range.to);
  const countdowns = useCountdowns();
  const invites = usePendingInvites();

  const pinned = (countdowns.data ?? [])
    .filter((c) => c.is_pinned && countdownInfo(c).days >= 0)
    .sort((a, b) => countdownInfo(a).days - countdownInfo(b).days)
    .slice(0, 2);
  const next = (events.data ?? []).slice(0, 3);

  if (!pinned.length && !next.length && !invites.data?.length) {
    return (
      <Card style={{ gap: spacing.xs }}>
        <Text variant="heading">Coming up</Text>
        <Text tone="muted">Nothing planned in the next two weeks.</Text>
        <ListRow
          icon="add-circle-outline"
          label="Plan something"
          onPress={() => router.push('/plan/event/new')}
        />
      </Card>
    );
  }

  return (
    <View style={{ gap: spacing.sm }}>
      <Text variant="heading">Coming up</Text>
      {invites.data?.length ? (
        <Card tone="alt">
          <ListRow
            icon="mail-unread-outline"
            label={
              invites.data.length === 1
                ? `${invites.data[0]!.title}: you’re invited`
                : `${invites.data.length} invitations to answer`
            }
            onPress={() =>
              invites.data.length === 1
                ? router.push(`/plan/event/${invites.data[0]!.id}`)
                : router.push({ pathname: '/plans', params: { view: 'calendar' } })
            }
          />
        </Card>
      ) : null}
      {pinned.map((c) => (
        <CountdownCard key={c.id} countdown={c} compact />
      ))}
      {next.map((o) => (
        <EventRow key={`${o.event.id}-${o.index}`} occurrence={o} />
      ))}
    </View>
  );
}
