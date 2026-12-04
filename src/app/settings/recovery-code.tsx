import { router } from 'expo-router';

import { Screen } from '@/components/layout/Screen';
import { CreateRecoveryCode } from '@/components/recovery/CreateRecoveryCode';
import { Text } from '@/components/ui/Text';
import { useRecoveryCodeCreatedAt } from '@/features/auth/recovery';

export default function RecoveryCodeSettings() {
  const { data: createdAt, isPending } = useRecoveryCodeCreatedAt();

  return (
    <Screen edges={['bottom']}>
      <Text tone="muted">
        {isPending
          ? ' '
          : createdAt
            ? `Your current code was made on ${new Date(createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}. Making a new one stops the old one from working.`
            : 'You don’t have a recovery code yet. It lets you back in if you forget your password and can’t open your email.'}
      </Text>
      <CreateRecoveryCode
        buttonLabel={createdAt ? 'Make a new code' : 'Make my recovery code'}
        doneLabel="I’ve saved it"
        onDone={() => router.back()}
      />
    </Screen>
  );
}
