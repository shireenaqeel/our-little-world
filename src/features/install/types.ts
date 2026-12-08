export type InstallState = {
  /** Already running as an installed app (or not a browser at all). */
  installed: boolean;
  /** The browser offered an install prompt we can open (Chrome on Android). */
  canPrompt: boolean;
  /** iPhone/iPad Safari, where installing is done by hand from the Share menu. */
  needsManualSteps: boolean;
  promptInstall: () => Promise<void>;
};
