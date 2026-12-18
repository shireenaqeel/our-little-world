import { useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';

import { ErrorState } from '@/components/feedback/ErrorState';
import { PersonSwitch, usePeople } from '@/components/gym/PersonSwitch';
import { Screen } from '@/components/layout/Screen';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { muscleLabel, useExercises, useRecentSets, useWeightUnit } from '@/features/gym/api';
import { fromKg } from '@/features/gym/progress';
import { setsByMuscle, weeklyVolume } from '@/features/gym/stats';
import { formatDate } from '@/lib/dates';
import { useTheme } from '@/theme/ThemeProvider';

const compact = (n: number) =>
  n >= 10000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : `${n}`;

export default function GymStatsScreen() {
  const { spacing, colors } = useTheme();
  const people = usePeople();
  const [who, setWho] = useState<string | null>(null);
  const person = who ?? people.find((p) => p.isMe)?.id ?? null;
  const sets = useRecentSets(person);
  const exercises = useExercises();
  const [unit] = useWeightUnit();

  const muscleOf = useMemo(
    () => new Map((exercises.data ?? []).map((e) => [e.id, e.muscle_group])),
    [exercises.data],
  );

  if (sets.isPending) return <ActivityIndicator style={{ marginTop: 48 }} />;
  if (sets.isError) return <ErrorState onRetry={() => sets.refetch()} />;

  const weeks = weeklyVolume(sets.data, 8).map((w) => ({
    ...w,
    value: Math.round(fromKg(w.kg, unit)),
  }));
  const muscles = setsByMuscle(sets.data, muscleOf);
  const most = Math.max(1, ...muscles.map((m) => m.sets));

  return (
    <Screen edges={['bottom']}>
      <PersonSwitch value={person} onChange={(p) => p && setWho(p)} />

      <Card style={{ gap: spacing.sm }}>
        <Text variant="heading">Sets this week, by muscle</Text>
        {muscles.length === 0 ? (
          <Text tone="muted">Nothing yet this week.</Text>
        ) : (
          muscles.map((m) => (
            <View key={m.muscle} style={{ gap: 2 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text variant="small">{muscleLabel(m.muscle)}</Text>
                <Text variant="small" strong>
                  {m.sets} {m.sets === 1 ? 'set' : 'sets'}
                </Text>
              </View>
              <View
                style={{ height: 10, borderRadius: 5, backgroundColor: colors.surfaceAlt }}
                accessible={false}
              >
                <View
                  style={{
                    width: `${(m.sets / most) * 100}%`,
                    height: 10,
                    borderRadius: 5,
                    backgroundColor: colors.primary,
                  }}
                />
              </View>
            </View>
          ))
        )}
      </Card>

      <Card style={{ gap: spacing.sm }}>
        <Text variant="heading">Volume per week</Text>
        <Text variant="caption" tone="muted">
          Weight × reps added up, in {unit}. More over time is progressive overload.
        </Text>
        <VolumeChart weeks={weeks} />
      </Card>
    </Screen>
  );
}

function VolumeChart({ weeks }: { weeks: { week: string; value: number }[] }) {
  const { colors, fonts } = useTheme();
  const [width, setWidth] = useState(0);
  const height = 170;
  const top = 18;
  const bottom = 22;
  const max = Math.max(1, ...weeks.map((w) => w.value));
  const slot = width / weeks.length;
  const bar = Math.min(32, slot * 0.6);
  const summary = weeks.map((w) => `week of ${formatDate(w.week, 'short')}: ${w.value}`).join(', ');
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityLabel={`Volume per week. ${summary}`}
    >
      {width ? (
        <Svg width={width} height={height}>
          {weeks.map((w, i) => {
            const h = ((height - top - bottom) * w.value) / max;
            const x = i * slot + (slot - bar) / 2;
            const y = height - bottom - h;
            const last = i === weeks.length - 1;
            return (
              <G key={w.week}>
                <Rect
                  x={x}
                  y={y}
                  width={bar}
                  height={Math.max(h, w.value ? 2 : 0)}
                  rx={4}
                  fill={last ? colors.primary : colors.textMuted}
                  opacity={last ? 1 : 0.45}
                />
                {w.value ? (
                  <SvgText
                    x={x + bar / 2}
                    y={y - 4}
                    fontSize={10}
                    fontFamily={fonts.body}
                    fill={colors.text}
                    textAnchor="middle"
                  >
                    {compact(w.value)}
                  </SvgText>
                ) : null}
                <SvgText
                  x={x + bar / 2}
                  y={height - 6}
                  fontSize={10}
                  fontFamily={fonts.body}
                  fill={colors.textMuted}
                  textAnchor="middle"
                >
                  {last ? 'Now' : formatDate(w.week, 'short').replace(/\s\d{4}$/, '')}
                </SvgText>
              </G>
            );
          })}
        </Svg>
      ) : null}
    </View>
  );
}
