import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';
import type { ThemeDefinition } from '@/theme/types';

/** A small swatch card for the catalogue, drawn in the given theme's colours. */
export function ThemeSwatch({ theme }: { theme: ThemeDefinition }) {
  const { scheme, radii, spacing, fonts } = useTheme();
  const c = theme.palettes[scheme];
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        height: 112,
        borderRadius: radii.md,
        backgroundColor: c.background,
        borderWidth: 1,
        borderColor: c.border,
        padding: spacing.sm,
        gap: 6,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          backgroundColor: c.surface,
          borderRadius: radii.sm,
          borderWidth: theme.decor.cardBorderWidth,
          borderColor: c.border,
          padding: 8,
          gap: 4,
        }}
      >
        {theme.decor.tape ? (
          <View
            style={{
              position: 'absolute',
              top: -5,
              alignSelf: 'center',
              width: 36,
              height: 10,
              backgroundColor: c.accentPink,
              opacity: 0.8,
              transform: [{ rotate: '-3deg' }],
            }}
          />
        ) : null}
        <Text style={{ color: c.text, fontFamily: fonts.display, fontSize: 14 }}>{theme.name}</Text>
        <View
          style={{
            height: 6,
            width: '70%',
            borderRadius: 3,
            backgroundColor: c.textMuted,
            opacity: 0.4,
          }}
        />
      </View>
      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
        <View
          style={{
            paddingHorizontal: 10,
            paddingVertical: 4,
            borderRadius: 99,
            backgroundColor: c.primary,
          }}
        >
          <Text style={{ color: c.onPrimary, fontSize: 11, fontFamily: fonts.bodyStrong }}>
            Yes!
          </Text>
        </View>
        {[c.accentPink, c.accentLavender, c.accentBlue].map((a) => (
          <View key={a} style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: a }} />
        ))}
        <Ionicons name="heart" size={16} color={c.primary} style={{ marginLeft: 'auto' }} />
      </View>
    </View>
  );
}
