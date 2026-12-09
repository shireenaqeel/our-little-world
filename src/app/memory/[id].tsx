import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, useWindowDimensions, View } from 'react-native';

import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { MediaImage } from '@/components/media/MediaImage';
import { VideoClip } from '@/components/media/VideoClip';
import { Chip } from '@/components/ui/Chip';
import { IconButton } from '@/components/ui/IconButton';
import { Text } from '@/components/ui/Text';
import { useUserId } from '@/features/auth/auth-store';
import { useAlbums, useDeleteMemory, useMemory, useToggleFavourite } from '@/features/memories/api';
import { useMyWorkspace } from '@/features/workspace/api';
import { confirm } from '@/lib/confirm';
import { formatDate } from '@/lib/dates';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

export default function MemoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { spacing, radii, layout } = useTheme();
  const { width } = useWindowDimensions();
  const userId = useUserId();
  const workspace = useMyWorkspace();
  const memory = useMemory(id);
  const albums = useAlbums();
  const favourite = useToggleFavourite();
  const remove = useDeleteMemory();
  const toast = useToast((s) => s.show);
  const [page, setPage] = useState(0);

  if (memory.isPending) return <ActivityIndicator style={{ marginTop: 48 }} />;
  if (memory.isError) return <ErrorState onRetry={() => memory.refetch()} />;
  const m = memory.data;
  if (!m)
    return (
      <Screen>
        <EmptyState icon="help-circle-outline" title="This memory isn’t here any more" />
      </Screen>
    );

  const mediaWidth = Math.min(width, layout.maxContentWidth) - spacing.xl * 2;
  const mediaHeight = Math.round(mediaWidth * 0.8);
  const isAuthor = m.created_by === userId;
  const canEdit = isAuthor || m.visibility === 'shared';
  const author = workspace.data?.members.find((x) => x.userId === m.created_by)?.displayName;
  const album = albums.data?.find((a) => a.id === m.album_id);

  const onDelete = async () => {
    const ok = await confirm(
      'Delete this memory?',
      'Its photos and videos are deleted too, for both of you. This can’t be undone.',
      'Delete',
    );
    if (!ok) return;
    try {
      await remove.mutateAsync(m);
      toast('Memory deleted.', 'success');
      router.back();
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen
        options={{
          title: m.title || 'Memory',
          headerRight: () => (
            <View style={{ flexDirection: 'row' }}>
              <IconButton
                icon={m.favourite ? 'heart' : 'heart-outline'}
                tone="primary"
                label={m.favourite ? 'Remove from favourites' : 'Add to favourites'}
                selected={m.favourite}
                onPress={() => favourite.mutate({ id: m.id, favourite: !m.favourite })}
              />
              {canEdit ? (
                <IconButton
                  icon="create-outline"
                  tone="primary"
                  label="Edit memory"
                  onPress={() => router.push(`/memory/edit/${m.id}`)}
                />
              ) : null}
            </View>
          ),
        }}
      />

      {m.media.length ? (
        <View style={{ gap: spacing.xs }}>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) =>
              setPage(Math.round(e.nativeEvent.contentOffset.x / mediaWidth))
            }
            onScroll={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / mediaWidth))}
            scrollEventThrottle={64}
            style={{ borderRadius: radii.lg }}
          >
            {m.media.map((media, i) =>
              media.kind === 'video' && media.url ? (
                <VideoClip
                  key={media.id}
                  url={media.url}
                  label={`Video ${i + 1} of ${m.media.length}`}
                  style={{ width: mediaWidth, height: mediaHeight }}
                />
              ) : (
                <MediaImage
                  key={media.id}
                  url={media.url}
                  contentFit="contain"
                  label={`Photo ${i + 1} of ${m.media.length}${m.title ? `: ${m.title}` : ''}`}
                  style={{ width: mediaWidth, height: mediaHeight }}
                />
              ),
            )}
          </ScrollView>
          {m.media.length > 1 ? (
            <Text variant="caption" tone="muted" center>
              {page + 1} of {m.media.length} · swipe for more
            </Text>
          ) : null}
        </View>
      ) : null}

      <View style={{ gap: spacing.xs }}>
        {m.title ? <Text variant="title">{m.title}</Text> : null}
        <Text tone="muted">
          {formatDate(m.happened_on)}
          {m.location_name ? ` · ${m.location_name}` : ''}
        </Text>
      </View>

      {m.caption ? <Text>{m.caption}</Text> : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
        {m.kind === 'keepsake' ? <Meta icon="ticket-outline" text="Keepsake" /> : null}
        {m.visibility === 'private' ? (
          <Meta icon="lock-closed-outline" text="Only you can see this" />
        ) : null}
        {album ? <Meta icon="albums-outline" text={album.title} /> : null}
        {author ? <Meta icon="person-outline" text={`Added by ${author}`} /> : null}
      </View>

      {m.tags.length ? (
        <Text tone="primary" accessibilityLabel={`Tags: ${m.tags.map((t) => t.name).join(', ')}`}>
          {m.tags.map((t) => `#${t.name}`).join('  ')}
        </Text>
      ) : null}

      {isAuthor ? (
        <View style={{ marginTop: spacing.lg }}>
          <Chip role="button" icon="trash-outline" label="Delete memory" onPress={onDelete} />
        </View>
      ) : null}
    </Screen>
  );
}

function Meta({
  icon,
  text,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  text: string;
}) {
  const { colors, spacing } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
      <Ionicons name={icon} size={16} color={colors.textMuted} />
      <Text variant="small" tone="muted">
        {text}
      </Text>
    </View>
  );
}
