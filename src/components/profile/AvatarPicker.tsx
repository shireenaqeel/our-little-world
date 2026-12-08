import * as ImagePicker from 'expo-image-picker';
import { Pressable, View } from 'react-native';

import { useToast } from '@/components/feedback/Toast';
import { Avatar } from '@/components/ui/Avatar';
import { Text } from '@/components/ui/Text';
import { useUploadAvatar, type Profile } from '@/features/profile/api';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

export function AvatarPicker({ profile }: { profile: Profile }) {
  const { spacing } = useTheme();
  const upload = useUploadAvatar();
  const toast = useToast((s) => s.show);

  const pick = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 1,
      exif: false,
    });
    const asset = result.assets?.[0];
    if (result.canceled || !asset) return;
    try {
      await upload.mutateAsync({ uri: asset.uri, previousPath: profile.avatar_path });
      toast('Photo updated.', 'success');
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Change profile photo"
      onPress={pick}
      disabled={upload.isPending}
      style={{ alignItems: 'center', gap: spacing.sm, opacity: upload.isPending ? 0.6 : 1 }}
    >
      <Avatar path={profile.avatar_path} name={profile.display_name || '?'} size={96} />
      <View>
        <Text variant="small" tone="primary" strong>
          {upload.isPending ? 'Uploading…' : profile.avatar_path ? 'Change photo' : 'Add a photo'}
        </Text>
      </View>
    </Pressable>
  );
}
