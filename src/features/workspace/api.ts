import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/auth-store';
import { profileKeys } from '@/features/profile/api';
import { supabase } from '@/services/supabase/client';

export const workspaceKeys = {
  all: ['workspace'] as const,
  mine: (userId: string | null) => ['workspace', 'mine', userId] as const,
  invitation: (coupleId: string | undefined) => ['workspace', 'invitation', coupleId] as const,
};

export type Workspace = {
  coupleId: string;
  name: string;
  homeTimezone: string;
  anniversaryDate: string | null;
  members: {
    userId: string;
    role: 'owner' | 'member';
    displayName: string;
    avatarPath: string | null;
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
        .select('id, display_name, avatar_path')
        .in('id', ids);
      if (profilesError) throw profilesError;

      return {
        coupleId: couple.id,
        name: couple.name,
        homeTimezone: couple.home_timezone,
        anniversaryDate: couple.anniversary_date,
        members: members.map((m) => {
          const p = profiles.find((x) => x.id === m.user_id);
          return {
            userId: m.user_id,
            role: m.role,
            displayName: p?.display_name || 'Partner',
            avatarPath: p?.avatar_path ?? null,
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
