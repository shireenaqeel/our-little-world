import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { CalendarMonth, monthGrid } from '@/components/plans/CalendarMonth';
import { CountdownCard, countdownInfo } from '@/components/plans/CountdownCard';
import { EventRow } from '@/components/plans/EventRow';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip, ChipRow } from '@/components/ui/Chip';
import { IconButton } from '@/components/ui/IconButton';
import { Text } from '@/components/ui/Text';
import {
  listIcon,
  pickRandomItem,
  useCountdowns,
  useLists,
  useOccurrences,
  usePendingInvites,
  type EventOccurrence,
  type SharedList,
} from '@/features/plans/api';
import { useMyWorkspace } from '@/features/workspace/api';
import { addDays, formatDate, parseISODate, toISODate } from '@/lib/dates';
import { friendlyError } from '@/lib/errors';
import { formatDayTime } from '@/lib/zoned';
import { useTheme } from '@/theme/ThemeProvider';

type Section = 'calendar' | 'lists' | 'countdowns';
type CalMode = 'month' | 'week' | 'agenda';

export default function PlansScreen() {
  const params = useLocalSearchParams<{ view?: Section }>();
  const [section, setSection] = useState<Section>(params.view ?? 'calendar');
  const shown = params.view && params.view !== section ? params.view : section;

  return (
    <Screen edges={['top']}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text variant="title">Plans</Text>
        <IconButton
          icon="add"
          filled
          label={
            shown === 'lists' ? 'New list' : shown === 'countdowns' ? 'New countdown' : 'New event'
          }
          onPress={() =>
            shown === 'lists'
              ? router.push('/plan/list/new')
              : shown === 'countdowns'
                ? router.push('/plan/countdown')
                : router.push('/plan/event/new')
          }
        />
      </View>
      <ChipRow label="Plans section">
        <Chip
          icon="calendar-outline"
          label="Calendar"
          selected={shown === 'calendar'}
          onPress={() => {
            router.setParams({ view: 'calendar' });
            setSection('calendar');
          }}
        />
        <Chip
          icon="list-outline"
          label="Lists"
          selected={shown === 'lists'}
          onPress={() => {
            router.setParams({ view: 'lists' });
            setSection('lists');
          }}
        />
        <Chip
          icon="hourglass-outline"
          label="Countdowns"
          selected={shown === 'countdowns'}
          onPress={() => {
            router.setParams({ view: 'countdowns' });
            setSection('countdowns');
          }}
        />
      </ChipRow>
      {shown === 'calendar' ? (
        <CalendarSection />
      ) : shown === 'lists' ? (
        <ListsSection />
      ) : (
        <CountdownsSection />
      )}
    </Screen>
  );
}

// ---------------------------------------------------------------------------

function groupByDay(occurrences: EventOccurrence[]) {
  const byDay: Record<string, EventOccurrence[]> = {};
  for (const o of occurrences) {
    // Multi-day events appear on every day they cover (on this device's calendar).
    let day = toISODate(o.start);
    const last = toISODate(new Date(o.end.getTime() - 1));
    for (let i = 0; i < 400 && day <= last; i++, day = addDays(day, 1)) {
      (byDay[day] ??= []).push(o);
    }
    if (toISODate(o.start) > last) (byDay[toISODate(o.start)] ??= []).push(o);
  }
  return byDay;
}

