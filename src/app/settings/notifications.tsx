import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { DateField } from '@/components/form/DateField';
import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { IconButton } from '@/components/ui/IconButton';
import { Text } from '@/components/ui/Text';
import { ToggleRow } from '@/components/ui/ToggleRow';
import {
  KIND_GROUPS,
  useDevices,
  usePrefs,
  useRemoveDevice,
  useSavePrefs,
  type PrefsInput,
} from '@/features/notifications/api';
import { disablePush, enablePush, pushSupport } from '@/features/notifications/push';
import { confirm } from '@/lib/confirm';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

const hhmm = (t: string | null) => (t ? t.slice(0, 5) : null);

export default function NotificationSettingsScreen() {
  const { spacing } = useTheme();
  const qc = useQueryClient();
  const toast = useToast((s) => s.show);
  const prefs = usePrefs();
  const save = useSavePrefs();
  const devices = useDevices();
  const removeDevice = useRemoveDevice();
  const support = useQuery({ queryKey: ['notifications', 'support'], queryFn: pushSupport });
  const [busy, setBusy] = useState(false);

  if (prefs.isPending) return <ActivityIndicator style={{ marginTop: 48 }} />;
  const p = prefs.data!;

  const update = async (patch: Partial<PrefsInput>) => {
    try {
      await save.mutateAsync({
        enabled: p.enabled,
        muted_kinds: p.muted_kinds,
        quiet_start: p.quiet_start,
        quiet_end: p.quiet_end,
        ...patch,
      });
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  const turnOn = async () => {
    setBusy(true);
    const result = await enablePush();
    setBusy(false);
    if (result.ok) toast('Notifications are on for this device.', 'success');
    else toast(result.message, 'info');
    qc.invalidateQueries({ queryKey: ['notifications'] });
  };

  const s = support.data;
  const quiet = !!p.quiet_start;

  return (
    <Screen edges={['bottom']}>
      <Card style={{ gap: spacing.sm }}>
        <Text variant="heading">This device</Text>
        {!s ? (
          <ActivityIndicator />
        ) : s.state === 'enabled' ? (
          <>
            <Text>Notifications are on here.</Text>
            <Button
              variant="ghost"
              label="Turn off on this device"
              onPress={async () => {
                await disablePush();
                qc.invalidateQueries({ queryKey: ['notifications'] });
              }}
            />
          </>
        ) : s.state === 'available' ? (
          <>
            <Text tone="muted">
              Get a nudge for new letters, invitations and reminders, even when the app is closed.
            </Text>
            <Button label="Turn on notifications" loading={busy} onPress={turnOn} />
          </>
        ) : s.state === 'blocked' ? (
          <Text tone="muted">
            Notifications are blocked for this app. You can allow them in your phone or browser
            settings.
          </Text>
        ) : (
          <Text tone="muted">{s.reason}</Text>
        )}
        <Text variant="small" tone="muted">
          Everything also appears under Notifications in the app, whether or not this is on.
        </Text>
      </Card>

      <Card style={{ gap: spacing.xs }}>
        <ToggleRow
          label="Send me notifications"
          detail="Turn off to pause them on every device"
          value={p.enabled}
          onChange={(v) => update({ enabled: v })}
        />
      </Card>

      {p.enabled ? (
        <Card style={{ gap: spacing.xs }}>
          <Text variant="heading">What to send</Text>
          {KIND_GROUPS.map((g) => {
            const on = g.kinds.every((k) => !p.muted_kinds.includes(k));
            return (
              <ToggleRow
                key={g.label}
                label={g.label}
                detail={g.detail}
                value={on}
                onChange={(v) =>
                  update({
                    muted_kinds: v
                      ? p.muted_kinds.filter((k) => !g.kinds.includes(k))
                      : [...new Set([...p.muted_kinds, ...g.kinds])],
                  })
                }
              />
            );
          })}
        </Card>
      ) : null}

      {p.enabled ? (
        <Card style={{ gap: spacing.sm }}>
          <ToggleRow
            label="Quiet hours"
            detail="Hold notifications overnight and send them in the morning"
            value={quiet}
            onChange={(v) =>
              update(
                v
                  ? { quiet_start: '22:00', quiet_end: '07:30' }
                  : { quiet_start: null, quiet_end: null },
              )
            }
          />
          {quiet ? (
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <DateField
                  label="From"
                  mode="time"
                  value={hhmm(p.quiet_start)}
                  onChange={(t) => t && update({ quiet_start: t })}
                />
              </View>
              <View style={{ flex: 1 }}>
                <DateField
                  label="Until"
                  mode="time"
                  value={hhmm(p.quiet_end)}
                  onChange={(t) => t && update({ quiet_end: t })}
                />
              </View>
            </View>
          ) : null}
          {quiet ? (
            <Text variant="small" tone="muted">
              In your own time zone, set on your profile.
            </Text>
          ) : null}
        </Card>
      ) : null}

      {devices.data?.length ? (
        <Card style={{ gap: spacing.xs }}>
          <Text variant="heading">Your devices</Text>
          {devices.data.map((d) => (
            <View key={d.id} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48 }}>
              <View style={{ flex: 1 }}>
                <Text>{d.label ?? d.platform}</Text>
                <Text variant="caption" tone="muted">
                  {d.last_used_at ? 'Recently reached' : 'Not reached yet'}
                </Text>
              </View>
              <IconButton
                icon="trash-outline"
                label={`Remove ${d.label ?? 'device'}`}
                onPress={async () => {
                  if (
                    await confirm(
                      'Remove this device?',
                      'It stops getting notifications.',
                      'Remove',
                    )
                  ) {
                    removeDevice.mutate(d.id);
                  }
                }}
              />
            </View>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}
