import { Stack } from 'expo-router';

import { useTheme } from '@/theme/ThemeProvider';

export default function SettingsLayout() {
  const { colors, fonts } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.primary,
        headerTitleStyle: { fontFamily: fonts.bodyStrong, color: colors.text },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Settings' }} />
      <Stack.Screen name="profile" options={{ title: 'Your profile' }} />
      <Stack.Screen name="avatar" options={{ title: 'Your avatar' }} />
      <Stack.Screen name="appearance" options={{ title: 'Appearance' }} />
      <Stack.Screen name="recovery-code" options={{ title: 'Recovery code' }} />
      <Stack.Screen name="themes" options={{ title: 'Theme store' }} />
      <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
      <Stack.Screen name="distance" options={{ title: 'Long distance' }} />
      <Stack.Screen name="room" options={{ title: 'Room theme' }} />
      <Stack.Screen name="theme/[id]" options={{ title: 'Theme' }} />
    </Stack>
  );
}
