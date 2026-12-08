// Web push for the installed web app (Android Chrome, and iPhone once added
// to the Home Screen). Turning it on must start from a tap.
import { supabase } from '@/services/supabase/client';

import type { EnableResult, PushSupport } from './push.types';

const VAPID_PUBLIC_KEY = process.env.EXPO_PUBLIC_VAPID_PUBLIC_KEY ?? '';

function keyBytes(base64url: string) {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent);
const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** Rejects if the browser doesn't answer in time, so the button can't spin forever. */
function withTimeout<T>(work: Promise<T>, ms: number) {
  return Promise.race([
    work,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
  ]);
}

async function registration() {
  if (!('serviceWorker' in navigator)) return null;
  return (await navigator.serviceWorker.getRegistration('/')) ?? null;
}

export async function pushSupport(): Promise<PushSupport> {
  if (typeof window === 'undefined' || !('Notification' in window) || !('PushManager' in window)) {
    return isIos() && !isStandalone()
      ? {
          state: 'unsupported',
          reason:
            'On iPhone, add Our Little World to your Home Screen first, then open it from there.',
        }
      : { state: 'unsupported', reason: 'This browser can’t show notifications.' };
  }
  if (!VAPID_PUBLIC_KEY)
    return { state: 'unsupported', reason: 'Notifications aren’t set up on this server yet.' };
  if (Notification.permission === 'denied') return { state: 'blocked' };
  const reg = await registration();
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === 'granted'
    ? { state: 'enabled' }
    : { state: 'available' };
}

export async function enablePush(): Promise<EnableResult> {
  const support = await pushSupport();
  if (support.state === 'unsupported') return { ok: false, message: support.reason };
  if (support.state === 'blocked') {
    return {
      ok: false,
      message: 'Notifications are blocked for this site. Allow them in your browser settings.',
    };
  }
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return { ok: false, message: 'Notifications weren’t allowed.' };
  let sub: PushSubscription | null;
  try {
    const reg =
      (await registration()) ?? (await navigator.serviceWorker.register('/sw.js', { scope: '/' }));
    await withTimeout(navigator.serviceWorker.ready, 10_000);
    sub =
      (await reg.pushManager.getSubscription()) ??
      (await withTimeout(
        reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: keyBytes(VAPID_PUBLIC_KEY),
        }),
        20_000,
      ));
  } catch {
    return {
      ok: false,
      message:
        'This browser couldn’t sign up for notifications. Check your connection and try again.',
    };
  }
  const json = sub.toJSON();
  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      platform: 'web',
      endpoint: json.endpoint!,
      p256dh: json.keys?.p256dh ?? null,
      auth_secret: json.keys?.auth ?? null,
      label: isIos()
        ? 'iPhone (web app)'
        : /Android/.test(navigator.userAgent)
          ? 'Android (web app)'
          : 'Browser',
    },
    { onConflict: 'user_id,endpoint', ignoreDuplicates: true },
  );
  if (error) return { ok: false, message: 'Couldn’t save this device. Try again.' };
  return { ok: true };
}

/** Turns push off for this browser only. */
export async function disablePush() {
  const sub = await (await registration())?.pushManager.getSubscription();
  if (!sub) return;
  await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
  await sub.unsubscribe().catch(() => undefined);
}

/** Taps are handled by the service worker, which opens the route itself. */
export function useNotificationTaps() {}
