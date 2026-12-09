import { createElement, useId } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';

import type { DateFieldProps } from './DateField.types';

export type { DateFieldProps };

/** The browser's own date and time inputs: accessible and familiar on every phone. */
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
  const { colors, radii, spacing, fonts, a11y, scheme } = useTheme();
  const id = useId();

  return (
    <View style={{ gap: spacing.xs }}>
      {createElement(
        'label',
        { htmlFor: id, style: { fontFamily: fonts.bodyStrong, fontSize: 14, color: colors.text } },
        label,
      )}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        {createElement('input', {
          id,
          type: mode,
          value: value ?? '',
          min: mode === 'date' ? min : undefined,
          max: mode === 'date' ? max : undefined,
          required: !optional,
          'aria-invalid': !!error,
          onChange: (e: { target: { value: string } }) => {
            const v = e.target.value;
            if (v) onChange(v);
            else if (optional) onChange(null);
          },
          style: {
            minHeight: a11y.minTouchSize,
            padding: `0 ${spacing.md}px`,
            borderRadius: radii.md,
            border: `${error ? 2 : 1}px solid ${error ? colors.danger : colors.border}`,
            background: colors.surface,
            color: colors.text,
            fontFamily: fonts.body,
            fontSize: 16,
            colorScheme: scheme,
          },
        })}
        {optional && value ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Clear ${label}`}
            onPress={() => onChange(null)}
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
