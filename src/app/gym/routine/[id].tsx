import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { useToast } from '@/components/feedback/Toast';
import { usePeople } from '@/components/gym/PersonSwitch';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { IconButton } from '@/components/ui/IconButton';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import {
  muscleLabel,
  useDeleteRoutine,
  useExercises,
  useRenameRoutine,
  useRoutine,
  useRoutineItems,
  useStartRoutine,
} from '@/features/gym/api';
import { confirm } from '@/lib/confirm';
import { toISODate } from '@/lib/dates';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

export default function RoutineScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { spacing } = useTheme();
  const toast = useToast((s) => s.show);
  const routine = useRoutine(id);
  const exercises = useExercises();
  const items = useRoutineItems(routine.data);
  const rename = useRenameRoutine(id);
  const remove = useDeleteRoutine();
  const start = useStartRoutine();
  const people = usePeople();

  if (routine.isPending) return <ActivityIndicator style={{ marginTop: 48 }} />;
  if (routine.isError) return <ErrorState onRetry={() => routine.refetch()} />;
  const r = routine.data;
  if (!r) {
    return (
      <Screen>
        <EmptyState icon="list-outline" title="This routine isn’t here any more" />
      </Screen>
    );
  }

  const fail = (e: unknown) => toast(friendlyError(e), 'error');
  const list = r.gym_routine_exercises;
  const totalSets = list.reduce((n, i) => n + i.target_sets, 0);

  const begin = async (personId: string) => {
    try {
      const w = await start.mutateAsync({ routine: r, personId, performedOn: toISODate() });
      router.replace({ pathname: '/gym/workout/[id]', params: { id: w.id } });
    } catch (e) {
      fail(e);
    }
  };

  return (
    <Screen edges={['bottom']}>
      <Card style={{ gap: spacing.sm }}>
        <NameField
          key={r.name}
          initial={r.name}
          onSave={(name) => rename.mutate(name, { onError: fail })}
        />
        <Text variant="small" tone="muted">
          {list.length} {list.length === 1 ? 'exercise' : 'exercises'} · {totalSets} sets
        </Text>
      </Card>

      {list.length === 0 ? (
        <Text tone="muted">Add the exercises you do on this day, in the order you do them.</Text>
      ) : (
        <Card style={{ gap: spacing.sm }}>
          {list.map((item, i) => {
            const ex = exercises.data?.find((e) => e.id === item.exercise_id);
            return (
              <View
                key={item.id}
                style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}
              >
                <View style={{ flex: 1 }}>
                  <Text strong>{ex?.name ?? '…'}</Text>
                  <Text variant="caption" tone="muted">
                    {ex ? muscleLabel(ex.muscle_group) : ''}
                  </Text>
                </View>
                <IconButton
                  icon="remove-outline"
                  label={`One set fewer of ${ex?.name ?? 'this'}`}
                  disabled={item.target_sets <= 1}
                  onPress={() =>
                    items.setSets.mutate(
                      { id: item.id, sets: item.target_sets - 1 },
                      { onError: fail },
                    )
                  }
                />
                <Text strong accessibilityLabel={`${item.target_sets} sets`}>
                  {item.target_sets}×
                </Text>
                <IconButton
                  icon="add-outline"
                  label={`One more set of ${ex?.name ?? 'this'}`}
                  disabled={item.target_sets >= 10}
                  onPress={() =>
                    items.setSets.mutate(
                      { id: item.id, sets: item.target_sets + 1 },
                      { onError: fail },
                    )
                  }
                />
                <IconButton
                  icon="arrow-up-outline"
                  label={`Move ${ex?.name ?? 'this'} up`}
                  disabled={i === 0}
                  onPress={() => items.move.mutate({ id: item.id, by: -1 }, { onError: fail })}
                />
                <IconButton
                  icon="close-outline"
                  label={`Take ${ex?.name ?? 'this'} out of the routine`}
                  onPress={() => items.remove.mutate(item.id, { onError: fail })}
                />
              </View>
            );
          })}
        </Card>
      )}

      <Button
        variant="secondary"
        label="Add an exercise"
        onPress={() => router.push({ pathname: '/gym/pick', params: { routine: r.id } })}
      />

      {list.length ? (
        <View style={{ gap: spacing.xs }}>
          {people.map((p) => (
            <Button
              key={p.id}
              variant={p.isMe ? 'primary' : 'ghost'}
              label={p.isMe ? 'Start this routine' : `Start it for ${p.name}`}
              loading={start.isPending && start.variables?.personId === p.id}
              onPress={() => begin(p.id)}
            />
          ))}
        </View>
      ) : null}

      <Button
        variant="danger"
        label="Delete routine"
        onPress={async () => {
          if (
            await confirm(`Delete “${r.name}”?`, 'Workouts you did from it are kept.', 'Delete')
          ) {
            try {
              await remove.mutateAsync(r.id);
              router.back();
            } catch (e) {
              fail(e);
            }
          }
        }}
      />
    </Screen>
  );
}

function NameField({ initial, onSave }: { initial: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(initial);
  return (
    <TextField
      label="Routine name"
      value={v}
      maxLength={60}
      onChangeText={setV}
      onBlur={() => v.trim() && v.trim() !== initial && onSave(v)}
      error={!v.trim() ? 'Give it a name' : undefined}
    />
  );
}
