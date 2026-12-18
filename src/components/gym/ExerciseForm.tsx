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
  const [repMin, setRepMin] = useState(initial?.rep_min?.toString() ?? '');
  const [repMax, setRepMax] = useState(initial?.rep_max?.toString() ?? '');
  const [touched, setTouched] = useState(false);
  const nameError = touched && !name.trim() ? 'Give it a name' : undefined;
  const range = parseRange(repMin, repMax);
  const rangeError = touched && kind !== 'cardio' && range === undefined;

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
      {kind !== 'cardio' ? (
        <View style={{ gap: spacing.xs }}>
          <Text variant="small" strong>
            Rep range (optional)
          </Text>
          <Text variant="caption" tone="muted">
            The coach suggests more weight once you reach the top of this on every set. Leave empty
            for a sensible default.
          </Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <TextField
                label="From"
                placeholder="8"
                value={repMin}
                maxLength={3}
                keyboardType="number-pad"
                inputMode="numeric"
                onChangeText={setRepMin}
              />
            </View>
            <View style={{ flex: 1 }}>
              <TextField
                label="To"
                placeholder="12"
                value={repMax}
                maxLength={3}
                keyboardType="number-pad"
                inputMode="numeric"
                onChangeText={setRepMax}
                error={rangeError ? 'Use two whole numbers, low to high' : undefined}
              />
            </View>
          </View>
        </View>
      ) : null}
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
          if (kind === 'cardio') {
            onSubmit({
              name,
              kind,
              muscle_group: muscle,
              setting_note: note,
              rep_min: null,
              rep_max: null,
            });
            return;
          }
          if (range === undefined) return;
          onSubmit({
            name,
            kind,
            muscle_group: muscle,
            setting_note: note,
            rep_min: range?.min ?? null,
            rep_max: range?.max ?? null,
          });
        }}
      />
    </Card>
  );
}

/** Both empty → null (use the default); a valid low–high pair → the range; else undefined. */
function parseRange(a: string, b: string): { min: number; max: number } | null | undefined {
  if (!a.trim() && !b.trim()) return null;
  const min = Number(a.trim());
  const max = Number(b.trim());
  const ok = (n: number) => Number.isInteger(n) && n >= 1 && n <= 100;
  return ok(min) && ok(max) && min <= max ? { min, max } : undefined;
}
