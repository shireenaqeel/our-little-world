import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/auth-store';
import { useMyWorkspace } from '@/features/workspace/api';
import { removeFiles, uploadAsset, type PickedAsset } from '@/lib/media';
import { supabase } from '@/services/supabase/client';
import type { Database } from '@/types/database';

import { occurrencesBetween, type Occurrence } from './time';

type Tables = Database['public']['Tables'];
type Enums = Database['public']['Enums'];
export type SharedList = Tables['shared_lists']['Row'] & { open: number; done: number };
export type ListItem = Tables['list_items']['Row'];
export type CalendarEvent = Tables['calendar_events']['Row'] & {
  event_participants: Tables['event_participants']['Row'][];
};
export type EventKind = Enums['event_kind_t'];
export type Rsvp = Enums['rsvp_t'];
export type Countdown = Tables['countdowns']['Row'];
export type CountdownKind = Enums['countdown_kind_t'];
export type Reflection = Tables['event_reflections']['Row'];
export type EventOccurrence = Occurrence & { event: CalendarEvent };

export const planKeys = {
  all: ['plans'] as const,
  lists: ['plans', 'lists'] as const,
  list: (id: string) => ['plans', 'list', id] as const,
  events: (from: string, to: string) => ['plans', 'events', from, to] as const,
  event: (id: string) => ['plans', 'event', id] as const,
  invites: ['plans', 'invites'] as const,
  countdowns: ['plans', 'countdowns'] as const,
};

function useCoupleId() {
  return useMyWorkspace().data?.coupleId;
}

function useInvalidatePlans() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: planKeys.all });
}

// ---------------------------------------------------------------------------
// Lists
// ---------------------------------------------------------------------------

export const LIST_CATEGORIES: { id: string; label: string; icon: string }[] = [
  { id: 'bucket_list', label: 'Bucket list', icon: 'star-outline' },
  { id: 'movies', label: 'Movies', icon: 'film-outline' },
  { id: 'shows', label: 'Shows', icon: 'tv-outline' },
  { id: 'restaurants', label: 'Restaurants', icon: 'restaurant-outline' },
  { id: 'places', label: 'Places', icon: 'location-outline' },
  { id: 'food', label: 'Food', icon: 'pizza-outline' },
  { id: 'to_buy', label: 'To buy', icon: 'bag-handle-outline' },
  { id: 'activities', label: 'Activities', icon: 'bicycle-outline' },
  { id: 'travel', label: 'Travel', icon: 'airplane-outline' },
  { id: 'goals', label: 'Goals', icon: 'flag-outline' },
  { id: 'ideas', label: 'Ideas', icon: 'bulb-outline' },
  { id: 'books', label: 'Books', icon: 'book-outline' },
  { id: 'games', label: 'Games', icon: 'game-controller-outline' },
  { id: 'chores', label: 'Chores', icon: 'home-outline' },
  { id: 'custom', label: 'Other', icon: 'list-outline' },
];

export const listIcon = (category: string) =>
  LIST_CATEGORIES.find((c) => c.id === category)?.icon ?? 'list-outline';

export function useLists() {
  const coupleId = useCoupleId();
  return useQuery({
    queryKey: planKeys.lists,
    enabled: !!coupleId,
    queryFn: async (): Promise<SharedList[]> => {
      const [lists, items] = await Promise.all([
        supabase
          .from('shared_lists')
          .select('*')
          .eq('couple_id', coupleId!)
          .order('is_archived')
          .order('sort_order')
          .order('created_at'),
        supabase.from('list_items').select('list_id, completed_at').eq('couple_id', coupleId!),
      ]);
      if (lists.error) throw lists.error;
      if (items.error) throw items.error;
      return lists.data.map((l) => {
        const mine = items.data.filter((i) => i.list_id === l.id);
        const done = mine.filter((i) => i.completed_at).length;
        return { ...l, open: mine.length - done, done };
      });
    },
  });
}

export function useListItems(listId: string | undefined) {
  return useQuery({
    queryKey: planKeys.list(listId ?? ''),
    enabled: !!listId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('list_items')
        .select('*')
        .eq('list_id', listId!)
        .order('completed_at', { ascending: true, nullsFirst: true })
        .order('priority', { ascending: false })
        .order('sort_order')
        .order('created_at');
      if (error) throw error;
      return data;
    },
  });
}

