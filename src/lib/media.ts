import * as Crypto from 'expo-crypto';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { readFileBytes } from '@/lib/read-file';
import { supabase } from '@/services/supabase/client';

export const MEDIA_BUCKET = 'media';
/** The storage bucket's own limit (Supabase Free plan). */
export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
export const MAX_VIDEO_MS = 60_000;
export const FULL_SIZE = 2048;
export const THUMB_SIZE = 480;

export type MediaFeature = 'memories' | 'events' | 'list_items' | 'inspiration' | 'letters';

/** `<couple>/<feature>/<row>/<random>.<ext>`: the shape the storage rules expect. */
export function mediaPath(coupleId: string, feature: MediaFeature, rowId: string, ext: string) {
  return `${coupleId}/${feature}/${rowId}/${Crypto.randomUUID()}.${ext}`;
}

/** The size to shrink to so the longest side is at most `max`, or null if it already fits. */
export function fitWithin(
  width: number,
  height: number,
  max: number,
): { width: number; height: number } | null {
  if (!(width > 0 && height > 0)) return null;
  const longest = Math.max(width, height);
  if (longest <= max) return null;
  const scale = max / longest;
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

const VIDEO_TYPES: Record<string, string> = { 'video/mp4': 'mp4', 'video/quicktime': 'mov' };

export function videoExtension(mimeType: string | null | undefined): string | null {
  return (mimeType && VIDEO_TYPES[mimeType.toLowerCase()]) || null;
}

export type PickedAsset = {
  uri: string;
  type?: 'image' | 'video' | 'livePhoto' | 'pairedVideo' | null;
  width: number;
  height: number;
  mimeType?: string | null;
  fileSize?: number | null;
  duration?: number | null;
};

/** Why an asset can't be uploaded, or null if it's fine. */
export function assetProblem(asset: PickedAsset): string | null {
  if (asset.type === 'video') {
    if (!videoExtension(asset.mimeType)) return 'Only MP4 and MOV videos can be added.';
    if (asset.fileSize && asset.fileSize > MAX_UPLOAD_BYTES)
      return 'That video is over 50 MB. Try a shorter clip.';
    if (asset.duration && asset.duration > MAX_VIDEO_MS + 500)
      return 'Videos can be up to a minute long.';
  }
  return null;
}

async function jpeg(uri: string, size: { width: number; height: number } | null) {
  const context = ImageManipulator.manipulate(uri);
  if (size) context.resize(size);
  const image = await context.renderAsync();
  // Re-encoding as JPEG drops the original metadata (location, camera details).
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.82 });
  return { uri: saved.uri, width: saved.width, height: saved.height };
}

async function upload(path: string, uri: string, contentType: string) {
  const body = await readFileBytes(uri);
  const { error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .upload(path, body, { contentType, upsert: false });
  if (error) throw error;
  return body.byteLength;
}

export type UploadedMedia = {
  kind: 'image' | 'video';
  storage_path: string;
  thumb_path: string | null;
  width: number | null;
  height: number | null;
  duration_ms: number | null;
  byte_size: number;
};

/**
 * Photos: resized to 2048px and a 480px thumbnail, both re-encoded as JPEG
 * (HEIC included). Videos are uploaded as they are, within the size limit.
 * Returns what was stored, for the media rows.
 */
export async function uploadAsset(
  asset: PickedAsset,
  coupleId: string,
  feature: MediaFeature,
  rowId: string,
  { thumbnail = true }: { thumbnail?: boolean } = {},
): Promise<UploadedMedia> {
  if (asset.type === 'video') {
    const problem = assetProblem(asset);
    if (problem) throw new Error(problem);
    const ext = videoExtension(asset.mimeType)!;
    const path = mediaPath(coupleId, feature, rowId, ext);
    const bytes = await upload(path, asset.uri, asset.mimeType!.toLowerCase());
    return {
      kind: 'video',
      storage_path: path,
      thumb_path: null,
      width: asset.width || null,
      height: asset.height || null,
      duration_ms: asset.duration ? Math.round(asset.duration) : null,
      byte_size: bytes,
    };
  }

  const full = await jpeg(asset.uri, fitWithin(asset.width, asset.height, FULL_SIZE));
  const path = mediaPath(coupleId, feature, rowId, 'jpg');
  const bytes = await upload(path, full.uri, 'image/jpeg');
  let thumbPath: string | null = null;
  if (thumbnail) {
    const thumb = await jpeg(full.uri, fitWithin(full.width, full.height, THUMB_SIZE));
    thumbPath = mediaPath(coupleId, feature, rowId, 'jpg');
    try {
      await upload(thumbPath, thumb.uri, 'image/jpeg');
    } catch (e) {
      await removeFiles([path]).catch(() => undefined);
      throw e;
    }
  }
  return {
    kind: 'image',
    storage_path: path,
    thumb_path: thumbPath,
    width: full.width,
    height: full.height,
    duration_ms: null,
    byte_size: bytes,
  };
}

export async function removeFiles(paths: (string | null | undefined)[]) {
  const list = paths.filter((p): p is string => !!p);
  if (list.length === 0) return;
  await supabase.storage.from(MEDIA_BUCKET).remove(list);
}

/** Signs many paths in one request. Missing or refused paths are left out. */
export async function signPaths(paths: (string | null | undefined)[]) {
  const list = [...new Set(paths.filter((p): p is string => !!p))];
  const urls: Record<string, string> = {};
  if (list.length === 0) return urls;
  const { data, error } = await supabase.storage.from(MEDIA_BUCKET).createSignedUrls(list, 3600);
  if (error) throw error;
  for (const item of data) {
    if (item.path && item.signedUrl) urls[item.path] = item.signedUrl;
  }
  return urls;
}
