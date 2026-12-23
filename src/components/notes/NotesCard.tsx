import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Card, type CardProps } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { useUserId } from '@/features/auth/auth-store';
import { useNotes, useUnreadNotes } from '@/features/notes/api';
import { useMyWorkspace } from '@/features/workspace/api';
import { useTheme } from '@/theme/ThemeProvider';

import { NoteComposer } from './NoteComposer';
import { StickyNote } from './StickyNote';

/** Home's notes card: the latest note from your partner, and a box to send one back. */
export function NotesCard({ tone }: { tone?: CardProps['tone'] } = {}) {
  const { spacing, colors } = useTheme();
  const me = useUserId();
  const partner = useMyWorkspace().data?.members.find((m) => m.userId !== me);
  const notes = useNotes();
  const unread = useUnreadNotes();
  if (!partner) return null;
  const latest = (notes.data ?? []).find((n) => n.recipient_id === me);

  return (
    <Card tone={tone} style={{ gap: spacing.md }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          unread.length
            ? `Little notes, ${unread.length} new from ${partner.displayName}. Open all notes`
            : 'Little notes. Open all notes'
        }
        onPress={() => router.push('/notes')}
        style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}
      >
        <Text variant="heading" style={{ flex: 1 }}>
          Little notes
        </Text>
        {unread.length ? (
          <View
            style={{
              backgroundColor: colors.primary,
              borderRadius: 999,
              paddingHorizontal: 10,
              paddingVertical: 2,
            }}
          >
            <Text variant="small" strong style={{ color: colors.onPrimary }}>
              {unread.length} new
            </Text>
          </View>
        ) : null}
        <Text variant="small" tone="muted">
          See all ›
        </Text>
      </Pressable>
      {latest ? (
        <Pressable onPress={() => router.push('/notes')} accessibilityRole="button">
          <StickyNote note={latest} from={partner.displayName} tilt={-1.5} />
        </Pressable>
      ) : (
        <Text tone="muted">
          Drop {partner.displayName} a little note whenever they’re on your mind.
        </Text>
      )}
      <NoteComposer partner={partner.displayName} />
    </Card>
  );
}