export function useSaveList() {
  const coupleId = useCoupleId();
  const invalidate = useInvalidatePlans();
  return useMutation({
    mutationFn: async (l: {
      id?: string;
      title: string;
      category?: string;
      is_archived?: boolean;
    }) => {
      if (l.id) {
        const { id, ...patch } = l;
        const { error } = await supabase.from('shared_lists').update(patch).eq('id', id);
        if (error) throw error;
        return id;
      }
      const { data, error } = await supabase
        .from('shared_lists')
        .insert({ couple_id: coupleId!, title: l.title, category: l.category ?? 'custom' })
        .select('id')
        .single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: invalidate,
  });
}

export function useDeleteList() {
  const invalidate = useInvalidatePlans();
  return useMutation({
    mutationFn: async (list: { id: string }) => {
      const { data } = await supabase
        .from('list_items')
        .select('photo_path')
        .eq('list_id', list.id);
      await removeFiles((data ?? []).map((i) => i.photo_path));
      const { error } = await supabase.from('shared_lists').delete().eq('id', list.id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export type ItemInput = {
  title: string;
  notes: string;
  owner_id: string | null;
  due_on: string | null;
  priority: number;
};

export function useSaveItem() {
  const coupleId = useCoupleId();
  const invalidate = useInvalidatePlans();
  return useMutation({
    mutationFn: async ({
      id,
      listId,
      input,
      photo,
      removePhoto,
      previousPhoto,
    }: {
      id?: string;
      listId: string;
      input: ItemInput;
      photo?: PickedAsset | null;
      removePhoto?: boolean;
      previousPhoto?: string | null;
    }) => {
      let itemId = id;
      if (itemId) {
        const { error } = await supabase.from('list_items').update(input).eq('id', itemId);
        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from('list_items')
          .insert({ ...input, list_id: listId, couple_id: coupleId! })
          .select('id')
          .single();
        if (error) throw error;
        itemId = data.id;
      }
      if (photo) {
        const media = await uploadAsset(photo, coupleId!, 'list_items', itemId, {
          thumbnail: false,
        });
        const { error } = await supabase
          .from('list_items')
          .update({ photo_path: media.storage_path })
          .eq('id', itemId);
        if (error) throw error;
        await removeFiles([previousPhoto]);
      } else if (removePhoto && previousPhoto) {
        const { error } = await supabase
          .from('list_items')
          .update({ photo_path: null })
          .eq('id', itemId);
        if (error) throw error;
        await removeFiles([previousPhoto]);
      }
      return itemId;
    },
    onSuccess: invalidate,
  });
}

export function useToggleItem(listId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, done }: { id: string; done: boolean }) => {
      const { error } = await supabase
        .from('list_items')
        .update({ completed_at: done ? new Date().toISOString() : null })
        .eq('id', id);
      if (error) throw error;
    },
    onMutate: ({ id, done }) => {
      qc.setQueryData<ListItem[]>(planKeys.list(listId), (items) =>
        items?.map((i) =>
          i.id === id ? { ...i, completed_at: done ? new Date().toISOString() : null } : i,
        ),
      );
    },
    onSettled: () => qc.invalidateQueries({ queryKey: planKeys.all }),
  });
}

export function useDeleteItem() {
  const invalidate = useInvalidatePlans();
  return useMutation({
    mutationFn: async (item: ListItem) => {
      await removeFiles([item.photo_path]);
      const { error } = await supabase.from('list_items').delete().eq('id', item.id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

/** The random activity generator: one open item, from one list or all of them. */
export async function pickRandomItem(coupleId: string, listId?: string) {
  let q = supabase
    .from('list_items')
    .select('*, shared_lists!inner(title, is_archived)')
    .eq('couple_id', coupleId)
    .is('completed_at', null)
    .eq('shared_lists.is_archived', false);
  if (listId) q = q.eq('list_id', listId);
  const { data, error } = await q.limit(500);
  if (error) throw error;
  if (!data.length) return null;
  const pick = data[Math.floor(Math.random() * data.length)]!;
  return { item: pick as ListItem, listTitle: pick.shared_lists.title };
}

// ---------------------------------------------------------------------------
// Calendar
// ---------------------------------------------------------------------------

const EVENT_SELECT = '*, event_participants(*)';

/** Events that overlap [from, to], with repeats expanded, soonest first. */
export function useOccurrences(from: Date, to: Date) {
  const coupleId = useCoupleId();
  const fromIso = from.toISOString();
  const toIso = to.toISOString();
  return useQuery({
    queryKey: planKeys.events(fromIso, toIso),
    enabled: !!coupleId,
    placeholderData: (prev) => prev,
    queryFn: async (): Promise<EventOccurrence[]> => {
      const { data, error } = await supabase
        .from('calendar_events')
        .select(EVENT_SELECT)
        .eq('couple_id', coupleId!)
        .lte('starts_at', toIso)
        .or(`repeat.neq.none,ends_at.gte.${fromIso}`)
        .order('starts_at')
        .limit(1000);
      if (error) throw error;
      return (data as CalendarEvent[])
        .flatMap((event) => occurrencesBetween(event, from, to).map((o) => ({ ...o, event })))
        .sort((a, b) => a.start.getTime() - b.start.getTime());
    },
  });
}

export function useEvent(id: string | undefined) {
  const userId = useUserId();
  return useQuery({
    queryKey: planKeys.event(id ?? ''),
    enabled: !!id,
    queryFn: async () => {
      const [event, reflections, reminders] = await Promise.all([
        supabase.from('calendar_events').select(EVENT_SELECT).eq('id', id!).maybeSingle(),
        supabase.from('event_reflections').select('*').eq('event_id', id!).order('created_at'),
        supabase
          .from('event_reminders')
          .select('minutes_before')
          .eq('event_id', id!)
          .eq('user_id', userId!),
      ]);
      if (event.error) throw event.error;
      if (reflections.error) throw reflections.error;
      if (reminders.error) throw reminders.error;
      if (!event.data) return null;
      return {
        event: event.data as CalendarEvent,
        reflections: reflections.data,
        reminders: reminders.data.map((r) => r.minutes_before),
      };
    },
  });
}

/** Invitations from your partner that you haven't answered yet. */
export function usePendingInvites() {
  const userId = useUserId();
  const coupleId = useCoupleId();
  return useQuery({
    queryKey: planKeys.invites,
    enabled: !!userId && !!coupleId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('event_participants')
        .select('event_id, calendar_events!inner(id, title, starts_at, ends_at, timezone, all_day)')
        .eq('user_id', userId!)
        .eq('rsvp', 'pending')
        .gte('calendar_events.ends_at', new Date().toISOString());
      if (error) throw error;
      return data.map((d) => d.calendar_events);
    },
  });
}

export type EventInput = {
  title: string;
  description: string;
  kind: EventKind;
  starts_at: string;
  ends_at: string;
  all_day: boolean;
  timezone: string;
  location_name: string | null;
  repeat: Database['public']['Enums']['repeat_t'];
  repeat_until: string | null;
  visibility: Database['public']['Enums']['visibility_t'];
};

export function useSaveEvent() {
  const coupleId = useCoupleId();
  const userId = useUserId();
  const workspace = useMyWorkspace();
  const invalidate = useInvalidatePlans();
  return useMutation({
    mutationFn: async ({
      id,
      input,
      invitePartner,
      reminders,
      cover,
      removeCover,
      previousCover,
    }: {
      id?: string;
      input: EventInput;
      invitePartner: boolean;
      reminders: number[];
      cover?: PickedAsset | null;
      removeCover?: boolean;
      previousCover?: string | null;
    }) => {
      let eventId = id;
      if (eventId) {
        const { error } = await supabase.from('calendar_events').update(input).eq('id', eventId);
        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from('calendar_events')
          .insert({ ...input, couple_id: coupleId! })
          .select('id')
          .single();
        if (error) throw error;
        eventId = data.id;
      }

      // The partner's invitation follows the switch; private events have none.
      const partner = workspace.data?.members.find((m) => m.userId !== userId)?.userId;
      if (partner) {
        const { data: existing } = await supabase
          .from('event_participants')
          .select('user_id')
          .eq('event_id', eventId)
          .eq('user_id', partner);
        const wanted = invitePartner && input.visibility === 'shared';
        if (wanted && !existing?.length) {
          const { error } = await supabase
            .from('event_participants')
            .insert({ event_id: eventId, couple_id: coupleId!, user_id: partner });
          if (error) throw error;
        } else if (!wanted && existing?.length) {
          await supabase
            .from('event_participants')
            .delete()
            .eq('event_id', eventId)
            .eq('user_id', partner);
        }
      }

      // Your own reminders.
      await supabase
        .from('event_reminders')
        .delete()
        .eq('event_id', eventId)
        .eq('user_id', userId!);
      if (reminders.length) {
        const { error } = await supabase
          .from('event_reminders')
          .insert(reminders.map((m) => ({ event_id: eventId!, minutes_before: m })));
        if (error) throw error;
      }

      if (cover) {
        const media = await uploadAsset(cover, coupleId!, 'events', eventId, { thumbnail: false });
        const { error } = await supabase
          .from('calendar_events')
          .update({ cover_path: media.storage_path })
          .eq('id', eventId);
        if (error) throw error;
        await removeFiles([previousCover]);
      } else if (removeCover && previousCover) {
        await supabase.from('calendar_events').update({ cover_path: null }).eq('id', eventId);
        await removeFiles([previousCover]);
      }
      return eventId;
    },
    onSuccess: invalidate,
  });
}

export function useDeleteEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (event: CalendarEvent) => {
      await removeFiles([event.cover_path]);
      const { error } = await supabase.from('calendar_events').delete().eq('id', event.id);
      if (error) throw error;
    },
    onSuccess: (_, event) => {
      qc.removeQueries({ queryKey: planKeys.event(event.id) });
      qc.invalidateQueries({ queryKey: planKeys.all });
    },
  });
}

export function useRsvp() {
  const userId = useUserId();
  const invalidate = useInvalidatePlans();
  return useMutation({
    mutationFn: async ({ eventId, rsvp }: { eventId: string; rsvp: Rsvp }) => {
      const { error } = await supabase
        .from('event_participants')
        .update({ rsvp })
        .eq('event_id', eventId)
        .eq('user_id', userId!);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export function useAddReflection() {
  const coupleId = useCoupleId();
  const invalidate = useInvalidatePlans();
  return useMutation({
    mutationFn: async ({ eventId, body }: { eventId: string; body: string }) => {
      const { error } = await supabase
        .from('event_reflections')
        .insert({ event_id: eventId, couple_id: coupleId!, body });
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export function useDeleteReflection() {
  const invalidate = useInvalidatePlans();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('event_reflections').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export const EVENT_KINDS: { id: EventKind; label: string; icon: string }[] = [
  { id: 'general', label: 'Plan', icon: 'calendar-outline' },
  { id: 'date_night', label: 'Date night', icon: 'wine-outline' },
  { id: 'together_time', label: 'Together time', icon: 'people-outline' },
  { id: 'anniversary', label: 'Anniversary', icon: 'heart-outline' },
  { id: 'birthday', label: 'Birthday', icon: 'gift-outline' },
  { id: 'trip', label: 'Trip', icon: 'airplane-outline' },
  { id: 'ritual', label: 'Ritual', icon: 'repeat-outline' },
];

export const eventIcon = (kind: EventKind) =>
  EVENT_KINDS.find((k) => k.id === kind)?.icon ?? 'calendar-outline';

export const REMINDER_CHOICES = [
  { minutes: 0, label: 'At the start' },
  { minutes: 15, label: '15 min before' },
  { minutes: 60, label: '1 hour before' },
  { minutes: 1440, label: '1 day before' },
  { minutes: 10080, label: '1 week before' },
];

// ---------------------------------------------------------------------------
// Countdowns
// ---------------------------------------------------------------------------

export function useCountdowns() {
  const coupleId = useCoupleId();
  return useQuery({
    queryKey: planKeys.countdowns,
    enabled: !!coupleId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('countdowns')
        .select('*')
        .eq('couple_id', coupleId!)
        .order('target_on');
      if (error) throw error;
      return data;
    },
  });
}

export type CountdownInput = {
  title: string;
  kind: CountdownKind;
  target_on: string;
  repeats_yearly: boolean;
  is_pinned: boolean;
};

export function useSaveCountdown() {
  const coupleId = useCoupleId();
  const invalidate = useInvalidatePlans();
  return useMutation({
    mutationFn: async ({ id, ...input }: CountdownInput & { id?: string }) => {
      const { error } = id
        ? await supabase.from('countdowns').update(input).eq('id', id)
        : await supabase.from('countdowns').insert({ ...input, couple_id: coupleId! });
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export function useDeleteCountdown() {
  const invalidate = useInvalidatePlans();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('countdowns').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export const COUNTDOWN_KINDS: { id: CountdownKind; label: string; icon: string }[] = [
  { id: 'next_meet', label: 'Next time we meet', icon: 'airplane-outline' },
  { id: 'date', label: 'A date', icon: 'wine-outline' },
  { id: 'anniversary', label: 'Anniversary', icon: 'heart-outline' },
  { id: 'birthday', label: 'Birthday', icon: 'gift-outline' },
  { id: 'holiday', label: 'Holiday', icon: 'sunny-outline' },
  { id: 'custom', label: 'Something else', icon: 'sparkles-outline' },
];

export const countdownIcon = (kind: CountdownKind) =>
  COUNTDOWN_KINDS.find((k) => k.id === kind)?.icon ?? 'sparkles-outline';
