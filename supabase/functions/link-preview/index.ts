// Fetches a preview for a saved link: title, description and a thumbnail,
// which is copied into the workspace's private storage.
//
// - YouTube and Spotify use their public oEmbed endpoints.
// - Instagram uses Meta's oEmbed only when META_OEMBED_TOKEN is set;
//   otherwise it gets the plain fallback card. We never scrape Instagram.
// - Everything else (Pinterest included) reads Open Graph tags from the page,
//   through a guard that refuses private and internal addresses.
//
// Raw provider HTML is never stored or returned.

import { createClient } from 'jsr:@supabase/supabase-js@2';

import {
  clean,
  detectProvider,
  imageExtension,
  isIpLiteral,
  isPrivateAddress,
  normaliseUrl,
  parseMeta,
  type PageMeta,
  type Provider,
} from './lib.ts';

const MAX_PER_HOUR = 60;
const CACHE_DAYS = 7;
const HTML_LIMIT = 768 * 1024;
const IMAGE_LIMIT = 3 * 1024 * 1024;
const TIMEOUT_MS = 6000;
const USER_AGENT = 'Mozilla/5.0 (compatible; OurLittleWorldPreview/1.0)';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

class Refused extends Error {}

async function assertPublicHost(host: string) {
  const h = host.replace(/^\[|\]$/g, '');
  if (isIpLiteral(h)) {
    if (isPrivateAddress(h)) throw new Refused('private address');
    return;
  }
  const lookups = await Promise.allSettled([
    Deno.resolveDns(h, 'A'),
    Deno.resolveDns(h, 'AAAA'),
  ]);
  const addresses = lookups.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
  if (!addresses.length) throw new Refused('no address');
  if (addresses.some(isPrivateAddress)) throw new Refused('private address');
}

/**
 * GET with the SSRF guard: every hop's host must resolve only to public
 * addresses, redirects are followed by hand (at most 4), the body is capped.
 */
async function guardedFetch(start: URL, accept: string, limit: number) {
  let url = start;
  for (let hop = 0; hop < 5; hop++) {
    const checked = normaliseUrl(url.toString());
    if (!checked) throw new Refused('bad url');
    await assertPublicHost(checked.hostname);
    const res = await fetch(checked, {
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'User-Agent': USER_AGENT, Accept: accept, 'Accept-Language': 'en' },
    });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      await res.body?.cancel();
      if (!loc) throw new Refused('redirect without location');
      url = new URL(loc, checked);
      continue;
    }
    if (!res.ok) {
      await res.body?.cancel();
      throw new Refused(`status ${res.status}`);
    }
    const declared = Number(res.headers.get('content-length') ?? '0');
    if (declared > limit) {
      await res.body?.cancel();
      throw new Refused('too large');
    }
    const reader = res.body?.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    if (reader) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > limit) {
          await reader.cancel();
          // Pages are only read for their <head>, so a truncated page is fine.
          if (accept.startsWith('text/html')) break;
          throw new Refused('too large');
        }
        chunks.push(value);
      }
    }
    const body = new Uint8Array(Math.min(size, limit));
    let offset = 0;
    for (const c of chunks) {
      const room = body.length - offset;
      if (room <= 0) break;
      body.set(c.subarray(0, room), offset);
      offset += Math.min(c.byteLength, room);
    }
    return { body, finalUrl: checked, contentType: res.headers.get('content-type') };
  }
  throw new Refused('too many redirects');
}

type OEmbed = { title?: string; author_name?: string; thumbnail_url?: string; provider_name?: string };

async function oembed(endpoint: string): Promise<OEmbed | null> {
  const res = await fetch(endpoint, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
  });
  if (!res.ok) {
    await res.body?.cancel();
    return null;
  }
  const text = await res.text();
  if (text.length > 64 * 1024) return null;
  try {
    return JSON.parse(text) as OEmbed;
  } catch {
    return null;
  }
}

type Found = PageMeta & { author: string | null };

