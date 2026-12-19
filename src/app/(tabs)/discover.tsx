import { useQuery } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, useWindowDimensions, View } from 'react-native';

import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { IdeaCard, ideaImagePath } from '@/components/inspiration/IdeaCard';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip, ChipRow } from '@/components/ui/Chip';
import { IconButton } from '@/components/ui/IconButton';
import { ListRow } from '@/components/ui/ListRow';
import { SearchField } from '@/components/ui/SearchField';
import { Text } from '@/components/ui/Text';
import {
  STATUSES,
  cleanUrl,
  firstUrl,
  useCollections,
  useIdeas,
  type IdeaStatus,
} from '@/features/inspiration/api';
import { signPaths } from '@/lib/media';
import { useTheme } from '@/theme/ThemeProvider';

export default function DiscoverScreen() {
  const { spacing, layout } = useTheme();
  const { width } = useWindowDimensions();
  const ideas = useIdeas();
  const collections = useCollections();
  const toast = useToast((s) => s.show);
  const [collection, setCollection] = useState<string | null>(null);
  const [status, setStatus] = useState<IdeaStatus | null>(null);
  const [search, setSearch] = useState('');

  const contentWidth = Math.min(width, layout.maxContentWidth) - spacing.xl * 2;
  const columns = contentWidth > 640 ? 3 : 2;
  const cardWidth = (contentWidth - spacing.md * (columns - 1)) / columns;

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (ideas.data ?? []).filter(
      (i) =>
        (!collection || i.collection_id === collection) &&
        (!status || i.status === status) &&
        (!q ||
          [i.title, i.description, i.personal_note, i.category ?? '', ...i.tags, i.url ?? '']
            .join(' ')
            .toLowerCase()
            .includes(q)),
    );
  }, [ideas.data, collection, status, search]);

  const paths = shown.map(ideaImagePath).filter((p): p is string => !!p);
  const signed = useQuery({
    queryKey: ['ideas', 'images', paths],
    enabled: paths.length > 0,
    staleTime: 30 * 60 * 1000,
    queryFn: () => signPaths(paths),
  });

  const pasteLink = async () => {
    const text = await Clipboard.getStringAsync();
    const url = firstUrl(text) ?? cleanUrl(text);
    if (!url) {
      toast('There’s no link on your clipboard.', 'info');
      return;
    }
    router.push({ pathname: '/idea/new', params: { url, ...(collection ? { collection } : {}) } });
  };

  return (
    <Screen edges={['top']}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text variant="title">Discover</Text>
        <IconButton
          icon="add"
          tone="primary"
          label="Save an idea"
          onPress={() =>
            router.push({ pathname: '/idea/new', params: collection ? { collection } : {} })
          }
        />
      </View>

      <Card tone="alt">
        <ListRow
          icon="sparkles-outline"
          label="Spin for a date idea"
          detail="Over 140 ideas, including long-distance ones. Say yes together to match."
          onPress={() => router.push('/dates')}
        />
      </Card>

      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <Button label="Paste link" onPress={pasteLink} />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            variant="secondary"
            label="Collections"
            onPress={() => router.push('/idea/collections')}
          />
        </View>
      </View>

      {ideas.data?.length ? <SearchField label="Search ideas" onSearch={setSearch} /> : null}

      {collections.data?.length ? (
        <ChipRow label="Collection">
          <Chip label="Everything" selected={!collection} onPress={() => setCollection(null)} />
          {collections.data.map((c) => (
            <Chip
              key={c.id}
              label={`${c.title} (${c.count})`}
              selected={collection === c.id}
              onPress={() => setCollection(collection === c.id ? null : c.id)}
            />
          ))}
        </ChipRow>
      ) : null}

      {ideas.data?.length ? (
        <ChipRow label="Status">
          <Chip label="Any status" selected={!status} onPress={() => setStatus(null)} />
          {STATUSES.map((s) => (
            <Chip
              key={s.id}
              label={s.label}
              selected={status === s.id}
              onPress={() => setStatus(status === s.id ? null : s.id)}
            />
          ))}
        </ChipRow>
      ) : null}

      {ideas.isPending ? (
        <ActivityIndicator style={{ marginTop: 32 }} />
      ) : ideas.isError ? (
        <ErrorState onRetry={() => ideas.refetch()} />
      ) : ideas.data.length === 0 ? (
        <EmptyState
          icon="compass-outline"
          title="Your inspiration board"
          message="Copy a link from Instagram, Pinterest, YouTube, Spotify or anywhere, then tap Paste link. Or save an idea of your own."
        />
      ) : shown.length === 0 ? (
        <EmptyState icon="search-outline" title="Nothing matches" />
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
          {shown.map((idea) => {
            const path = ideaImagePath(idea);
            return (
              <IdeaCard
                key={idea.id}
                idea={idea}
                width={cardWidth}
                imageUrl={path ? (signed.data?.[path] ?? null) : null}
              />
            );
          })}
        </View>
      )}
    </Screen>
  );
}
