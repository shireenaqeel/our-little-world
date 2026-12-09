import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { EmptyState } from '@/components/feedback/EmptyState';
import { Screen } from '@/components/layout/Screen';
import { ThemeSwatch } from '@/components/theme/ThemeSample';
import { Chip, ChipRow } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { useThemeFavourites, useToggleThemeFavourite } from '@/features/theme/api';
import { useThemeStore } from '@/stores/theme-store';
import { bundledThemes } from '@/theme/registry';
import { useTheme } from '@/theme/ThemeProvider';

export default function ThemeStoreScreen() {
  const { colors, spacing, radii, layout } = useTheme();
  const { width } = useWindowDimensions();
  const shared = useThemeStore((s) => s.workspaceThemeId);
  const mine = useThemeStore((s) => s.personalThemeId);
  const favourites = useThemeFavourites();
  const toggle = useToggleThemeFavourite();
  const [onlyFavourites, setOnlyFavourites] = useState(false);

  const contentWidth = Math.min(width, layout.maxContentWidth) - spacing.xl * 2;
  const columns = contentWidth > 560 ? 3 : 2;
  const cardWidth = (contentWidth - spacing.md * (columns - 1)) / columns;
  const shown = bundledThemes.filter((t) => !onlyFavourites || favourites.data?.has(t.id));

  return (
    <Screen edges={['bottom']}>
      <Text tone="muted">
        Tap a theme to try it on. Use it for both of you, or just for yourself.
      </Text>
      <ChipRow label="Show">
        <Chip
          label="All themes"
          selected={!onlyFavourites}
          onPress={() => setOnlyFavourites(false)}
        />
        <Chip
          icon="heart-outline"
          label="Favourites"
          selected={onlyFavourites}
          onPress={() => setOnlyFavourites(true)}
        />
      </ChipRow>

      {shown.length === 0 ? (
        <EmptyState
          icon="heart-outline"
          title="No favourites yet"
          message="Tap the heart on a theme to keep it here."
        />
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
          {shown.map((t) => {
            const fav = !!favourites.data?.has(t.id);
            const badge =
              mine === t.id
                ? 'Yours'
                : !mine && shared === t.id
                  ? 'In use'
                  : shared === t.id
                    ? 'Shared'
                    : null;
            return (
              <View key={t.id} style={{ width: cardWidth, gap: spacing.xs }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${t.name}. ${t.description}${badge ? `. ${badge}` : ''}. Preview`}
                  onPress={() => router.push(`/settings/theme/${t.id}`)}
                  style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1, borderRadius: radii.md })}
                >
                  <ThemeSwatch theme={t} />
                </Pressable>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View style={{ flex: 1 }}>
                    <Text variant="small" strong numberOfLines={1}>
                      {t.name}
                    </Text>
                    {badge ? (
                      <Text variant="caption" tone="primary" strong>
                        {badge}
                      </Text>
                    ) : null}
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: fav }}
                    accessibilityLabel={
                      fav ? `Remove ${t.name} from favourites` : `Add ${t.name} to favourites`
                    }
                    hitSlop={8}
                    onPress={() => toggle.mutate({ slug: t.id, favourite: !fav })}
                    style={{
                      width: 44,
                      height: 44,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Ionicons
                      name={fav ? 'heart' : 'heart-outline'}
                      size={22}
                      color={colors.primary}
                    />
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </Screen>
  );
}
