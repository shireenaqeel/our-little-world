import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { useToast } from '@/components/feedback/Toast';
import { PersonSwitch, usePeople } from '@/components/gym/PersonSwitch';
import { UnitSwitch } from '@/components/gym/UnitSwitch';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ListRow } from '@/components/ui/ListRow';
import { Text } from '@/components/ui/Text';
import {
  useExercises,
  useGymStreak,
  useRoutines,
  useStartRoutine,
  useStartWorkout,
  useWorkouts,
  type RoutineWithItems,
  type WorkoutSummary,
} from '@/features/gym/api';
import { weekStart } from '@/features/gym/stats';
import { formatDate, toISODate } from '@/lib/dates';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

export default function GymScreen() {
  const { spacing } = useTheme();
  const toast = useToast((s) => s.show);
  const people = usePeople();
  const me = people.find((p) => p.isMe);
  const partner = people.find((p) => !p.isMe);
  const workouts = useWorkouts();
  const exercises = useExercises();
  const start = useStartWorkout();
  const routines = useRoutines();
  const startRoutine = useStartRoutine();
  const streak = useGymStreak();
  const [who, setWho] = useState<string | null>(null);

  const names = useMemo(
    () => new Map((exercises.data ?? []).map((e) => [e.id, e.name])),
    [exercises.data],
  );

  const begin = async (personId: string) => {
    try {
      const w = await start.mutateAsync({ personId, performedOn: toISODate() });
      router.push({ pathname: '/gym/workout/[id]', params: { id: w.id } });
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  const beginRoutine = async (routine: RoutineWithItems) => {
    if (!me) return;
    try {
      const w = await startRoutine.mutateAsync({
        routine,
        personId: me.id,
        performedOn: toISODate(),
      });
      router.push({ pathname: '/gym/workout/[id]', params: { id: w.id } });
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  if (workouts.isPending) return <ActivityIndicator style={{ marginTop: 48 }} />;
  if (workouts.isError) return <ErrorState onRetry={() => workouts.refetch()} />;

  const monday = weekStart();
  const thisWeek = (id: string) =>
    workouts.data.filter((w) => w.person_id === id && w.performed_on >= monday).length;
  const shown = workouts.data.filter((w) => who === null || w.person_id === who);

  return (
    <Screen edges={['bottom']}>
      <Card style={{ gap: spacing.sm }}>
        <Text variant="heading">This week</Text>
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          {people.map((p) => (
            <View key={p.id} style={{ flex: 1 }}>
              <Text variant="title">{thisWeek(p.id)}</Text>
              <Text variant="small" tone="muted">
                {p.isMe ? 'Your workouts' : `${p.name}’s workouts`}
              </Text>
            </View>
          ))}
        </View>
        {partner ? <StreakLine weeks={streak} partner={partner.name} /> : null}
        {me ? (
          <Button label="Start a workout" loading={start.isPending} onPress={() => begin(me.id)} />
        ) : null}
        {partner ? (
          <Button
            variant="ghost"
            label={`Log one for ${partner.name}`}
            onPress={() => begin(partner.id)}
          />
        ) : null}
      </Card>

      <View style={{ gap: spacing.xs }}>
        <Text variant="heading">Routines</Text>
        <Card style={{ paddingVertical: 4 }}>
          {(routines.data ?? []).map((r) => (
            <RoutineRow
              key={r.id}
              routine={r}
              names={names}
              starting={startRoutine.isPending && startRoutine.variables?.routine.id === r.id}
              onStart={() => beginRoutine(r)}
            />
          ))}
          <ListRow
            icon="add-circle-outline"
            label="New routine"
            detail={
              routines.data?.length ? undefined : 'Save “Push day”, “Leg day”… and start in one tap'
            }
            onPress={() => router.push('/gym/routine/new')}
          />
        </Card>
      </View>

      <Card style={{ paddingVertical: 4 }}>
        <ListRow
          icon="stats-chart-outline"
          label="Weekly stats"
          detail="Sets per muscle and volume over time"
          onPress={() => router.push('/gym/stats')}
        />
        <ListRow
          icon="barbell-outline"
          label="Exercises and progress"
          detail={
            exercises.data?.length
              ? `${exercises.data.filter((e) => !e.is_archived).length} machines and lifts`
              : 'Add the machines at your gym'
          }
          onPress={() => router.push('/gym/exercises')}
        />
      </Card>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text variant="heading">Workouts</Text>
        <UnitSwitch />
      </View>
      <PersonSwitch value={who} onChange={setWho} allowBoth />

      {shown.length === 0 ? (
        <EmptyState
          icon="barbell-outline"
          title="No workouts yet"
          message="Start one when you get to the gym. Each set is saved as you go."
        />
      ) : (
        <View style={{ gap: spacing.sm }}>
          {shown.map((w) => (
            <WorkoutRow
              key={w.id}
              w={w}
              names={names}
              who={people.find((p) => p.id === w.person_id)?.label}
            />
          ))}
        </View>
      )}
    </Screen>
  );
}

function WorkoutRow({
  w,
  names,
  who,
}: {
  w: WorkoutSummary;
  names: Map<string, string>;
  who?: string;
}) {
  const { colors, spacing, radii } = useTheme();
  const exerciseIds = [...new Set(w.gym_sets.map((s) => s.exercise_id))];
  const list = exerciseIds.map((id) => names.get(id)).filter(Boolean) as string[];
  const title =
    w.title ||
    (list.length ? list.slice(0, 3).join(', ') + (list.length > 3 ? '…' : '') : 'Empty workout');
  const detail = `${who ?? 'Someone'} · ${formatDate(w.performed_on, 'weekday')} · ${w.gym_sets.length} ${
    w.gym_sets.length === 1 ? 'set' : 'sets'
  }`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}`}
      onPress={() => router.push({ pathname: '/gym/workout/[id]', params: { id: w.id } })}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        padding: spacing.md,
        borderRadius: radii.lg,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Ionicons name="barbell-outline" size={22} color={colors.primary} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text strong numberOfLines={1}>
          {title}
        </Text>
        <Text variant="small" tone="muted">
          {detail}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

function StreakLine({ weeks, partner }: { weeks: number; partner: string }) {
  return (
    <Text
      variant="small"
      accessibilityLabel={
        weeks
          ? `Streak: ${weeks} ${weeks === 1 ? 'week' : 'weeks'} in a row you both trained`
          : undefined
      }
    >
      {weeks
        ? `🔥 ${weeks} ${weeks === 1 ? 'week' : 'weeks'} in a row you’ve both trained`
        : `Train this week, you and ${partner}, to start a streak 🔥`}
    </Text>
  );
}

function RoutineRow({
  routine,
  names,
  starting,
  onStart,
}: {
  routine: RoutineWithItems;
  names: Map<string, string>;
  starting: boolean;
  onStart: () => void;
}) {
  const { spacing } = useTheme();
  const list = routine.gym_routine_exercises.map((i) => names.get(i.exercise_id)).filter(Boolean);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
      <View style={{ flex: 1 }}>
        <ListRow
          icon="list-outline"
          label={routine.name}
          detail={
            list.length ? list.slice(0, 3).join(', ') + (list.length > 3 ? '…' : '') : 'Empty'
          }
          onPress={() => router.push({ pathname: '/gym/routine/[id]', params: { id: routine.id } })}
        />
      </View>
      {list.length ? (
        <Button variant="secondary" label="Start" loading={starting} onPress={onStart} />
      ) : null}
    </View>
  );
}
