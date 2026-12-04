import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/services/supabase/client';

import { useUserId } from './auth-store';

type RecoveryResult = {
  code?: string;
  error?: 'wrong_password' | 'locked' | 'invalid' | 'weak_password';
};

export const recoveryKeys = {
  createdAt: (userId: string | null) => ['recovery-code', userId] as const,
};

// The database returns errors as data (so failed attempts are still counted);
// turn them into thrown errors that friendlyError() understands.
function unwrap(data: unknown): string {
  const result = (data ?? {}) as RecoveryResult;
  if (result.code) return result.code;
  throw new Error(`recovery code: ${result.error ?? 'failed'}`);
}

/** When the current recovery code was made, or null if there isn't one. */
export function useRecoveryCodeCreatedAt() {
  const userId = useUserId();
  return useQuery({
    queryKey: recoveryKeys.createdAt(userId),
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('recovery_code_created_at');
      if (error) throw error;
      return data ?? null;
    },
  });
}

/**
 * Makes a new recovery code (replacing any old one). Needs the current password.
 * Doesn't refresh the "has a code" status itself: screens that react to it would
 * move on before the code has been shown. Call the refresh once it's saved.
 */
export function useCreateRecoveryCode() {
  return useMutation({
    mutationFn: async (currentPassword: string) => {
      const { data, error } = await supabase.rpc('create_recovery_code', {
        p_current_password: currentPassword,
      });
      if (error) throw error;
      return unwrap(data);
    },
  });
}

export function useRefreshRecoveryStatus() {
  const userId = useUserId();
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: recoveryKeys.createdAt(userId) });
}

/** Sets a new password using a recovery code. Returns the replacement code. */
export async function resetWithRecoveryCode(email: string, code: string, newPassword: string) {
  const { data, error } = await supabase.rpc('reset_password_with_recovery_code', {
    p_email: email,
    p_code: code,
    p_new_password: newPassword,
  });
  if (error) throw error;
  return unwrap(data);
}