async function lookUp(url: URL, provider: Provider): Promise<Found | null> {
  const target = encodeURIComponent(url.toString());
  if (provider === 'youtube' || provider === 'spotify') {
    const data = await oembed(
      provider === 'youtube'
        ? `https://www.youtube.com/oembed?format=json&url=${target}`
        : `https://open.spotify.com/oembed?url=${target}`,
    );
    if (!data) return null;
    return {
      title: clean(data.title, 300),
      description: null,
      image: data.thumbnail_url ?? null,
      siteName: provider === 'youtube' ? 'YouTube' : 'Spotify',
      author: clean(data.author_name, 200),
    };
  }
  if (provider === 'instagram') {
    const token = Deno.env.get('META_OEMBED_TOKEN');
    if (!token) return null;
    const data = await oembed(
      `https://graph.facebook.com/v21.0/instagram_oembed?url=${target}&fields=title,author_name,thumbnail_url&access_token=${encodeURIComponent(token)}`,
    );
    if (!data) return null;
    return {
      title: clean(data.title, 300),
      description: null,
      image: data.thumbnail_url ?? null,
      siteName: 'Instagram',
      author: clean(data.author_name, 200),
    };
  }
  const page = await guardedFetch(url, 'text/html,application/xhtml+xml', HTML_LIMIT);
  if (!(page.contentType ?? '').toLowerCase().includes('html')) return null;
  const meta = parseMeta(new TextDecoder().decode(page.body), page.finalUrl);
  return { ...meta, author: null };
}

async function sha256(s: string) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const authHeader = req.headers.get('Authorization') ?? '';

  const asUser = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data: who } = await asUser.auth.getUser();
  if (!who.user) return json({ error: 'sign in first' }, 401);

  const { data: membership } = await asUser
    .from('couple_members')
    .select('couple_id')
    .eq('user_id', who.user.id)
    .maybeSingle();
  if (!membership) return json({ error: 'no workspace' }, 403);
  const coupleId = membership.couple_id as string;

  let raw: unknown;
  try {
    raw = (await req.json())?.url;
  } catch {
    return json({ error: 'expected {"url": "..."}' }, 400);
  }
  const url = typeof raw === 'string' ? normaliseUrl(raw) : null;
  if (!url) return json({ error: 'that link can’t be previewed' }, 400);

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const href = url.toString();
  const urlHash = await sha256(href);
  const provider = detectProvider(url);

  const { data: cached } = await admin
    .from('link_previews')
    .select('*')
    .eq('couple_id', coupleId)
    .eq('url_hash', urlHash)
    .maybeSingle();
  const fresh =
    cached && Date.now() - new Date(cached.fetched_at).getTime() < CACHE_DAYS * 86_400_000;
  if (fresh) return json(cached);

  const { count } = await admin
    .from('link_previews')
    .select('id', { count: 'exact', head: true })
    .eq('couple_id', coupleId)
    .gt('fetched_at', new Date(Date.now() - 3_600_000).toISOString());
  if ((count ?? 0) >= MAX_PER_HOUR) return json({ error: 'too many previews, try again later' }, 429);

  let found: Found | null = null;
  try {
    found = await lookUp(url, provider);
  } catch (e) {
    console.log('preview unavailable', provider, e instanceof Refused ? e.message : 'fetch failed');
  }

  const id: string = cached?.id ?? crypto.randomUUID();
  let thumbnailPath: string | null = null;
  if (found?.image) {
    try {
      const img = await guardedFetch(new URL(found.image), 'image/jpeg,image/png,image/webp', IMAGE_LIMIT);
      const ext = imageExtension(img.contentType);
      if (ext) {
        thumbnailPath = `${coupleId}/link_previews/${id}/thumb.${ext}`;
        const { error } = await admin.storage
          .from('media')
          .upload(thumbnailPath, img.body, { contentType: `image/${ext === 'jpg' ? 'jpeg' : ext}`, upsert: true });
        if (error) thumbnailPath = null;
      }
    } catch (e) {
      console.log('thumbnail skipped', e instanceof Refused ? e.message : 'fetch failed');
    }
  }

  const row = {
    id,
    couple_id: coupleId,
    url_hash: urlHash,
    url: href,
    provider,
    title: found?.title ?? null,
    description: found?.description ?? null,
    author_name: found?.author ?? null,
    site_name: found?.siteName ?? null,
    thumbnail_path: thumbnailPath ?? (found ? null : (cached?.thumbnail_path ?? null)),
    status: found && (found.title || thumbnailPath) ? 'ok' : 'unavailable',
    fetched_at: new Date().toISOString(),
  };
  const { data: saved, error } = await admin
    .from('link_previews')
    .upsert(row, { onConflict: 'couple_id,url_hash' })
    .select('*')
    .single();
  if (error) {
    console.log('preview not saved', error.code);
    return json({ error: 'couldn’t save the preview' }, 500);
  }
  return json(saved);
});
