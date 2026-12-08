import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useUserId } from '@/features/auth/auth-store';
import {
  pickRandomItem,
  useDeleteList,
  useListItems,
  useLists,
  useSaveItem,
  useSaveList,
  useToggleItem,
  type ListItem,
} from '@/features/plans/api';
import { useMyWorkspace } from '@/features/workspace/api';
import { confirm } from '@/lib/confirm';
import { daysBetween, formatDate, toISODate } from '@/lib/dates';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

const PRIORITY = ['', 'Low', 'Medium', 'High'];

export default function ListScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { spacing, colors } = useTheme();
  const lists = useLists();
  const list = lists.data?.find((l) => l.id === id);
  const items = useListItems(id);
  const saveItem = useSaveItem();
  const saveList = useSaveList();
  const deleteList = useDeleteList();
  const toggle = useToggleItem(id);
  const coupleId = useMyWorkspace().data?.coupleId;
  const toast = useToast((s) => s.show);
  const [draft, setDraft] = useState('');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [pick, setPick] = useState<ListItem | null>(null);

  if (lists.isPending || items.isPending) return <ActivityIndicator style={{ marginTop: 48 }} />;
  if (items.isError) return <ErrorState onRetry={() => items.refetch()} />;
  if (!list)
    return (
      <Screen>
        <EmptyState icon="list-outline" title="This list isn’t here any more" />
      </Screen>
    );

  const open = items.data.filter((i) => !i.completed_at);
  const done = items.data.filter((i) => i.completed_at);

  const add = async () => {
    const title = draft.trim();
    if (!title) return;
    setDraft('');
    try {
      await saveItem.mutateAsync({
        listId: list.id,
        input: { title, notes: '', owner_id: null, due_on: null, priority: 0 },
      });
    } catch (e) {
      setDraft(title);
      toast(friendlyError(e), 'error');
    }
  };

  const onDelete = async () => {
    const ok = await confirm(
      'Delete this list?',
      `Its ${items.data.length} ${items.data.length === 1 ? 'item goes' : 'items go'} too, for both of you.`,
      'Delete list',
    );
    if (!ok) return;
    try {
      await deleteList.mutateAsync(list);
      router.back();
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: list.title }} />

      {renaming !== null ? (
        <Card style={{ gap: spacing.sm }}>
          <TextField label="List name" value={renaming} onChangeText={setRenaming} maxLength={80} />
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Button
              label="Save"
              disabled={!renaming.trim()}
              onPress={async () => {
                await saveList.mutateAsync({ id: list.id, title: renaming.trim() });
                setRenaming(null);
              }}
            />
            <Button variant="ghost" label="Cancel" onPress={() => setRenaming(null)} />
          </View>
        </Card>
      ) : null}

      <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-end' }}>
        <View style={{ flex: 1 }}>
          <TextField
            label="Add to this list"
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={add}
            returnKeyType="done"
            maxLength={120}
          />
        </View>
        <Button label="Add" onPress={add} disabled={!draft.trim()} />
      </View>

      {open.length > 1 ? (
        <Chip
          role="button"
          icon="shuffle"
          label={pick ? `Picked: ${pick.title}. Pick again` : 'Pick one at random'}
          onPress={async () => {
            const r = await pickRandomItem(coupleId!, list.id).catch(() => null);
            setPick(r?.item ?? null);
          }}
        />
      ) : null}

      {items.data.length === 0 ? (
        <EmptyState
          icon="create-outline"
          title="Nothing here yet"
          message="Add the first thing above."
        />
      ) : null}

      <View style={{ gap: spacing.xs }}>
        {open.map((item) => (
          <ItemRow
            key={item.id}
            item={item}
            onToggle={() => toggle.mutate({ id: item.id, done: true })}
          />
        ))}
      </View>

      {done.length ? (
        <View style={{ gap: spacing.xs }}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: showDone }}
            onPress={() => setShowDone((v) => !v)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 }}
          >
            <Ionicons
              name={showDone ? 'chevron-down' : 'chevron-forward'}
              size={18}
              color={colors.textMuted}
            />
            <Text tone="muted" strong>
              Done ({done.length})
            </Text>
          </Pressable>
          {showDone
            ? done.map((item) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  onToggle={() => toggle.mutate({ id: item.id, done: false })}
                />
              ))
            : null}
        </View>
      ) : null}

      <View
        style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.lg }}
      >
        <Chip
          role="button"
          icon="create-outline"
          label="Rename"
          onPress={() => setRenaming(list.title)}
        />
        <Chip
          role="button"
          icon={list.is_archived ? 'arrow-undo-outline' : 'archive-outline'}
          label={list.is_archived ? 'Bring back' : 'Archive'}
          onPress={async () => {
            await saveList.mutateAsync({
              id: list.id,
              title: list.title,
              is_archived: !list.is_archived,
            });
            if (!list.is_archived) router.back();
          }}
        />
        <Chip role="button" icon="trash-outline" label="Delete list" onPress={onDelete} />
      </View>
    </Screen>
  );
}

function ItemRow({ item, onToggle }: { item: ListItem; onToggle: () => void }) {
  const { colors, spacing, radii, a11y } = useTheme();
  const userId = useUserId();
  const workspace = useMyWorkspace();
  const done = !!item.completed_at;
  const owner = workspace.data?.members.find((m) => m.userId === item.owner_id);
  const overdue = !done && item.due_on && daysBetween(toISODate(), item.due_on) < 0;
  const details = [
    owner ? (owner.userId === userId ? 'You' : owner.displayName) : null,
    item.due_on ? `${overdue ? 'Was due' : 'Due'} ${formatDate(item.due_on, 'short')}` : null,
    item.priority ? `${PRIORITY[item.priority]} priority` : null,
    item.notes ? 'Has notes' : null,
    item.photo_path ? 'Has a photo' : null,
  ].filter(Boolean);

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: radii.md,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: done }}
        accessibilityLabel={item.title}
        onPress={onToggle}
        style={{
          width: a11y.minTouchSize,
          height: a11y.minTouchSize + 8,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons
          name={done ? 'checkmark-circle' : 'ellipse-outline'}
          size={26}
          color={done ? colors.success : colors.primary}
        />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${item.title}${details.length ? `, ${details.join(', ')}` : ''}. Edit`}
        onPress={() =>
          router.push({ pathname: '/plan/item', params: { list: item.list_id, id: item.id } })
        }
        style={{ flex: 1, paddingVertical: spacing.sm, paddingRight: spacing.md, gap: 2 }}
      >
        <Text
          style={{
            textDecorationLine: done ? 'line-through' : 'none',
            color: done ? colors.textMuted : colors.text,
          }}
        >
          {item.title}
        </Text>
        {details.length ? (
          <Text variant="caption" tone={overdue ? 'danger' : 'muted'}>
            {details.join(' · ')}
          </Text>
        ) : null}
      </Pressable>
    </View>
  );
}
