import type { SessionStorage } from './session-storage.types';

// Browsers have no keystore equivalent, so the session sits in origin-scoped
// storage, protected by the same-origin policy and the strict CSP
// (docs/SECURITY.md §5, T23).
export const sessionStorage: SessionStorage = {
  async getItem(name) {
    return typeof window === 'undefined' ? null : window.localStorage.getItem(name);
  },
  async setItem(name, value) {
    window.localStorage.setItem(name, value);
  },
  async removeItem(name) {
    window.localStorage.removeItem(name);
  },
};
