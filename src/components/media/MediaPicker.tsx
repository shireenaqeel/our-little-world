import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Platform, Pressable, ScrollView, View } from 'react-native';

import { useToast } from '@/components/feedback/Toast';
import { MediaImage } from '@/components/media/MediaImage';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { assetProblem, MAX_VIDEO_MS, type PickedAsset } from '@/lib/media';
import { useTheme } from '@/theme/ThemeProvider';

export type ExistingMedia = {
  id: string;
  thumbUrl: string | null;
  /** Storage path, signed on demand when there's no thumbnail URL. */
  path?: string | null;
  kind: 'image' | 'video';
};

type MediaPickerProps = {
  existing?: ExistingMedia[];
  onRemoveExisting?: (id: string) => void;
  picked: PickedAsset[];
  onChange: (assets: PickedAsset[]) => void;
  max?: number;
  allowVideo?: boolean;
  label?: string;
};

/** Choose photos (and videos) from the library or camera, with previews. */
export function MediaPicker({
  existing = [],
  onRemoveExisting,
  picked,
  onChange,
  max = 10,
  allowVideo = true,
  label = 'Photos and videos',
}: MediaPickerProps) {
  const { colors, radii, spacing } = useTheme();
  const toast = useToast((s) => s.show);
  const room = max - existing.length - picked.length;

  const accept = (assets: ImagePicker.ImagePickerAsset[]) => {
    const ok: PickedAsset[] = [];
    for (const a of assets) {
      const problem = assetProblem(a);
      if (problem) toast(problem, 'error');
      else ok.push(a);
    }
    onChange([...picked, ...ok].slice(0, max - existing.length));
  };

  const fromLibrary = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: allowVideo ? ['images', 'videos'] : ['images'],
      allowsMultipleSelection: true,
      selectionLimit: room,
      quality: 1,
      exif: false,
      videoMaxDuration: MAX_VIDEO_MS / 1000,
    });
    if (!result.canceled) accept(result.assets);
  };

  const fromCamera = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      toast('Camera access is off. You can turn it on in Settings.', 'info');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 1, exif: false });
    if (!result.canceled) accept(result.assets);
  };

  const tile = { width: 88, height: 88, borderRadius: radii.md, overflow: 'hidden' as const };

  return (
    <View style={{ gap: spacing.sm }}>
      <Text variant="small" strong>
        {label}
      </Text>
      {existing.length + picked.length > 0 ? (
        <ScrollView horizontal contentContainerStyle={{ gap: spacing.sm }}>
          {existing.map((m, i) => (
            <View key={m.id}>
              <MediaImage
                url={m.thumbUrl}
                path={m.path}
                video={m.kind === 'video'}
                style={tile}
                label={`Saved ${m.kind === 'video' ? 'video' : 'photo'} ${i + 1}`}
              />
              {onRemoveExisting ? (
                <RemoveButton
                  label={`Remove saved ${m.kind === 'video' ? 'video' : 'photo'} ${i + 1}`}
                  onPress={() => onRemoveExisting(m.id)}
                />
              ) : null}
            </View>
          ))}
          {picked.map((a, i) => (
            <View key={a.uri}>
              <View style={[tile, { backgroundColor: colors.surfaceAlt }]}>
                {a.type === 'video' ? (
                  <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="videocam" size={28} color={colors.primary} />
                  </View>
                ) : (
                  <Image
                    source={{ uri: a.uri }}
                    style={{ width: '100%', height: '100%' }}
                    contentFit="cover"
                    accessibilityLabel={`New photo ${i + 1}`}
                  />
                )}
              </View>
              <RemoveButton
                label={`Remove new ${a.type === 'video' ? 'video' : 'photo'} ${i + 1}`}
                onPress={() => onChange(picked.filter((p) => p.uri !== a.uri))}
              />
            </View>
          ))}
        </ScrollView>
      ) : null}
      {room > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          <Button
            variant="secondary"
            label={allowVideo ? 'Choose photos or videos' : 'Choose photos'}
            icon={<Ionicons name="images-outline" size={18} color={colors.text} />}
            onPress={fromLibrary}
          />
          {Platform.OS !== 'web' ? (
            <Button
              variant="secondary"
              label="Take a photo"
              icon={<Ionicons name="camera-outline" size={18} color={colors.text} />}
              onPress={fromCamera}
            />
          ) : null}
        </View>
      ) : (
        <Text variant="small" tone="muted">
          That’s the most for one memory ({max}).
        </Text>
      )}
      {allowVideo ? (
        <Text variant="small" tone="muted">
          Videos up to a minute and 50 MB. Photos are resized and their location data is removed.
        </Text>
      ) : null}
    </View>
  );
}

function RemoveButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={10}
      style={{
        position: 'absolute',
        top: 4,
        right: 4,
        width: 26,
        height: 26,
        borderRadius: 13,
        backgroundColor: colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons name="close" size={16} color={colors.text} />
    </Pressable>
  );
}
