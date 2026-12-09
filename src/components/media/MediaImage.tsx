import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, type ImageStyle } from 'expo-image';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useSignedUrl } from '@/features/profile/api';
import { MEDIA_BUCKET } from '@/lib/media';
import { useTheme } from '@/theme/ThemeProvider';

type MediaImageProps = {
  /** A path in the private media bucket. */
  path?: string | null;
  /** An already-signed URL (lists sign many at once). */
  url?: string | null;
  label?: string;
  style?: StyleProp<ViewStyle>;
  contentFit?: 'cover' | 'contain';
  video?: boolean;
};

/** A private photo, shown through a short-lived signed URL. */
export function MediaImage({
  path,
  url,
  label,
  style,
  contentFit = 'cover',
  video,
}: MediaImageProps) {
  const { colors } = useTheme();
  const signed = useSignedUrl(MEDIA_BUCKET, url ? null : path);
  const src = url ?? signed.data ?? null;

  return (
    <View
      accessible={!!label}
      accessibilityRole={label ? 'image' : undefined}
      accessibilityLabel={label}
      style={[{ backgroundColor: colors.surfaceAlt, overflow: 'hidden' }, style]}
    >
      {src ? (
        <Image
          source={{ uri: src }}
          style={{ width: '100%', height: '100%' } as ImageStyle}
          contentFit={contentFit}
          transition={120}
          cachePolicy="memory-disk"
          recyclingKey={path ?? src}
        />
      ) : null}
      {video ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            inset: 0,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: colors.overlay,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="play" size={18} color="#ffffff" />
          </View>
        </View>
      ) : null}
    </View>
  );
}
