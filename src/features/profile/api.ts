import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { useUserId } from '@/features/auth/auth-store';
import { profileKeys, workspaceKeys } from '@/lib/query-keys';
import { readFileBytes } from '@/lib/read-file';

import { supabase } from '@/services/supabase/client';
import type { Database } from '@/types/database';

export { profileKeys };

export type Profile = Database['public']['Tables']['profiles']['Row'];
type ProfileUpdate = Pick<
  Database['public']['Tables']['profiles']['Update'],
  | 'display_name'
  | 'avatar_path'
  | 'timezone'
  | 'birthday'
  | 'onboarded_at'
  | 'avatar_look'
  | 'pronouns'
  | 'mood'
  | 'weight_unit'
  | 'city'
  | 'city_lat'
  | 'city_lng'
>;

export function useMyProfile() {
  const userId = useUserId();
  return useQuery({
    queryKey: profileKeys.me(userId),
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId!)
        .single();
      if (error) throw error;
      return data;
    },
  });
}

export function useUpdateProfile() {
  const userId = useUserId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: ProfileUpdate) => {
      const { data, error } = await supabase
        .from('profiles')
        .update(patch)
        .eq('id', userId!)
        .select('*')
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      qc.setQueryData(profileKeys.me(userId), data);
      qc.invalidateQueries({ queryKey: profileKeys.all });
      // Names and photos also appear in the shared space's member list.
      qc.invalidateQueries({ queryKey: workspaceKeys.all });
    },
  });
}

/**
 * Resizes to 512px and re-encodes as JPEG, which drops the original metadata
 * (location, camera details); only size and colour-space tags remain. Then
 * uploads to the private avatars bucket and points the profile at it.
 */
export function useUploadAvatar() {
  const userId = useUserId();
  const update = useUpdateProfile();
  return useMutation({
    mutationFn: async ({ uri, previousPath }: { uri: string; previousPath: string | null }) => {
      const context = ImageManipulator.manipulate(uri);
      context.resize({ width: 512 });
      const image = await context.renderAsync();
      const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });

      const body = await readFileBytes(result.uri);
      const path = `${userId}/${Crypto.randomUUID()}.jpg`;
      const { error } = await supabase.storage
        .from('avatars')
        .upload(path, body, { contentType: 'image/jpeg', upsert: false });
      if (error) throw error;

      await update.mutateAsync({ avatar_path: path });
      if (previousPath) {
        await supabase.storage.from('avatars').remove([previousPath]);
      }
      return path;
    },
  });
}

/** Short-lived signed URL for a private object. */
export function useSignedUrl(bucket: string, path: string | null | undefined) {
  return useQuery({
    queryKey: ['signed-url', bucket, path],
    enabled: !!path,
    staleTime: 50 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path!, 3600);
      if (error) throw error;
      return data.signedUrl;
    },
  });
}
