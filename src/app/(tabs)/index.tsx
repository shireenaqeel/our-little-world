import { router } from 'expo-router';
import { View } from 'react-native';

import { ComingUp } from '@/components/home/ComingUp';
import { NotificationBell } from '@/components/home/NotificationBell';
import { InstallCard } from '@/components/install/InstallCard';
import { DistanceCard } from '@/components/distance/DistanceCard';
import { NotesCard } from '@/components/notes/NotesCard';
import { PlacesCard } from '@/components/places/PlacesCard';
import { Screen } from '@/components/layout/Screen';
import { Card } from '@/components/ui/Card';
import { ListRow } from '@/components/ui/ListRow';
import { Text } from '@/components/ui/Text';
import { CoupleCard } from '@/components/workspace/CoupleCard';
import { WorldStage, type RoomPerson } from '@/components/world/WorldStage';
import { useUserId } from '@/features/auth/auth-store';
import { useRecoveryCodeCreatedAt } from '@/features/auth/recovery';
import { useGymStreak } from '@/features/gym/api';
import { useUnreadNotes } from '@/features/notes/api';
import { resolveLook } from '@/features/avatar/look';
import { currentMood, type Mood } from '@/features/world/mood';
import { useMyProfile, useUpdateProfile } from '@/features/profile/api';
import { useToast } from '@/components/feedback/Toast';
import { friendlyError } from '@/lib/errors';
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
  const recovery = useRecoveryCodeCreatedAt();
  const userId = useUserId();
  const unreadNotes = useUnreadNotes();
  const people: RoomPerson[] = (workspace?.members ?? []).map((m) => ({
    id: m.userId,
    name: m.displayName,
    look: resolveLook(m.avatarLook, m.userId),
    isMe: m.userId === userId,
    mood: currentMood(m.mood, m.moodSetAt),
    hasNote: unreadNotes.some((n) => n.sender_id === m.userId),
  }));
  const updateProfile = useUpdateProfile();
  const gymStreak = useGymStreak();
  const toast = useToast((s) => s.show);
  const setMood = (mood: Mood | null) =>
    updateProfile.mutateAsync({ mood }).catch((e: unknown) => {
      toast(friendlyError(e), 'error');
      throw e;
    });
  const hasOwnLook = !!profile?.avatar_look;
  const now = new Date();

  return (
    <Screen edges={['top']}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
        <View style={{ gap: 2, flex: 1 }}>
          <Text tone="muted">
            {now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
          </Text>
          <Text variant="title">
            {greeting(now)}
            {profile?.display_name ? `, ${profile.display_name}` : ''}
          </Text>
        </View>
        {workspace ? <NotificationBell /> : null}
      </View>

      {workspace ? (
        <WorldStage
          people={people}
          onSetMood={setMood}
          savingMood={updateProfile.isPending}
          gymStreak={gymStreak}
          themeId={workspace.roomTheme}
        />
      ) : null}

      {workspace?.distanceMode ? (
        <DistanceCard workspace={workspace} />
      ) : workspace ? (
        <PlacesCard workspace={workspace} />
      ) : null}

      {workspace ? <NotesCard /> : null}

      {profile && !hasOwnLook ? (
        <Card tone="alt">
          <ListRow
            icon="happy-outline"
            label="Make your avatar"
            detail="Pick your hair, outfit and more"
            onPress={() => router.push('/settings/avatar')}
          />
        </Card>
      ) : null}

      {workspace ? <CoupleCard workspace={workspace} /> : null}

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

      {workspace ? <ComingUp /> : null}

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
