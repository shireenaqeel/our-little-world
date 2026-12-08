import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';

import { useUserId } from '@/features/auth/auth-store';
import { useMyWorkspace } from '@/features/workspace/api';
import { removeFiles, signPaths, uploadAsset, type PickedAsset } from '@/lib/media';
import { supabase } from '@/services/supabase/client';
import type { Database } from '@/types/database';

type Tables = Database['public']['Tables'];
export type MemoryRow = Tables['memories']['Row'];
export type MemoryKind = Database['public']['Enums']['memory_kind_t'];
export type Visibility = Database['public']['Enums']['visibility_t'];
export type MilestoneKind = Database['public']['Enums']['milestone_kind_t'];
export type Album = Tables['memory_albums']['Row'] & { count: number };
export type Tag = { id: string; name: string };
export type Milestone = Tables['milestones']['Row'];

export type MemoryMedia = Tables['memory_media']['Row'] & {
  url: string | null;
  thumbUrl: string | null;
};

export type Memory = MemoryRow & {
  media: MemoryMedia[];
  tags: Tag[];
  favourite: boolean;
  /** Signed thumbnail of the first file, for grids and cards. */
  coverUrl: string | null;
  coverIsVideo: boolean;
};

export type MemoryFilters = {
  search?: string;
  albumId?: string;
  tagId?: string;
  year?: number;
  favourites?: boolean;
  keepsakes?: boolean;
};

export const memoryKeys = {
  all: ['memories'] as const,
  list: (f: MemoryFilters) => ['memories', 'list', f] as const,
  detail: (id: string) => ['memories', 'detail', id] as const,
  albums: ['memories', 'albums'] as const,
  tags: ['memories', 'tags'] as const,
  years: ['memories', 'years'] as const,
  picks: ['memories', 'picks'] as const,
  milestones: ['memories', 'milestones'] as const,
};

const PAGE = 30;

type RawMemory = MemoryRow & {
  memory_media: Tables['memory_media']['Row'][];
  memory_tag_links?: { memory_tags: Tag | null }[];
  memory_favourites?: { user_id: string }[];
};

const BASE_SELECT =
  '*, memory_media(*), memory_tag_links(memory_tags(id, name)), memory_favourites(user_id)';

/** Turns raw rows into memories with signed URLs (one signing request for all). */
async function hydrate(rows: RawMemory[], allSizes = false): Promise<Memory[]> {
  const sorted = rows.map((r) => ({
    ...r,
    memory_media: [...(r.memory_media ?? [])].sort((a, b) => a.sort_order - b.sort_order),
  }));
  const paths = sorted.flatMap((r) =>
    allSizes
      ? r.memory_media.flatMap((m) => [m.storage_path, m.thumb_path])
      : [r.memory_media[0]?.thumb_path],
  );
  const urls = await signPaths(paths);
  return sorted.map(({ memory_media, memory_tag_links, memory_favourites, ...row }) => {
    const media = memory_media.map((m) => ({
      ...m,
      url: urls[m.storage_path] ?? null,
      thumbUrl: (m.thumb_path && urls[m.thumb_path]) || null,
    }));
    return {
      ...row,
      media,
      tags: (memory_tag_links ?? []).flatMap((l) => (l.memory_tags ? [l.memory_tags] : [])),
      favourite: (memory_favourites ?? []).length > 0,
      coverUrl: media[0]?.thumbUrl ?? null,
      coverIsVideo: media[0]?.kind === 'video',
    };
  });
}

function useCoupleId() {
  return useMyWorkspace().data?.coupleId;
}

