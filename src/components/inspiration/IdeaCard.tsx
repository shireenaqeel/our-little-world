import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { MediaImage } from '@/components/media/MediaImage';
import { Text } from '@/components/ui/Text';
import {
  PROVIDERS,
  hostOf,
  statusLabel,
  type Idea,
  type Preview,
} from '@/features/inspiration/api';
import { useTheme } from '@/theme/ThemeProvider';

export const ideaImagePath = (idea: Pick<Idea, 'photo_path' | 'preview'>) =>
  idea.photo_path ?? idea.preview?.thumbnail_path ?? null;

/** A grid card. `imageUrl` is pre-signed by the board so the grid signs in one request. */
export function IdeaCard({
  idea,
  width,
  imageUrl,
}: {
  idea: Idea;
  width: number;
  imageUrl: string | null;
}) {
  const { colors, radii, spacing } = useTheme();
  const host = hostOf(idea.url);
  const provider = PROVIDERS[idea.provider];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${idea.title}. ${statusLabel(idea.status)}${host ? `. From ${host}` : ''}`}
      onPress={() => router.push(`/idea/${idea.id}`)}
      style={({ pressed }) => ({
        width,
        borderRadius: radii.lg,
        overflow: 'hidden',
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      {imageUrl ? (
        <MediaImage url={imageUrl} style={{ width: '100%', aspectRatio: 4 / 3 }} />
      ) : (
        <View
          style={{
            width: '100%',
            aspectRatio: 4 / 3,
            backgroundColor: colors.surfaceAlt,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 4,
          }}
        >
          <Ionicons
            name={
              (idea.url ? provider.icon : 'bulb-outline') as React.ComponentProps<
                typeof Ionicons
              >['name']
            }
            size={28}
            color={colors.primary}
          />
          {host ? (
            <Text variant="caption" tone="muted" numberOfLines={1} style={{ paddingHorizontal: 8 }}>
              {host}
            </Text>
          ) : null}
        </View>
      )}
      <View style={{ padding: spacing.sm, gap: 2 }}>
        <Text variant="small" strong numberOfLines={2}>
          {idea.title}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {statusLabel(idea.status)}
          {idea.url ? ` · ${provider.label}` : ''}
        </Text>
      </View>
    </Pressable>
  );
}

/** The preview shown while saving a link: title, site and thumbnail, or a plain fallback. */
export function PreviewCard({
  url,
  preview,
  loading,
}: {
  url: string;
  preview: Preview | null;
  loading?: boolean;
}) {
  const { colors, radii, spacing } = useTheme();
  const host = hostOf(url);
  const p = PROVIDERS[preview?.provider ?? 'web'];
  return (
    <View
      accessibilityLabel={
        loading
          ? 'Fetching a preview'
          : preview?.title
            ? `Preview: ${preview.title}, ${preview.site_name ?? host}`
            : `No preview available for ${host}`
      }
      style={{
        flexDirection: 'row',
        gap: spacing.md,
        padding: spacing.sm,
        borderRadius: radii.lg,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
        alignItems: 'center',
      }}
    >
      {preview?.thumbnail_path ? (
        <MediaImage
          path={preview.thumbnail_path}
          style={{ width: 72, height: 72, borderRadius: radii.md }}
        />
      ) : (
        <View
          style={{
            width: 72,
            height: 72,
            borderRadius: radii.md,
            backgroundColor: colors.surfaceAlt,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons
            name={p.icon as React.ComponentProps<typeof Ionicons>['name']}
            size={28}
            color={colors.primary}
          />
        </View>
      )}
      <View style={{ flex: 1, gap: 2 }}>
        <Text strong numberOfLines={2}>
          {loading ? 'Getting a preview…' : (preview?.title ?? host ?? url)}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {[preview?.site_name ?? p.label, preview?.author_name].filter(Boolean).join(' · ')}
        </Text>
        {!loading && preview?.status === 'unavailable' ? (
          <Text variant="caption" tone="muted">
            No preview for this one. The link still works.
          </Text>
        ) : null}
      </View>
    </View>
  );
}
