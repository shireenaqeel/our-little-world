// Writes dist/_headers (Cloudflare Pages) with the security headers and a
// Content-Security-Policy scoped to this environment's Supabase project.
// Run after `expo export -p web`. Reads EXPO_PUBLIC_SUPABASE_URL from the env.
const fs = require('node:fs');
const path = require('node:path');

const raw = process.env.EXPO_PUBLIC_SUPABASE_URL;
if (!raw) {
  console.error('EXPO_PUBLIC_SUPABASE_URL is not set');
  process.exit(1);
}
const api = new URL(raw);
const secure = api.protocol === 'https:';
const ws = `${secure ? 'wss' : 'ws'}://${api.host}`;

const csp = [
  "default-src 'self'",
  "script-src 'self'",
  // react-native-web injects its generated styles at runtime.
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${api.origin}`,
  `media-src 'self' blob: ${api.origin}`,
  "font-src 'self' data:",
  // blob: is needed to read picked photos before upload on web.
  `connect-src 'self' blob: ${api.origin} ${ws}`,
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
  ...(secure ? ['upgrade-insecure-requests'] : []),
].join('; ');

const headers = `/*
  Content-Security-Policy: ${csp}
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Resource-Policy: same-origin
  X-Robots-Tag: noindex, nofollow

/
  Cache-Control: no-cache

/index.html
  Cache-Control: no-cache

/sw.js
  Cache-Control: no-cache

/manifest.webmanifest
  Content-Type: application/manifest+json
  Cache-Control: no-cache

/_expo/static/*
  Cache-Control: public, max-age=31536000, immutable

/avatar-packs/*
  Cache-Control: public, max-age=31536000, immutable
`;

const out = path.join(__dirname, '..', '..', 'dist', '_headers');
fs.writeFileSync(out, headers);
console.log(`wrote ${path.relative(process.cwd(), out)} for ${api.origin}`);
