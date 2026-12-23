import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, ScrollView, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { Text } from './Text';

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress: () => void;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  /** radio for one-of-many groups, checkbox for toggles. */
  role?: 'radio' | 'checkbox' | 'button';
  accessibilityLabel?: string;
};

export function Chip({
  label,
  selected,
  onPress,
  icon,
  role = 'radio',
  accessibilityLabel,
}: ChipProps) {
  const { colors, radii, spacing, a11y } = useTheme();
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={role === 'button' ? undefined : { checked: !!selected }}
      onPress={onPress}
      hitSlop={{ top: 4, bottom: 4 }}
      style={({ pressed }) => ({
        minHeight: a11y.minTouchSize - 8,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        paddingHorizontal: spacing.md,
        borderRadius: radii.pill,
        borderWidth: 1.5,
        borderColor: selected ? colors.primary : colors.border,
        backgroundColor: selected ? colors.primary : colors.surface,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      {icon ? (
        <Ionicons name={icon} size={16} color={selected ? colors.onPrimary : colors.primary} />
      ) : null}
      <Text variant="small" strong style={{ color: selected ? colors.onPrimary : colors.text }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** A labelled, horizontally scrolling row of chips. */
export function ChipRow({
  label,
  children,
  wrap,
}: {
  label?: string;
  children: React.ReactNode;
  wrap?: boolean;
}) {
  const { spacing } = useTheme();
  const role = { accessibilityRole: 'radiogroup' as const, accessibilityLabel: label };
  if (wrap) {
    return (
      <View {...role} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {children}
      </View>
    );
  }
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      {...role}
      contentContainerStyle={{ gap: spacing.sm, paddingVertical: spacing.xxs }}
    >
      {children}
    </ScrollView>
  );
}
