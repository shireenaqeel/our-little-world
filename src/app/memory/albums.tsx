import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useAlbums, useSaveAlbum } from '@/features/memories/api';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

export default function AlbumsScreen() {
  const { colors, spacing, radii } = useTheme();
  const albums = useAlbums();
  const save = useSaveAlbum();
  const toast = useToast((s) => s.show);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [adding, setAdding] = useState(false);

  const create = async () => {
    if (!title.trim()) return;
    try {
      const id = await save.mutateAsync({ title: title.trim(), description: description.trim() });
      setTitle('');
      setDescription('');
      setAdding(false);
      router.push(`/memory/album/${id}`);
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  return (
    <Screen edges={['bottom']}>
      {adding ? (
        <Card style={{ gap: spacing.md }}>
          <TextField
            label="Album name"
            value={title}
            onChangeText={setTitle}
            maxLength={120}
            autoFocus
          />
          <TextField
            label="Description (optional)"
            value={description}
            onChangeText={setDescription}
            maxLength={2000}
            multiline
          />
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Button
              label="Create album"
              onPress={create}
              loading={save.isPending}
              disabled={!title.trim()}
            />
            <Button variant="ghost" label="Cancel" onPress={() => setAdding(false)} />
          </View>
        </Card>
      ) : (
        <Button
          label="New album"
          icon={<Ionicons name="add" size={18} color={colors.onPrimary} />}
          onPress={() => setAdding(true)}
        />
      )}

      {albums.isPending ? (
        <ActivityIndicator color={colors.primary} />
      ) : albums.isError ? (
        <ErrorState onRetry={() => albums.refetch()} />
      ) : albums.data.length === 0 ? (
        <EmptyState
          icon="albums-outline"
          title="No albums yet"
          message="Group memories from a trip, a year or anything you like."
        />
      ) : (
        <View style={{ gap: spacing.sm }}>
          {albums.data.map((a) => (
            <Pressable
              key={a.id}
              accessibilityRole="button"
              accessibilityLabel={`${a.title}, ${a.count} ${a.count === 1 ? 'memory' : 'memories'}`}
              onPress={() => router.push(`/memory/album/${a.id}`)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.md,
                padding: spacing.md,
                borderRadius: radii.lg,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.surface,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: radii.md,
                  backgroundColor: colors.surfaceAlt,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="albums" size={22} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text strong>{a.title}</Text>
                <Text variant="small" tone="muted" numberOfLines={1}>
                  {a.count} {a.count === 1 ? 'memory' : 'memories'}
                  {a.description ? ` · ${a.description}` : ''}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          ))}
        </View>
      )}
    </Screen>
  );
}
