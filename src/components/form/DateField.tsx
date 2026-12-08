import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Platform, Pressable, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { formatDate, parseISODate, toISODate } from '@/lib/dates';
import { useTheme } from '@/theme/ThemeProvider';

import { dateToTime, timeToDate, type DateFieldProps } from './DateField.types';

export type { DateFieldProps };

export function DateField({
  label,
  value,
  onChange,
  mode = 'date',
  optional,
  min,
  max,
  error,
  hint,
}: DateFieldProps) {
  const { colors, radii, spacing, a11y, scheme } = useTheme();
  const current =
    mode === 'date' ? (parseISODate(value) ?? parseISODate(max) ?? new Date()) : timeToDate(value);
  const shown = value ? (mode === 'date' ? formatDate(value) : value) : 'Not set';
  const minimumDate = parseISODate(min) ?? undefined;
  const maximumDate = parseISODate(max) ?? undefined;

  const commit = (d: Date | undefined) => {
    if (!d) return;
    onChange(mode === 'date' ? toISODate(d) : dateToTime(d));
  };

  const openAndroid = () =>
    DateTimePickerAndroid.open({
      value: current,
      mode,
      is24Hour: true,
      minimumDate,
      maximumDate,
      onChange: (event, d) => {
        if (event.type === 'set') commit(d);
      },
    });

  return (
    <View style={{ gap: spacing.xs }}>
      <Text variant="small" strong>
        {label}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        {Platform.OS === 'ios' && (value || !optional) ? (
          <DateTimePicker
            accessibilityLabel={label}
            value={current}
            mode={mode}
            display="compact"
            themeVariant={scheme}
            accentColor={colors.primary}
            minimumDate={minimumDate}
            maximumDate={maximumDate}
            onChange={(_, d) => commit(d)}
          />
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${label}: ${shown}. Change`}
            onPress={
              Platform.OS === 'android'
                ? openAndroid
                : () => onChange(mode === 'date' ? toISODate(current) : dateToTime(current))
            }
            style={({ pressed }) => ({
              minHeight: a11y.minTouchSize,
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.sm,
              paddingHorizontal: spacing.md,
              borderRadius: radii.md,
              borderWidth: error ? 2 : 1,
              borderColor: error ? colors.danger : colors.border,
              backgroundColor: colors.surface,
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <Ionicons
              name={mode === 'date' ? 'calendar-outline' : 'time-outline'}
              size={18}
              color={colors.primary}
            />
            <Text>{shown}</Text>
          </Pressable>
        )}
        {optional && value ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Clear ${label}`}
            onPress={() => onChange(null)}
            hitSlop={8}
            style={{ minHeight: a11y.minTouchSize, justifyContent: 'center' }}
          >
            <Text variant="small" tone="primary" strong>
              Clear
            </Text>
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text variant="small" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="small" tone="muted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
