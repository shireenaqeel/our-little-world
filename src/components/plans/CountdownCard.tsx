import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { countdownIcon, type Countdown } from '@/features/plans/api';
import { countdownLabel, daysUntil, nextCountdownDate } from '@/features/plans/time';
import { formatDate } from '@/lib/dates';
import { useTheme } from '@/theme/ThemeProvider';

export function countdownInfo(c: Countdown) {
  const date = nextCountdownDate(c.target_on, c.repeats_yearly);
  const days = daysUntil(date);
  return { date, days, label: countdownLabel(days) };
}

export function CountdownCard({ countdown, compact }: { countdown: Countdown; compact?: boolean }) {
  const { colors, spacing, radii } = useTheme();
  const { date, days, label } = countdownInfo(countdown);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${countdown.title}: ${label}, ${formatDate(date)}${
        countdown.is_pinned ? ', pinned to Home' : ''
      }`}
      onPress={() => router.push({ pathname: '/plan/countdown', params: { id: countdown.id } })}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        padding: compact ? spacing.md : spacing.lg,
        borderRadius: radii.lg,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View
        style={{
          minWidth: 64,
          paddingHorizontal: spacing.sm,
          height: 64,
          borderRadius: radii.md,
          backgroundColor: days <= 0 ? colors.primary : colors.surfaceAlt,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {days > 0 ? (
          <>
            <Text variant="heading" strong>
              {days}
            </Text>
            <Text variant="caption" tone="muted">
              {days === 1 ? 'day' : 'days'}
            </Text>
          </>
        ) : (
          <Ionicons
            name={countdownIcon(countdown.kind) as React.ComponentProps<typeof Ionicons>['name']}
            size={26}
            color={colors.onPrimary}
          />
        )}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text strong numberOfLines={2}>
          {countdown.title}
        </Text>
        <Text variant="small" tone="muted">
          {label} · {formatDate(date)}
        </Text>
      </View>
      {countdown.is_pinned ? <Ionicons name="pin" size={16} color={colors.primary} /> : null}
    </Pressable>
  );
}
