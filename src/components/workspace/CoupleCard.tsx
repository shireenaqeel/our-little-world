import { router } from 'expo-router';
import { View } from 'react-native';

import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { useUserId } from '@/features/auth/auth-store';
import type { Workspace } from '@/features/workspace/api';
import { useTheme } from '@/theme/ThemeProvider';

export function CoupleCard({ workspace }: { workspace: Workspace }) {
  const { spacing } = useTheme();
  const userId = useUserId();
  const me = workspace.members.find((m) => m.userId === userId);
  const partner = workspace.members.find((m) => m.userId !== userId);

  return (
    <Card taped style={{ alignItems: 'center', gap: spacing.md, paddingTop: spacing.xxl }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Avatar path={me?.avatarPath} name={me?.displayName ?? 'You'} size={72} />
        <View style={{ marginLeft: -spacing.md }}>
          {partner ? (
            <Avatar path={partner.avatarPath} name={partner.displayName} size={72} />
          ) : (
            <Avatar path={null} name="?" size={72} />
          )}
        </View>
      </View>
      <Text variant="hand" tone="primary" center>
        {workspace.name}
      </Text>
      <Text tone="muted" center>
        {partner
          ? `${me?.displayName ?? 'You'} & ${partner.displayName}`
          : 'Waiting for your partner to join'}
      </Text>
      {!partner ? (
        <Button label="Invite your partner" onPress={() => router.push('/invite')} />
      ) : null}
    </Card>
  );
}
