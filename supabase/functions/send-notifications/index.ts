// Delivers due notifications. Called every minute by pg_cron with a shared
// secret (x-cron-secret); not callable by app users.
//
// For each claimed notification: skip it if the person turned that kind off,
// push it back to the end of their quiet hours, or send it to each of their
// devices (web push with VAPID, Expo push for the phone apps). Dead
// subscriptions are removed. The in-app history shows it either way.

import { createClient } from 'jsr:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

import { decide, isPushEndpoint, type Prefs } from './lib.ts';

type Notification = {
  id: string;
  user_id: string;
  kind: string;
  title: string;
  body: string;
  route: string;
  attempts: number;
};

type Subscription = {
  id: string;
  user_id: string;
  platform: 'web' | 'ios' | 'android';
  endpoint: string | null;
  p256dh: string | null;
  auth_secret: string | null;
  expo_token: string | null;
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function sameSecret(a: string, b: string) {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i]! ^ y[i]!;
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);
  const secret = Deno.env.get('NOTIFY_CRON_SECRET') ?? '';
  if (!secret || !sameSecret(req.headers.get('x-cron-secret') ?? '', secret)) {
    return json({ error: 'forbidden' }, 403);
  }

  const vapidPublic = Deno.env.get('VAPID_PUBLIC_KEY');
  const vapidPrivate = Deno.env.get('VAPID_PRIVATE_KEY');
  const vapidSubject = Deno.env.get('VAPID_SUBJECT');
  const webReady = !!(vapidPublic && vapidPrivate && vapidSubject);
  if (webReady) webpush.setVapidDetails(vapidSubject!, vapidPublic!, vapidPrivate!);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });

  const { data: claimed, error } = await admin.rpc('claim_notifications', { p_limit: 100 });
  if (error) return json({ error: 'claim failed' }, 500);
  const due = (claimed ?? []) as Notification[];
  if (!due.length) return json({ sent: 0, skipped: 0, deferred: 0, failed: 0 });

  const users = [...new Set(due.map((n) => n.user_id))];
  const [prefsRes, profilesRes, subsRes] = await Promise.all([
    admin.from('notification_preferences').select('*').in('user_id', users),
    admin.from('profiles').select('id, timezone').in('id', users),
    admin.from('push_subscriptions').select('*').in('user_id', users),
  ]);
  const prefs = new Map((prefsRes.data ?? []).map((p) => [p.user_id as string, p as Prefs]));
  const zones = new Map((profilesRes.data ?? []).map((p) => [p.id as string, (p.timezone as string) || 'UTC']));
  const subs = (subsRes.data ?? []) as Subscription[];

  const counts = { sent: 0, skipped: 0, deferred: 0, failed: 0 };
  const dead: string[] = [];
  const used: string[] = [];
  const now = new Date();

  for (const n of due) {
    const decision = decide(n.kind, prefs.get(n.user_id), zones.get(n.user_id) ?? 'UTC', now);
    if (decision.action === 'skip') {
      await admin.from('notifications').update({ status: 'skipped' }).eq('id', n.id);
      counts.skipped++;
      continue;
    }
    if (decision.action === 'defer') {
      const { error: moveError } = await admin
        .from('notifications')
        .update({
          status: 'pending',
          scheduled_for: decision.until.toISOString(),
          attempts: Math.max(0, n.attempts - 1),
        })
        .eq('id', n.id);
      if (moveError) await admin.from('notifications').update({ status: 'skipped' }).eq('id', n.id);
      counts.deferred++;
      continue;
    }

    const mine = subs.filter((s) => s.user_id === n.user_id);
    const payload = { title: n.title, body: n.body, route: n.route, tag: n.id };
    let delivered = 0;
    let lastError: string | null = null;

    for (const s of mine.filter((s) => s.platform === 'web')) {
      if (!webReady || !isPushEndpoint(s.endpoint)) continue;
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint!, keys: { p256dh: s.p256dh!, auth: s.auth_secret! } },
          JSON.stringify(payload),
          { TTL: 60 * 60 * 24, urgency: 'normal' },
        );
        delivered++;
        used.push(s.id);
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) dead.push(s.id);
        lastError = `web push ${status ?? 'error'}`;
      }
    }

    const expo = mine.filter((s) => s.platform !== 'web' && s.expo_token);
    if (expo.length) {
      try {
        const res = await fetch('https://exp.host/--/api/v2/push/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(
            expo.map((s) => ({
              to: s.expo_token,
              title: n.title,
              body: n.body,
              sound: 'default',
              data: { route: n.route },
            })),
          ),
          signal: AbortSignal.timeout(10_000),
        });
        const out = (await res.json()) as {
          data?: { status: string; details?: { error?: string } }[];
        };
        (out.data ?? []).forEach((r, i) => {
          if (r.status === 'ok') {
            delivered++;
            used.push(expo[i]!.id);
          } else {
            if (r.details?.error === 'DeviceNotRegistered') dead.push(expo[i]!.id);
            lastError = `expo ${r.details?.error ?? 'error'}`;
          }
        });
      } catch {
        lastError = 'expo unreachable';
      }
    }

    // No devices is fine: it's in the in-app history. Retry only real failures.
    const failed = mine.length > 0 && delivered === 0 && lastError !== null;
    if (failed && n.attempts < 5) {
      await admin.from('notifications').update({ status: 'pending', last_error: lastError }).eq('id', n.id);
      counts.failed++;
    } else {
      await admin
        .from('notifications')
        .update({
          status: failed ? 'failed' : 'sent',
          sent_at: failed ? null : new Date().toISOString(),
          last_error: lastError,
        })
        .eq('id', n.id);
      if (failed) counts.failed++;
      else counts.sent++;
    }
  }

  if (dead.length) await admin.from('push_subscriptions').delete().in('id', dead);
  if (used.length) {
    await admin.from('push_subscriptions').update({ last_used_at: new Date().toISOString() }).in('id', used);
  }
  return json({ ...counts, removedDevices: dead.length });
});
