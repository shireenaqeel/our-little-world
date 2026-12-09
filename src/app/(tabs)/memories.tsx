import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { useToast } from '@/components/feedback/Toast';
import { MemoryCard, MemoryTile } from '@/components/memories/MemoryTile';
import { Button } from '@/components/ui/Button';
import { Chip, ChipRow } from '@/components/ui/Chip';
import { IconButton } from '@/components/ui/IconButton';
import { SearchField } from '@/components/ui/SearchField';
import { Text } from '@/components/ui/Text';
import {
  fetchRandomMemoryId,
  useDailyPicks,
  useMemories,
  useMemoryYears,
  useTags,
  type Memory,
  type MemoryFilters,
} from '@/features/memories/api';
import { formatMonth, monthKey, yearsAgoLabel } from '@/lib/dates';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

type View_ = 'grid' | 'timeline';
type Row = { key: string; month?: string; items: Memory[] };

export default function MemoriesScreen() {
  const { colors, spacing, layout } = useTheme();
  const { width } = useWindowDimensions();
  const toast = useToast((s) => s.show);
  const [filters, setFilters] = useState<MemoryFilters>({});
  const [view, setView] = useState<View_>('grid');
  const onSearch = useCallback((search: string) => setFilters((f) => ({ ...f, search })), []);

  const list = useMemories(filters);
  const picks = useDailyPicks();
  const years = useMemoryYears();
  const tags = useTags();

  const contentWidth = Math.min(width, layout.maxContentWidth) - spacing.xl * 2;
  const gap = spacing.sm;
  const tile = Math.floor((contentWidth - gap * 2) / 3);
  const filtered =
    !!filters.search?.trim() ||
    !!filters.favourites ||
    !!filters.keepsakes ||
    !!filters.year ||
    !!filters.tagId;

  const memories = useMemo(() => list.data?.pages.flat() ?? [], [list.data]);
  const rows = useMemo<Row[]>(() => {
    if (view === 'grid') {
      const out: Row[] = [];
      for (let i = 0; i < memories.length; i += 3)
        out.push({ key: memories[i]!.id, items: memories.slice(i, i + 3) });
      return out;
    }
    const out: Row[] = [];
    let current = '';
    for (const m of memories) {
      const k = monthKey(m.happened_on);
      if (k !== current) {
        current = k;
        out.push({ key: `month-${k}`, month: formatMonth(k), items: [] });
      }
      out.push({ key: m.id, items: [m] });
    }
    return out;
  }, [memories, view]);

  const openRandom = async () => {
    try {
      const id = await fetchRandomMemoryId();
      if (id) router.push(`/memory/${id}`);
      else toast('Add a memory first.', 'info');
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  const toggle = (patch: MemoryFilters) => setFilters((f) => ({ ...f, ...patch }));

  const header = (
    <View style={{ gap: spacing.lg, paddingBottom: spacing.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text variant="title">Memories</Text>
        <IconButton
          icon="add"
          label="Add a memory"
          filled
          onPress={() => router.push('/memory/new')}
        />
      </View>

      <SearchField label="Search memories" onSearch={onSearch} />

      {!filtered && picks.data?.memoryOfTheDay ? (
        <View style={{ gap: spacing.sm }}>
          <Text variant="heading">Memory of the day</Text>
          <MemoryCard memory={picks.data.memoryOfTheDay} note="Memory of the day" />
        </View>
      ) : null}
      {!filtered && picks.data?.onThisDay.length ? (
        <View style={{ gap: spacing.sm }}>
          <Text variant="heading">On this day</Text>
          {picks.data.onThisDay.map((m) => (
            <MemoryCard key={m.id} memory={m} note={yearsAgoLabel(m.happened_on)} />
          ))}
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        <Chip role="button" icon="shuffle" label="Random memory" onPress={openRandom} />
        <Chip
          role="button"
          icon="albums-outline"
          label="Albums"
          onPress={() => router.push('/memory/albums')}
        />
        <Chip
          role="button"
          icon="git-commit-outline"
          label="Our timeline"
          onPress={() => router.push('/memory/timeline')}
        />
      </View>

      <ChipRow label="Filter memories">
        <Chip
          label="All"
          selected={!filters.favourites && !filters.keepsakes && !filters.year && !filters.tagId}
          onPress={() => setFilters((f) => ({ search: f.search }))}
        />
        <Chip
          role="checkbox"
          icon="heart-outline"
          label="Favourites"
          selected={!!filters.favourites}
          onPress={() => toggle({ favourites: !filters.favourites })}
        />
        <Chip
          role="checkbox"
          icon="ticket-outline"
          label="Keepsakes"
          selected={!!filters.keepsakes}
          onPress={() => toggle({ keepsakes: !filters.keepsakes })}
        />
        {(years.data ?? []).map((y) => (
          <Chip
            key={y}
            role="checkbox"
            label={String(y)}
            selected={filters.year === y}
            onPress={() => toggle({ year: filters.year === y ? undefined : y })}
          />
        ))}
      </ChipRow>
      {tags.data?.length ? (
        <ChipRow label="Filter by tag">
          {tags.data.map((t) => (
            <Chip
              key={t.id}
              role="checkbox"
              label={`#${t.name}`}
              selected={filters.tagId === t.id}
              onPress={() => toggle({ tagId: filters.tagId === t.id ? undefined : t.id })}
            />
          ))}
        </ChipRow>
      ) : null}

      <ChipRow label="Layout">
        <Chip
          icon="grid-outline"
          label="Grid"
          selected={view === 'grid'}
          onPress={() => setView('grid')}
        />
        <Chip
          icon="list-outline"
          label="By month"
          selected={view === 'timeline'}
          onPress={() => setView('timeline')}
        />
      </ChipRow>
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        data={rows}
        keyExtractor={(r) => r.key}
        ListHeaderComponent={header}
        contentContainerStyle={{
          width: '100%',
          maxWidth: layout.maxContentWidth,
          alignSelf: 'center',
          padding: spacing.xl,
          gap,
        }}
        keyboardShouldPersistTaps="handled"
        onEndReachedThreshold={0.6}
        onEndReached={() => {
          if (list.hasNextPage && !list.isFetchingNextPage) list.fetchNextPage();
        }}
        renderItem={({ item }) =>
          item.month ? (
            <Text variant="heading" style={{ marginTop: spacing.md }}>
              {item.month}
            </Text>
          ) : view === 'grid' ? (
            <View style={{ flexDirection: 'row', gap }}>
              {item.items.map((m) => (
                <MemoryTile key={m.id} memory={m} size={tile} />
              ))}
            </View>
          ) : (
            <MemoryCard memory={item.items[0]!} />
          )
        }
        ListEmptyComponent={
          list.isPending ? (
            <ActivityIndicator color={colors.primary} accessibilityLabel="Loading memories" />
          ) : list.isError ? (
            <ErrorState onRetry={() => list.refetch()} />
          ) : filtered ? (
            <EmptyState
              icon="search-outline"
              title="No matches"
              message="Try another word or clear a filter."
            />
          ) : (
            <EmptyState
              icon="images-outline"
              title="Nothing here yet"
              message="Add your first photo, video or keepsake. You can keep one just for yourself, too."
              actionLabel="Add a memory"
              onAction={() => router.push('/memory/new')}
            />
          )
        }
        ListFooterComponent={
          list.isFetchingNextPage ? (
            <ActivityIndicator color={colors.primary} accessibilityLabel="Loading more" />
          ) : list.hasNextPage ? (
            <Button variant="ghost" label="Load more" onPress={() => list.fetchNextPage()} />
          ) : undefined
        }
      />
    </SafeAreaView>
  );
}
