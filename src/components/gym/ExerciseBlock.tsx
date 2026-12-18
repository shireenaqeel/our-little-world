import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { useToast } from '@/components/feedback/Toast';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { IconButton } from '@/components/ui/IconButton';
import { Text } from '@/components/ui/Text';
import {
  repRangeOf,
  useLastTime,
  type Exercise,
  type GymSet,
  type SetValues,
} from '@/features/gym/api';
import {
  beatsBest,
  describeSet,
  formatWeight,
  fromKg,
  parseNumber,
  suggestNext,
  toKg,
  trimNumber,
  type HistorySet,
  type RepRange,
  type Suggestion,
  type WeightUnit,
} from '@/features/gym/progress';
import { confirm } from '@/lib/confirm';
import { friendlyError } from '@/lib/errors';
import { formatDate } from '@/lib/dates';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  exercise: Exercise;
  sets: GymSet[];
  personId: string;
  workoutId: string;
  unit: WeightUnit;
  /** This person's best weight on this exercise before now, for celebrating a new one. */
  bestKg?: number | null;
  onAdd: (values: SetValues) => Promise<unknown>;
  onUpdate: (id: string, values: Partial<SetValues>) => void;
  onRemove: (ids: string[]) => void;
  /** Called when a set's reps (or time) are filled in, to start the rest timer. */
  onSetDone?: () => void;
};

type Field = { key: keyof SetValues; label: string; suffix: string };

function fieldsFor(kind: string, unit: WeightUnit): [Field, Field] {
  if (kind === 'cardio') {
    return [
      { key: 'duration_seconds', label: 'Minutes', suffix: 'min' },
      { key: 'distance_m', label: 'Distance', suffix: 'km' },
    ];
  }
  return [
    { key: 'weight_kg', label: kind === 'bodyweight' ? 'Added weight' : 'Weight', suffix: unit },
    { key: 'reps', label: 'Reps', suffix: '' },
  ];
}

/** Stored value → what goes in the box, in the person's units. */
function toText(key: keyof SetValues, v: number | null | undefined, unit: WeightUnit): string {
  if (v == null) return '';
  if (key === 'weight_kg') return trimNumber(fromKg(v, unit));
  if (key === 'duration_seconds') return trimNumber(Math.round(v / 6) / 10);
  if (key === 'distance_m') return trimNumber(Math.round(v / 100) / 10);
  return String(v);
}

/** What was typed → the stored value, or undefined if it isn't valid. */
function fromText(key: keyof SetValues, text: string, unit: WeightUnit): number | null | undefined {
  const n = parseNumber(text);
  if (text.trim() === '') return null;
  if (n == null) return undefined;
  if (key === 'weight_kg') return n <= (unit === 'lb' ? 2204 : 1000) ? toKg(n, unit) : undefined;
  if (key === 'reps') return Number.isInteger(n) && n <= 1000 ? n : undefined;
  if (key === 'duration_seconds') return n <= 1440 ? Math.round(n * 60) : undefined;
  if (key === 'distance_m') return n <= 1000 ? Math.round(n * 1000) : undefined;
  return undefined;
}