function CalendarSection() {
  const { spacing, colors } = useTheme();
  const today = toISODate();
  const [mode, setMode] = useState<CalMode>('month');
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);
  const invites = usePendingInvites();

  const range = useMemo(() => {
    if (mode === 'agenda') {
      const from = parseISODate(today)!;
      return { from, to: parseISODate(addDays(today, 90))! };
    }
    if (mode === 'week') {
      const d = parseISODate(selected)!;
      const monday = addDays(selected, -((d.getDay() + 6) % 7));
      return { from: parseISODate(monday)!, to: parseISODate(addDays(monday, 7))! };
    }
    const grid = monthGrid(month);
    return { from: parseISODate(grid[0]!)!, to: parseISODate(addDays(grid[41]!, 1))! };
  }, [mode, month, selected, today]);

  const occurrences = useOccurrences(range.from, range.to);
  const byDay = useMemo(() => groupByDay(occurrences.data ?? []), [occurrences.data]);
  const counts = useMemo(
    () => Object.fromEntries(Object.entries(byDay).map(([d, list]) => [d, list.length])),
    [byDay],
  );

  return (
    <View style={{ gap: spacing.lg }}>
      {invites.data?.length ? (
        <Card style={{ gap: spacing.sm }}>
          <Text variant="heading">Waiting for your answer</Text>
          {invites.data.map((e) => (
            <Pressable
              key={e.id}
              accessibilityRole="button"
              accessibilityLabel={`${e.title}, ${formatDayTime(new Date(e.starts_at))}. Answer the invitation`}
              onPress={() => router.push(`/plan/event/${e.id}`)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 }}
            >
              <Ionicons name="mail-unread-outline" size={20} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text strong>{e.title}</Text>
                <Text variant="small" tone="muted">
                  {formatDayTime(new Date(e.starts_at))}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          ))}
        </Card>
      ) : null}

      <ChipRow label="Calendar view">
        <Chip label="Month" selected={mode === 'month'} onPress={() => setMode('month')} />
        <Chip label="Week" selected={mode === 'week'} onPress={() => setMode('week')} />
        <Chip label="Agenda" selected={mode === 'agenda'} onPress={() => setMode('agenda')} />
      </ChipRow>

      {occurrences.isError ? <ErrorState onRetry={() => occurrences.refetch()} /> : null}

      {mode === 'month' ? (
        <>
          <CalendarMonth
            month={month}
            selected={selected}
            today={today}
            counts={counts}
            onSelect={(d) => {
              setSelected(d);
              if (!d.startsWith(month)) setMonth(d.slice(0, 7));
            }}
            onMonth={setMonth}
          />
          <DayList day={selected} items={byDay[selected] ?? []} loading={occurrences.isPending} />
        </>
      ) : mode === 'week' ? (
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <IconButton
              icon="chevron-back"
              tone="primary"
              label="Previous week"
              onPress={() => setSelected(addDays(selected, -7))}
            />
            <Text variant="heading">
              {formatDate(toISODate(range.from), 'short')} –{' '}
              {formatDate(addDays(toISODate(range.from), 6), 'short')}
            </Text>
            <IconButton
              icon="chevron-forward"
              tone="primary"
              label="Next week"
              onPress={() => setSelected(addDays(selected, 7))}
            />
          </View>
          {Array.from({ length: 7 }, (_, i) => addDays(toISODate(range.from), i)).map((day) => (
            <DayList key={day} day={day} items={byDay[day] ?? []} compact />
          ))}
        </View>
      ) : (
        <View style={{ gap: spacing.md }}>
          {occurrences.isPending ? <ActivityIndicator color={colors.primary} /> : null}
          {Object.keys(byDay)
            .filter((d) => d >= today)
            .sort()
            .map((day) => (
              <DayList key={day} day={day} items={byDay[day]!} compact />
            ))}
          {occurrences.data && Object.keys(byDay).length === 0 ? (
            <EmptyState
              icon="calendar-outline"
              title="Nothing planned yet"
              message="Add a date night, a trip or a call."
              actionLabel="Add an event"
              onAction={() => router.push('/plan/event/new')}
            />
          ) : null}
        </View>
      )}
    </View>
  );
}

function DayList({
  day,
  items,
  loading,
  compact,
}: {
  day: string;
  items: EventOccurrence[];
  loading?: boolean;
  compact?: boolean;
}) {
  const { spacing, colors } = useTheme();
  const isToday = day === toISODate();
  return (
    <View style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text strong tone={isToday ? 'primary' : 'default'}>
          {isToday ? 'Today · ' : ''}
          {formatDate(day, 'weekday')}
        </Text>
        {!compact ? (
          <Chip
            role="button"
            icon="add"
            label="Add"
            accessibilityLabel={`Add an event on ${formatDate(day, 'weekday')}`}
            onPress={() => router.push({ pathname: '/plan/event/new', params: { date: day } })}
          />
        ) : null}
      </View>
      {loading ? <ActivityIndicator color={colors.primary} /> : null}
      {items.map((o) => (
        <EventRow key={`${o.event.id}-${o.index}`} occurrence={o} />
      ))}
      {!loading && items.length === 0 ? (
        <Text variant="small" tone="muted">
          {compact ? 'Free' : 'Nothing planned.'}
        </Text>
      ) : null}
    </View>
  );
}

// ---------------------------------------------------------------------------

