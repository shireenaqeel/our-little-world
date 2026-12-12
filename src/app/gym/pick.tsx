import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ListRow } from '@/components/ui/ListRow';
import { SearchField } from '@/components/ui/SearchField';
import { Text } from '@/components/ui/Text';
import {
  KINDS,
  MUSCLES,
  useExercises,
  useAddToWorkout,
  useWorkout,
  type Exercise,
} from '@/features/gym/api';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

export default function PickExerciseScreen() {
  const { workout } = useLocalSearchParams<{ workout: string }>();
  const { spacing } = useTheme();
  const toast = useToast((s) => s.show);
  const exercises = useExercises();
  const current = useWorkout(workout);
  const addToWorkout = useAddToWorkout(workout);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);

  if (exercises.isPending) return <ActivityIndicator style={{ marginTop: 48 }} />;

  const already = new Set((current.data?.sets ?? []).map((s) => s.exercise_id));
  const q = query.trim().toLowerCase();
  const list = (exercises.data ?? []).filter(
    (e) => !e.is_archived && !already.has(e.id) && (!q || e.name.toLowerCase().includes(q)),
  );

  const pick = async (e: Exercise) => {
    if (busy) return;
    setBusy(true);
    try {
      await addToWorkout(e);
      router.back();
    } catch (err) {
      toast(friendlyError(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen edges={['bottom']}>
      <SearchField label="Search your exercises" onSearch={setQuery} />
      <Button
        variant="secondary"
        label={q ? `New exercise “${query.trim()}”` : 'New exercise'}
        onPress={() =>
          router.push({ pathname: '/gym/exercise/new', params: { workout, name: query.trim() } })
        }
      />
      {list.length === 0 ? (
        <Text tone="muted">
          {exercises.data?.length
            ? 'Nothing matches.'
            : 'Add the machines and lifts you use; they’re shared by both of you.'}
        </Text>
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
                    icon="add-circle-outline"
                    label={e.name}
                    detail={[KINDS.find((k) => k.value === e.kind)?.label, e.setting_note]
                      .filter(Boolean)
                      .join(' · ')}
                    onPress={() => pick(e)}
                  />
                ))}
              </Card>
            </View>
          );
        })
      )}
    </Screen>
  );
}
