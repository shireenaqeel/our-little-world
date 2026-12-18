import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { useToast } from '@/components/feedback/Toast';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { TextField } from '@/components/ui/TextField';
import { useSendNote } from '@/features/notes/api';
import { NOTE_MAX, QUICK_NOTES } from '@/features/notes/schedule';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

/** The note box: a quick pick or your own words, now or as a surprise later today. */
export function NoteComposer({ partner }: { partner: string }) {
  const { spacing } = useTheme();
  const [body, setBody] = useState('');
  const send = useSendNote();
  const toast = useToast((s) => s.show);
  const text = body.trim();

  const submit = async (later: boolean) => {
    try {
      await send.mutateAsync({ body: text, later });
      setBody('');
      toast(
        later
          ? `It’ll pop up for ${partner} at a random time later today 🤫`
          : `Sent to ${partner} 💌`,
        'success',
      );
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  return (
    <View style={{ gap: spacing.sm }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: spacing.xs }}
      >
        {QUICK_NOTES.map((q) => (
          <Chip key={q} label={q} selected={body === q} onPress={() => setBody(q)} />
        ))}
      </ScrollView>
      <TextField
        label={`A little note for ${partner}`}
        value={body}
        onChangeText={setBody}
        maxLength={NOTE_MAX}
        placeholder="Just thinking of you…"
        multiline
        hint={body.length > NOTE_MAX - 30 ? `${NOTE_MAX - body.length} left` : undefined}
      />
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <Button
            label="Send now"
            disabled={!text || send.isPending}
            loading={send.isPending && !send.variables?.later}
            onPress={() => submit(false)}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            variant="secondary"
            label="Surprise later"
            accessibilityHint="Arrives at a random time later today"
            disabled={!text || send.isPending}
            loading={send.isPending && !!send.variables?.later}
            onPress={() => submit(true)}
          />
        </View>
      </View>
    </View>
  );
}
