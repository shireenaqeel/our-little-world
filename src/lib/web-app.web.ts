// Web-only setup for the installable app: service worker + persistent storage.
export function setUpWebApp() {
  if (process.env.NODE_ENV !== 'production') return;

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => undefined);
  }
  // Ask the browser not to evict local data (granted for Home Screen apps).
  navigator.storage?.persist?.().catch(() => undefined);
}
