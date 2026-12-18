import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { useToast } from '@/components/feedback/Toast';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Screen } from '@/components/layout/Screen';
import { useStackScreenOptions } from '@/components/layout/stack-options';
import { NoteComposer } from '@/components/notes/NoteComposer';
import { StickyNote, noteTime } from '@/components/notes/StickyNote';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { useUserId } from '@/features/auth/auth-store';
import {
  REACTIONS,
  useDeleteNote,
  useReactToNote,
  useMarkNotesRead,
  useNotes,
  useUnreadNotes,
  type LittleNote,
} from '@/features/notes/api';
import { useMyWorkspace } from '@/features/workspace/api';
import { confirm } from '@/lib/confirm';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

export default function NotesScreen() {
  const options = useStackScreenOptions();
  const { spacing } = useTheme();
  const me = useUserId();
  const members = useMyWorkspace().data?.members ?? [];
  const partner = members.find((m) => m.userId !== me);
  const notes = useNotes();
  const unread = useUnreadNotes();
  const markRead = useMarkNotesRead();
  const remove = useDeleteNote();
  const react = useReactToNote();
  const toast = useToast((s) => s.show);

  // Opening the screen counts as reading them.
  const unreadCount = unread.length;
  const { mutate: markAll, isPending: marking } = markRead;
  useEffect(() => {
    if (unreadCount && !marking) markAll();
  }, [unreadCount, marking, markAll]);

  const unsend = async (n: LittleNote) => {
    const waiting = new Date(n.deliver_at) > new Date();
    const ok = await confirm(
      waiting ? 'Cancel this surprise?' : 'Delete this note?',
      waiting
        ? `${partner?.displayName ?? 'Your partner'} won’t get it.`
        : 'It’s deleted for both of you.',
      'Delete',
    );
    if (!ok) return;
    try {
      await remove.mutateAsync(n.id);
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  const nameOf = (id: string) =>
    id === me ? 'You' : (members.find((m) => m.userId === id)?.displayName ?? 'Your partner');

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ ...options, headerShown: true, title: 'Little notes' }} />
      {partner ? (
        <Card>
          <NoteComposer partner={partner.displayName} />
        </Card>
      ) : (
        <Text tone="muted">Once your partner joins, you can leave each other notes here.</Text>
      )}

      {notes.isPending ? (
        <ActivityIndicator />
      ) : notes.isError ? (
        <ErrorState onRetry={() => notes.refetch()} />
      ) : notes.data.length === 0 ? (
        <Text tone="muted" style={{ textAlign: 'center' }}>
          No notes yet. The first one is the sweetest.
        </Text>
      ) : (
        <View style={{ gap: spacing.md }}>
          {notes.data.map((n, i) => {
            const mine = n.sender_id === me;
            const waiting = new Date(n.deliver_at) > new Date();
            return (
              <View
                key={n.id}
                style={{
                  alignSelf: mine ? 'flex-end' : 'flex-start',
                  maxWidth: '85%',
                  minWidth: '55%',
                }}
              >
                <StickyNote
                  note={n}
                  from={nameOf(n.sender_id)}
                  tilt={(i % 2 ? 1 : -1) * (mine ? 0.8 : 1.4)}
                  time={waiting ? `written ${noteTime(n.created_at)}` : undefined}
                  footer={
                    mine ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                        <Text variant="small" style={{ flex: 1, color: '#2b2233', opacity: 0.7 }}>
                          {waiting
                            ? `🤫 Surprise · arrives ${noteTime(n.deliver_at)}`
                            : n.reaction
                              ? `${partner?.displayName ?? 'They'} reacted ${n.reaction}`
                              : n.read_at
                                ? 'Seen'
                                : 'Delivered'}
                        </Text>
                        <Button
                          variant="ghost"
                          label={waiting ? 'Cancel' : 'Delete'}
                          accessibilityLabel={`${waiting ? 'Cancel' : 'Delete'} note: ${n.body}`}
                          onPress={() => unsend(n)}
                        />
                      </View>
                    ) : (
                      <View style={{ flexDirection: 'row', gap: 4 }}>
                        {REACTIONS.map((r) => {
                          const on = n.reaction === r;
                          return (
                            <Pressable
                              key={r}
                              accessibilityRole="button"
                              accessibilityLabel={`React ${r}`}
                              accessibilityState={{ selected: on }}
                              hitSlop={4}
                              onPress={() =>
                                react.mutate(
                                  { id: n.id, reaction: on ? null : r },
                                  { onError: (e) => toast(friendlyError(e), 'error') },
                                )
                              }
                              style={{
                                width: 34,
                                height: 34,
                                borderRadius: 999,
                                alignItems: 'center',
                                justifyContent: 'center',
                                backgroundColor: on ? 'rgba(255,255,255,0.9)' : 'transparent',
                                opacity: n.reaction && !on ? 0.45 : 1,
                              }}
                            >
                              <Text style={{ fontSize: 18 }}>{r}</Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    )
                  }
                />
              </View>
            );
          })}
        </View>
      )}
    </Screen>
  );
}
