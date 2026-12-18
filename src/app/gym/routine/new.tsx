import { router } from 'expo-router';
import { useState } from 'react';

import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip, ChipRow } from '@/components/ui/Chip';
import { TextField } from '@/components/ui/TextField';
import { useCreateRoutine } from '@/features/gym/api';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

const IDEAS = ['Push day', 'Pull day', 'Leg day', 'Upper body', 'Lower body', 'Full body'];

export default function NewRoutineScreen() {
  const { spacing } = useTheme();
  const toast = useToast((s) => s.show);
  const create = useCreateRoutine();
  const [name, setName] = useState('');
  const [touched, setTouched] = useState(false);

  const save = async () => {
    setTouched(true);
    if (!name.trim()) return;
    try {
      const r = await create.mutateAsync({ name });
      router.replace({ pathname: '/gym/routine/[id]', params: { id: r.id } });
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  return (
    <Screen edges={['bottom']}>
      <Card style={{ gap: spacing.md }}>
        <TextField
          label="Name"
          placeholder="Push day"
          value={name}
          maxLength={60}
          onChangeText={setName}
          onSubmitEditing={save}
          error={touched && !name.trim() ? 'Give it a name' : undefined}
        />
        <ChipRow label="Ideas" wrap>
          {IDEAS.map((idea) => (
            <Chip
              key={idea}
              role="button"
              label={idea}
              selected={name === idea}
              onPress={() => setName(idea)}
            />
          ))}
        </ChipRow>
        <Button label="Create routine" loading={create.isPending} onPress={save} />
      </Card>
    </Screen>
  );
}
