import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { EmptyState } from '@/components/feedback/EmptyState';
import { PersonSwitch, usePeople } from '@/components/gym/PersonSwitch';
import { ProgressChart, type ChartPoint } from '@/components/gym/ProgressChart';
import { UnitSwitch } from '@/components/gym/UnitSwitch';
import { Screen } from '@/components/layout/Screen';
import { Card } from '@/components/ui/Card';
import { IconButton } from '@/components/ui/IconButton';
import { Text } from '@/components/ui/Text';
import { useUserId } from '@/features/auth/auth-store';
import {
  KINDS,
  muscleLabel,
  useExerciseHistory,
  useExercises,
  useWeightUnit,
} from '@/features/gym/api';
import {
  describeSet,
  formatWeight,
  fromKg,
  isPersonalBest,
  records,
  sessions,
  trimNumber,
} from '@/features/gym/progress';
import { formatDate } from '@/lib/dates';
import { useTheme } from '@/theme/ThemeProvider';

export default function ExerciseProgressScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { spacing, colors } = useTheme();
  const me = useUserId();
  const people = usePeople();
  const exercises = useExercises();
  const [unit] = useWeightUnit();
  const [who, setWho] = useState<string | null>(me ?? null);
  const history = useExerciseHistory(id, who ?? undefined);
  const exercise = exercises.data?.find((e) => e.id === id);

  const list = useMemo(() => sessions(history.data ?? []), [history.data]);
  const r = useMemo(() => records(list), [list]);

  if (exercises.isPending) return <ActivityIndicator style={{ marginTop: 48 }} />;
  if (!exercise) {
    return (
      <Screen>
        <EmptyState icon="barbell-outline" title="This exercise isn’t here any more" />
      </Screen>
    );
  }

  const cardio = exercise.kind === 'cardio';
  const weighted = list.some((s) => s.bestKg != null);
  const personName = people.find((p) => p.id === who)?.label ?? '';

  // Cardio charts distance (or time), weighted lifts chart the heaviest set,
  // bodyweight work charts the most reps.
  const chart: ChartPoint[] = cardio
    ? list
        .filter((s) => s.totalMetres || s.totalSeconds)
        .map((s) => ({
          date: s.date,
          value: s.totalMetres ? s.totalMetres / 1000 : s.totalSeconds / 60,
        }))
    : weighted
      ? list
          .map((s, i) => ({ s, i }))
          .filter(({ s }) => s.bestKg != null)
          .map(({ s, i }) => ({
            date: s.date,
            value: fromKg(s.bestKg!, unit),
            best: isPersonalBest(list, i),
          }))
      : list.map((s) => ({ date: s.date, value: Math.max(0, ...s.sets.map((x) => x.reps ?? 0)) }));
  const usesKm = cardio && list.some((s) => s.totalMetres);
  const chartFormat = (v: number) =>
    cardio
      ? `${trimNumber(Math.round(v * 10) / 10)} ${usesKm ? 'km' : 'min'}`
      : weighted
        ? `${trimNumber(Math.round(v * 10) / 10)} ${unit}`
        : `${Math.round(v)}`;
  const measure = cardio ? (usesKm ? 'Distance' : 'Time') : weighted ? 'Best weight' : 'Most reps';

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen
        options={{
          title: exercise.name,
          headerRight: () => (
            <IconButton
              icon="create-outline"
              tone="primary"
              label={`Edit ${exercise.name}`}
              onPress={() =>
                router.push({ pathname: '/gym/exercise/edit/[id]', params: { id: exercise.id } })
              }
            />
          ),
        }}
      />
      <View style={{ gap: 2 }}>
        <Text tone="muted">
          {[
            KINDS.find((k) => k.value === exercise.kind)?.label,
            muscleLabel(exercise.muscle_group),
          ].join(' · ')}
        </Text>
        {exercise.setting_note ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
            <Ionicons name="options-outline" size={16} color={colors.textMuted} />
            <Text>{exercise.setting_note}</Text>
          </View>
        ) : null}
      </View>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: spacing.sm,
        }}
      >
        <PersonSwitch value={who} onChange={setWho} />
        {cardio ? null : <UnitSwitch />}
      </View>

      {history.isPending ? (
        <ActivityIndicator />
      ) : list.length === 0 ? (
        <EmptyState
          icon="trending-up-outline"
          title={who === me ? 'Not logged yet' : `${personName} hasn’t logged this yet`}
          message="Add it to a workout and your progress builds up here."
        />
      ) : (
        <>
          {cardio ? null : (
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              {weighted ? (
                <Stat
                  label="Heaviest"
                  value={r.bestKg ? formatWeight(r.bestKg.value, unit) : '–'}
                  sub={r.bestKg ? formatDate(r.bestKg.date, 'short') : ''}
                />
              ) : null}
              {weighted && r.bestOneRepMax ? (
                <Stat
                  label="Est. 1-rep max"
                  value={formatWeight(r.bestOneRepMax.value, unit)}
                  sub={formatDate(r.bestOneRepMax.date, 'short')}
                />
              ) : null}
              {r.mostReps ? (
                <Stat
                  label="Most reps"
                  value={String(r.mostReps.value)}
                  sub={formatDate(r.mostReps.date, 'short')}
                />
              ) : null}
            </View>
          )}
          {weighted && r.changeKg != null ? (
            <Text tone={r.changeKg > 0 ? 'success' : 'muted'}>
              {r.changeKg > 0
                ? `Up ${formatWeight(r.changeKg, unit)} since ${formatDate(list[0]!.date)}`
                : r.changeKg < 0
                  ? `Down ${formatWeight(-r.changeKg, unit)} since ${formatDate(list[0]!.date)}`
                  : `Same as on ${formatDate(list[0]!.date)}`}
            </Text>
          ) : null}

          <Card style={{ gap: spacing.sm }}>
            <Text variant="heading">{measure}</Text>
            <ProgressChart points={chart} format={chartFormat} measure={measure} />
            {weighted && chart.some((p) => p.best) ? (
              <Text variant="caption" tone="muted">
                Filled dots are new personal bests.
              </Text>
            ) : null}
          </Card>

          <Text variant="heading">History</Text>
          <Card style={{ gap: spacing.md }}>
            {[...list].reverse().map((s) => {
              const pb = isPersonalBest(list, list.indexOf(s)) && list.indexOf(s) > 0;
              return (
                <View key={s.workoutId} style={{ gap: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
                    <Text strong>{formatDate(s.date, 'weekday')}</Text>
                    {pb ? (
                      <Text variant="caption" tone="primary" accessibilityLabel="Personal best">
                        ★ Personal best
                      </Text>
                    ) : null}
                  </View>
                  <Text tone="muted" variant="small">
                    {s.sets
                      .map((x) => describeSet(x, unit))
                      .filter(Boolean)
                      .join(', ') || 'No numbers logged'}
                  </Text>
                </View>
              );
            })}
          </Card>
        </>
      )}
    </Screen>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  const { colors, spacing, radii } = useTheme();
  return (
    <View
      style={{
        flex: 1,
        padding: spacing.sm,
        borderRadius: radii.md,
        backgroundColor: colors.surfaceAlt,
        gap: 2,
      }}
    >
      <Text variant="caption" tone="muted">
        {label}
      </Text>
      <Text variant="heading">{value}</Text>
      {sub ? (
        <Text variant="caption" tone="muted">
          {sub}
        </Text>
      ) : null}
    </View>
  );
}
