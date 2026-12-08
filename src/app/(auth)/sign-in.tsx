import { zodResolver } from '@hookform/resolvers/zod';
import { Link, router } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';

import { Form } from '@/components/form/Form';
import { FormTextField } from '@/components/form/FormTextField';
import { InstallCard } from '@/components/install/InstallCard';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { resendSignUpCode, signIn } from '@/features/auth/api';
import { signInSchema, type SignInValues } from '@/features/auth/schemas';
import { friendlyError } from '@/lib/errors';

export default function SignInScreen() {
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      await signIn(values.email, values.password);
    } catch (e) {
      if (/email not confirmed/i.test(e instanceof Error ? e.message : '')) {
        await resendSignUpCode(values.email).catch(() => undefined);
        router.push({ pathname: '/verify', params: { email: values.email } });
        return;
      }
      setError(friendlyError(e));
    }
  });

  return (
    <Screen contentStyle={{ justifyContent: 'center', flexGrow: 1 }}>
      <View style={{ gap: 4, marginBottom: 8 }}>
        <Text variant="display" center>
          Our Little World
        </Text>
        <Text variant="hand" tone="primary" center>
          a private little world for two
        </Text>
      </View>

      <Form onSubmit={onSubmit}>
        {(submit) => (
          <Card taped style={{ gap: 16, paddingTop: 28 }}>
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
              name="password"
              label="Password"
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="current-password"
              textContentType="password"
              onSubmitEditing={submit}
            />
            {error ? (
              <Text tone="danger" accessibilityLiveRegion="polite">
                {error}
              </Text>
            ) : null}
            <Button label="Sign in" onPress={submit} loading={formState.isSubmitting} />
            <Link href="/forgot-password" asChild>
              <Button label="Forgot password?" variant="ghost" />
            </Link>
          </Card>
        )}
      </Form>

      <Link href="/sign-up" asChild>
        <Button label="Create an account" variant="secondary" />
      </Link>
      <InstallCard />
    </Screen>
  );
}
