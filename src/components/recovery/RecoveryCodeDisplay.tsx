import * as Clipboard from 'expo-clipboard';
import { View } from 'react-native';

import { useToast } from '@/components/feedback/Toast';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';

type Props = { code: string; doneLabel: string; onDone: () => void; loading?: boolean };

export function RecoveryCodeDisplay({ code, doneLabel, onDone, loading }: Props) {
  const { colors, radii, spacing } = useTheme();
  const toast = useToast((s) => s.show);

  return (
    <Card taped style={{ gap: spacing.md, paddingTop: 28 }}>
      <Text variant="heading">Your recovery code</Text>
      <View
        style={{
          paddingVertical: spacing.md,
          borderRadius: radii.md,
          borderWidth: 1,
          borderStyle: 'dashed',
          borderColor: colors.border,
          backgroundColor: colors.background,
        }}
      >
        <Text
          variant="title"
          center
          selectable
          accessibilityLabel={`Recovery code ${code.replace(/-/g, '').split('').join(' ')}`}
          style={{ letterSpacing: 2 }}
        >
          {code}
        </Text>
      </View>
      <Text tone="muted">
        Save it now: take a screenshot, or keep it in your password manager or notes. It’s only
        shown this once. If you ever forget your password and can’t get into your email, this code
        lets you choose a new password. Each code works once, and you get a new one when you use it.
      </Text>
      <Button
        label="Copy code"
        variant="secondary"
        onPress={async () => {
          await Clipboard.setStringAsync(code);
          toast('Code copied.', 'success');
        }}
      />
      <Button label={doneLabel} onPress={onDone} loading={loading} />
    </Card>
  );
}
