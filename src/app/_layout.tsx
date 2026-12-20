import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ErrorState } from '@/components/feedback/ErrorState';
import { ToastHost } from '@/components/feedback/Toast';
import { useAuth } from '@/features/auth/auth-store';
import { useAuthListener } from '@/features/auth/useAuthListener';
import { useMyProfile } from '@/features/profile/api';
import { useNotificationTaps } from '@/features/notifications/push';
import { usePersonalThemeSync, useWorkspaceThemeSync } from '@/features/theme/api';
import { useMyWorkspace } from '@/features/workspace/api';
import { queryClient } from '@/lib/query-client';
import { setUpWebApp } from '@/lib/web-app';
import { bundledFonts } from '@/theme/fonts';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';

SplashScreen.preventAutoHideAsync().catch(() => undefined);
setUpWebApp();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(bundledFonts);
  useAuthListener();
  const authReady = useAuth((s) => s.initialized);
  const ready = (fontsLoaded || !!fontError) && authReady;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <AppNavigator />
            <ToastHost />
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function AppNavigator() {
  const theme = useTheme();
  const signedIn = useAuth((s) => !!s.session);
  const profile = useMyProfile();
  const workspace = useMyWorkspace();
  useWorkspaceThemeSync(workspace.data?.coupleId);
  usePersonalThemeSync();
  useNotificationTaps();

  if (signedIn && (profile.isPending || workspace.isPending)) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme.colors.background,
        }}
      >
        <ActivityIndicator color={theme.colors.primary} accessibilityLabel="Loading" />
      </View>
    );
  }

  if (signedIn && (profile.isError || workspace.isError)) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: theme.colors.background }}>
        <ErrorState
          onRetry={() => {
            profile.refetch();
            workspace.refetch();
          }}
        />
      </View>
    );
  }

  const setUp = !!profile.data?.onboarded_at && !!workspace.data;

  return (
    <>
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      >
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && !setUp}>
          <Stack.Screen name="(onboarding)" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && setUp}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="memory" />
          <Stack.Screen name="plan" />
          <Stack.Screen name="letters" />
          <Stack.Screen name="idea" />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="notes" />
          <Stack.Screen name="check-in" />
          <Stack.Screen name="dates" />
          <Stack.Screen name="grow" />
          <Stack.Screen name="recap" />
          <Stack.Screen name="places" />
          <Stack.Screen name="gym" />
          <Stack.Screen name="invite" options={{ presentation: 'modal' }} />
        </Stack.Protected>
      </Stack>
    </>
  );
}
