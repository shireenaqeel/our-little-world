import type { InstallState } from './types';

// Native builds are already apps; there's nothing to install.
export function useInstallPrompt(): InstallState {
  return {
    installed: true,
    canPrompt: false,
    needsManualSteps: false,
    promptInstall: async () => {},
  };
}
