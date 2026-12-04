import { zodResolver } from '@hookform/resolvers/zod';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { FormTextField } from '@/components/form/FormTextField';
import { Screen } from '@/components/layout/Screen';
import { AvatarPicker } from '@/components/profile/AvatarPicker';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { signOut } from '@/features/auth/api';
import { useMyProfile, useUpdateProfile } from '@/features/profile/api';
import { profileSchema, type ProfileValues } from '@/features/profile/schemas';
import { friendlyError } from '@/lib/errors';
import { deviceTimezone } from '@/lib/timezone';

export default function ProfileSetupScreen() {
  const { data: profile } = useMyProfile();
  const update = useUpdateProfile();
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    values: {
      displayName: profile?.display_name ?? '',
      timezone:
        profile?.timezone && profile.timezone !== 'UTC' ? profile.timezone : deviceTimezone(),
    },
  });

  if (!profile) return null;
  if (profile.onboarded_at) return <Redirect href="/recovery-code" />;

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      await update.mutateAsync({
        display_name: values.displayName,
        timezone: values.timezone,
        onboarded_at: new Date().toISOString(),
      });
      router.replace('/recovery-code');
    } catch (e) {
      setError(friendlyError(e));
    }
  });

  return (
    <Screen>
      <Text variant="title">A little about you</Text>
      <Text tone="muted">Your partner will see your name and photo.</Text>
      <Card taped style={{ gap: 16, paddingTop: 28 }}>
        <AvatarPicker profile={profile} />
        <FormTextField control={control} name="displayName" label="Your name" autoComplete="name" />
        <FormTextField
          control={control}
          name="timezone"
          label="Your timezone"
          hint="Used for reminders and dates. Detected from your phone."
          autoCapitalize="none"
          autoCorrect={false}
        />
        {error ? (
          <Text tone="danger" accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
        <Button label="Continue" onPress={() => onSubmit()} loading={formState.isSubmitting} />
      </Card>
      <Button label="Sign out" variant="ghost" onPress={() => signOut().catch(() => undefined)} />
    </Screen>
  );
}
