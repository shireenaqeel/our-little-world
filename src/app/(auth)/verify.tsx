import { zodResolver } from '@hookform/resolvers/zod';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';

import { useToast } from '@/components/feedback/Toast';
import { FormTextField } from '@/components/form/FormTextField';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { resendSignUpCode, verifySignUp } from '@/features/auth/api';
import { verifySchema, type VerifyValues } from '@/features/auth/schemas';
import { friendlyError } from '@/lib/errors';

const RESEND_SECONDS = 60;

export default function VerifyScreen() {
  const { email } = useLocalSearchParams<{ email?: string }>();
  const toast = useToast((s) => s.show);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(RESEND_SECONDS);
  const { control, handleSubmit, formState } = useForm<VerifyValues>({
    resolver: zodResolver(verifySchema),
    defaultValues: { code: '' },
  });

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  if (!email) {
    router.replace('/sign-in');
    return null;
  }

  const onSubmit = handleSubmit(async ({ code }) => {
    setError(null);
    try {
      await verifySignUp(email, code);
      // Signed in: the root navigator moves on to onboarding.
    } catch (e) {
      setError(friendlyError(e));
    }
  });

  const resend = async () => {
    try {
      await resendSignUpCode(email);
      setCooldown(RESEND_SECONDS);
      toast('A new code is on its way.', 'success');
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  return (
    <Screen>
      <Text variant="title">Check your email</Text>
      <Text tone="muted">We sent a 6-digit code to {email}.</Text>
      <Card style={{ gap: 16 }}>
        <FormTextField
          control={control}
          name="code"
          label="Code"
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          maxLength={6}
          onSubmitEditing={() => onSubmit()}
        />
        {error ? (
          <Text tone="danger" accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
        <Button label="Confirm" onPress={() => onSubmit()} loading={formState.isSubmitting} />
      </Card>
      <Button
        label={cooldown > 0 ? `Send a new code in ${cooldown}s` : 'Send a new code'}
        variant="ghost"
        disabled={cooldown > 0}
        onPress={resend}
      />
    </Screen>
  );
}
