export type PlaceKind = 'call' | 'watch' | 'listen';

export const PLACES: {
  kind: PlaceKind;
  title: string;
  /** An Ionicons line icon. */
  icon: 'videocam-outline' | 'tv-outline' | 'headset-outline';
  action: string;
  ping: string;
  hint: string;
  examples: string;
}[] = [
  {
    kind: 'call',
    title: 'Our call',
    icon: 'videocam-outline',
    action: 'Hop on a call',
    ping: '📹 I’m on our call, hop on!',
    hint: 'A Google Meet, Zoom, FaceTime or Teams link you both reuse.',
    examples: 'https://meet.google.com/abc-defg-hij',
  },
  {
    kind: 'watch',
    title: 'Watch together',
    icon: 'tv-outline',
    action: 'Watch together',
    ping: '🍿 Movie time! I’m in our watch room',
    hint: 'A Teleparty, Discord, Rave or other watch-party room.',
    examples: 'https://www.teleparty.com/join/…',
  },
  {
    kind: 'listen',
    title: 'Listen together',
    icon: 'headset-outline',
    action: 'Listen together',
    ping: '🎧 Come listen with me',
    hint: 'A Spotify Jam or shared playlist link, or an Apple Music playlist.',
    examples: 'https://open.spotify.com/playlist/…',
  },
];

export const placeInfo = (kind: PlaceKind) => PLACES.find((p) => p.kind === kind)!;

const SERVICES: [RegExp, string][] = [
  [/(^|\.)meet\.google\.com$/, 'Google Meet'],
  [/(^|\.)zoom\.us$/, 'Zoom'],
  [/(^|\.)facetime\.apple\.com$/, 'FaceTime'],
  [/(^|\.)teams\.(microsoft|live)\.com$/, 'Teams'],
  [/(^|\.)whereby\.com$/, 'Whereby'],
  [/(^|\.)discord\.(gg|com)$/, 'Discord'],
  [/(^|\.)(teleparty|netflixparty)\.com$/, 'Teleparty'],
  [/(^|\.)rave\.io$/, 'Rave'],
  [/(^|\.)(spotify\.com|spotify\.link)$/, 'Spotify'],
  [/(^|\.)music\.apple\.com$/, 'Apple Music'],
  [/(^|\.)youtube\.com$|(^|\.)youtu\.be$/, 'YouTube'],
];

/**
 * Tidies a pasted link: trims it, adds https:// when missing, and refuses
 * anything that isn't a plain https web link. Returns null if it can't be used.
 */
export function cleanLink(raw: string): string | null {
  let s = raw.trim();
  if (!s) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = `https://${s}`;
  let url: URL;
  try {
    url = new URL(s);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || !url.hostname.includes('.') || url.username || url.password) {
    return null;
  }
  const out = url.toString();
  return out.length <= 2048 ? out : null;
}

/** "Google Meet", "Spotify"… from a link, or its host name. */
export function serviceName(link: string): string {
  try {
    const host = new URL(link).hostname.replace(/^www\./, '');
    return SERVICES.find(([re]) => re.test(host))?.[1] ?? host;
  } catch {
    return '';
  }
}
