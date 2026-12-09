import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, type Href } from 'expo-router';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Screen } from '@/components/layout/Screen';
import { useStackScreenOptions } from '@/components/layout/stack-options';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Text } from '@/components/ui/Text';
import {
  KIND_ICONS,
  useMarkRead,
  useNotifications,
  type AppNotification,
} from '@/features/notifications/api';
import { formatDayTime } from '@/lib/zoned';
import { useTheme } from '@/theme/ThemeProvider';

export default function NotificationsScreen() {
  const options = useStackScreenOptions();
  const { spacing } = useTheme();
  const list = useNotifications();
  const markRead = useMarkRead();
  const unread = (list.data ?? []).filter((n) => !n.read_at).length;

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen
        options={{
          ...options,
          headerShown: true,
          title: 'Notifications',
          headerRight: () => (
            <IconButton
              icon="settings-outline"
              tone="primary"
              label="Notification settings"
              onPress={() => router.push('/settings/notifications')}
            />
          ),
        }}
      />
      {list.isPending ? (
        <ActivityIndicator style={{ marginTop: 32 }} />
      ) : list.isError ? (
        <ErrorState onRetry={() => list.refetch()} />
      ) : list.data.length === 0 ? (
        <EmptyState
          icon="notifications-outline"
          title="Nothing yet"
          message="Letters, invitations, reminders and the like will show up here."
        />
      ) : (
        <View style={{ gap: spacing.sm }}>
          {unread > 0 ? (
            <Button
              variant="ghost"
              label="Mark all as read"
              onPress={() => markRead.mutate('all')}
            />
          ) : null}
          {list.data.map((n) => (
            <Row key={n.id} n={n} onOpen={() => !n.read_at && markRead.mutate([n.id])} />
          ))}
        </View>
      )}
    </Screen>
  );
}

function Row({ n, onOpen }: { n: AppNotification; onOpen: () => void }) {
  const { colors, spacing, radii } = useTheme();
  const unread = !n.read_at;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${unread ? 'Unread. ' : ''}${n.title}. ${n.body}. ${formatDayTime(new Date(n.scheduled_for))}`}
      onPress={() => {
        onOpen();
        router.push(n.route as Href);
      }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        gap: spacing.md,
        padding: spacing.md,
        borderRadius: radii.lg,
        backgroundColor: unread ? colors.surfaceAlt : colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Ionicons
        name={KIND_ICONS[n.kind] as React.ComponentProps<typeof Ionicons>['name']}
        size={22}
        color={colors.primary}
      />
      <View style={{ flex: 1, gap: 2 }}>
        <Text strong={unread}>{n.title}</Text>
        {n.body ? (
          <Text variant="small" tone="muted" numberOfLines={2}>
            {n.body}
          </Text>
        ) : null}
        <Text variant="caption" tone="muted">
          {formatDayTime(new Date(n.scheduled_for))}
        </Text>
      </View>
      {unread ? (
        <View
          accessibilityElementsHidden
          style={{
            width: 10,
            height: 10,
            borderRadius: 5,
            backgroundColor: colors.primary,
            marginTop: 6,
          }}
        />
      ) : null}
    </Pressable>
  );
}
