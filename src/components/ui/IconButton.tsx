import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

type IconButtonProps = {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  tone?: 'default' | 'primary' | 'danger';
  filled?: boolean;
  disabled?: boolean;
  selected?: boolean;
};

export function IconButton({
  icon,
  label,
  onPress,
  tone = 'default',
  filled,
  disabled,
  selected,
}: IconButtonProps) {
  const { colors, radii, a11y } = useTheme();
  const color = filled
    ? colors.onPrimary
    : tone === 'danger'
      ? colors.danger
      : tone === 'primary'
        ? colors.primary
        : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, selected }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({
        width: a11y.minTouchSize,
        height: a11y.minTouchSize,
        borderRadius: radii.pill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: filled ? colors.primary : 'transparent',
        opacity: disabled ? 0.5 : pressed ? 0.7 : 1,
      })}
    >
      <Ionicons name={icon} size={24} color={color} />
    </Pressable>
  );
}
