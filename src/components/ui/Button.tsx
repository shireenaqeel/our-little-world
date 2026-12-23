import { ActivityIndicator, Pressable, View, type PressableProps } from 'react-native';

import { mix } from '@/theme/paint';
import { useTheme } from '@/theme/ThemeProvider';

import { Text } from './Text';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

export type ButtonProps = Omit<PressableProps, 'children'> & {
  label: string;
  variant?: Variant;
  loading?: boolean;
  icon?: React.ReactNode;
};

export function Button({
  label,
  variant = 'primary',
  loading,
  disabled,
  icon,
  style,
  ...rest
}: ButtonProps) {
  const { colors, paint, radii, spacing, a11y } = useTheme();
  const isDisabled = disabled || loading;

  // Buttons are keys: a solid edge underneath that they sink onto when pressed.
  const palette = {
    primary: {
      bg: colors.primary,
      fg: colors.onPrimary,
      border: colors.primary,
      edge: paint.keyEdge,
    },
    secondary: {
      bg: colors.surface,
      fg: colors.text,
      border: paint.softEdge,
      edge: paint.softEdge,
    },
    ghost: { bg: 'transparent', fg: colors.primary, border: 'transparent', edge: null },
    danger: {
      bg: colors.danger,
      fg: colors.onDanger,
      border: colors.danger,
      edge: mix(colors.danger, '#000000', 0.55),
    },
  }[variant];
  const KEY = 3;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      disabled={isDisabled}
      style={(state) => [
        {
          minHeight: a11y.minTouchSize,
          paddingHorizontal: spacing.xl,
          borderRadius: radii.key,
          borderWidth: variant === 'secondary' ? 1.5 : 0,
          borderColor: palette.border,
          backgroundColor: palette.bg,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: palette.edge ? KEY : 0,
          opacity: isDisabled ? 0.55 : !palette.edge && state.pressed ? 0.7 : 1,
          ...(palette.edge
            ? {
                boxShadow: `0 ${state.pressed && !isDisabled ? 1 : KEY}px 0 ${palette.edge}`,
                transform: [{ translateY: state.pressed && !isDisabled ? KEY - 1 : 0 }],
              }
            : null),
        },
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          {icon}
          <Text strong style={{ color: palette.fg }}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}
