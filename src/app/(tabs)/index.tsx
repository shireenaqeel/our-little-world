import { router } from 'expo-router';
import { View } from 'react-native';

import { InstallCard } from '@/components/install/InstallCard';
import { Screen } from '@/components/layout/Screen';
import { Card } from '@/components/ui/Card';
import { ListRow } from '@/components/ui/ListRow';
import { Text } from '@/components/ui/Text';
import { CoupleCard } from '@/components/workspace/CoupleCard';
import { useMyProfile } from '@/features/profile/api';
import { useMyWorkspace } from '@/features/workspace/api';
import { useTheme } from '@/theme/ThemeProvider';

function greeting(date: Date): string {
  const h = date.getHours();
  if (h < 5) return 'Hello';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function HomeScreen() {
  const theme = useTheme();
  const { data: profile } = useMyProfile();
  const { data: workspace } = useMyWorkspace();
  const now = new Date();

  return (
    <Screen edges={['top']}>
      <View style={{ gap: 2 }}>
        <Text tone="muted">
          {now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
        </Text>
        <Text variant="title">
          {greeting(now)}
          {profile?.display_name ? `, ${profile.display_name}` : ''}
        </Text>
      </View>

      {workspace ? <CoupleCard workspace={workspace} /> : null}

      <InstallCard />

      <Card style={{ gap: 4 }}>
        <Text variant="heading">Your little world</Text>
        <Text tone="muted">
          Memories, plans, letters and surprises will gather here as you add them.
        </Text>
      </Card>

      <Card tone="alt">
        <ListRow
          icon="color-palette-outline"
          label="Theme"
          detail={`${theme.name} · ${theme.scheme === 'dark' ? 'Dark' : 'Light'}`}
          onPress={() => router.push('/settings/appearance')}
        />
      </Card>
    </Screen>
  );
}
