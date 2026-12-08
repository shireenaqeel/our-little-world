import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ListRow } from '@/components/ui/ListRow';
import { Text } from '@/components/ui/Text';
import { useSetPersonalTheme, useSetWorkspaceMode } from '@/features/theme/api';
import { useMyWorkspace } from '@/features/workspace/api';
import { friendlyError } from '@/lib/errors';
import { useThemeStore } from '@/stores/theme-store';
import { bundledThemes, getTheme } from '@/theme/registry';
import { useTheme } from '@/theme/ThemeProvider';
import type { ThemeMode } from '@/theme/types';

const modes: { value: ThemeMode; label: string }[] = [
  { value: 'system', label: 'Match phone' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export default function AppearanceScreen() {
  const theme = useTheme();
  const { colors, spacing, radii, a11y } = theme;
  const toast = useToast((s) => s.show);
  const { data: workspace } = useMyWorkspace();
  const mode = useThemeStore((s) => s.workspaceMode);
  const activeId = useThemeStore((s) => s.workspaceThemeId);
  const personalId = useThemeStore((s) => s.personalThemeId);
  const setPersonal = useSetPersonalTheme();
  const setMode = useSetWorkspaceMode(workspace?.coupleId);

  const onMode = async (value: ThemeMode) => {
    try {
      await setMode.mutateAsync(value);
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  return (
    <Screen edges={['bottom']}>
      <Text tone="muted">
        The mode and shared theme apply to both of you. You can also keep a theme just for yourself.
      </Text>

      <Card style={{ gap: spacing.md }}>
        <Text variant="heading">Mode</Text>
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: spacing.sm }}>
          {modes.map((m) => {
            const selected = mode === m.value;
            return (
              <Pressable
                key={m.value}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={m.label}
                onPress={() => onMode(m.value)}
                style={{
                  flex: 1,
                  minHeight: a11y.minTouchSize,
                  borderRadius: radii.pill,
                  borderWidth: selected ? 2 : 1,
                  borderColor: selected ? colors.primary : colors.border,
                  backgroundColor: selected ? colors.surfaceAlt : colors.surface,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text variant="small" strong={selected}>
                  {m.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card style={{ gap: spacing.sm }}>
        <Text variant="heading">Theme</Text>
        <Text>
          Shared: <Text strong>{getTheme(activeId).name}</Text>
        </Text>
        {personalId ? (
          <View style={{ gap: spacing.xs }}>
            <Text>
              Just for you: <Text strong>{getTheme(personalId).name}</Text>
            </Text>
            <Button
              variant="ghost"
              label="Go back to the shared theme"
              loading={setPersonal.isPending}
              onPress={async () => {
                try {
                  await setPersonal.mutateAsync(null);
                } catch (e) {
                  toast(friendlyError(e), 'error');
                }
              }}
            />
          </View>
        ) : null}
        <ListRow
          icon="color-palette-outline"
          label="Theme store"
          detail={`${bundledThemes.length} themes, each in light and dark`}
          onPress={() => router.push('/settings/themes')}
        />
      </Card>
    </Screen>
  );
}
