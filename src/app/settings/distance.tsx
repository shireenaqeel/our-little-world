import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { DateField } from '@/components/form/DateField';
import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ListRow } from '@/components/ui/ListRow';
import { SearchField } from '@/components/ui/SearchField';
import { Text } from '@/components/ui/Text';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { useUserId } from '@/features/auth/auth-store';
import { searchCities, type City } from '@/features/distance/cities';
import { useUpdateProfile } from '@/features/profile/api';
import { useMyWorkspace, useUpdateCouple } from '@/features/workspace/api';
import { toISODate } from '@/lib/dates';
import { friendlyError } from '@/lib/errors';
import { cityName } from '@/lib/zoned';
import { useTheme } from '@/theme/ThemeProvider';

export default function DistanceSettingsScreen() {
  const { spacing } = useTheme();
  const me = useUserId();
  const workspace = useMyWorkspace().data;
  const updateCouple = useUpdateCouple();
  const updateProfile = useUpdateProfile();
  const toast = useToast((s) => s.show);
  const [query, setQuery] = useState('');
  const onSearch = useCallback((q: string) => setQuery(q), []);

  if (!workspace) return null;
  const mine = workspace.members.find((m) => m.userId === me);
  const partner = workspace.members.find((m) => m.userId !== me);
  const results = searchCities(query);

  const fail = (e: unknown) => toast(friendlyError(e), 'error');

  const pick = async (c: City | null) => {
    try {
      await updateProfile.mutateAsync(
        c
          ? { city: c.name, city_lat: c.lat, city_lng: c.lng, timezone: c.tz }
          : { city: null, city_lat: null, city_lng: null },
      );
      toast(c ? `Home set to ${c.name}. Your clock follows it.` : 'City cleared.', 'success');
    } catch (e) {
      fail(e);
    }
  };

  return (
    <Screen edges={['bottom']}>
      <Card>
        <ToggleRow
          label="Long-distance mode"
          detail="Shows both your clocks and skies, the distance, the best time to call and a countdown on Home. Turns it on for both of you."
          value={workspace.distanceMode}
          disabled={updateCouple.isPending}
          onChange={(v) => updateCouple.mutate({ distance_mode: v }, { onError: fail })}
        />
      </Card>

      <Text variant="heading">Where you each are</Text>
      <Card style={{ gap: spacing.sm }}>
        <Text>
          You:{' '}
          <Text strong>
            {mine?.city ?? `not set (clock: ${cityName(mine?.timezone ?? 'UTC')})`}
          </Text>
        </Text>
        <Text>
          {partner?.displayName ?? 'Your partner'}:{' '}
          <Text strong>{partner?.city ?? 'not set yet'}</Text>
        </Text>
        <Text variant="small" tone="muted">
          Pick the nearest big city. Only the city is saved, never your location, and it sets your
          time zone too.
        </Text>
        <SearchField label="Search for your city" onSearch={onSearch} />
        {query.trim() && !results.length ? (
          <Text tone="muted">No match. Try the nearest big city.</Text>
        ) : null}
        <View>
          {results.map((c) => (
            <ListRow
              key={c.name}
              icon="location-outline"
              label={c.name}
              detail={c.country}
              onPress={() => pick(c)}
            />
          ))}
        </View>
        {mine?.city ? (
          <Button variant="ghost" label="Clear my city" onPress={() => pick(null)} />
        ) : null}
      </Card>

      <Text variant="heading">Next time you meet</Text>
      <Card>
        <DateField
          label="The day you’ll see each other"
          value={workspace.nextMeetOn}
          optional
          min={toISODate()}
          onChange={(v) => updateCouple.mutate({ next_meet_on: v }, { onError: fail })}
          hint="A countdown shows on Home."
        />
      </Card>
    </Screen>
  );
}
