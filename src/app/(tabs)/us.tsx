import { router } from 'expo-router';

import { Screen } from '@/components/layout/Screen';
import { Card } from '@/components/ui/Card';
import { ListRow } from '@/components/ui/ListRow';
import { Text } from '@/components/ui/Text';
import { CoupleCard } from '@/components/workspace/CoupleCard';
import { useMyWorkspace } from '@/features/workspace/api';

export default function UsScreen() {
  const { data: workspace } = useMyWorkspace();

  return (
    <Screen edges={['top']}>
      <Text variant="title">Us</Text>
      {workspace ? <CoupleCard workspace={workspace} /> : null}
      <Card style={{ paddingVertical: 4 }}>
        <ListRow
          icon="mail-outline"
          label="Letters"
          detail="Open-when letters and letters for later"
          onPress={() => router.push('/letters')}
        />
        <ListRow
          icon="flower-outline"
          label="Gratitude exchange"
          onPress={() => router.push({ pathname: '/letters', params: { view: 'gratitude' } })}
        />
        <ListRow
          icon="beaker-outline"
          label="Little jar"
          detail="Notes to pull out one at a time"
          onPress={() => router.push({ pathname: '/letters', params: { view: 'jar' } })}
        />
        <ListRow
          icon="leaf-outline"
          label="Grow together"
          detail="Question of the day, shared goals and your plant"
          onPress={() => router.push('/grow')}
        />
        <ListRow
          icon="sparkles-outline"
          label="Date ideas"
          detail="Spin the kaleidoscope, match on the ones you both like"
          onPress={() => router.push('/dates')}
        />
        <ListRow
          icon="videocam-outline"
          label="Our places"
          detail="Your call link, watch room and Spotify Jam in one tap"
          onPress={() => router.push('/places')}
        />
        <ListRow
          icon="airplane-outline"
          label="Long-distance mode"
          detail={workspace?.distanceMode ? 'On' : 'Both clocks, distance, when to call'}
          onPress={() => router.push('/settings/distance')}
        />
        <ListRow
          icon="barbell-outline"
          label="Gym"
          detail="Workouts, machine settings and progress"
          onPress={() => router.push('/gym')}
        />
      </Card>
      <Card style={{ paddingVertical: 4 }}>
        <ListRow
          icon="happy-outline"
          label="Your avatar"
          detail="Hair, outfit, pronouns"
          onPress={() => router.push('/settings/avatar')}
        />
        <ListRow
          icon="person-circle-outline"
          label="Your profile"
          onPress={() => router.push('/settings/profile')}
        />
        <ListRow
          icon="home-outline"
          label="Room theme"
          detail="Cosy cottage, pastel, city loft, beach house…"
          onPress={() => router.push('/settings/room')}
        />
        <ListRow
          icon="color-palette-outline"
          label="Appearance & themes"
          onPress={() => router.push('/settings/appearance')}
        />
        <ListRow
          icon="notifications-outline"
          label="Notifications"
          onPress={() => router.push('/notifications')}
        />
        <ListRow
          icon="settings-outline"
          label="Settings"
          onPress={() => router.push('/settings')}
        />
      </Card>
    </Screen>
  );
}
