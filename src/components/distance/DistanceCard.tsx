import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { useToast } from '@/components/feedback/Toast';
import { OurPlaces } from '@/components/places/OurPlaces';
import { Button } from '@/components/ui/Button';
import { Card, type CardProps } from '@/components/ui/Card';
import { IconButton } from '@/components/ui/IconButton';
import { Text } from '@/components/ui/Text';
import { useUserId } from '@/features/auth/auth-store';
import {
  aheadBy,
  aheadLabel,
  daysUntil,
  distanceKm,
  nextCallWindow,
} from '@/features/distance/time';
import { useSendNote } from '@/features/notes/api';
import { currentMood } from '@/features/world/mood';
import type { Workspace } from '@/features/workspace/api';
import { friendlyError } from '@/lib/errors';
import { cityName, formatTime, zonedParts } from '@/lib/zoned';
import { useTheme } from '@/theme/ThemeProvider';

import { SkyPanel } from './SkyPanel';

export const HUG = 'Sending you a big hug 🤗';

function useNow(everyMs = 30_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now;
}

function callLine(mine: string, theirs: string, now: Date) {
  const w = nextCallWindow(mine, theirs, now);
  if (!w) return 'Your waking hours don’t overlap; a voice note might be best.';
  const until = formatTime(w.end, mine);
  if (w.now) return `🟢 Good time to call now, until ${until}`;
  const sameDay = zonedParts(w.start, mine).date === zonedParts(now, mine).date;
  return `📞 Best time to call: ${sameDay ? '' : 'tomorrow '}${formatTime(w.start, mine)} – ${until}`;
}

function meetLine(days: number | null, partner: string) {
  if (days === null) return null;
  if (days < 0) return null;
  if (days === 0) return `🎉 Today you see ${partner}!`;
  if (days === 1) return `🗓️ Tomorrow you see ${partner}!`;
  return `🗓️ ${days} days until you see ${partner}`;
}

/** Home's long-distance card: both skies and clocks, the distance, when to call, when you meet. */
export function DistanceCard({
  workspace,
  tone,
}: {
  workspace: Workspace;
  tone?: CardProps['tone'];
}) {
  const { spacing } = useTheme();
  const me = useUserId();
  const now = useNow();
  const sendNote = useSendNote();
  const toast = useToast((s) => s.show);
  const mine = workspace.members.find((m) => m.userId === me);
  const partner = workspace.members.find((m) => m.userId !== me);
  if (!mine || !partner) return null;

  const km =
    mine.cityPoint && partner.cityPoint ? distanceKm(mine.cityPoint, partner.cityPoint) : null;
  const ahead = aheadBy(mine.timezone, partner.timezone, now);
  const days = workspace.nextMeetOn ? daysUntil(workspace.nextMeetOn, mine.timezone, now) : null;
  const meet = meetLine(days, partner.displayName);

  const hug = async () => {
    try {
      await sendNote.mutateAsync({ body: HUG });
      toast(`Hug sent to ${partner.displayName} 🤗`, 'success');
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  return (
    <Card tone={tone} style={{ gap: spacing.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text variant="heading" style={{ flex: 1 }}>
          Miles apart
        </Text>
        <IconButton
          icon="settings-outline"
          label="Long-distance settings"
          onPress={() => router.push('/settings/distance')}
        />
      </View>
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <SkyPanel
          name="You"
          place={mine.city ?? cityName(mine.timezone)}
          tz={mine.timezone}
          mood={currentMood(mine.mood, mine.moodSetAt)}
          now={now}
        />
        <SkyPanel
          name={partner.displayName}
          place={partner.city ?? cityName(partner.timezone)}
          tz={partner.timezone}
          mood={currentMood(partner.mood, partner.moodSetAt)}
          now={now}
        />
      </View>
      <View style={{ gap: 4 }}>
        <Text>
          {km !== null ? `${Math.round(km).toLocaleString()} km apart · ` : ''}
          {ahead === 0
            ? `You’re on the same time`
            : `${partner.displayName} is ${aheadLabel(ahead)}`}
        </Text>
        <Text>{callLine(mine.timezone, partner.timezone, now)}</Text>
        {meet ? <Text>{meet}</Text> : null}
        {km === null || days === null ? (
          <Text
            variant="small"
            tone="muted"
            accessibilityRole="link"
            onPress={() => router.push('/settings/distance')}
          >
            {km === null ? 'Set your cities' : 'Set when you next meet'} to see{' '}
            {km === null ? 'how far apart you are' : 'a countdown'} ›
          </Text>
        ) : null}
      </View>
      <OurPlaces partner={partner.displayName} />
      <Button
        label="Send a hug 🤗"
        variant="secondary"
        loading={sendNote.isPending && sendNote.variables?.body === HUG}
        onPress={hug}
      />
    </Card>
  );
}