export function useMemories(filters: MemoryFilters) {
  const coupleId = useCoupleId();
  return useInfiniteQuery({
    queryKey: memoryKeys.list(filters),
    enabled: !!coupleId,
    initialPageParam: 0,
    getNextPageParam: (last: Memory[], pages) =>
      last.length === PAGE ? pages.length * PAGE : undefined,
    queryFn: async ({ pageParam }) => {
      const select = [
        '*, memory_media(*), memory_tag_links',
        filters.tagId ? '!inner' : '',
        '(tag_id, memory_tags(id, name)), memory_favourites',
        filters.favourites ? '!inner' : '',
        '(user_id)',
      ].join('');
      let q = supabase.from('memories').select(select).eq('couple_id', coupleId!);
      if (filters.search?.trim())
        q = q.textSearch('search', filters.search.trim(), { type: 'websearch', config: 'simple' });
      if (filters.albumId) q = q.eq('album_id', filters.albumId);
      if (filters.tagId) q = q.eq('memory_tag_links.tag_id', filters.tagId);
      if (filters.keepsakes) q = q.eq('kind', 'keepsake');
      if (filters.year)
        q = q
          .gte('happened_on', `${filters.year}-01-01`)
          .lte('happened_on', `${filters.year}-12-31`);
      const { data, error } = await q
        .order('happened_on', { ascending: false })
        .order('created_at', { ascending: false })
        .range(pageParam, pageParam + PAGE - 1);
      if (error) throw error;
      return hydrate(data as unknown as RawMemory[]);
    },
  });
}

export function useMemory(id: string | undefined) {
  return useQuery({
    queryKey: memoryKeys.detail(id ?? ''),
    enabled: !!id,
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('memories')
        .select(BASE_SELECT)
        .eq('id', id!)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return (await hydrate([data as unknown as RawMemory], true))[0]!;
    },
  });
}

export function useMemoryYears() {
  const coupleId = useCoupleId();
  return useQuery({
    queryKey: memoryKeys.years,
    enabled: !!coupleId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('memory_years');
      if (error) throw error;
      return data as number[];
    },
  });
}

/** Memory of the day and On This Day, in one go. */
export function useDailyPicks() {
  const coupleId = useCoupleId();
  return useQuery({
    queryKey: memoryKeys.picks,
    enabled: !!coupleId,
    queryFn: async () => {
      const [day, onThisDay] = await Promise.all([
        supabase.rpc('memory_of_the_day'),
        supabase.rpc('on_this_day'),
      ]);
      if (day.error) throw day.error;
      if (onThisDay.error) throw onThisDay.error;
      const ids = [...new Set([...day.data, ...onThisDay.data].map((m) => m.id))];
      if (ids.length === 0) return { memoryOfTheDay: null, onThisDay: [] as Memory[] };
      const { data, error } = await supabase.from('memories').select(BASE_SELECT).in('id', ids);
      if (error) throw error;
      const all = await hydrate(data as unknown as RawMemory[]);
      const byId = new Map(all.map((m) => [m.id, m]));
      const memoryOfTheDay = day.data[0] ? (byId.get(day.data[0].id) ?? null) : null;
      return {
        memoryOfTheDay,
        // Shown once: if today's pick is also an "on this day" memory, it stays on top.
        onThisDay: onThisDay.data
          .filter((m) => m.id !== memoryOfTheDay?.id)
          .flatMap((m) => byId.get(m.id) ?? []),
      };
    },
  });
}

export async function fetchRandomMemoryId(): Promise<string | null> {
  const { data, error } = await supabase.rpc('random_memory');
  if (error) throw error;
  return data[0]?.id ?? null;
}

// ---------------------------------------------------------------------------
// Saving
// ---------------------------------------------------------------------------

export type MemoryInput = {
  title: string;
  caption: string;
  happened_on: string;
  location_name: string | null;
  kind: MemoryKind;
  visibility: Visibility;
  album_id: string | null;
  tags: string[];
};

export function cleanTags(input: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of input.split(',')) {
    const name = raw.trim().replace(/^#/, '').slice(0, 40);
    if (name && !seen.has(name.toLowerCase())) {
      seen.add(name.toLowerCase());
      out.push(name);
    }
  }
  return out.slice(0, 20);
}

