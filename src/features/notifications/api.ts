import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/auth-store';
import { supabase } from '@/services/supabase/client';
import type { Database } from '@/types/database';

type Tables = Database['public']['Tables'];
export type AppNotification = Tables['notifications']['Row'];
export type NotificationKind = Database['public']['Enums']['notification_kind_t'];
export type NotificationPrefs = Tables['notification_preferences']['Row'];
export type Device = Tables['push_subscriptions']['Row'];

export const notificationKeys = {
  all: ['notifications'] as const,
  list: ['notifications', 'list'] as const,
  unread: ['notifications', 'unread'] as const,
  prefs: ['notifications', 'prefs'] as const,
  devices: ['notifications', 'devices'] as const,
};

/** Grouped the way people think about them, for the settings screen. */
export const KIND_GROUPS: { label: string; detail: string; kinds: NotificationKind[] }[] = [
  {
    label: 'Letters',
    detail: 'New letters, and when one unlocks',
    kinds: ['letter', 'letter_unlocked'],
  },
  {
    label: 'Plans',
    detail: 'Invitations and your event reminders',
    kinds: ['event_invite', 'event_reminder'],
  },
  { label: 'Countdowns', detail: 'On the day itself', kinds: ['countdown'] },
  { label: 'Memories', detail: 'When your partner adds one', kinds: ['memory'] },
  { label: 'Lists', detail: 'When something is added for you', kinds: ['list_item'] },
  { label: 'Gratitude', detail: 'Your turn, and when it opens', kinds: ['gratitude'] },
  { label: 'Little notes', detail: 'When your partner leaves you one', kinds: ['note'] },
  { label: 'Check-ins', detail: 'When your partner is having a rough day', kinds: ['check_in'] },
  { label: 'Date matches', detail: 'When you both say yes to a date idea', kinds: ['date_match'] },
  { label: 'Question of the day', detail: 'When your partner answers', kinds: ['daily_question'] },
  { label: 'Weekly recap', detail: 'Sunday evening, your week together', kinds: ['weekly_recap'] },
];

export const KIND_ICONS: Record<NotificationKind, string> = {
  letter: 'mail-outline',
  letter_unlocked: 'lock-open-outline',
  event_invite: 'calendar-outline',
  event_reminder: 'alarm-outline',
  countdown: 'hourglass-outline',
  memory: 'images-outline',
  note: 'chatbubble-ellipses-outline',
  list_item: 'checkbox-outline',
  gratitude: 'flower-outline',
  check_in: 'partly-sunny-outline',
  date_match: 'heart-circle-outline',
  daily_question: 'chatbubbles-outline',
  weekly_recap: 'sparkles-outline',
};

export function useNotifications() {
  const userId = useUserId();
  return useQuery({
    queryKey: notificationKeys.list,
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .order('scheduled_for', { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
  });
}

/** Unread count for the bell. Refreshes every minute and when the app returns. */
export function useUnreadCount() {
  const userId = useUserId();
  return useQuery({
    queryKey: notificationKeys.unread,
    enabled: !!userId,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const { count, error } = await supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .is('read_at', null);
      if (error) throw error;
      return count ?? 0;
    },
  });
}

export function useMarkRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[] | 'all') => {
      let q = supabase
        .from('notifications')
        .update({ read_at: new Date().toISOString() })
        .is('read_at', null);
      if (ids !== 'all') q = q.in('id', ids);
      const { error } = await q;
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: notificationKeys.all }),
  });
}

const DEFAULT_PREFS = {
  enabled: true,
  muted_kinds: [] as NotificationKind[],
  quiet_start: null,
  quiet_end: null,
};

export function usePrefs() {
  const userId = useUserId();
  return useQuery({
    queryKey: notificationKeys.prefs,
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('notification_preferences')
        .select('*')
        .maybeSingle();
      if (error) throw error;
      return data ?? { ...DEFAULT_PREFS, user_id: userId!, updated_at: '' };
    },
  });
}

export type PrefsInput = Pick<
  NotificationPrefs,
  'enabled' | 'muted_kinds' | 'quiet_start' | 'quiet_end'
>;

export function useSavePrefs() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: PrefsInput) => {
      const { error } = await supabase
        .from('notification_preferences')
        .upsert(input, { onConflict: 'user_id' });
      if (error) throw error;
    },
    onMutate: (input) => {
      qc.setQueryData(notificationKeys.prefs, (old: NotificationPrefs | undefined) =>
        old ? { ...old, ...input } : old,
      );
    },
    onSettled: () => qc.invalidateQueries({ queryKey: notificationKeys.prefs }),
  });
}

export function useDevices() {
  const userId = useUserId();
  return useQuery({
    queryKey: notificationKeys.devices,
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('push_subscriptions')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useRemoveDevice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('push_subscriptions').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: notificationKeys.devices }),
  });
}
