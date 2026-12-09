import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { DateField } from '@/components/form/DateField';
import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Chip, ChipRow } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { ToggleRow } from '@/components/ui/ToggleRow';
import {
  COUNTDOWN_KINDS,
  useCountdowns,
  useDeleteCountdown,
  useSaveCountdown,
  type Countdown,
  type CountdownKind,
} from '@/features/plans/api';
import { confirm } from '@/lib/confirm';
import { addDays, toISODate } from '@/lib/dates';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

export default function CountdownScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const countdowns = useCountdowns();
  if (id && countdowns.isPending) return <ActivityIndicator style={{ marginTop: 48 }} />;
  const existing = id ? countdowns.data?.find((c) => c.id === id) : undefined;
  return <CountdownForm key={existing?.id ?? 'new'} existing={existing} />;
}

function CountdownForm({ existing }: { existing?: Countdown }) {
  const { spacing } = useTheme();
  const save = useSaveCountdown();
  const remove = useDeleteCountdown();
  const toast = useToast((s) => s.show);
  const [title, setTitle] = useState(existing?.title ?? COUNTDOWN_KINDS[0]!.label);
  const [kind, setKind] = useState<CountdownKind>(existing?.kind ?? 'next_meet');
  const [date, setDate] = useState<string | null>(existing?.target_on ?? addDays(toISODate(), 7));
  const [yearly, setYearly] = useState(existing?.repeats_yearly ?? false);
  const [pinned, setPinned] = useState(existing?.is_pinned ?? true);

  const pickKind = (k: CountdownKind) => {
    setKind(k);
    if (!existing) setYearly(k === 'birthday' || k === 'anniversary');
    // Follow the kind until the name has been changed by hand.
    if (!title.trim() || COUNTDOWN_KINDS.some((c) => c.label === title)) {
      const label = COUNTDOWN_KINDS.find((c) => c.id === k)?.label;
      setTitle(k !== 'custom' && label ? label : '');
    }
  };

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: existing ? 'Edit countdown' : 'New countdown' }} />
      <View style={{ gap: spacing.sm }}>
        <Text variant="small" strong>
          Counting down to
        </Text>
        <ChipRow label="Counting down to" wrap>
          {COUNTDOWN_KINDS.map((k) => (
            <Chip
              key={k.id}
              label={k.label}
              selected={kind === k.id}
              onPress={() => pickKind(k.id)}
            />
          ))}
        </ChipRow>
      </View>
      <TextField label="Name" value={title} onChangeText={setTitle} maxLength={80} />
      <DateField label="Date" value={date} onChange={setDate} />
      <ToggleRow
        label="Every year"
        detail="For birthdays and anniversaries"
        value={yearly}
        onChange={setYearly}
      />
      <ToggleRow label="Show on Home" value={pinned} onChange={setPinned} />
      <Button
        label={existing ? 'Save' : 'Start counting'}
        disabled={!title.trim() || !date}
        loading={save.isPending}
        onPress={async () => {
          try {
            await save.mutateAsync({
              id: existing?.id,
              title: title.trim(),
              kind,
              target_on: date!,
              repeats_yearly: yearly,
              is_pinned: pinned,
            });
            router.back();
          } catch (e) {
            toast(friendlyError(e), 'error');
          }
        }}
      />
      {existing ? (
        <Button
          variant="ghost"
          label="Delete countdown"
          onPress={async () => {
            if (
              !(await confirm('Delete this countdown?', 'It’s removed for both of you.', 'Delete'))
            )
              return;
            await remove.mutateAsync(existing.id);
            router.back();
          }}
        />
      ) : null}
    </Screen>
  );
}
