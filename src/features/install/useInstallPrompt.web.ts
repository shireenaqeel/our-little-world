import { useSyncExternalStore } from 'react';

import type { InstallState } from './types';

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

// Chrome fires `beforeinstallprompt` once, possibly before React mounts, so
// it's captured at module load and shared with every hook instance.
let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    notify();
  });
}

function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isAppleMobile() {
  const ua = navigator.userAgent;
  // iPadOS reports itself as a Mac, so check for touch support too.
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getPrompt = () => deferred;

export function useInstallPrompt(): InstallState {
  const prompt = useSyncExternalStore(subscribe, getPrompt, () => null);
  const installed = isStandalone();
  return {
    installed,
    canPrompt: !installed && prompt !== null,
    needsManualSteps: !installed && isAppleMobile(),
    promptInstall: async () => {
      if (!prompt) return;
      await prompt.prompt();
      await prompt.userChoice;
      deferred = null;
      notify();
    },
  };
}
