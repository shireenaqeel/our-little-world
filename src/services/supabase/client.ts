import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { env } from '@/lib/env';
import type { Database } from '@/types/database';

import { sessionStorage } from './session-storage';

export const supabase = createClient<Database>(env.supabaseUrl, env.supabasePublishableKey, {
  auth: {
    storage: sessionStorage,
    storageKey: 'olw-auth',
    persistSession: true,
    autoRefreshToken: true,
    // Email confirmation and recovery use 6-digit codes, not links.
    detectSessionInUrl: false,
  },
});

// Only refresh tokens while the app is in the foreground on native.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
