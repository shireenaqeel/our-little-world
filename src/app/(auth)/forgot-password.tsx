import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useForm } from 'react-hook-form';

import { FormTextField } from '@/components/form/FormTextField';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { sendPasswordReset } from '@/features/auth/api';
import { forgotSchema, type ForgotValues } from '@/features/auth/schemas';

export default function ForgotPasswordScreen() {
  const { control, handleSubmit, formState } = useForm<ForgotValues>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = handleSubmit(async ({ email }) => {
    // Always continue, so the screen never reveals whether an account exists.
    await sendPasswordReset(email).catch(() => undefined);
    router.replace({ pathname: '/reset-password', params: { email } });
  });

  return (
    <Screen>
      <Text variant="title">Forgot your password?</Text>
      <Text tone="muted">Enter your email and we’ll send you a code to choose a new one.</Text>
      <Card style={{ gap: 16 }}>
        <FormTextField
          control={control}
          name="email"
          label="Email"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          onSubmitEditing={() => onSubmit()}
        />
        <Button label="Send code" onPress={() => onSubmit()} loading={formState.isSubmitting} />
      </Card>
      <Button
        label="Can’t open your email? Use your recovery code"
        variant="secondary"
        onPress={() => router.push('/recover')}
      />
      <Button label="Back to sign in" variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}
