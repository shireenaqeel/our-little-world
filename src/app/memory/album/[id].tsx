import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, useWindowDimensions, View } from 'react-native';

import { EmptyState } from '@/components/feedback/EmptyState';
import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { MemoryTile } from '@/components/memories/MemoryTile';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useAlbums, useDeleteAlbum, useMemories, useSaveAlbum } from '@/features/memories/api';
import { confirm } from '@/lib/confirm';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

export default function AlbumScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, spacing, layout } = useTheme();
  const { width } = useWindowDimensions();
  const albums = useAlbums();
  const album = albums.data?.find((a) => a.id === id);
  const filters = useMemo(() => ({ albumId: id }), [id]);
  const list = useMemories(filters);
  const save = useSaveAlbum();
  const remove = useDeleteAlbum();
  const toast = useToast((s) => s.show);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  const memories = list.data?.pages.flat() ?? [];
  const gap = spacing.sm;
  const tile = Math.floor((Math.min(width, layout.maxContentWidth) - spacing.xl * 2 - gap * 2) / 3);

  if (albums.isPending) return <ActivityIndicator style={{ marginTop: 48 }} />;
  if (!album)
    return (
      <Screen>
        <EmptyState icon="albums-outline" title="This album isn’t here any more" />
      </Screen>
    );

  const startEdit = () => {
    setTitle(album.title);
    setDescription(album.description);
    setEditing(true);
  };

  const onDelete = async () => {
    const ok = await confirm(
      'Delete this album?',
      'The memories in it stay; they just won’t be in an album.',
      'Delete album',
    );
    if (!ok) return;
    try {
      await remove.mutateAsync(album.id);
      router.back();
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: album.title }} />
      {editing ? (
        <Card style={{ gap: spacing.md }}>
          <TextField label="Album name" value={title} onChangeText={setTitle} maxLength={120} />
          <TextField
            label="Description"
            value={description}
            onChangeText={setDescription}
            multiline
            maxLength={2000}
          />
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Button
              label="Save"
              loading={save.isPending}
              disabled={!title.trim()}
              onPress={async () => {
                try {
                  await save.mutateAsync({ id: album.id, title: title.trim(), description });
                  setEditing(false);
                } catch (e) {
                  toast(friendlyError(e), 'error');
                }
              }}
            />
            <Button variant="ghost" label="Cancel" onPress={() => setEditing(false)} />
          </View>
        </Card>
      ) : (
        <View style={{ gap: spacing.sm }}>
          {album.description ? <Text tone="muted">{album.description}</Text> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            <Chip
              role="button"
              icon="add"
              label="Add a memory here"
              onPress={() => router.push({ pathname: '/memory/new', params: { album: album.id } })}
            />
            <Chip role="button" icon="create-outline" label="Rename" onPress={startEdit} />
            <Chip role="button" icon="trash-outline" label="Delete album" onPress={onDelete} />
          </View>
        </View>
      )}

      {list.isPending ? (
        <ActivityIndicator color={colors.primary} />
      ) : memories.length === 0 ? (
        <EmptyState
          icon="images-outline"
          title="This album is empty"
          message="Add a memory here, or pick this album when editing one."
        />
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
          {memories.map((m) => (
            <MemoryTile key={m.id} memory={m} size={tile} />
          ))}
        </View>
      )}
      {list.hasNextPage ? (
        <Button
          variant="ghost"
          label="Load more"
          loading={list.isFetchingNextPage}
          icon={<Ionicons name="chevron-down" size={16} color={colors.primary} />}
          onPress={() => list.fetchNextPage()}
        />
      ) : null}
    </Screen>
  );
}
