import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { refreshWidget, widgetSupported } from './native';

/** Query families whose changes show up on the widget. */
const WATCHED = new Set(['workspace', 'notes', 'grow']);

/**
 * Keeps the home-screen widget in step with the app: after anything it shows
 * changes (a little later, so a burst of updates redraws once) and whenever
 * the app goes to the background.
 */
export function useWidgetSync() {
  const qc = useQueryClient();
  useEffect(() => {
    if (!widgetSupported) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const soon = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void refreshWidget(), 1500);
    };
    const unsubscribe = qc.getQueryCache().subscribe((e) => {
      if (e.type !== 'updated' || e.action.type !== 'success') return;
      const root = e.query.queryKey[0];
      if (typeof root === 'string' && WATCHED.has(root)) soon();
    });
    const app = AppState.addEventListener('change', (s) => {
      if (s === 'background') void refreshWidget();
    });
    soon();
    return () => {
      if (timer) clearTimeout(timer);
      unsubscribe();
      app.remove();
    };
  }, [qc]);
}
