// Pure helpers for the link-preview function. No Deno APIs here, so they can
// be unit-tested from the app's test runner.

export type Provider = 'instagram' | 'pinterest' | 'youtube' | 'spotify' | 'web';

export type PageMeta = {
  title: string | null;
  description: string | null;
  image: string | null;
  siteName: string | null;
};

/** Parses and normalises a URL we're willing to fetch, or returns null. */
export function normaliseUrl(raw: string): URL | null {
  if (typeof raw !== 'string' || raw.length > 2048) return null;
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  if (u.username || u.password) return null;
  if (u.port && u.port !== '80' && u.port !== '443') return null;
  const host = u.hostname.toLowerCase().replace(/\.$/, '');
  if (!host || host === 'localhost' || /\.(localhost|local|internal|home|lan|corp)$/.test(host)) {
    return null;
  }
  // Single-label hosts (intranet names) aren't public.
  if (!host.includes('.') && !host.includes(':')) return null;
  u.hash = '';
  return u;
}

export function detectProvider(u: URL): Provider {
  const h = u.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
  if (h === 'youtube.com' || h === 'youtu.be' || h === 'music.youtube.com') return 'youtube';
  if (h === 'open.spotify.com' || h === 'spotify.com' || h === 'spotify.link') return 'spotify';
  if (h === 'instagram.com' || h === 'instagr.am') return 'instagram';
  if (h === 'pin.it' || /^([a-z]{2}\.)?pinterest\.[a-z.]{2,6}$/.test(h)) return 'pinterest';
  return 'web';
}

function v4Parts(ip: string): number[] | null {
  const m = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return null;
  const parts = m.slice(1).map(Number);
  return parts.every((n) => n >= 0 && n <= 255) ? parts : null;
}

function isPrivateV4([a, b, c]: number[]): boolean {
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b! >= 64 && b! <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b! >= 16 && b! <= 31) ||
    (a === 192 && b === 0 && (c === 0 || c === 2)) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51 && c === 100) ||
    (a === 203 && b === 0 && c === 113) ||
    a! >= 224
  );
}

function expandV6(ip: string): number[] | null {
  let s = ip.toLowerCase().replace(/^\[|\]$/g, '');
  const zone = s.indexOf('%');
  if (zone >= 0) s = s.slice(0, zone);
  // An IPv4 tail (::ffff:1.2.3.4) becomes two groups.
  const tail = s.match(/(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/);
  if (tail) {
    const p = v4Parts(tail[1]!);
    if (!p) return null;
    s = s.slice(0, -tail[1]!.length) + ((p[0]! << 8) | p[1]!).toString(16) + ':' + ((p[2]! << 8) | p[3]!).toString(16);
  }
  const halves = s.split('::');
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(':') : [];
  const rest = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  const missing = 8 - head.length - rest.length;
  if (halves.length === 1 && head.length !== 8) return null;
  if (missing < 0) return null;
  const groups = [...head, ...Array(halves.length === 2 ? missing : 0).fill('0'), ...rest];
  if (groups.length !== 8 || groups.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) return null;
  return groups.map((g) => parseInt(g, 16));
}

/** True for anything that isn't a public unicast address (or isn't an IP). */
export function isPrivateAddress(ip: string): boolean {
  const v4 = v4Parts(ip);
  if (v4) return isPrivateV4(v4);
  const g = expandV6(ip);
  if (!g) return true;
  const [g0, g1, , , , g5, g6, g7] = g as [number, number, number, number, number, number, number, number];
  if (g.every((x) => x === 0)) return true; // ::
  if (g.slice(0, 7).every((x) => x === 0) && g7 === 1) return true; // ::1
  // IPv4-mapped, IPv4-compatible and NAT64: judge the embedded IPv4 address.
  const embedded = [g6 >> 8, g6 & 0xff, g7 >> 8, g7 & 0xff];
  if (g.slice(0, 5).every((x) => x === 0) && (g5 === 0xffff || g5 === 0)) return isPrivateV4(embedded);
  if (g0 === 0x64 && g1 === 0xff9b) return isPrivateV4(embedded);
  if ((g0 & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
  if ((g0 & 0xffc0) === 0xfe80) return true; // fe80::/10 link local
  if ((g0 & 0xff00) === 0xff00) return true; // multicast
  if (g0 === 0x2001 && g1 === 0x0db8) return true; // documentation
  if (g0 === 0x0100 && g.slice(1, 4).every((x) => x === 0)) return true; // discard
  return (g0 & 0xe000) !== 0x2000; // only 2000::/3 is global unicast
}

export const isIpLiteral = (host: string) =>
  !!v4Parts(host) || (host.includes(':') && !!expandV6(host));

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  '#39': "'",
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (m, e: string) => {
    const k = e.toLowerCase();
    if (k.startsWith('#x')) return safeChar(parseInt(k.slice(2), 16)) ?? m;
    if (k.startsWith('#')) return safeChar(parseInt(k.slice(1), 10)) ?? m;
    return ENTITIES[k] ?? m;
  });
}

function safeChar(code: number): string | null {
  if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return null;
  if (code >= 0xd800 && code <= 0xdfff) return null;
  return String.fromCodePoint(code);
}

/** Plain text only: tags stripped, whitespace collapsed, length capped. */
export function clean(s: string | null | undefined, max: number): string | null {
  if (!s) return null;
  const t = decodeEntities(s)
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!t) return null;
  return t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t;
}

function attr(tag: string, name: string): string | null {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return m ? (m[2] ?? m[3] ?? m[4] ?? null) : null;
}

/** Reads Open Graph / Twitter / standard meta tags from the start of a page. */
export function parseMeta(html: string, base: URL): PageMeta {
  const head = html.slice(0, 512 * 1024);
  const meta = new Map<string, string>();
  for (const tag of head.match(/<meta\b[^>]*>/gi) ?? []) {
    const key = (attr(tag, 'property') ?? attr(tag, 'name') ?? '').toLowerCase();
    const content = attr(tag, 'content');
    if (key && content && !meta.has(key)) meta.set(key, content);
  }
  const titleTag = head.match(/<title[^>]*>([\s\S]{0,1000}?)<\/title>/i)?.[1];
  let image = meta.get('og:image:secure_url') ?? meta.get('og:image') ?? meta.get('twitter:image') ?? null;
  if (image) {
    try {
      const u = new URL(decodeEntities(image), base);
      image = u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null;
    } catch {
      image = null;
    }
  }
  return {
    title: clean(meta.get('og:title') ?? meta.get('twitter:title') ?? titleTag, 300),
    description: clean(
      meta.get('og:description') ?? meta.get('twitter:description') ?? meta.get('description'),
      1000,
    ),
    image,
    siteName: clean(meta.get('og:site_name'), 200),
  };
}

const IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/** The file extension for an image type we keep, or null for anything else (SVG included). */
export function imageExtension(contentType: string | null): string | null {
  const t = (contentType ?? '').split(';')[0]!.trim().toLowerCase();
  return IMAGE_TYPES[t] ?? null;
}
