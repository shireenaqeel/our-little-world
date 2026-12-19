import { router } from 'expo-router';

import { Card } from '@/components/ui/Card';
import { ListRow } from '@/components/ui/ListRow';
import { defaultWeek, recapSeason, weekLabel } from '@/features/recap/recap';
import { useMyWorkspace } from '@/features/workspace/api';
import { zonedParts } from '@/lib/zoned';

/** "Your week together" on Home, from Sunday evening until Tuesday. */
export function RecapHomeCard({ now = new Date() }: { now?: Date }) {
  const tz = useMyWorkspace().data?.homeTimezone;
  if (!tz) return null;
  const { date, time } = zonedParts(now, tz);
  if (!recapSeason(date, Number(time.slice(0, 2)))) return null;
  const week = defaultWeek(date);
  return (
    <Card tone="alt">
      <ListRow
        icon="sparkles-outline"
        label="Your week together is ready 💌"
        detail={weekLabel(week)}
        onPress={() => router.push({ pathname: '/recap', params: { week } })}
      />
    </Card>
  );
}
