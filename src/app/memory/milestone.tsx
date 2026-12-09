import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { DateField } from '@/components/form/DateField';
import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Chip, ChipRow } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import {
  MILESTONE_KINDS,
  useDeleteMilestone,
  useMilestones,
  useSaveMilestone,
  type Milestone,
  type MilestoneKind,
} from '@/features/memories/api';
import { confirm } from '@/lib/confirm';
import { toISODate } from '@/lib/dates';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

export default function MilestoneScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const milestones = useMilestones();
  const existing = id ? milestones.data?.find((m) => m.id === id) : undefined;
  if (id && !existing) return null;
  return <MilestoneForm key={existing?.id ?? 'new'} existing={existing} />;
}

function MilestoneForm({ existing }: { existing?: Milestone }) {
  const { spacing } = useTheme();
  const save = useSaveMilestone();
  const remove = useDeleteMilestone();
  const toast = useToast((s) => s.show);
  const [title, setTitle] = useState(existing?.title ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [kind, setKind] = useState<MilestoneKind>(existing?.kind ?? 'first');
  const [date, setDate] = useState<string | null>(existing?.occurred_on ?? toISODate());

  const submit = async () => {
    if (!title.trim() || !date) return;
    try {
      await save.mutateAsync({
        id: existing?.id,
        title: title.trim(),
        description: description.trim(),
        kind,
        occurred_on: date,
      });
      router.back();
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: existing ? 'Edit milestone' : 'New milestone' }} />
      <TextField
        label="What happened"
        placeholder="Our first date"
        value={title}
        onChangeText={setTitle}
        maxLength={120}
      />
      <DateField label="When" value={date} onChange={setDate} />
      <View style={{ gap: spacing.sm }}>
        <Text variant="small" strong>
          Kind
        </Text>
        <ChipRow label="Kind" wrap>
          {MILESTONE_KINDS.map((k) => (
            <Chip
              key={k.id}
              label={k.label}
              selected={kind === k.id}
              onPress={() => setKind(k.id)}
            />
          ))}
        </ChipRow>
      </View>
      <TextField
        label="A few words (optional)"
        value={description}
        onChangeText={setDescription}
        multiline
        maxLength={2000}
        style={{ minHeight: 90, textAlignVertical: 'top' }}
      />
      <Button
        label={existing ? 'Save changes' : 'Add to timeline'}
        loading={save.isPending}
        disabled={!title.trim() || !date}
        onPress={submit}
      />
      {existing ? (
        <Button
          variant="ghost"
          label="Delete milestone"
          onPress={async () => {
            if (
              !(await confirm('Delete this milestone?', 'It’s removed for both of you.', 'Delete'))
            )
              return;
            try {
              await remove.mutateAsync(existing.id);
              router.back();
            } catch (e) {
              toast(friendlyError(e), 'error');
            }
          }}
        />
      ) : null}
    </Screen>
  );
}