export function ExerciseBlock({
  exercise,
  sets,
  personId,
  workoutId,
  unit,
  bestKg,
  onAdd,
  onUpdate: update,
  onRemove,
  onSetDone,
}: Props) {
  const { spacing, colors } = useTheme();
  const toast = useToast((s) => s.show);
  const last = useLastTime(exercise.id, personId, workoutId).data ?? [];
  const fields = fieldsFor(exercise.kind, unit);
  const range = repRangeOf(exercise);
  const suggestion = suggestNext(last, range, exercise.kind, unit);
  const [adding, setAdding] = useState(false);
  const [celebrated, setCelebrated] = useState<number | null>(null);

  const onUpdate = (id: string, values: Partial<SetValues>) => {
    update(id, values);
    if (values.reps != null || values.duration_seconds != null) onSetDone?.();
    const w = values.weight_kg;
    const prior = Math.max(bestKg ?? -Infinity, celebrated ?? -Infinity);
    if (w != null && beatsBest(w, Number.isFinite(prior) ? prior : null)) {
      setCelebrated(w);
      toast(`New best on ${exercise.name}: ${formatWeight(w, unit)} 🏆`, 'success');
    }
  };

  const add = async (values?: SetValues) => {
    setAdding(true);
    try {
      const prev = sets[sets.length - 1];
      await onAdd(
        values ?? {
          weight_kg: prev?.weight_kg ?? null,
          reps: prev?.reps ?? null,
          duration_seconds: prev?.duration_seconds ?? null,
          distance_m: prev?.distance_m ?? null,
        },
      );
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setAdding(false);
    }
  };

  const copyLastTime = async () => {
    // Fill the empty sets first, then add any extra ones from last time.
    const empty = sets.filter(
      (s) =>
        s.weight_kg == null && s.reps == null && s.duration_seconds == null && s.distance_m == null,
    );
    for (const [i, l] of last.entries()) {
      const values = {
        weight_kg: l.weight_kg,
        reps: l.reps,
        duration_seconds: l.duration_seconds,
        distance_m: l.distance_m,
      };
      if (empty[i]) onUpdate(empty[i]!.id, values);
      else await add(values);
    }
  };

  // Fill the empty sets with the target, then add sets up to the suggested count.
  const applySuggestion = async (next: Suggestion) => {
    const values = {
      weight_kg: next.weightKg,
      reps: next.reps,
      duration_seconds: null,
      distance_m: null,
    };
    for (const set of sets) {
      if (set.weight_kg == null && set.reps == null) update(set.id, values);
    }
    for (let n = sets.length; n < next.sets; n++) await add(values);
  };

  return (
    <Card style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <Pressable
          style={{ flex: 1 }}
          accessibilityRole="link"
          accessibilityLabel={`${exercise.name}, see progress`}
          onPress={() =>
            router.push({ pathname: '/gym/exercise/[id]', params: { id: exercise.id } })
          }
        >
          <Text variant="heading">{exercise.name}</Text>
          {exercise.setting_note ? (
            <Text variant="small" tone="muted">
              {exercise.setting_note}
            </Text>
          ) : null}
        </Pressable>
        <IconButton
          icon="close-outline"
          label={`Remove ${exercise.name} from this workout`}
          onPress={async () => {
            if (
              await confirm(
                `Remove ${exercise.name}?`,
                'Its sets in this workout are deleted.',
                'Remove',
              )
            ) {
              onRemove(sets.map((s) => s.id));
            }
          }}
        />
      </View>

      {last.length ? <LastTime sets={last} unit={unit} onCopy={copyLastTime} /> : null}
      {suggestion && range ? (
        <Coach
          suggestion={suggestion}
          range={range}
          unit={unit}
          onUse={() => applySuggestion(suggestion)}
        />
      ) : null}

      <View style={{ flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.xs }}>
        <Text variant="caption" tone="muted" style={{ width: 28 }}>
          Set
        </Text>
        {fields.map((f) => (
          <Text key={f.key} variant="caption" tone="muted" style={{ flex: 1 }}>
            {f.suffix ? `${f.label} (${f.suffix})` : f.label}
          </Text>
        ))}
        <View style={{ width: 44 }} />
      </View>
      {sets.map((s, i) => (
        <SetRow
          key={s.id}
          index={i}
          set={s}
          fields={fields}
          unit={unit}
          hint={last[i]}
          onSave={(values) => onUpdate(s.id, values)}
          onRemove={() => onRemove([s.id])}
          borderColor={colors.border}
        />
      ))}
      <Button variant="secondary" label="Add set" loading={adding} onPress={() => add()} />
    </Card>
  );
}

function coachText(next: Suggestion, range: RepRange, unit: WeightUnit) {
  const w = next.weightKg != null ? formatWeight(next.weightKg, unit) : null;
  switch (next.type) {
    case 'add_weight':
      return {
        title: `Go up to ${w} × ${next.reps}`,
        why: `You hit ${next.lastReps}+ reps on every set last time. Time for more weight 💪`,
      };
    case 'hold':
      return {
        title: `Stay at ${w}, aim for ${next.reps} reps`,
        why: `A set dropped below ${range.min} last time. Own this weight first.`,
      };
    default:
      return w
        ? {
            title: `${w} × ${next.reps}`,
            why: `Same weight, one more rep. Reach ${range.max} on every set, then go up.`,
          }
        : { title: `Aim for ${next.reps} reps`, why: 'One more than your best set last time.' };
  }
}

