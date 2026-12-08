import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { DateField } from '@/components/form/DateField';
import { EmptyState } from '@/components/feedback/EmptyState';
import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { MediaPicker } from '@/components/media/MediaPicker';
import { Button } from '@/components/ui/Button';
import { Chip, ChipRow } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useUserId } from '@/features/auth/auth-store';
import { useDeleteItem, useListItems, useSaveItem, type ListItem } from '@/features/plans/api';
import { useMyWorkspace } from '@/features/workspace/api';
import { confirm } from '@/lib/confirm';
import { friendlyError } from '@/lib/errors';
import type { PickedAsset } from '@/lib/media';
import { useTheme } from '@/theme/ThemeProvider';

export default function ItemScreen() {
  const { list, id } = useLocalSearchParams<{ list: string; id?: string }>();
  const items = useListItems(list);
  if (items.isPending) return <ActivityIndicator style={{ marginTop: 48 }} />;
  const item = id ? items.data?.find((i) => i.id === id) : undefined;
  if (id && !item)
    return (
      <Screen>
        <EmptyState icon="list-outline" title="This item isn’t here any more" />
      </Screen>
    );
  return <ItemForm key={item?.id ?? 'new'} listId={list} item={item} />;
}

function ItemForm({ listId, item }: { listId: string; item?: ListItem }) {
  const { spacing } = useTheme();
  const userId = useUserId();
  const workspace = useMyWorkspace();
  const save = useSaveItem();
  const remove = useDeleteItem();
  const toast = useToast((s) => s.show);
  const [title, setTitle] = useState(item?.title ?? '');
  const [notes, setNotes] = useState(item?.notes ?? '');
  const [owner, setOwner] = useState<string | null>(item?.owner_id ?? null);
  const [due, setDue] = useState<string | null>(item?.due_on ?? null);
  const [priority, setPriority] = useState(item?.priority ?? 0);
  const [photo, setPhoto] = useState<PickedAsset[]>([]);
  const [removePhoto, setRemovePhoto] = useState(false);

  const submit = async () => {
    if (!title.trim()) return;
    try {
      await save.mutateAsync({
        id: item?.id,
        listId,
        input: { title: title.trim(), notes: notes.trim(), owner_id: owner, due_on: due, priority },
        photo: photo[0] ?? null,
        removePhoto,
        previousPhoto: item?.photo_path ?? null,
      });
      router.back();
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  return (
    <Screen edges={['bottom']}>
      <TextField label="What" value={title} onChangeText={setTitle} maxLength={120} />
      <TextField
        label="Notes (optional)"
        hint="Context, links or details. Not a chat."
        value={notes}
        onChangeText={setNotes}
        multiline
        maxLength={2000}
        style={{ minHeight: 90, textAlignVertical: 'top' }}
      />
      <View style={{ gap: spacing.sm }}>
        <Text variant="small" strong>
          Whose is it
        </Text>
        <ChipRow label="Whose is it" wrap>
          <Chip label="Both / anyone" selected={!owner} onPress={() => setOwner(null)} />
          {(workspace.data?.members ?? []).map((m) => (
            <Chip
              key={m.userId}
              label={m.userId === userId ? 'Me' : m.displayName}
              selected={owner === m.userId}
              onPress={() => setOwner(m.userId)}
            />
          ))}
        </ChipRow>
      </View>
      <DateField label="Due (optional)" optional value={due} onChange={setDue} />
      <View style={{ gap: spacing.sm }}>
        <Text variant="small" strong>
          Priority
        </Text>
        <ChipRow label="Priority" wrap>
          {['None', 'Low', 'Medium', 'High'].map((label, i) => (
            <Chip
              key={label}
              label={label}
              selected={priority === i}
              onPress={() => setPriority(i)}
            />
          ))}
        </ChipRow>
      </View>
      <MediaPicker
        label="Photo (optional)"
        allowVideo={false}
        max={1}
        existing={
          item?.photo_path && !removePhoto
            ? [{ id: 'photo', thumbUrl: null, path: item.photo_path, kind: 'image' as const }]
            : []
        }
        onRemoveExisting={() => setRemovePhoto(true)}
        picked={photo}
        onChange={setPhoto}
      />
      <Button
        label={item ? 'Save' : 'Add'}
        disabled={!title.trim()}
        loading={save.isPending}
        onPress={submit}
      />
      {item ? (
        <Button
          variant="ghost"
          label="Delete"
          onPress={async () => {
            if (!(await confirm('Delete this?', 'It’s removed for both of you.', 'Delete'))) return;
            try {
              await remove.mutateAsync(item);
              router.back();
            } catch (e) {
              toast(friendlyError(e), 'error');
            }
          }}
        />
      ) : null}
    </Screen>
  );
}
