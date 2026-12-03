import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';

import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { signOut } from '@/features/auth/api';
import { useMyProfile } from '@/features/profile/api';
import { useAcceptInvitation, useCreateWorkspace } from '@/features/workspace/api';
import { friendlyError } from '@/lib/errors';

const joinErrors = {
  invalid_or_expired: 'That code doesn’t work. It may have expired. Ask for a new one.',
  workspace_full: 'That space already has two people.',
  already_member: 'You’re already in a shared space.',
  rate_limited: 'Too many tries. Please wait 15 minutes and try again.',
} as const;

export default function StartScreen() {
  const { data: profile } = useMyProfile();
  const create = useCreateWorkspace();
  const accept = useAcceptInvitation();
  const [name, setName] = useState('Us');
  const [code, setCode] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);

  const onCreate = async () => {
    setCreateError(null);
    if (!name.trim()) return setCreateError('Give your space a name.');
    try {
      await create.mutateAsync({ name: name.trim(), homeTimezone: profile?.timezone ?? 'UTC' });
    } catch (e) {
      setCreateError(friendlyError(e));
    }
  };

  const onJoin = async () => {
    setJoinError(null);
    const token = code.trim();
    if (token.length !== 22) return setJoinError('Invite codes are 22 characters long.');
    try {
      const result = await accept.mutateAsync(token);
      if ('error' in result) setJoinError(joinErrors[result.error]);
    } catch (e) {
      setJoinError(friendlyError(e));
    }
  };

  const paste = async () => setCode((await Clipboard.getStringAsync()).trim());

  return (
    <Screen>
      <Text variant="title">Your shared space</Text>
      <Text tone="muted">One of you starts the space, then invites the other with a code.</Text>

      <Card taped style={{ gap: 16, paddingTop: 28 }}>
        <Text variant="heading">Start our space</Text>
        <TextField
          label="Name of your space"
          value={name}
          onChangeText={setName}
          maxLength={60}
          error={createError ?? undefined}
        />
        <Button label="Create space" onPress={onCreate} loading={create.isPending} />
      </Card>

      <Card style={{ gap: 16 }}>
        <Text variant="heading">Join your partner</Text>
        <TextField
          label="Invite code"
          value={code}
          onChangeText={setCode}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={22}
          error={joinError ?? undefined}
        />
        <Button label="Paste code" variant="secondary" onPress={paste} />
        <Button label="Join" onPress={onJoin} loading={accept.isPending} />
      </Card>

      <Button label="Sign out" variant="ghost" onPress={() => signOut().catch(() => undefined)} />
    </Screen>
  );
}
