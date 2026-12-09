import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { MediaImage } from '@/components/media/MediaImage';
import { Text } from '@/components/ui/Text';
import type { Memory } from '@/features/memories/api';
import { formatDate } from '@/lib/dates';
import { useTheme } from '@/theme/ThemeProvider';

export function memoryLabel(m: Memory) {
  const name = m.title || m.caption.slice(0, 60) || 'Untitled memory';
  return `${name}, ${formatDate(m.happened_on)}${m.favourite ? ', favourite' : ''}${
    m.visibility === 'private' ? ', only you can see this' : ''
  }`;
}

/** Square tile for the grid. */
export function MemoryTile({ memory, size }: { memory: Memory; size: number }) {
  const { colors, radii, spacing } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={memoryLabel(memory)}
      onPress={() => router.push(`/memory/${memory.id}`)}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: radii.md,
        overflow: 'hidden',
        backgroundColor: colors.surfaceAlt,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      {memory.coverUrl || memory.coverIsVideo ? (
        <MediaImage
          url={memory.coverUrl}
          video={memory.coverIsVideo}
          style={{ width: '100%', height: '100%' }}
        />
      ) : (
        <View style={{ flex: 1, padding: spacing.sm, justifyContent: 'space-between' }}>
          <Ionicons
            name={memory.kind === 'keepsake' ? 'ticket-outline' : 'document-text-outline'}
            size={18}
            color={colors.primary}
          />
          <Text variant="caption" numberOfLines={4}>
            {memory.title || memory.caption || 'Untitled'}
          </Text>
        </View>
      )}
      {memory.favourite || memory.visibility === 'private' ? (
        <View
          pointerEvents="none"
          style={{ position: 'absolute', top: 6, right: 6, flexDirection: 'row', gap: 4 }}
        >
          {memory.visibility === 'private' ? <Badge icon="lock-closed" /> : null}
          {memory.favourite ? <Badge icon="heart" /> : null}
        </View>
      ) : null}
    </Pressable>
  );
}

function Badge({ icon }: { icon: React.ComponentProps<typeof Ionicons>['name'] }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        width: 22,
        height: 22,
        borderRadius: 11,
        backgroundColor: colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons name={icon} size={13} color={colors.primary} />
    </View>
  );
}

/** Wide card for timelines and the daily picks. */
export function MemoryCard({ memory, note }: { memory: Memory; note?: string }) {
  const { colors, radii, spacing } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${note ? `${note}: ` : ''}${memoryLabel(memory)}`}
      onPress={() => router.push(`/memory/${memory.id}`)}
      style={({ pressed }) => ({
        flexDirection: 'row',
        gap: spacing.md,
        alignItems: 'center',
        padding: spacing.sm,
        borderRadius: radii.lg,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View style={{ width: 72, height: 72, borderRadius: radii.md, overflow: 'hidden' }}>
        {memory.coverUrl || memory.coverIsVideo ? (
          <MediaImage
            url={memory.coverUrl}
            video={memory.coverIsVideo}
            style={{ width: '100%', height: '100%' }}
          />
        ) : (
          <View
            style={{
              flex: 1,
              backgroundColor: colors.surfaceAlt,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="document-text-outline" size={24} color={colors.primary} />
          </View>
        )}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        {note ? (
          <Text variant="caption" tone="primary" strong>
            {note}
          </Text>
        ) : null}
        <Text strong numberOfLines={1}>
          {memory.title || 'Untitled memory'}
        </Text>
        {memory.caption ? (
          <Text variant="small" tone="muted" numberOfLines={2}>
            {memory.caption}
          </Text>
        ) : null}
        <Text variant="caption" tone="muted">
          {formatDate(memory.happened_on)}
          {memory.location_name ? ` · ${memory.location_name}` : ''}
        </Text>
      </View>
    </Pressable>
  );
}
