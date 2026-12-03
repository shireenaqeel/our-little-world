import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { FormTextField } from '@/components/form/FormTextField';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { signUp } from '@/features/auth/api';
import { signUpSchema, type SignUpValues } from '@/features/auth/schemas';
import { friendlyError } from '@/lib/errors';

export default function SignUpScreen() {
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { displayName: '', email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      await signUp(values);
      router.replace({ pathname: '/verify', params: { email: values.email } });
    } catch (e) {
      setError(friendlyError(e));
    }
  });

  return (
    <Screen>
      <Text variant="title">Create your account</Text>
      <Text tone="muted">This space is private. Only invited emails can sign up.</Text>
      <Card style={{ gap: 16 }}>
        <FormTextField
          control={control}
          name="displayName"
          label="Your name"
          autoComplete="name"
          textContentType="givenName"
        />
        <FormTextField
          control={control}
          name="email"
          label="Email"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
        />
        <FormTextField
          control={control}
          name="password"
          label="Password"
          hint="At least 10 characters, with letters and numbers."
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          textContentType="newPassword"
          onSubmitEditing={() => onSubmit()}
        />
        {error ? (
          <Text tone="danger" accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
        <Button
          label="Create account"
          onPress={() => onSubmit()}
          loading={formState.isSubmitting}
        />
      </Card>
      <Button label="I already have an account" variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}
