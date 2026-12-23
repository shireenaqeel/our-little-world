import { View, type ViewProps } from 'react-native';

import type { TintName } from '@/theme/paint';
import { useTheme } from '@/theme/ThemeProvider';

export type CardProps = ViewProps & {
  /** Show a strip of washi tape across the top edge (themes that support it). */
  taped?: boolean;
  /** `pink`, `lavender` and `blue` are soft tints of the theme's accents. */
  tone?: 'surface' | 'alt' | TintName;
};

export function Card({ taped, tone = 'surface', style, children, ...rest }: CardProps) {
  const { colors, paint, radii, spacing, decor, scheme } = useTheme();
  const tinted = tone !== 'surface' && tone !== 'alt';
  // Plain cards float on a soft shadow. Where a theme has no shadows, and in
  // the dark where shadows don't show, they get a hairline instead.
  const raised = tone === 'surface' && decor.cardShadow && scheme === 'light';
  const outlined = !tinted && !raised;

  return (
    <View
      style={[
        {
          backgroundColor: tinted
            ? paint.tints[tone]
            : tone === 'alt'
              ? colors.surfaceAlt
              : colors.surface,
          borderRadius: radii.card,
          borderWidth: outlined ? 1 : decor.cardBorderWidth,
          borderColor: colors.border,
          padding: spacing.lg,
          boxShadow: raised ? `0 1px 2px ${colors.shadow}, 0 8px 24px ${colors.shadow}` : undefined,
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
