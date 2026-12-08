import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { DateField } from '@/components/form/DateField';
import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Chip, ChipRow } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useStartRound } from '@/features/letters/api';
import { addDays, toISODate } from '@/lib/dates';
import { friendlyError } from '@/lib/errors';
import { zonedToUtc } from '@/lib/zoned';
import { useTheme } from '@/theme/ThemeProvider';

const PROMPTS = [
  'Three things I’m grateful for this week',
  'Something you did that I didn’t say thank you for',
  'What I love about our life right now',
  'A moment this month I want to remember',
];

export default function NewRoundScreen() {
  const { spacing } = useTheme();
  const start = useStartRound();
  const toast = useToast((s) => s.show);
  const [title, setTitle] = useState(PROMPTS[0]!);
  const [scheduled, setScheduled] = useState(false);
  const [date, setDate] = useState<string | null>(addDays(toISODate(), 7));

  return (
    <Screen edges={['bottom']}>
      <View style={{ gap: spacing.sm }}>
        <Text variant="small" strong>
          Pick a prompt or write your own
        </Text>
        <ChipRow label="Prompts" wrap>
          {PROMPTS.map((p) => (
            <Chip key={p} label={p} selected={title === p} onPress={() => setTitle(p)} />
          ))}
        </ChipRow>
      </View>
      <TextField label="Prompt" value={title} onChangeText={setTitle} maxLength={120} />
      <View style={{ gap: spacing.sm }}>
        <Text variant="small" strong>
          Reveal
        </Text>
        <ChipRow label="Reveal">
          <Chip
            label="When we’ve both written"
            selected={!scheduled}
            onPress={() => setScheduled(false)}
          />
          <Chip label="On a date" selected={scheduled} onPress={() => setScheduled(true)} />
        </ChipRow>
      </View>
      {scheduled ? (
        <DateField
          label="Reveal on"
          value={date}
          onChange={setDate}
          min={addDays(toISODate(), 1)}
        />
      ) : null}
      <Button
        label="Start"
        disabled={!title.trim() || (scheduled && !date)}
        loading={start.isPending}
        onPress={async () => {
          try {
            const revealAt =
              scheduled && date
                ? zonedToUtc(date, '09:00', Intl.DateTimeFormat().resolvedOptions().timeZone)
                : null;
            const id = await start.mutateAsync({
              title: title.trim(),
              reveal_at: revealAt ? revealAt.toISOString() : null,
            });
            router.replace(`/letters/gratitude/${id}`);
          } catch (e) {
            toast(friendlyError(e), 'error');
          }
        }}
      />
    </Screen>
  );
}
