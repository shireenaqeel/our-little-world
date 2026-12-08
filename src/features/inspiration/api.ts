import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { planKeys } from '@/features/plans/api';
import { useMyWorkspace } from '@/features/workspace/api';
import { removeFiles, uploadAsset, type PickedAsset } from '@/lib/media';
import { supabase } from '@/services/supabase/client';
import type { Database } from '@/types/database';

type Tables = Database['public']['Tables'];
type Enums = Database['public']['Enums'];
export type Preview = Tables['link_previews']['Row'];
export type Collection = Tables['inspiration_collections']['Row'] & { count: number };
export type Idea = Tables['inspiration_items']['Row'] & { preview: Preview | null };
export type IdeaStatus = Enums['inspiration_status_t'];
export type Provider = Enums['link_provider_t'];

export const ideaKeys = {
  all: ['ideas'] as const,
  list: ['ideas', 'list'] as const,
  one: (id: string) => ['ideas', 'one', id] as const,
  collections: ['ideas', 'collections'] as const,
};

export const STATUSES: { id: IdeaStatus; label: string; icon: string }[] = [
  { id: 'saved', label: 'Saved', icon: 'bookmark-outline' },
  { id: 'want_to_try', label: 'Want to try', icon: 'heart-outline' },
  { id: 'planned', label: 'Planned', icon: 'calendar-outline' },
  { id: 'in_progress', label: 'In progress', icon: 'hourglass-outline' },
  { id: 'completed', label: 'Done', icon: 'checkmark-done-outline' },
];

export const CATEGORIES = [
  'Date ideas',
  'Food',
  'Travel',
  'Home',
  'Gifts',
  'Style',
  'Music',
  'Watch',
  'Crafts',
  'Fitness',
];

export const PROVIDERS: Record<Provider, { label: string; icon: string }> = {
  youtube: { label: 'YouTube', icon: 'logo-youtube' },
  spotify: { label: 'Spotify', icon: 'musical-notes-outline' },
  instagram: { label: 'Instagram', icon: 'logo-instagram' },
  pinterest: { label: 'Pinterest', icon: 'logo-pinterest' },
  web: { label: 'Website', icon: 'globe-outline' },
};

export const statusLabel = (s: IdeaStatus) => STATUSES.find((x) => x.id === s)?.label ?? s;

