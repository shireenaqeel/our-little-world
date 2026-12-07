import { z } from 'zod';

import { useUpdateProfile } from '@/features/profile/api';

import type { AvatarLook } from './look';

export const pronounsSchema = z
  .string()
  .trim()
  .max(24, 'Keep pronouns under 24 characters.')
  .transform((v) => (v === '' ? null : v));

/** Saves your own look and pronouns. The database re-checks both. */
export function useSaveAvatar() {
  const update = useUpdateProfile();
  return {
    ...update,
    save: (look: AvatarLook, pronouns: string | null) =>
      update.mutateAsync({ avatar_look: look, pronouns }),
  };
}