async function setTags(coupleId: string, memoryId: string, names: string[]) {
  const { error: clearError } = await supabase
    .from('memory_tag_links')
    .delete()
    .eq('memory_id', memoryId);
  if (clearError) throw clearError;
  if (names.length === 0) return;

  const { data: existing, error } = await supabase
    .from('memory_tags')
    .select('id, name')
    .eq('couple_id', coupleId)
    .in('name', names);
  if (error) throw error;
  const known = new Set(existing.map((t) => t.name.toLowerCase()));
  const missing = names.filter((n) => !known.has(n.toLowerCase()));
  let created: Tag[] = [];
  if (missing.length) {
    const { data, error: insertError } = await supabase
      .from('memory_tags')
      .insert(missing.map((name) => ({ couple_id: coupleId, name })))
      .select('id, name');
    if (insertError) throw insertError;
    created = data;
  }
  const links = [...existing, ...created].map((t) => ({
    memory_id: memoryId,
    tag_id: t.id,
    couple_id: coupleId,
  }));
  const { error: linkError } = await supabase.from('memory_tag_links').insert(links);
  if (linkError) throw linkError;
}

async function attach(coupleId: string, memoryId: string, assets: PickedAsset[], start: number) {
  const uploaded: string[] = [];
  try {
    const rows = [];
    for (const [i, asset] of assets.entries()) {
      const media = await uploadAsset(asset, coupleId, 'memories', memoryId);
      uploaded.push(media.storage_path, ...(media.thumb_path ? [media.thumb_path] : []));
      rows.push({ ...media, memory_id: memoryId, couple_id: coupleId, sort_order: start + i });
    }
    if (rows.length) {
      const { error } = await supabase.from('memory_media').insert(rows);
      if (error) throw error;
    }
  } catch (e) {
    await removeFiles(uploaded).catch(() => undefined);
    throw e;
  }
}

function useInvalidateMemories() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: memoryKeys.all });
}

export function useCreateMemory() {
  const coupleId = useCoupleId();
  const invalidate = useInvalidateMemories();
  return useMutation({
    mutationFn: async ({ input, assets }: { input: MemoryInput; assets: PickedAsset[] }) => {
      const { tags, ...fields } = input;
      const { data, error } = await supabase
        .from('memories')
        .insert({ ...fields, couple_id: coupleId! })
        .select('id')
        .single();
      if (error) throw error;
      try {
        await attach(coupleId!, data.id, assets, 0);
        await setTags(coupleId!, data.id, tags);
      } catch (e) {
        await supabase.from('memories').delete().eq('id', data.id);
        throw e;
      }
      return data.id;
    },
    onSuccess: invalidate,
  });
}

export function useUpdateMemory(memory: Memory | null | undefined) {
  const coupleId = useCoupleId();
  const invalidate = useInvalidateMemories();
  return useMutation({
    mutationFn: async ({
      input,
      addAssets,
      removeMediaIds,
    }: {
      input: MemoryInput;
      addAssets: PickedAsset[];
      removeMediaIds: string[];
    }) => {
      const { tags, ...fields } = input;
      const { error } = await supabase.from('memories').update(fields).eq('id', memory!.id);
      if (error) throw error;
      await setTags(coupleId!, memory!.id, tags);
      if (removeMediaIds.length) {
        const gone = memory!.media.filter((m) => removeMediaIds.includes(m.id));
        await removeFiles(gone.flatMap((m) => [m.storage_path, m.thumb_path]));
        const { error: delError } = await supabase
          .from('memory_media')
          .delete()
          .in('id', removeMediaIds);
        if (delError) throw delError;
      }
      const next = Math.max(-1, ...memory!.media.map((m) => m.sort_order)) + 1;
      await attach(coupleId!, memory!.id, addAssets, Math.min(next, 99 - addAssets.length));
    },
    onSuccess: invalidate,
  });
}

export function useDeleteMemory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (memory: Memory) => {
      // Files first: once the row is gone, the storage rules can't see it.
      await removeFiles(memory.media.flatMap((m) => [m.storage_path, m.thumb_path]));
      const { error } = await supabase.from('memories').delete().eq('id', memory.id);
      if (error) throw error;
    },
    onSuccess: (_, memory) => {
      qc.removeQueries({ queryKey: memoryKeys.detail(memory.id) });
      qc.invalidateQueries({ queryKey: memoryKeys.all });
    },
  });
}

