import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import {
  KINDS,
  MUSCLES,
  type ExerciseInput,
  type ExerciseKind,
  type MuscleGroup,
} from '@/features/gym/api';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  initial?: Partial<ExerciseInput>;
  submitLabel: string;
  saving: boolean;
  onSubmit: (input: ExerciseInput) => void;
};

export function ExerciseForm({ initial, submitLabel, saving, onSubmit }: Props) {
  const { spacing } = useTheme();
  const [name, setName] = useState(initial?.name ?? '');
  const [kind, setKind] = useState<ExerciseKind>((initial?.kind as ExerciseKind) ?? 'machine');
  const [muscle, setMuscle] = useState<MuscleGroup>(
    (initial?.muscle_group as MuscleGroup) ?? 'other',
  );
  const [note, setNote] = useState(initial?.setting_note ?? '');
  const [touched, setTouched] = useState(false);
  const nameError = touched && !name.trim() ? 'Give it a name' : undefined;

  return (
    <Card style={{ gap: spacing.md }}>
      <TextField
        label="Name"
        placeholder="Leg press, lat pulldown, treadmill…"
        value={name}
        maxLength={60}
        onChangeText={setName}
        error={nameError}
        autoCapitalize="sentences"
      />
      <View style={{ gap: spacing.xs }}>
        <Text variant="small" strong>
          Type
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
          {KINDS.map((k) => (
            <Chip
              key={k.value}
              label={k.label}
              selected={kind === k.value}
              onPress={() => {
                setKind(k.value);
                if (k.value === 'cardio') setMuscle('cardio');
              }}
            />
          ))}
        </View>
      </View>
      <View style={{ gap: spacing.xs }}>
        <Text variant="small" strong>
          Works
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
          {MUSCLES.map((m) => (
            <Chip
              key={m.value}
              label={m.label}
              selected={muscle === m.value}
              onPress={() => setMuscle(m.value)}
            />
          ))}
        </View>
      </View>
      <TextField
        label="Machine settings (optional)"
        placeholder="Seat 4, back pad 2"
        value={note}
        maxLength={200}
        onChangeText={setNote}
      />
      <Button
        label={submitLabel}
        loading={saving}
        onPress={() => {
          setTouched(true);
          if (!name.trim()) return;
          onSubmit({ name, kind, muscle_group: muscle, setting_note: note });
        }}
      />
    </Card>
  );
}
