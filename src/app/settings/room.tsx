import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { Chip } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { RoomDrawing } from '@/components/world/RoomDrawing';
import type { SkyPhase } from '@/features/distance/time';
import { VIEW } from '@/features/world/geometry';
import { ROOM_THEMES, roomLighting, roomTheme } from '@/features/world/room-themes';
import { useMyWorkspace, useUpdateCouple } from '@/features/workspace/api';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

const PREVIEW_W = 300;
const PHASES: { id: SkyPhase; label: string }[] = [
  { id: 'day', label: 'Day' },
  { id: 'dusk', label: 'Evening' },
  { id: 'night', label: 'Night' },
];

export default function RoomThemeScreen() {
  const { colors, spacing, radii } = useTheme();
  const workspace = useMyWorkspace().data;
  const update = useUpdateCouple();
  const toast = useToast((s) => s.show);
  const [phase, setPhase] = useState<SkyPhase>('day');
  const current = roomTheme(workspace?.roomTheme).id;
  const lighting = roomLighting(phase);

  const pick = (id: string) =>
    update.mutate(
      { room_theme: id },
      {
        onSuccess: () => toast(`Your room is now ${roomTheme(id).name} 🏡`, 'success'),
        onError: (e) => toast(friendlyError(e), 'error'),
      },
    );

  return (
    <Screen edges={['bottom']}>
      <Text tone="muted">
        You share one room, so a new theme changes it for both of you. The lights follow the time
        where each of you is.
      </Text>
      <View style={{ flexDirection: 'row', gap: spacing.xs }}>
        {PHASES.map((p) => (
          <Chip
            key={p.id}
            label={p.label}
            selected={phase === p.id}
            onPress={() => setPhase(p.id)}
          />
        ))}
      </View>
      {ROOM_THEMES.map((t) => {
        const selected = t.id === current;
        return (
          <Pressable
            key={t.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={`${t.name}: ${t.description}`}
            disabled={update.isPending}
            onPress={() => pick(t.id)}
            style={({ pressed }) => ({
              borderRadius: radii.xl,
              overflow: 'hidden',
              borderWidth: 3,
              borderColor: selected ? colors.primary : 'transparent',
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <View style={{ backgroundColor: t.stage[1], alignItems: 'center' }}>
              <RoomDrawing
                width={PREVIEW_W}
                height={(PREVIEW_W * VIEW.h) / VIEW.w}
                theme={t}
                lighting={lighting}
                calendarNumber={new Date().getDate()}
                leaves={5}
                showTags={false}
              />
            </View>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                padding: spacing.md,
                backgroundColor: colors.surface,
                gap: spacing.sm,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text strong>{t.name}</Text>
                <Text variant="small" tone="muted">
                  {t.description}
                </Text>
              </View>
              {selected ? (
                <Ionicons name="checkmark-circle" size={26} color={colors.primary} />
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </Screen>
  );
}
