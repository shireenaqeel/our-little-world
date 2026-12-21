import { z } from 'zod';

// Only EXPO_PUBLIC_* values are available in the app bundle, and only values
// that are safe to ship belong there (see docs/SECURITY.md §4).
const schema = z.object({
  supabaseUrl: z.url(),
  supabasePublishableKey: z.string().min(20),
  /** The web app's address. Phone builds download avatar outfits from it; optional. */
  siteUrl: z.url().optional(),
});

const parsed = schema.safeParse({
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
  supabasePublishableKey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  siteUrl: process.env.EXPO_PUBLIC_SITE_URL || undefined,
});

if (!parsed.success) {
  throw new Error(
    'Missing or invalid app configuration. Copy .env.example to .env and fill in the Supabase URL and publishable key.',
  );
}

export const env = parsed.data;
