import { View, type ViewProps } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

export type CardProps = ViewProps & {
  /** Show a strip of washi tape across the top edge (themes that support it). */
  taped?: boolean;
  tone?: 'surface' | 'alt';
};

export function Card({ taped, tone = 'surface', style, children, ...rest }: CardProps) {
  const { colors, radii, spacing, decor } = useTheme();

  return (
    <View
      style={[
        {
          backgroundColor: tone === 'alt' ? colors.surfaceAlt : colors.surface,
          borderRadius: radii.lg,
          borderWidth: decor.cardBorderWidth,
          borderColor: colors.border,
          padding: spacing.lg,
          boxShadow: decor.cardShadow ? `0 2px 10px ${colors.shadow}` : undefined,
        },
        style,
      ]}
      {...rest}
    >
      {taped && decor.tape ? (
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            position: 'absolute',
            top: -10,
            alignSelf: 'center',
            width: 88,
            height: 22,
            borderRadius: 3,
            backgroundColor: colors.accentPink,
            opacity: 0.75,
            transform: [{ rotate: '-3deg' }],
          }}
        />
      ) : null}
      {children}
    </View>
  );
}
