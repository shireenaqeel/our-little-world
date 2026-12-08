import { Pressable, View } from 'react-native';

import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { useSetWorkspaceMode } from '@/features/theme/api';
import { useMyWorkspace } from '@/features/workspace/api';
import { friendlyError } from '@/lib/errors';
import { useThemeStore } from '@/stores/theme-store';
import { bundledThemes } from '@/theme/registry';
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
      <Text tone="muted">Appearance is shared: changes apply to both of you.</Text>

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

      <Card style={{ gap: spacing.md }}>
        <Text variant="heading">Themes</Text>
        {bundledThemes.map((t) => (
          <View key={t.id} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <View style={{ flexDirection: 'row' }}>
              {[
                t.palettes[theme.scheme].background,
                t.palettes[theme.scheme].primary,
                t.palettes[theme.scheme].accentLavender,
              ].map((c) => (
                <View
                  key={c}
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 11,
                    backgroundColor: c,
                    borderWidth: 1,
                    borderColor: colors.border,
                    marginRight: -6,
                  }}
                />
              ))}
            </View>
            <View style={{ flex: 1, marginLeft: spacing.sm }}>
              <Text strong>{t.name}</Text>
              <Text variant="small" tone="muted">
                {t.description}
              </Text>
            </View>
            {t.id === activeId ? (
              <Text variant="small" tone="primary" strong>
                In use
              </Text>
            ) : null}
          </View>
        ))}
        <Text variant="small" tone="muted">
          More themes arrive with the Theme Store.
        </Text>
      </Card>
    </Screen>
  );
}
