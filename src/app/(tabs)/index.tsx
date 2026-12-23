import { router } from 'expo-router';
import { View } from 'react-native';

import { ComingUp } from '@/components/home/ComingUp';
import { NotificationBell } from '@/components/home/NotificationBell';
import { DistanceCard } from '@/components/distance/DistanceCard';
import { NotesCard } from '@/components/notes/NotesCard';
import { QuestionCard, bothAnsweredDays } from '@/components/grow/QuestionCard';
import { PlacesCard } from '@/components/places/PlacesCard';
import { Screen } from '@/components/layout/Screen';
import { Text } from '@/components/ui/Text';
import { WorldStage, type RoomPerson } from '@/components/world/WorldStage';
import { useUserId } from '@/features/auth/auth-store';
import { useGymStreak } from '@/features/gym/api';
import { useGrowth } from '@/features/grow/api';
import { growthPoints, plantStage } from '@/features/grow/progress';
import { useUnreadNotes } from '@/features/notes/api';
import { resolveLook } from '@/features/avatar/look';
import { snapshot } from '@/features/world/check-in';
import { useMyProfile } from '@/features/profile/api';
import { useMyWorkspace } from '@/features/workspace/api';
import { useTheme } from '@/theme/ThemeProvider';

const pick = <T, K extends keyof T>(o: T, ...keys: K[]) =>
  Object.fromEntries(keys.map((k) => [k, o[k]])) as Pick<T, K>;

function greeting(date: Date): string {
  const h = date.getHours();
  if (h < 5) return 'Hello';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function HomeScreen() {
  const { spacing } = useTheme();
  const { data: profile } = useMyProfile();
  const { data: workspace } = useMyWorkspace();
  const userId = useUserId();
  const unreadNotes = useUnreadNotes();
  const people: RoomPerson[] = (workspace?.members ?? []).map((m) => ({
    id: m.userId,
    name: m.displayName,
    look: resolveLook(m.avatarLook, m.userId),
    isMe: m.userId === userId,
    ...pick(snapshot(m), 'mood', 'energy', 'status'),
    hasNote: unreadNotes.some((n) => n.sender_id === m.userId),
  }));
  const gymStreak = useGymStreak();
  const growth = useGrowth();
  const partnerId = workspace?.members.find((m) => m.userId !== userId)?.userId ?? null;
  const plant = plantStage(
    growthPoints(
      userId ? bothAnsweredDays(growth.answers.data ?? [], userId).size : 0,
      growth.checks.data ?? [],
      partnerId,
    ),
  );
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
          onCheckIn={() => router.push('/check-in')}
          gymStreak={gymStreak}
          themeId={workspace.roomTheme}
          apart={!!workspace.distanceMode}
          plant={plant}
        />
      ) : null}

      {workspace ? (
        <>
          <Text variant="title" style={{ marginTop: spacing.sm }}>
            Today
          </Text>
          <QuestionCard compact tone="pink" />
          <NotesCard tone="blue" />
          {workspace.distanceMode ? (
            <DistanceCard workspace={workspace} tone="lavender" />
          ) : (
            <PlacesCard workspace={workspace} tone="lavender" />
          )}
          <ComingUp />
        </>
      ) : null}
    </Screen>
  );
}
