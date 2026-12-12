import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { usePeople } from '@/components/gym/PersonSwitch';
import { UnitSwitch } from '@/components/gym/UnitSwitch';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ListRow } from '@/components/ui/ListRow';
import { SearchField } from '@/components/ui/SearchField';
import { Text } from '@/components/ui/Text';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { MUSCLES, useBests, useExercises, useWeightUnit, type Exercise } from '@/features/gym/api';
import { formatWeight } from '@/features/gym/progress';
import { useTheme } from '@/theme/ThemeProvider';

export default function ExercisesScreen() {
  const { spacing } = useTheme();
  const exercises = useExercises();
  const bests = useBests();
  const people = usePeople();
  const [unit] = useWeightUnit();
  const [query, setQuery] = useState('');
  const [showHidden, setShowHidden] = useState(false);

  if (exercises.isPending) return <ActivityIndicator style={{ marginTop: 48 }} />;
  if (exercises.isError) return <ErrorState onRetry={() => exercises.refetch()} />;

  const q = query.trim().toLowerCase();
  const list = exercises.data.filter(
    (e) => (showHidden || !e.is_archived) && (!q || e.name.toLowerCase().includes(q)),
  );
  const hiddenCount = exercises.data.filter((e) => e.is_archived).length;

  const detail = (e: Exercise) => {
    const parts = people
      .map((p) => {
        const b = bests.data?.find((x) => x.exercise_id === e.id && x.person_id === p.id);
        if (!b) return null;
        if (b.best_weight_kg != null) return `${p.label}: ${formatWeight(b.best_weight_kg, unit)}`;
        if (b.best_reps != null) return `${p.label}: ${b.best_reps} reps`;
        if (b.best_distance_m != null)
          return `${p.label}: ${(b.best_distance_m / 1000).toFixed(1)} km`;
        return null;
      })
      .filter(Boolean);
    return parts.length ? `Best · ${parts.join(' · ')}` : e.setting_note || 'Not logged yet';
  };

  return (
    <Screen edges={['bottom']}>
      <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <SearchField label="Search exercises" onSearch={setQuery} />
        </View>
        <UnitSwitch />
      </View>
      <Button label="Add an exercise" onPress={() => router.push('/gym/exercise/new')} />

      {exercises.data.length === 0 ? (
        <EmptyState
          icon="barbell-outline"
          title="No exercises yet"
          message="Add the machines and lifts at your gym. You both share one list, and each of you gets your own progress on them."
        />
      ) : list.length === 0 ? (
        <Text tone="muted">Nothing matches.</Text>
      ) : (
        MUSCLES.map((m) => {
          const group = list.filter((e) => e.muscle_group === m.value);
          if (!group.length) return null;
          return (
            <View key={m.value} style={{ gap: spacing.xs }}>
              <Text variant="small" strong tone="muted">
                {m.label}
              </Text>
              <Card style={{ paddingVertical: 4 }}>
                {group.map((e) => (
                  <ListRow
                    key={e.id}
                    icon={e.kind === 'cardio' ? 'bicycle-outline' : 'barbell-outline'}
                    label={e.is_archived ? `${e.name} (hidden)` : e.name}
                    detail={detail(e)}
                    onPress={() =>
                      router.push({ pathname: '/gym/exercise/[id]', params: { id: e.id } })
                    }
                  />
                ))}
              </Card>
            </View>
          );
        })
      )}

      {hiddenCount ? (
        <Card>
          <ToggleRow
            label="Show hidden exercises"
            detail={`${hiddenCount} hidden`}
            value={showHidden}
            onChange={setShowHidden}
          />
        </Card>
      ) : null}
    </Screen>
  );
}
