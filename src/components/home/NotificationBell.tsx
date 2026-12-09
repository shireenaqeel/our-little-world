import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useUnreadCount } from '@/features/notifications/api';
import { useTheme } from '@/theme/ThemeProvider';

export function NotificationBell() {
  const { colors, a11y } = useTheme();
  const unread = useUnreadCount().data ?? 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'}
      onPress={() => router.push('/notifications')}
      hitSlop={6}
      style={{
        width: a11y.minTouchSize,
        height: a11y.minTouchSize,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons
        name={unread ? 'notifications' : 'notifications-outline'}
        size={26}
        color={colors.primary}
      />
      {unread ? (
        <View
          style={{
            position: 'absolute',
            top: 4,
            right: 2,
            minWidth: 18,
            height: 18,
            paddingHorizontal: 4,
            borderRadius: 9,
            backgroundColor: colors.danger,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: colors.onDanger, fontSize: 11, lineHeight: 14 }} strong>
            {unread > 99 ? '99+' : unread}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}