export function hostOf(url: string | null) {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

/** The same normalisation the preview function applies, so the app can spot bad input early. */
export function cleanUrl(raw: string): string | null {
  const t = raw.trim();
  if (!t) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`;
  try {
    const u = new URL(withScheme);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    if (!u.hostname.includes('.')) return null;
    if (u.toString().length > 2048) return null;
    return u.toString();
  } catch {
    return null;
  }
}

/** Finds the first web link in pasted or shared text. */
export function firstUrl(text: string): string | null {
  const m = text.match(/https?:\/\/[^\s<>"']+/i);
  return m ? cleanUrl(m[0].replace(/[).,;!?]+$/, '')) : null;
}

function useCoupleId() {
  return useMyWorkspace().data?.coupleId;
}

const SELECT = '*, preview:link_previews(*)';

export function useIdeas() {
  const coupleId = useCoupleId();
  return useQuery({
    queryKey: ideaKeys.list,
    enabled: !!coupleId,
    queryFn: async (): Promise<Idea[]> => {
      const { data, error } = await supabase
        .from('inspiration_items')
        .select(SELECT)
        .eq('couple_id', coupleId!)
        .order('created_at', { ascending: false })
        .limit(500);
      if (error) throw error;
      return data as Idea[];
    },
  });
}

export function useIdea(id: string | undefined) {
  return useQuery({
    queryKey: ideaKeys.one(id ?? ''),
    enabled: !!id,
    queryFn: async (): Promise<Idea | null> => {
      const { data, error } = await supabase
        .from('inspiration_items')
        .select(SELECT)
        .eq('id', id!)
        .maybeSingle();
      if (error) throw error;
      return data as Idea | null;
    },
  });
}

export function useCollections() {
  const coupleId = useCoupleId();
  return useQuery({
    queryKey: ideaKeys.collections,
    enabled: !!coupleId,
    queryFn: async (): Promise<Collection[]> => {
      const { data, error } = await supabase
        .from('inspiration_collections')
        .select('*, inspiration_items(count)')
        .eq('couple_id', coupleId!)
        .order('created_at');
      if (error) throw error;
      return data.map(({ inspiration_items, ...c }) => ({
        ...c,
        count: (inspiration_items as unknown as { count: number }[])[0]?.count ?? 0,
      }));
    },
  });
}

export function useSaveCollection() {
  const coupleId = useCoupleId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      title,
      description = '',
    }: {
      id?: string;
      title: string;
      description?: string;
    }) => {
      if (id) {
        const { error } = await supabase
          .from('inspiration_collections')
          .update({ title, description })
          .eq('id', id);
        if (error) throw error;
        return id;
      }
      const { data, error } = await supabase
        .from('inspiration_collections')
        .insert({ couple_id: coupleId!, title, description })
        .select('id')
        .single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ideaKeys.all }),
  });
}

export function useDeleteCollection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('inspiration_collections').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ideaKeys.all }),
  });
}

/** Asks the server for a preview. Never throws: a failed preview is just no preview. */
export async function fetchPreview(url: string): Promise<Preview | null> {
  try {
    const { data, error } = await supabase.functions.invoke<Preview>('link-preview', {
      body: { url },
    });
    if (error || !data || !('id' in data)) return null;
    return data;
  } catch {
    return null;
  }
}

export type IdeaInput = {
  url: string | null;
  provider: Provider;
  title: string;
  description: string;
  personal_note: string;
  category: string | null;
  tags: string[];
  status: IdeaStatus;
  collection_id: string | null;
  preview_id: string | null;
};

export function useSaveIdea() {
  const coupleId = useCoupleId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      input,
      photo,
      removePhoto,
      previousPhoto,
    }: {
      id?: string;
      input: IdeaInput;
      photo?: PickedAsset | null;
      removePhoto?: boolean;
      previousPhoto?: string | null;
    }) => {
      let ideaId = id;
      if (ideaId) {
        const { error } = await supabase.from('inspiration_items').update(input).eq('id', ideaId);
        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from('inspiration_items')
          .insert({ ...input, couple_id: coupleId! })
          .select('id')
          .single();
        if (error) throw error;
        ideaId = data.id;
      }
      if (photo) {
        const media = await uploadAsset(photo, coupleId!, 'inspiration', ideaId, {
          thumbnail: false,
        });
        const { error } = await supabase
          .from('inspiration_items')
          .update({ photo_path: media.storage_path })
          .eq('id', ideaId);
        if (error) throw error;
        await removeFiles([previousPhoto]);
      } else if (removePhoto && previousPhoto) {
        const { error } = await supabase
          .from('inspiration_items')
          .update({ photo_path: null })
          .eq('id', ideaId);
        if (error) throw error;
        await removeFiles([previousPhoto]);
      }
      return ideaId;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ideaKeys.all }),
  });
}

export function useSetIdeaStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: IdeaStatus }) => {
      const { error } = await supabase.from('inspiration_items').update({ status }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ideaKeys.all }),
  });
}

export function useDeleteIdea() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (idea: Idea) => {
      await removeFiles([idea.photo_path]);
      const { error } = await supabase.from('inspiration_items').delete().eq('id', idea.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ideaKeys.all }),
  });
}

/** Records that an idea became a calendar event. */
export async function linkIdeaToEvent(ideaId: string, eventId: string) {
  const { error } = await supabase
    .from('inspiration_items')
    .update({ converted_event_id: eventId, status: 'planned' })
    .eq('id', ideaId);
  if (error) throw error;
}

/** Copies an idea onto the bucket list and remembers the link. */
export function useAddIdeaToBucketList() {
  const coupleId = useCoupleId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (idea: Idea) => {
      const { data: list, error: listError } = await supabase
        .from('shared_lists')
        .select('id')
        .eq('couple_id', coupleId!)
        .eq('category', 'bucket_list')
        .eq('is_archived', false)
        .order('created_at')
        .limit(1)
        .maybeSingle();
      if (listError) throw listError;
      if (!list) throw new Error('There’s no bucket list to add it to.');
      const notes = [idea.personal_note || idea.description, idea.url].filter(Boolean).join('\n\n');
      const { data: item, error } = await supabase
        .from('list_items')
        .insert({
          list_id: list.id,
          couple_id: coupleId!,
          title: idea.title.slice(0, 120),
          notes: notes.slice(0, 2000),
        })
        .select('id')
        .single();
      if (error) throw error;
      const { error: linkError } = await supabase
        .from('inspiration_items')
        .update({
          converted_list_item_id: item.id,
          status: idea.status === 'saved' ? 'want_to_try' : idea.status,
        })
        .eq('id', idea.id);
      if (linkError) throw linkError;
      return { listId: list.id, itemId: item.id };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ideaKeys.all });
      qc.invalidateQueries({ queryKey: planKeys.all });
    },
  });
}
