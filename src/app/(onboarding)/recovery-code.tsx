import { Redirect, router } from 'expo-router';

import { Screen } from '@/components/layout/Screen';
import { CreateRecoveryCode } from '@/components/recovery/CreateRecoveryCode';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useRecoveryCodeCreatedAt } from '@/features/auth/recovery';

export default function RecoveryCodeStep() {
  const existing = useRecoveryCodeCreatedAt();

  if (existing.isPending) return null;
  if (existing.data) return <Redirect href="/start" />;

  const next = () => router.replace('/start');

  return (
    <Screen>
      <Text variant="title">A backup way in</Text>
      <Text tone="muted">
        If you ever forget your password and can’t open your email, a recovery code lets you back
        in. Your partner can’t use it without knowing your code.
      </Text>
      <CreateRecoveryCode
        buttonLabel="Make my recovery code"
        doneLabel="I’ve saved it"
        onDone={next}
      />
      <Button label="Skip for now" variant="ghost" onPress={next} />
    </Screen>
  );
}
