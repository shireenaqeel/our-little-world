import { router } from 'expo-router';

import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { Card } from '@/components/ui/Card';
import { ListRow } from '@/components/ui/ListRow';
import { Text } from '@/components/ui/Text';
import { signOut } from '@/features/auth/api';
import { useLeaveWorkspace, useMyWorkspace } from '@/features/workspace/api';
import { confirm } from '@/lib/confirm';
import { friendlyError } from '@/lib/errors';

export default function SettingsScreen() {
  const toast = useToast((s) => s.show);
  const { data: workspace } = useMyWorkspace();
  const leave = useLeaveWorkspace();
  const hasPartner = (workspace?.members.length ?? 0) >= 2;

  const onLeave = async () => {
    const ok = await confirm(
      'Leave this space?',
      'You will lose access to everything shared in it. Your partner keeps their access.',
      'Leave',
    );
    if (!ok) return;
    try {
      await leave.mutateAsync();
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  return (
    <Screen edges={['bottom']}>
      <Card style={{ paddingVertical: 4 }}>
        <ListRow
          icon="person-circle-outline"
          label="Your profile"
          onPress={() => router.push('/settings/profile')}
        />
        <ListRow
          icon="happy-outline"
          label="Your avatar"
          onPress={() => router.push('/settings/avatar')}
        />
        <ListRow
          icon="home-outline"
          label="Room theme"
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
          onPress={() => router.push('/settings/notifications')}
        />
        {hasPartner ? (
          <ListRow
            icon="airplane-outline"
            label="Long-distance mode"
            detail={workspace?.distanceMode ? 'On' : 'Off'}
            onPress={() => router.push('/settings/distance')}
          />
        ) : null}
        {!hasPartner ? (
          <ListRow
            icon="person-add-outline"
            label="Invite your partner"
            onPress={() => router.push('/invite')}
          />
        ) : null}
      </Card>

      <Text variant="small" tone="muted">
        Account
      </Text>
      <Card style={{ paddingVertical: 4 }}>
        <ListRow
          icon="key-outline"
          label="Recovery code"
          onPress={() => router.push('/settings/recovery-code')}
        />
        <ListRow
          icon="log-out-outline"
          label="Sign out"
          onPress={() => signOut().catch((e) => toast(friendlyError(e), 'error'))}
        />
        <ListRow icon="exit-outline" label="Leave this space" tone="danger" onPress={onLeave} />
      </Card>
    </Screen>
  );
}
