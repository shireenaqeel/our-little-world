import { zodResolver } from '@hookform/resolvers/zod';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { Form } from '@/components/form/Form';
import { FormTextField } from '@/components/form/FormTextField';
import { Screen } from '@/components/layout/Screen';
import { RecoveryCodeDisplay } from '@/components/recovery/RecoveryCodeDisplay';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { signIn } from '@/features/auth/api';
import { resetWithRecoveryCode } from '@/features/auth/recovery';
import { recoverSchema, type RecoverValues } from '@/features/auth/schemas';
import { friendlyError } from '@/lib/errors';

export default function RecoverScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ code: string; email: string; password: string } | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const { control, handleSubmit, formState } = useForm<RecoverValues>({
    resolver: zodResolver(recoverSchema),
    defaultValues: { email: params.email ?? '', code: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      const code = await resetWithRecoveryCode(values.email, values.code, values.password);
      setDone({ code, email: values.email, password: values.password });
    } catch (e) {
      setError(friendlyError(e));
    }
  });

  if (done) {
    const continueIn = async () => {
      setSigningIn(true);
      try {
        await signIn(done.email, done.password);
      } catch {
        setSigningIn(false);
        router.replace('/sign-in');
      }
    };
    return (
      <Screen>
        <Text variant="title">Password changed</Text>
        <Text tone="muted">
          Your old recovery code has been used up, so here’s a new one. You’ve also been signed out
          on every other device.
        </Text>
        <RecoveryCodeDisplay
          code={done.code}
          doneLabel="I’ve saved it, sign me in"
          onDone={continueIn}
          loading={signingIn}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <Text variant="title">Use your recovery code</Text>
      <Text tone="muted">Enter your email, the recovery code you saved, and a new password.</Text>
      <Form onSubmit={onSubmit}>
        {(submit) => (
          <Card style={{ gap: 16 }}>
            <FormTextField
              control={control}
              name="email"
              label="Email"
              autoCapitalize="none"
              autoComplete="username"
              keyboardType="email-address"
              textContentType="username"
            />
            <FormTextField
              control={control}
              name="code"
              label="Recovery code"
              placeholder="ABCD-EFGH-JKLM"
              autoCapitalize="characters"
              autoCorrect={false}
              autoComplete="off"
              spellCheck={false}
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
            <Button label="Set new password" onPress={submit} loading={formState.isSubmitting} />
          </Card>
        )}
      </Form>
      <Button label="Back to sign in" variant="ghost" onPress={() => router.replace('/sign-in')} />
    </Screen>
  );
}
