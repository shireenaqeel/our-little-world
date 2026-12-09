// Expo push for the Android and iPhone apps. Delivery needs the store
// credentials on the build service (FCM for Android, APNs for iPhone); until
// they exist, asking for a token fails and we say so plainly.
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { supabase } from '@/services/supabase/client';

import type { EnableResult, PushSupport } from './push.types';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

const projectId = (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)
  ?.projectId;

async function ensureChannel() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Our Little World',
      importance: AndroidImportance.DEFAULT,
    });
  }
}

let cachedToken: string | null = null;

export async function pushSupport(): Promise<PushSupport> {
  if (!Device.isDevice)
    return { state: 'unsupported', reason: 'Push needs a real phone, not a simulator.' };
  if (!projectId)
    return { state: 'unsupported', reason: 'This build isn’t linked to the push service.' };
  const { status } = await Notifications.getPermissionsAsync();
  if (status === 'denied') return { state: 'blocked' };
  if (status === 'granted' && cachedToken) return { state: 'enabled' };
  return { state: 'available' };
}

export async function enablePush(): Promise<EnableResult> {
  const support = await pushSupport();
  if (support.state === 'unsupported') return { ok: false, message: support.reason };
  if (support.state === 'blocked') {
    return {
      ok: false,
      message: 'Notifications are off for this app. Turn them on in your phone’s settings.',
    };
  }
  await ensureChannel();
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== 'granted') return { ok: false, message: 'Notifications weren’t allowed.' };
  let token: string;
  try {
    token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch {
    return {
      ok: false,
      message:
        'This version of the app can’t receive push yet. You’ll still see everything under Notifications.',
    };
  }
  cachedToken = token;
  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
      expo_token: token,
      label: Device.modelName ?? (Platform.OS === 'ios' ? 'iPhone' : 'Android phone'),
    },
    { onConflict: 'user_id,expo_token', ignoreDuplicates: true },
  );
  if (error) return { ok: false, message: 'Couldn’t save this device. Try again.' };
  return { ok: true };
}

export async function disablePush() {
  if (!cachedToken) return;
  await supabase.from('push_subscriptions').delete().eq('expo_token', cachedToken);
  cachedToken = null;
}

/** Opens the right screen when a notification is tapped (including from a cold start). */
export function useNotificationTaps() {
  useEffect(() => {
    const open = (data: unknown) => {
      const route = (data as { route?: unknown } | undefined)?.route;
      if (typeof route === 'string' && route.startsWith('/') && !route.startsWith('//')) {
        router.push(route as Href);
      }
    };
    Notifications.getLastNotificationResponseAsync()
      .then((r) => r && open(r.notification.request.content.data))
      .catch(() => undefined);
    const sub = Notifications.addNotificationResponseReceivedListener((r) =>
      open(r.notification.request.content.data),
    );
    return () => sub.remove();
  }, []);
}
