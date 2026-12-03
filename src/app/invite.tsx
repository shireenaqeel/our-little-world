import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useState } from 'react';
import { Share, View } from 'react-native';

import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import {
  useCreateInvitation,
  useLiveInvitation,
  useMyWorkspace,
  useRevokeInvitation,
} from '@/features/workspace/api';
import { confirm } from '@/lib/confirm';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

export default function InviteScreen() {
  const { colors, radii, spacing } = useTheme();
  const toast = useToast((s) => s.show);
  const { data: workspace } = useMyWorkspace();
  const live = useLiveInvitation(workspace?.coupleId);
  const create = useCreateInvitation();
  const revoke = useRevokeInvitation();
  // The code is only ever held in memory on this screen; it can't be read back later.
  const [invite, setInvite] = useState<{ token: string; expiresAt: string } | null>(null);

  const full = (workspace?.members.length ?? 0) >= 2;

  const onCreate = async () => {
    try {
      setInvite(await create.mutateAsync());
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  const onRevoke = async () => {
    if (!(await confirm('Cancel invite?', 'The current code will stop working.', 'Cancel invite')))
      return;
    try {
      await revoke.mutateAsync();
      setInvite(null);
      toast('Invite cancelled.', 'success');
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  const message = invite
    ? `Join me in Our Little World. Open the app, choose “Join your partner” and paste this code: ${invite.token}`
    : '';

  return (
    <Screen>
      <Text variant="title">Invite your partner</Text>

      {full ? (
        <Card>
          <Text>You’re both here already.</Text>
        </Card>
      ) : invite ? (
        <Card taped style={{ gap: spacing.md, paddingTop: spacing.xxl }}>
          <Text tone="muted">
            Share this code with your partner. It works once and expires in 3 days.
          </Text>
          <View
            style={{
              backgroundColor: colors.surfaceAlt,
              borderRadius: radii.md,
              padding: spacing.lg,
              alignItems: 'center',
            }}
          >
            <Text
              variant="heading"
              selectable
              accessibilityLabel={`Invite code ${invite.token.split('').join(' ')}`}
              style={{ letterSpacing: 1 }}
            >
              {invite.token}
            </Text>
          </View>
          <Button
            label="Copy code"
            variant="secondary"
            onPress={async () => {
              await Clipboard.setStringAsync(invite.token);
              toast('Code copied.', 'success');
            }}
          />
          <Button label="Share" onPress={() => Share.share({ message }).catch(() => undefined)} />
          <Button label="Cancel this invite" variant="ghost" onPress={onRevoke} />
        </Card>
      ) : (
        <Card style={{ gap: spacing.md }}>
          <Text tone="muted">
            {live.data
              ? 'You already have an active invite. For your privacy the code can’t be shown again, so create a new one (the old one stops working).'
              : 'Create a one-time code for your partner to join this space.'}
          </Text>
          <Button
            label={live.data ? 'Create a new code' : 'Create invite code'}
            onPress={onCreate}
            loading={create.isPending}
          />
        </Card>
      )}

      <Button label="Done" variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}