export function useToggleFavourite() {
  const userId = useUserId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, favourite }: { id: string; favourite: boolean }) => {
      const { error } = favourite
        ? await supabase.from('memory_favourites').insert({ memory_id: id })
        : await supabase
            .from('memory_favourites')
            .delete()
            .eq('memory_id', id)
            .eq('user_id', userId!);
      if (error) throw error;
    },
    onMutate: ({ id, favourite }) => {
      qc.setQueryData<Memory | null>(memoryKeys.detail(id), (m) => (m ? { ...m, favourite } : m));
      qc.setQueriesData<InfiniteData<Memory[]>>({ queryKey: ['memories', 'list'] }, (data) =>
        data
          ? {
              ...data,
              pages: data.pages.map((p) => p.map((m) => (m.id === id ? { ...m, favourite } : m))),
            }
          : data,
      );
    },
    onSettled: () => qc.invalidateQueries({ queryKey: memoryKeys.all }),
  });
}

// ---------------------------------------------------------------------------
// Albums and tags
// ---------------------------------------------------------------------------

export function useAlbums() {
  const coupleId = useCoupleId();
  return useQuery({
    queryKey: memoryKeys.albums,
    enabled: !!coupleId,
    queryFn: async (): Promise<Album[]> => {
      const { data, error } = await supabase
        .from('memory_albums')
        .select('*, memories(count)')
        .eq('couple_id', coupleId!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data.map(({ memories, ...a }) => ({
        ...a,
        count: (memories as unknown as { count: number }[])[0]?.count ?? 0,
      }));
    },
  });
}

export function useSaveAlbum() {
  const coupleId = useCoupleId();
  const invalidate = useInvalidateMemories();
  return useMutation({
    mutationFn: async (a: { id?: string; title: string; description: string }) => {
      if (a.id) {
        const { error } = await supabase
          .from('memory_albums')
          .update({ title: a.title, description: a.description })
          .eq('id', a.id);
        if (error) throw error;
        return a.id;
      }
      const { data, error } = await supabase
        .from('memory_albums')
        .insert({ couple_id: coupleId!, title: a.title, description: a.description })
        .select('id')
        .single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: invalidate,
  });
}

export function useDeleteAlbum() {
  const invalidate = useInvalidateMemories();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('memory_albums').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export function useTags() {
  const coupleId = useCoupleId();
  return useQuery({
    queryKey: memoryKeys.tags,
    enabled: !!coupleId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('memory_tags')
        .select('id, name')
        .eq('couple_id', coupleId!)
        .order('name');
      if (error) throw error;
      return data as Tag[];
    },
  });
}

// ---------------------------------------------------------------------------
// Milestones
// ---------------------------------------------------------------------------

export function useMilestones() {
  const coupleId = useCoupleId();
  return useQuery({
    queryKey: memoryKeys.milestones,
    enabled: !!coupleId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('milestones')
        .select('*')
        .eq('couple_id', coupleId!)
        .order('occurred_on', { ascending: true });
      if (error) throw error;
      return data;
    },
  });
}

export type MilestoneInput = {
  title: string;
  description: string;
  kind: MilestoneKind;
  occurred_on: string;
};

export function useSaveMilestone() {
  const coupleId = useCoupleId();
  const invalidate = useInvalidateMemories();
  return useMutation({
    mutationFn: async ({ id, ...input }: MilestoneInput & { id?: string }) => {
      const { error } = id
        ? await supabase.from('milestones').update(input).eq('id', id)
        : await supabase.from('milestones').insert({ ...input, couple_id: coupleId! });
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export function useDeleteMilestone() {
  const invalidate = useInvalidateMemories();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('milestones').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export const MILESTONE_KINDS: { id: MilestoneKind; label: string; icon: string }[] = [
  { id: 'first', label: 'A first', icon: 'sparkles-outline' },
  { id: 'anniversary', label: 'Anniversary', icon: 'heart-outline' },
  { id: 'achievement', label: 'Achievement', icon: 'trophy-outline' },
  { id: 'other', label: 'Other', icon: 'flag-outline' },
];
