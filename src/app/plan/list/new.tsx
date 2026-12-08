import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Chip, ChipRow } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { LIST_CATEGORIES, useSaveList } from '@/features/plans/api';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

export default function NewListScreen() {
  const { spacing } = useTheme();
  const save = useSaveList();
  const toast = useToast((s) => s.show);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('custom');

  return (
    <Screen edges={['bottom']}>
      <TextField label="List name" value={title} onChangeText={setTitle} maxLength={80} autoFocus />
      <View style={{ gap: spacing.sm }}>
        <Text variant="small" strong>
          Kind of list
        </Text>
        <ChipRow label="Kind of list" wrap>
          {LIST_CATEGORIES.map((c) => (
            <Chip
              key={c.id}
              label={c.label}
              selected={category === c.id}
              onPress={() => setCategory(c.id)}
            />
          ))}
        </ChipRow>
      </View>
      <Button
        label="Create list"
        disabled={!title.trim()}
        loading={save.isPending}
        onPress={async () => {
          try {
            const id = await save.mutateAsync({ title: title.trim(), category });
            router.replace(`/plan/list/${id}`);
          } catch (e) {
            toast(friendlyError(e), 'error');
          }
        }}
      />
    </Screen>
  );
}
