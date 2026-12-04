import { zodResolver } from '@hookform/resolvers/zod';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { Form } from '@/components/form/Form';
import { FormTextField } from '@/components/form/FormTextField';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { resetPassword } from '@/features/auth/api';
import { resetSchema, type ResetValues } from '@/features/auth/schemas';
import { friendlyError } from '@/lib/errors';

export default function ResetPasswordScreen() {
  const { email } = useLocalSearchParams<{ email?: string }>();
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { code: '', password: '' },
  });

  if (!email) {
    router.replace('/forgot-password');
    return null;
  }

  const onSubmit = handleSubmit(async ({ code, password }) => {
    setError(null);
    try {
      await resetPassword(email, code, password);
    } catch (e) {
      setError(friendlyError(e));
    }
  });

  return (
    <Screen>
      <Text variant="title">Choose a new password</Text>
      <Text tone="muted">If {email} has an account, a 6-digit code is on its way.</Text>
      <Form onSubmit={onSubmit} username={email}>
        {(submit) => (
          <Card style={{ gap: 16 }}>
            <FormTextField
              control={control}
              name="code"
              label="Code"
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              maxLength={6}
            />
            <FormTextField
              control={control}
              name="password"
              label="New password"
              hint="At least 10 characters, with letters and numbers."
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="new-password"
              textContentType="newPassword"
              onSubmitEditing={submit}
            />
            {error ? (
              <Text tone="danger" accessibilityLiveRegion="polite">
                {error}
              </Text>
            ) : null}
            <Button label="Save password" onPress={submit} loading={formState.isSubmitting} />
          </Card>
        )}
      </Form>
      <Button
        label="No email? Use your recovery code"
        variant="ghost"
        onPress={() => router.push({ pathname: '/recover', params: { email } })}
      />
    </Screen>
  );
}
