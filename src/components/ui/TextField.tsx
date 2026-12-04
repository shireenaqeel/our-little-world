import { useId, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, TextInput, View, type TextInputProps } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { Text } from './Text';

export type TextFieldProps = TextInputProps & {
  label: string;
  error?: string;
  hint?: string;
};

export function TextField({
  label,
  error,
  hint,
  style,
  onFocus,
  onBlur,
  secureTextEntry,
  ...rest
}: TextFieldProps) {
  const { colors, fonts, radii, spacing, type, a11y } = useTheme();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const isSecret = secureTextEntry === true;
  const id = useId();

  return (
    <View style={{ gap: spacing.xs }}>
      <Text variant="small" strong nativeID={`${id}-label`}>
        {label}
      </Text>
      <View style={{ justifyContent: 'center' }}>
        <TextInput
          accessibilityLabel={label}
          secureTextEntry={isSecret && !revealed}
          accessibilityLabelledBy={`${id}-label`}
          accessibilityHint={error ?? hint}
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.primary}
          maxFontSizeMultiplier={1.6}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            type.body,
            {
              minHeight: a11y.minTouchSize,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.sm,
              borderRadius: radii.md,
              borderWidth: focused || error ? 2 : 1,
              borderColor: error ? colors.danger : focused ? colors.focus : colors.border,
              backgroundColor: colors.surface,
              color: colors.text,
              fontFamily: fonts.body,
            },
            isSecret ? { paddingRight: a11y.minTouchSize + spacing.xs } : null,
            style,
          ]}
          {...rest}
        />
        {isSecret ? (
          <Pressable
            onPress={() => setRevealed((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Hide password' : 'Show password'}
            hitSlop={4}
            style={{
              position: 'absolute',
              right: 0,
              width: a11y.minTouchSize,
              height: a11y.minTouchSize,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons
              name={revealed ? 'eye-off-outline' : 'eye-outline'}
              size={22}
              color={colors.textMuted}
            />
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
