import { router } from 'expo-router';

import { InstallCard } from '@/components/install/InstallCard';
import { Screen } from '@/components/layout/Screen';
import { RecapHomeCard } from '@/components/recap/RecapHomeCard';
import { Card } from '@/components/ui/Card';
import { ListRow } from '@/components/ui/ListRow';
import { Text } from '@/components/ui/Text';
import { CoupleCard } from '@/components/workspace/CoupleCard';
import { useToast } from '@/components/feedback/Toast';
import { useRecoveryCodeCreatedAt } from '@/features/auth/recovery';
import { useMyProfile } from '@/features/profile/api';
import { pinWidget, widgetSupported } from '@/features/widget/native';
import { useMyWorkspace } from '@/features/workspace/api';
import { useTheme } from '@/theme/ThemeProvider';

export default function UsScreen() {
  const theme = useTheme();
  const { data: workspace } = useMyWorkspace();
  const { data: profile } = useMyProfile();
  const recovery = useRecoveryCodeCreatedAt();
  const toast = useToast((s) => s.show);

  const addWidget = async () => {
    if (!(await pinWidget())) {
      toast('Long-press your home screen, tap Widgets and find Our Little World', 'info');
    }
  };

  return (
    <Screen edges={['top']}>
      <Text variant="title">Us</Text>
      {workspace ? <CoupleCard workspace={workspace} /> : null}
      {workspace ? <RecapHomeCard /> : null}
      {profile && !profile.avatar_look ? (
        <Card tone="lavender">
          <ListRow
            icon="happy-outline"
            label="Make your avatar"
            detail="Pick your hair, outfit and more"
            onPress={() => router.push('/settings/avatar')}
          />
        </Card>
      ) : null}
      {recovery.isSuccess && !recovery.data ? (
        <Card tone="alt">
          <ListRow
            icon="key-outline"
            label="Save a recovery code"
            detail="A backup way in if you lose your password and email"
            onPress={() => router.push('/settings/recovery-code')}
          />
        </Card>
      ) : null}
      <InstallCard />
      {widgetSupported ? (
        <Card tone="alt">
          <ListRow
            icon="apps-outline"
            label="Add the home-screen widget"
            detail="See how they're doing, their notes and today's question without opening the app"
            onPress={addWidget}
          />
        </Card>
      ) : null}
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
          icon="calendar-number-outline"
          label="Weekly recap"
          detail="Your week together, ready to share"
          onPress={() => router.push('/recap')}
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
          detail={`${theme.name}, ${theme.scheme === 'dark' ? 'dark' : 'light'}`}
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
