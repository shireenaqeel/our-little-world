import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Linking, View } from 'react-native';

import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { ideaImagePath } from '@/components/inspiration/IdeaCard';
import { MediaImage } from '@/components/media/MediaImage';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip, ChipRow } from '@/components/ui/Chip';
import { IconButton } from '@/components/ui/IconButton';
import { ListRow } from '@/components/ui/ListRow';
import { Text } from '@/components/ui/Text';
import {
  PROVIDERS,
  STATUSES,
  hostOf,
  useAddIdeaToBucketList,
  useCollections,
  useDeleteIdea,
  useIdea,
  useSetIdeaStatus,
} from '@/features/inspiration/api';
import { useMyWorkspace } from '@/features/workspace/api';
import { confirm } from '@/lib/confirm';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

export default function IdeaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { spacing, radii } = useTheme();
  const query = useIdea(id);
  const collections = useCollections();
  const members = useMyWorkspace().data?.members ?? [];
  const setStatus = useSetIdeaStatus();
  const remove = useDeleteIdea();
  const toBucket = useAddIdeaToBucketList();
  const toast = useToast((s) => s.show);

  if (query.isPending) return <ActivityIndicator style={{ marginTop: 48 }} />;
  if (query.isError) return <ErrorState onRetry={() => query.refetch()} />;
  if (!query.data)
    return (
      <Screen>
        <EmptyState icon="bulb-outline" title="This idea isn’t here any more" />
      </Screen>
    );

  const idea = query.data;
  const image = ideaImagePath(idea);
  const host = hostOf(idea.url);
  const provider = PROVIDERS[idea.provider];
  const collection = collections.data?.find((c) => c.id === idea.collection_id);
  const addedBy = members.find((m) => m.userId === idea.created_by)?.displayName;

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <IconButton
              icon="create-outline"
              tone="primary"
              label="Edit idea"
              onPress={() => router.push(`/idea/edit/${idea.id}`)}
            />
          ),
        }}
      />
      {image ? (
        <MediaImage
          path={image}
          label={`Picture for ${idea.title}`}
          style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radii.lg }}
          contentFit="cover"
        />
      ) : null}

      <View style={{ gap: spacing.xs }}>
        <Text variant="title">{idea.title}</Text>
        <Text variant="small" tone="muted">
          {[idea.category, collection?.title, addedBy ? `Saved by ${addedBy}` : null]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      </View>

      {idea.url ? (
        <Button
          variant="secondary"
          label={`Open on ${idea.provider === 'web' ? (host ?? 'the web') : provider.label}`}
          onPress={() => Linking.openURL(idea.url!)}
        />
      ) : null}

      {idea.description ? <Text>{idea.description}</Text> : null}
      {idea.personal_note ? (
        <Card tone="alt" style={{ gap: 4 }}>
          <Text variant="caption" tone="muted">
            Note
          </Text>
          <Text>{idea.personal_note}</Text>
        </Card>
      ) : null}
      {idea.tags.length ? (
        <Text variant="small" tone="muted">
          {idea.tags.map((t) => `#${t}`).join('  ')}
        </Text>
      ) : null}

      <View style={{ gap: spacing.sm }}>
        <Text variant="small" strong>
          Status
        </Text>
        <ChipRow label="Status" wrap>
          {STATUSES.map((s) => (
            <Chip
              key={s.id}
              label={s.label}
              selected={idea.status === s.id}
              onPress={() => setStatus.mutate({ id: idea.id, status: s.id })}
            />
          ))}
        </ChipRow>
      </View>

      <Card style={{ paddingVertical: 4 }}>
        {idea.converted_event_id ? (
          <ListRow
            icon="calendar"
            label="On your calendar"
            onPress={() => router.push(`/plan/event/${idea.converted_event_id}`)}
          />
        ) : (
          <ListRow
            icon="calendar-outline"
            label="Plan it"
            detail="Add it to your calendar"
            onPress={() =>
              router.push({
                pathname: '/plan/event/new',
                params: {
                  idea: idea.id,
                  title: idea.title.slice(0, 120),
                  notes: [idea.personal_note || idea.description, idea.url]
                    .filter(Boolean)
                    .join('\n\n')
                    .slice(0, 2000),
                },
              })
            }
          />
        )}
        {idea.converted_list_item_id ? (
          <ListRow
            icon="star"
            label="On your bucket list"
            onPress={() => router.push({ pathname: '/plans', params: { view: 'lists' } })}
          />
        ) : (
          <ListRow
            icon="star-outline"
            label="Add to the bucket list"
            onPress={async () => {
              try {
                await toBucket.mutateAsync(idea);
                toast('Added to your bucket list.', 'success');
              } catch (e) {
                toast(friendlyError(e), 'error');
              }
            }}
          />
        )}
      </Card>

      <Button
        variant="ghost"
        label="Delete idea"
        onPress={async () => {
          if (!(await confirm('Delete this idea?', 'It’s removed for both of you.', 'Delete')))
            return;
          try {
            await remove.mutateAsync(idea);
            router.back();
          } catch (e) {
            toast(friendlyError(e), 'error');
          }
        }}
      />
    </Screen>
  );
}
