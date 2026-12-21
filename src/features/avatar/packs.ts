// Full-detail avatar sheets, downloaded when they're worn.
//
// The app ships a half-size preview of every item, enough for thumbnails and
// to show an avatar straight away (offline too). When a look is on screen at
// full size, its items' full sheets are fetched from our own site once and
// kept: on the phone in the app's documents folder, on the web in the browser
// cache (the service worker keeps them for offline). Sheet names include a
// hash of their content, so a changed item is simply a new file.

import { Directory, File, Paths } from 'expo-file-system';
import { useEffect, useSyncExternalStore } from 'react';
import { Image, Platform, type ImageSourcePropType } from 'react-native';

import { env } from '@/lib/env';

import { AVATAR_ART } from './avatar-art';

const FOLDER = 'avatar-packs';
const RETRY_AFTER = 60_000;

type Entry =
  | { state: 'loading' }
  | { state: 'ready'; src: ImageSourcePropType }
  | { state: 'failed'; at: number };

const entries = new Map<string, Entry>();
const listeners = new Set<() => void>();
let version = 0;
let pruned = false;

const changed = () => {
  version++;
  listeners.forEach((l) => l());
};

/** Where the full sheets are served from, or null if this build can't download them. */
export function packBase(): string | null {
  if (Platform.OS === 'web') return `/${FOLDER}/`;
  return env.siteUrl ? `${env.siteUrl.replace(/\/+$/, '')}/${FOLDER}/` : null;
}

/** The best sheet there is for an item right now: the full one once it's here. */
export function sheetSource(item: string): ImageSourcePropType | null {
  const e = entries.get(item);
  if (e?.state === 'ready') return e.src;
  return AVATAR_ART[item]?.sheet.preview ?? null;
}

export function packState(item: string): Entry['state'] | 'preview' {
  return entries.get(item)?.state ?? 'preview';
}

async function fetchOnPhone(file: string, url: string): Promise<ImageSourcePropType> {
  const dir = new Directory(Paths.document, FOLDER);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  if (!pruned) {
    pruned = true;
    // Drop sheets from earlier versions of the art.
    const current = new Set(Object.values(AVATAR_ART).map((a) => a.sheet.file));
    for (const f of dir.list()) if (f instanceof File && !current.has(f.name)) f.delete();
  }
  const dest = new File(dir, file);
  if (!dest.exists) {
    // Download beside it first, so a dropped connection never leaves half a sheet.
    const part = new File(dir, `${file}.part`);
    if (part.exists) part.delete();
    const got = await File.downloadFileAsync(url, part);
    if (!got.size) {
      got.delete();
      throw new Error('empty sheet');
    }
    got.move(dest);
  }
  return { uri: dest.uri };
}

async function fetchOnWeb(url: string): Promise<ImageSourcePropType> {
  // Fetch it before swapping, so the preview never blinks out while it loads.
  if (!(await Image.prefetch(url))) throw new Error('sheet not loaded');
  return { uri: url };
}

/** Starts fetching the full sheets for these items, if they aren't here or on the way. */
export function wantPacks(items: readonly string[]) {
  const base = packBase();
  if (!base) return;
  for (const item of items) {
    const art = AVATAR_ART[item];
    const e = entries.get(item);
    if (!art || e?.state === 'loading' || e?.state === 'ready') continue;
    if (e?.state === 'failed' && Date.now() - e.at < RETRY_AFTER) continue;
    entries.set(item, { state: 'loading' });
    const url = base + art.sheet.file;
    const job = Platform.OS === 'web' ? fetchOnWeb(url) : fetchOnPhone(art.sheet.file, url);
    job.then(
      (src) => {
        entries.set(item, { state: 'ready', src });
        changed();
      },
      () => {
        // Keep showing the preview; try again later.
        entries.set(item, { state: 'failed', at: Date.now() });
      },
    );
  }
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/**
 * Fetches these items' full sheets while the caller is on screen, and returns
 * a number that changes whenever any sheet arrives.
 */
export function usePacks(items: readonly string[]) {
  const key = items.join(',');
  useEffect(() => {
    if (key) wantPacks(key.split(','));
  }, [key]);
  return useSyncExternalStore(
    subscribe,
    () => version,
    () => version,
  );
}

/** For tests: forget everything fetched. */
export function resetPacks() {
  entries.clear();
  pruned = false;
  changed();
}