function ListsSection() {
  const { spacing, colors, radii } = useTheme();
  const lists = useLists();
  const coupleId = useMyWorkspace().data?.coupleId;
  const toast = useToast((s) => s.show);
  const [showArchived, setShowArchived] = useState(false);
  const [pick, setPick] = useState<{ title: string; list: string; id: string; listId: string }>();

  const shuffle = async () => {
    try {
      const r = await pickRandomItem(coupleId!);
      if (!r) {
        toast('Add a few things to a list first.', 'info');
        return;
      }
      setPick({ title: r.item.title, list: r.listTitle, id: r.item.id, listId: r.item.list_id });
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  if (lists.isPending) return <ActivityIndicator color={colors.primary} />;
  if (lists.isError) return <ErrorState onRetry={() => lists.refetch()} />;
  const active = lists.data.filter((l) => !l.is_archived);
  const archived = lists.data.filter((l) => l.is_archived);

  return (
    <View style={{ gap: spacing.lg }}>
      <Card style={{ gap: spacing.sm }}>
        <Text variant="heading">Can’t decide?</Text>
        <Text tone="muted" variant="small">
          Picks one unfinished thing from any of your lists.
        </Text>
        {pick ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Picked: ${pick.title}, from ${pick.list}. Open it`}
            onPress={() =>
              router.push({ pathname: '/plan/item', params: { list: pick.listId, id: pick.id } })
            }
            style={{ paddingVertical: spacing.sm }}
          >
            <Text variant="hand" tone="primary" accessibilityLiveRegion="polite">
              {pick.title}
            </Text>
            <Text variant="small" tone="muted">
              from {pick.list}
            </Text>
          </Pressable>
        ) : null}
        <Button
          variant="secondary"
          label={pick ? 'Pick another' : 'Pick something for us'}
          icon={<Ionicons name="shuffle" size={18} color={colors.text} />}
          onPress={shuffle}
        />
      </Card>

      <View style={{ gap: spacing.sm }}>
        {active.map((l) => (
          <ListRowCard key={l.id} list={l} />
        ))}
      </View>
      {archived.length ? (
        <View style={{ gap: spacing.sm }}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: showArchived }}
            onPress={() => setShowArchived((v) => !v)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 }}
          >
            <Ionicons
              name={showArchived ? 'chevron-down' : 'chevron-forward'}
              size={18}
              color={colors.textMuted}
            />
            <Text tone="muted" strong>
              Archived ({archived.length})
            </Text>
          </Pressable>
          {showArchived ? archived.map((l) => <ListRowCard key={l.id} list={l} />) : null}
        </View>
      ) : null}
      <View style={{ height: radii.sm }} />
    </View>
  );
}

function ListRowCard({ list }: { list: SharedList }) {
  const { colors, spacing, radii } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${list.title}, ${list.open} to do${list.done ? `, ${list.done} done` : ''}`}
      onPress={() => router.push(`/plan/list/${list.id}`)}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        padding: spacing.md,
        borderRadius: radii.lg,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
        opacity: pressed ? 0.85 : list.is_archived ? 0.7 : 1,
      })}
    >
      <Ionicons
        name={listIcon(list.category) as React.ComponentProps<typeof Ionicons>['name']}
        size={22}
        color={colors.primary}
      />
      <Text style={{ flex: 1 }}>{list.title}</Text>
      <Text variant="small" tone="muted">
        {list.open ? `${list.open} to do` : list.done ? 'All done' : 'Empty'}
      </Text>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

// ---------------------------------------------------------------------------

function CountdownsSection() {
  const { spacing, colors } = useTheme();
  const countdowns = useCountdowns();
  if (countdowns.isPending) return <ActivityIndicator color={colors.primary} />;
  if (countdowns.isError) return <ErrorState onRetry={() => countdowns.refetch()} />;
  const sorted = [...countdowns.data].sort((a, b) =>
    countdownInfo(a).date.localeCompare(countdownInfo(b).date),
  );
  const upcoming = sorted.filter((c) => countdownInfo(c).days >= 0);
  const past = sorted.filter((c) => countdownInfo(c).days < 0).reverse();
  if (sorted.length === 0)
    return (
      <EmptyState
        icon="hourglass-outline"
        title="Nothing to count down to yet"
        message="The next time you meet, a birthday, a trip. Pin one to see it on Home."
        actionLabel="Add a countdown"
        onAction={() => router.push('/plan/countdown')}
      />
    );
  return (
    <View style={{ gap: spacing.sm }}>
      {upcoming.map((c) => (
        <CountdownCard key={c.id} countdown={c} />
      ))}
      {past.length ? (
        <Text tone="muted" strong style={{ marginTop: spacing.md }}>
          Already happened
        </Text>
      ) : null}
      {past.map((c) => (
        <CountdownCard key={c.id} countdown={c} compact />
      ))}
    </View>
  );
}
