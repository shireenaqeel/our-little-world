import { useVideoPlayer, VideoView } from 'expo-video';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

/** Plays a video from a signed URL. Nothing plays until the person taps play. */
export function VideoClip({
  url,
  label,
  style,
}: {
  url: string;
  label: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const player = useVideoPlayer(url, (p) => {
    p.loop = false;
    p.muted = false;
  });
  return (
    <View style={[{ backgroundColor: colors.surfaceAlt }, style]}>
      <VideoView
        player={player}
        accessibilityLabel={label}
        style={{ width: '100%', height: '100%' }}
        contentFit="contain"
        nativeControls
      />
    </View>
  );
}
