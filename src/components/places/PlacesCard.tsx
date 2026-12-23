import { router } from 'expo-router';
import { View } from 'react-native';

import { useToast } from '@/components/feedback/Toast';
import { Button } from '@/components/ui/Button';
import { Card, type CardProps } from '@/components/ui/Card';
import { ListRow } from '@/components/ui/ListRow';
import { Text } from '@/components/ui/Text';
import { useUserId } from '@/features/auth/auth-store';
import { aheadBy, aheadLabel } from '@/features/distance/time';
import { useUpdateCouple, type Workspace } from '@/features/workspace/api';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

import { OurPlaces } from './OurPlaces';

/**
 * Home's card when long-distance mode is off: your saved places, and a way in
 * to long-distance mode (suggested outright when you're in different zones).
 */
export function PlacesCard({
  workspace,
  tone,
}: {
  workspace: Workspace;
  tone?: CardProps['tone'];
}) {
  const { spacing } = useTheme();
  const me = useUserId();
  const updateCouple = useUpdateCouple();
  const toast = useToast((s) => s.show);
  const mine = workspace.members.find((m) => m.userId === me);
  const partner = workspace.members.find((m) => m.userId !== me);
  if (!mine || !partner) return null;
  const apart = aheadBy(mine.timezone, partner.timezone, new Date());

  const turnOn = () =>
    updateCouple.mutate(
      { distance_mode: true },
      {
        onSuccess: () => toast('Long-distance mode is on for both of you 💞', 'success'),
        onError: (e) => toast(friendlyError(e), 'error'),
      },
    );

  return (
    <Card tone={tone} style={{ gap: spacing.md }}>
      <Text variant="heading">Our places</Text>
      <OurPlaces partner={partner.displayName} />
      {apart !== 0 ? (
        <View style={{ gap: spacing.sm }}>
          <Text>
            ✈️ {partner.displayName} is {aheadLabel(apart)} of you. Want both your clocks, the
            distance and the best time to call right here?
          </Text>
          <Button
            label="Turn on long-distance mode"
            loading={updateCouple.isPending}
            onPress={turnOn}
          />
        </View>
      ) : (
        <ListRow
          icon="airplane-outline"
          label="Long-distance mode"
          detail="Living apart for now? Both clocks, the distance, when to call, a countdown"
          onPress={() => router.push('/settings/distance')}
        />
      )}
    </Card>
  );
}
