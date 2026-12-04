import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { Form } from '@/components/form/Form';
import { FormTextField } from '@/components/form/FormTextField';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/auth-store';
import { useCreateRecoveryCode, useRefreshRecoveryStatus } from '@/features/auth/recovery';
import { confirmPasswordSchema, type ConfirmPasswordValues } from '@/features/auth/schemas';
import { friendlyError } from '@/lib/errors';

import { RecoveryCodeDisplay } from './RecoveryCodeDisplay';

type Props = { buttonLabel: string; doneLabel: string; onDone: () => void };

export function CreateRecoveryCode({ buttonLabel, doneLabel, onDone }: Props) {
  const email = useAuth((s) => s.session?.user.email);
  const create = useCreateRecoveryCode();
  const refreshStatus = useRefreshRecoveryStatus();
  const [code, setCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState, reset } = useForm<ConfirmPasswordValues>({
    resolver: zodResolver(confirmPasswordSchema),
    defaultValues: { password: '' },
  });

  if (code) {
    const finish = () => {
      void refreshStatus();
      onDone();
    };
    return <RecoveryCodeDisplay code={code} doneLabel={doneLabel} onDone={finish} />;
  }

  const onSubmit = handleSubmit(async ({ password }) => {
    setError(null);
    try {
      setCode(await create.mutateAsync(password));
      reset();
    } catch (e) {
      setError(friendlyError(e));
    }
  });

  return (
    <Form onSubmit={onSubmit} username={email}>
      {(submit) => (
        <Card style={{ gap: 16 }}>
          <FormTextField
            control={control}
            name="password"
            label="Your password"
            hint="To keep your account safe, confirm it’s you."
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
          <Button label={buttonLabel} onPress={submit} loading={formState.isSubmitting} />
        </Card>
      )}
    </Form>
  );
}