function Coach({
  suggestion,
  range,
  unit,
  onUse,
}: {
  suggestion: Suggestion;
  range: RepRange;
  unit: WeightUnit;
  onUse: () => void;
}) {
  const { spacing, colors, radii } = useTheme();
  const { title, why } = coachText(suggestion, range, unit);
  return (
    <View
      accessibilityLabel={`Coach suggests: ${title}. ${why}`}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        padding: spacing.sm,
        borderRadius: radii.md,
        borderWidth: 1,
        borderColor: colors.primary,
      }}
    >
      <View style={{ flex: 1 }}>
        <Text variant="caption" tone="muted">
          Today’s target · {suggestion.sets} {suggestion.sets === 1 ? 'set' : 'sets'}
        </Text>
        <Text strong>{title}</Text>
        <Text variant="caption" tone="muted">
          {why}
        </Text>
      </View>
      <Button variant="ghost" label="Use" onPress={onUse} />
    </View>
  );
}

function LastTime({
  sets,
  unit,
  onCopy,
}: {
  sets: HistorySet[];
  unit: WeightUnit;
  onCopy: () => void;
}) {
  const { spacing, colors, radii } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        padding: spacing.sm,
        borderRadius: radii.md,
        backgroundColor: colors.surfaceAlt,
      }}
    >
      <View style={{ flex: 1 }}>
        <Text variant="caption" tone="muted">
          Last time, {formatDate(sets[0]!.performed_on, 'short')}
        </Text>
        <Text variant="small">{sets.map((s) => describeSet(s, unit)).join(', ')}</Text>
      </View>
      <Button variant="ghost" label="Copy" onPress={onCopy} />
    </View>
  );
}

function SetRow({
  index,
  set,
  fields,
  unit,
  hint,
  onSave,
  onRemove,
  borderColor,
}: {
  index: number;
  set: GymSet;
  fields: [Field, Field];
  unit: WeightUnit;
  hint?: HistorySet;
  onSave: (values: Partial<SetValues>) => void;
  onRemove: () => void;
  borderColor: string;
}) {
  const { spacing } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
      <Text strong style={{ width: 28, textAlign: 'center' }}>
        {index + 1}
      </Text>
      {fields.map((f) => (
        <NumberBox
          key={`${f.key}-${unit}-${set[f.key] ?? ''}`}
          label={`Set ${index + 1} ${f.label.toLowerCase()}`}
          initial={toText(f.key, set[f.key], unit)}
          placeholder={hint ? toText(f.key, hint[f.key], unit) : ''}
          onCommit={(text) => {
            const v = fromText(f.key, text, unit);
            if (v === undefined) return false;
            if (v !== set[f.key]) onSave({ [f.key]: v });
            return true;
          }}
          borderColor={borderColor}
        />
      ))}
      <IconButton icon="trash-outline" label={`Delete set ${index + 1}`} onPress={onRemove} />
    </View>
  );
}

function NumberBox({
  label,
  initial,
  placeholder,
  onCommit,
  borderColor,
}: {
  label: string;
  initial: string;
  placeholder: string;
  /** Returns false when the text isn't a valid value. */
  onCommit: (text: string) => boolean;
  borderColor: string;
}) {
  const { colors, type, fonts, radii, spacing, a11y } = useTheme();
  const [text, setText] = useState(initial);
  const [invalid, setInvalid] = useState(false);
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      accessibilityLabel={label}
      accessibilityHint={invalid ? 'That number isn’t valid' : undefined}
      value={text}
      onChangeText={(t) => {
        setText(t);
        setInvalid(false);
      }}
      onFocus={() => setFocused(true)}
      onBlur={() => {
        setFocused(false);
        setInvalid(!onCommit(text));
      }}
      onSubmitEditing={() => setInvalid(!onCommit(text))}
      placeholder={placeholder}
      placeholderTextColor={colors.textMuted}
      keyboardType="decimal-pad"
      inputMode="decimal"
      returnKeyType="done"
      selectTextOnFocus
      maxLength={7}
      maxFontSizeMultiplier={1.6}
      style={[
        type.body,
        {
          flex: 1,
          minWidth: 0,
          minHeight: a11y.minTouchSize,
          paddingHorizontal: spacing.sm,
          borderRadius: radii.md,
          borderWidth: focused || invalid ? 2 : 1,
          borderColor: invalid ? colors.danger : focused ? colors.focus : borderColor,
          backgroundColor: colors.surface,
          color: colors.text,
          fontFamily: fonts.body,
          textAlign: 'center',
        },
      ]}
    />
  );
}
