import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { useToast } from '@/components/feedback/Toast';
import { FormTextField } from '@/components/form/FormTextField';
import { Screen } from '@/components/layout/Screen';
import { AvatarPicker } from '@/components/profile/AvatarPicker';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { useMyProfile, useUpdateProfile } from '@/features/profile/api';
import { profileSchema, type ProfileValues } from '@/features/profile/schemas';
import { friendlyError } from '@/lib/errors';

export default function EditProfileScreen() {
  const { data: profile } = useMyProfile();
  const update = useUpdateProfile();
  const toast = useToast((s) => s.show);
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    values: { displayName: profile?.display_name ?? '', timezone: profile?.timezone ?? 'UTC' },
  });

  if (!profile) return null;

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      await update.mutateAsync({ display_name: values.displayName, timezone: values.timezone });
      toast('Profile saved.', 'success');
      router.back();
    } catch (e) {
      setError(friendlyError(e));
    }
  });

  return (
    <Screen edges={['bottom']}>
      <Card style={{ gap: 16 }}>
        <AvatarPicker profile={profile} />
        <FormTextField control={control} name="displayName" label="Your name" />
        <FormTextField
          control={control}
          name="timezone"
          label="Your timezone"
          autoCapitalize="none"
          autoCorrect={false}
        />
        {error ? (
          <Text tone="danger" accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
        <Button label="Save" onPress={() => onSubmit()} loading={formState.isSubmitting} />
      </Card>
    </Screen>
  );
}
