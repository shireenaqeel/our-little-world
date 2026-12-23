import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import type { TypeVariant } from '@/theme/tokens';

type Tone = 'default' | 'muted' | 'primary' | 'danger' | 'onPrimary' | 'success';

export type TextProps = RNTextProps & {
  variant?: TypeVariant;
  tone?: Tone;
  strong?: boolean;
  center?: boolean;
};

export function Text({
  variant = 'body',
  tone = 'default',
  strong,
  center,
  style,
  ...rest
}: TextProps) {
  const theme = useTheme();
  const { colors, fonts, type } = theme;

  const color = {
    default: colors.text,
    muted: colors.textMuted,
    primary: colors.primary,
    danger: colors.danger,
    onPrimary: colors.onPrimary,
    success: colors.success,
  }[tone];

  const fontFamily =
    variant === 'display' || variant === 'title' || variant === 'heading'
      ? fonts.display
      : variant === 'hand'
        ? fonts.hand
        : strong
          ? fonts.bodyStrong
          : fonts.body;

  return (
    <RNText
      maxFontSizeMultiplier={1.6}
      accessibilityRole={variant === 'display' || variant === 'title' ? 'header' : undefined}
      style={[
        type[variant],
        { color, fontFamily, textAlign: center ? 'center' : undefined },
        style,
      ]}
      {...rest}
    />
  );
}
