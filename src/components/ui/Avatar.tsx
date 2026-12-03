import { Image } from 'expo-image';
import { View } from 'react-native';

import { useSignedUrl } from '@/features/profile/api';
import { useTheme } from '@/theme/ThemeProvider';

import { Text } from './Text';

type AvatarProps = { path: string | null | undefined; name: string; size?: number };

export function Avatar({ path, name, size = 56 }: AvatarProps) {
  const { colors } = useTheme();
  const { data: url } = useSignedUrl('avatars', path);
  const initial = name.trim().charAt(0).toUpperCase() || '·';

  return (
    <View
      accessibilityLabel={`${name}'s photo`}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.accentLavender,
        borderWidth: 3,
        borderColor: colors.surface,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {url ? (
        <Image source={{ uri: url }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
      ) : (
        <Text
          variant="heading"
          style={{ color: colors.text, fontSize: size * 0.4, lineHeight: size * 0.5 }}
        >
          {initial}
        </Text>
      )}
    </View>
  );
}
