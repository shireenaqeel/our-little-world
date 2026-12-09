import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { EmptyState } from '@/components/feedback/EmptyState';
import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { IconButton } from '@/components/ui/IconButton';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import {
  useCollections,
  useDeleteCollection,
  useSaveCollection,
  type Collection,
} from '@/features/inspiration/api';
import { confirm } from '@/lib/confirm';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

export default function CollectionsScreen() {
  const { spacing } = useTheme();
  const collections = useCollections();
  const save = useSaveCollection();
  const remove = useDeleteCollection();
  const toast = useToast((s) => s.show);
  const [title, setTitle] = useState('');
  const [editing, setEditing] = useState<{ id: string; title: string } | null>(null);

  const onDelete = async (c: Collection) => {
    const ok = await confirm(
      `Delete “${c.title}”?`,
      'The ideas in it stay on your board.',
      'Delete collection',
    );
    if (ok) remove.mutate(c.id);
  };

  return (
    <Screen edges={['bottom']}>
      <Text tone="muted">
        Group ideas into collections, like “Anniversary trip” or “Things to cook”.
      </Text>
      <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-end' }}>
        <View style={{ flex: 1 }}>
          <TextField label="New collection" value={title} onChangeText={setTitle} maxLength={80} />
        </View>
        <Button
          label="Add"
          disabled={!title.trim()}
          loading={save.isPending && !editing}
          onPress={async () => {
            try {
              await save.mutateAsync({ title: title.trim() });
              setTitle('');
            } catch (e) {
              toast(friendlyError(e), 'error');
            }
          }}
        />
      </View>

      {collections.isPending ? (
        <ActivityIndicator />
      ) : !collections.data?.length ? (
        <EmptyState icon="albums-outline" title="No collections yet" />
      ) : (
        <Card style={{ paddingVertical: 4 }}>
          {collections.data.map((c) =>
            editing?.id === c.id ? (
              <View key={c.id} style={{ gap: spacing.sm, paddingVertical: spacing.sm }}>
                <TextField
                  label="Name"
                  value={editing.title}
                  onChangeText={(t) => setEditing({ id: c.id, title: t })}
                  maxLength={80}
                />
                <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                  <Button
                    label="Save"
                    disabled={!editing.title.trim()}
                    onPress={async () => {
                      await save.mutateAsync({ id: c.id, title: editing.title.trim() });
                      setEditing(null);
                    }}
                  />
                  <Button variant="ghost" label="Cancel" onPress={() => setEditing(null)} />
                </View>
              </View>
            ) : (
              <View
                key={c.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing.sm,
                  minHeight: 52,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text strong>{c.title}</Text>
                  <Text variant="caption" tone="muted">
                    {c.count} {c.count === 1 ? 'idea' : 'ideas'}
                  </Text>
                </View>
                <IconButton
                  icon="create-outline"
                  label={`Rename ${c.title}`}
                  onPress={() => setEditing({ id: c.id, title: c.title })}
                />
                <IconButton
                  icon="trash-outline"
                  label={`Delete ${c.title}`}
                  onPress={() => onDelete(c)}
                />
              </View>
            ),
          )}
        </Card>
      )}
    </Screen>
  );
}
