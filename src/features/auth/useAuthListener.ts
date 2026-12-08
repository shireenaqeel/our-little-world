import { useEffect } from 'react';

import { queryClient } from '@/lib/query-client';
import { supabase } from '@/services/supabase/client';
import { useThemeStore } from '@/stores/theme-store';

import { useAuth } from './auth-store';

/** Keeps the auth store in sync with Supabase and clears caches on sign-out. */
export function useAuthListener() {
  const setSession = useAuth((s) => s.setSession);

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }) => setSession(data.session))
      .catch(() => setSession(null));

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        queryClient.clear();
        useThemeStore.getState().reset();
      }
      setSession(session);
    });

    return () => data.subscription.unsubscribe();
  }, [setSession]);
}
