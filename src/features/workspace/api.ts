import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/auth-store';
import { profileKeys, workspaceKeys } from '@/lib/query-keys';
import { supabase } from '@/services/supabase/client';
import type { Database } from '@/types/database';

export { workspaceKeys };

export type Workspace = {
  coupleId: string;
  name: string;
  homeTimezone: string;
  anniversaryDate: string | null;
  /** Long-distance mode, for both of you. */
  distanceMode: boolean;
  /** `YYYY-MM-DD`, the next day you'll see each other. */
  nextMeetOn: string | null;
  /** The room theme you both see. */
  roomTheme: string;
  members: {
    userId: string;
    role: 'owner' | 'member';
    displayName: string;
    avatarPath: string | null;
    /** Raw stored look; use resolveLook() to draw it. */
    avatarLook: unknown;
    pronouns: string | null;
    timezone: string;
    mood: Database['public']['Enums']['mood_weather_t'] | null;
    moodSetAt: string | null;
    energy: number | null;
    energySetAt: string | null;
    /** What they're up to, from ACTIVITIES, and a short line. */
    activity: string | null;
    statusText: string | null;
    statusSetAt: string | null;
    /** Home city for long-distance mode, from the built-in list. */
    city: string | null;
    cityPoint: { lat: number; lng: number } | null;
  }[];
};

/** The caller's active workspace (null if none), with both members. */
export function useMyWorkspace() {
  const userId = useUserId();
  return useQuery({
    queryKey: workspaceKeys.mine(userId),
    enabled: !!userId,
    queryFn: async (): Promise<Workspace | null> => {
      const { data: membership, error } = await supabase
        .from('couple_members')
        .select('couple_id')
        .eq('user_id', userId!)
        .is('left_at', null)
        .maybeSingle();
      if (error) throw error;
      if (!membership) return null;

      const [{ data: couple, error: coupleError }, { data: members, error: membersError }] =
        await Promise.all([
          supabase.from('couples').select('*').eq('id', membership.couple_id).single(),
          supabase
            .from('couple_members')
            .select('user_id, role')
            .eq('couple_id', membership.couple_id)
            .is('left_at', null),
        ]);
      if (coupleError) throw coupleError;
      if (membersError) throw membersError;

      const ids = members.map((m) => m.user_id);
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select(
          'id, display_name, avatar_path, avatar_look, pronouns, timezone, mood, mood_set_at, energy, energy_set_at, activity, status_text, status_set_at, city, city_lat, city_lng',
        )
        .in('id', ids);
      if (profilesError) throw profilesError;

      return {
        coupleId: couple.id,
        name: couple.name,
        homeTimezone: couple.home_timezone,
        anniversaryDate: couple.anniversary_date,
        distanceMode: couple.distance_mode,
        nextMeetOn: couple.next_meet_on,
        roomTheme: couple.room_theme,
        members: members.map((m) => {
          const p = profiles.find((x) => x.id === m.user_id);
          return {
            userId: m.user_id,
            role: m.role,
            displayName: p?.display_name || 'Partner',
            avatarPath: p?.avatar_path ?? null,
            avatarLook: p?.avatar_look ?? null,
            pronouns: p?.pronouns ?? null,
            timezone: p?.timezone ?? 'UTC',
            mood: p?.mood ?? null,
            moodSetAt: p?.mood_set_at ?? null,
            energy: p?.energy ?? null,
            energySetAt: p?.energy_set_at ?? null,
            activity: p?.activity ?? null,
            statusText: p?.status_text ?? null,
            statusSetAt: p?.status_set_at ?? null,
            city: p?.city ?? null,
            cityPoint:
              p?.city_lat != null && p?.city_lng != null
                ? { lat: Number(p.city_lat), lng: Number(p.city_lng) }
                : null,
          };
        }),
      };
    },
  });
}

function useInvalidateWorkspace() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: workspaceKeys.all });
    qc.invalidateQueries({ queryKey: profileKeys.all });
    qc.invalidateQueries({ queryKey: ['theme'] });
  };
}

/** Shared settings either of you can change. */
export function useUpdateCouple() {
  const invalidate = useInvalidateWorkspace();
  const coupleId = useMyWorkspace().data?.coupleId;
  return useMutation({
    mutationFn: async (
      patch: Pick<
        Database['public']['Tables']['couples']['Update'],
        'distance_mode' | 'next_meet_on' | 'room_theme'
      >,
    ) => {
      const { error } = await supabase.from('couples').update(patch).eq('id', coupleId!);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export function useCreateWorkspace() {
  const invalidate = useInvalidateWorkspace();
  return useMutation({
    mutationFn: async (input: { name: string; homeTimezone: string }) => {
      const { data, error } = await supabase.rpc('create_workspace', {
        p_name: input.name,
        p_home_timezone: input.homeTimezone,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });
}

export type AcceptResult =
  | { coupleId: string }
  | { error: 'invalid_or_expired' | 'workspace_full' | 'already_member' | 'rate_limited' };

export function useAcceptInvitation() {
  const invalidate = useInvalidateWorkspace();
  return useMutation({
    mutationFn: async (token: string): Promise<AcceptResult> => {
      const { data, error } = await supabase.rpc('accept_invitation', { p_token: token.trim() });
      if (error) throw error;
      const result = data as { couple_id?: string; error?: string };
      if (result.couple_id) return { coupleId: result.couple_id };
      return {
        error: (result.error ?? 'invalid_or_expired') as Extract<
          AcceptResult,
          { error: string }
        >['error'],
      };
    },
    onSuccess: (result) => {
      if ('coupleId' in result) invalidate();
    },
  });
}

export function useCreateInvitation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc('create_invitation');
      if (error) throw error;
      const row = data[0];
      if (!row) throw new Error('No invitation returned');
      return { token: row.token, expiresAt: row.expires_at };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workspace', 'invitation'] }),
  });
}

export function useRevokeInvitation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('revoke_invitation');
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workspace', 'invitation'] }),
  });
}

/** Status of the live invitation, if any (the token itself is never readable). */
export function useLiveInvitation(coupleId: string | undefined) {
  return useQuery({
    queryKey: workspaceKeys.invitation(coupleId),
    enabled: !!coupleId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('invitations')
        .select('id, expires_at')
        .eq('couple_id', coupleId!)
        .is('accepted_at', null)
        .is('revoked_at', null)
        .gt('expires_at', new Date().toISOString())
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useLeaveWorkspace() {
  const invalidate = useInvalidateWorkspace();
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('leave_workspace');
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export type CheckIn = {
  mood: Database['public']['Enums']['mood_weather_t'] | null;
  energy: number | null;
  activity: string | null;
  text: string | null;
};

/** Say how you're doing. Your partner sees it on Home; a rough day sends them a nudge. */
export function useCheckIn() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (c: CheckIn) => {
      const { error } = await supabase.rpc('check_in', {
        p_mood: c.mood!,
        p_energy: c.energy ?? undefined,
        p_activity: c.activity ?? undefined,
        p_text: c.text?.trim() || undefined,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: workspaceKeys.all });
      qc.invalidateQueries({ queryKey: profileKeys.all });
    },
  });
}
