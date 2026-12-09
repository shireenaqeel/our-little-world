import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { EmptyState } from '@/components/feedback/EmptyState';
import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip, ChipRow } from '@/components/ui/Chip';
import { IconButton } from '@/components/ui/IconButton';
import { ListRow } from '@/components/ui/ListRow';
import { Text } from '@/components/ui/Text';
import {
  useApplyWorkspaceTheme,
  useSetPersonalTheme,
  useThemeFavourites,
  useToggleThemeFavourite,
} from '@/features/theme/api';
import { useUserId } from '@/features/auth/auth-store';
import { useMyWorkspace } from '@/features/workspace/api';
import { friendlyError } from '@/lib/errors';
import { useThemeStore } from '@/stores/theme-store';
import { bundledThemes } from '@/theme/registry';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Full-screen preview: the whole app switches to the theme while this screen
 * is open, so the header and controls show it too. Leaving restores yours.
 */
export default function ThemePreviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const definition = bundledThemes.find((t) => t.id === id);
  const { colors, spacing } = useTheme();
  const setPreview = useThemeStore((s) => s.setPreview);
  const shared = useThemeStore((s) => s.workspaceThemeId);
  const mine = useThemeStore((s) => s.personalThemeId);
  const workspace = useMyWorkspace().data;
  const apply = useApplyWorkspaceTheme(workspace?.coupleId);
  const setPersonal = useSetPersonalTheme();
  const favourites = useThemeFavourites();
  const toggle = useToggleThemeFavourite();
  const toast = useToast((s) => s.show);
  const userId = useUserId();
  const partner = workspace?.members.find((m) => m.userId !== userId);

  useEffect(() => {
    if (!definition) return;
    setPreview(definition.id);
    return () => setPreview(null);
  }, [definition, setPreview]);

  if (!definition) {
    return (
      <Screen>
        <EmptyState icon="color-palette-outline" title="That theme isn’t available" />
      </Screen>
    );
  }

  const fav = !!favourites.data?.has(definition.id);
  const sharedNow = shared === definition.id;
  const mineNow = mine === definition.id;

  const run = async (fn: () => Promise<unknown>, message: string) => {
    try {
      await fn();
      toast(message, 'success');
      router.back();
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen
        options={{
          title: definition.name,
          headerRight: () => (
            <IconButton
              icon={fav ? 'heart' : 'heart-outline'}
              tone="primary"
              label={fav ? 'Remove from favourites' : 'Add to favourites'}
              onPress={() => toggle.mutate({ slug: definition.id, favourite: !fav })}
            />
          ),
        }}
      />
      <Text tone="muted">{definition.description}</Text>

      {/* A sample of Home, drawn with the real components in this theme. */}
      <Text variant="hand" style={{ color: colors.primary }}>
        Good evening, you two
      </Text>
      <Card taped style={{ gap: spacing.xs }}>
        <Text variant="heading">Next time we meet</Text>
        <Text tone="muted">12 days to go · Friday</Text>
      </Card>
      <Card style={{ paddingVertical: 4 }}>
        <ListRow
          icon="mail-unread-outline"
          label="A letter is waiting for you"
          onPress={() => undefined}
        />
        <ListRow icon="calendar-outline" label="Pasta night · 7:00 PM" onPress={() => undefined} />
      </Card>
      <ChipRow label="Sample chips">
        <Chip label="Date night" selected onPress={() => undefined} />
        <Chip label="Want to try" onPress={() => undefined} />
      </ChipRow>
      <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
        <Ionicons name="heart" size={20} color={colors.primary} />
        <Text variant="small">Light and dark versions follow your appearance setting.</Text>
      </View>

      <View style={{ gap: spacing.sm, marginTop: spacing.lg }}>
        <Button
          label={sharedNow ? 'Shared theme already' : 'Use for both of us'}
          disabled={sharedNow || !workspace}
          loading={apply.isPending}
          onPress={() =>
            run(
              () => apply.mutateAsync(definition.id),
              partner ? `${partner.displayName} will see it too.` : 'Theme changed.',
            )
          }
        />
        <Button
          variant="secondary"
          label={mineNow ? 'Already your own theme' : 'Use just for me'}
          disabled={mineNow}
          loading={setPersonal.isPending}
          onPress={() =>
            run(() => setPersonal.mutateAsync(definition.id), 'Only you will see this one.')
          }
        />
        {mine ? (
          <Button
            variant="ghost"
            label="Go back to the shared theme"
            onPress={() => run(() => setPersonal.mutateAsync(null), 'Back to the shared theme.')}
          />
        ) : null}
      </View>
    </Screen>
  );
}
