import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { Text } from './Text';

type ListRowProps = {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  detail?: string;
  tone?: 'default' | 'danger';
  onPress: () => void;
};

export function ListRow({ icon, label, detail, tone = 'default', onPress }: ListRowProps) {
  const { colors, radii, spacing, a11y } = useTheme();
  const color = tone === 'danger' ? colors.danger : colors.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: a11y.minTouchSize,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        paddingVertical: spacing.md,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: radii.md,
          // A faint wash of the row's colour, so the tile shows on any card.
          backgroundColor: `${tone === 'danger' ? colors.danger : colors.primary}1A`,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons
          name={icon}
          size={20}
          color={tone === 'danger' ? colors.danger : colors.primary}
        />
      </View>
      <View style={{ flex: 1 }}>
        <Text strong style={{ color }}>
          {label}
        </Text>
        {detail ? (
          <Text variant="small" tone="muted">
            {detail}
          </Text>
        ) : null}
      </View>
      {tone === 'default' ? (
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      ) : null}
    </Pressable>
  );
}
