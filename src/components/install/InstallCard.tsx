import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { useInstallPrompt } from '@/features/install/useInstallPrompt';
import { useTheme } from '@/theme/ThemeProvider';

const DISMISS_KEY = 'olw-install-dismissed';

function wasDismissed() {
  try {
    return globalThis.localStorage?.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

/** Invites the user to add the web app to their Home Screen. Hidden once installed. */
export function InstallCard() {
  const { colors } = useTheme();
  const { installed, canPrompt, needsManualSteps, promptInstall } = useInstallPrompt();
  const [dismissed, setDismissed] = useState(wasDismissed);

  if (installed || dismissed || (!canPrompt && !needsManualSteps)) return null;

  const dismiss = () => {
    try {
      globalThis.localStorage?.setItem(DISMISS_KEY, '1');
    } catch {
      // Private browsing can block storage; hiding for this visit is enough.
    }
    setDismissed(true);
  };

  return (
    <Card tone="alt" style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <Ionicons name="phone-portrait-outline" size={24} color={colors.primary} />
        <Text variant="heading" style={{ flex: 1 }}>
          Keep it on your Home Screen
        </Text>
      </View>
      {canPrompt ? (
        <>
          <Text tone="muted">Install the app so it opens full-screen from its own icon.</Text>
          <Button label="Install app" onPress={() => void promptInstall()} />
        </>
      ) : (
        <Text tone="muted">
          In Safari, tap the Share button, then choose “Add to Home Screen”. Open the app from the
          new icon afterwards.
        </Text>
      )}
      <Button label="Not now" variant="ghost" onPress={dismiss} />
    </Card>
  );
}
