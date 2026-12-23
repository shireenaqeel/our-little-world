import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useToast } from '@/components/feedback/Toast';
import { Button } from '@/components/ui/Button';
import { Card, type CardProps } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useUserId } from '@/features/auth/auth-store';
import {
  useAnswerQuestion,
  useAnswers,
  useCoupleToday,
  usePartnerAnswered,
} from '@/features/grow/api';
import { questionStreak } from '@/features/grow/progress';
import { KIND_LABEL, questionById, questionFor } from '@/features/grow/questions';
import { useMyWorkspace } from '@/features/workspace/api';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

/** Days you've both answered, from the answers you can see. */
export function bothAnsweredDays(answers: { day: string; user_id: string }[], me: string) {
  const byDay = new Map<string, Set<string>>();
  for (const a of answers) {
    const s = byDay.get(a.day) ?? new Set<string>();
    s.add(a.user_id === me ? 'me' : 'them');
    byDay.set(a.day, s);
  }
  return new Set([...byDay].filter(([, s]) => s.size === 2).map(([d]) => d));
}

function Bubble({ who, text, mine }: { who: string; text: string; mine: boolean }) {
  const { spacing, radii, colors } = useTheme();
  return (
    <View
      style={{
        alignSelf: mine ? 'flex-end' : 'flex-start',
        maxWidth: '90%',
        padding: spacing.md,
        borderRadius: radii.lg,
        backgroundColor: mine ? colors.surfaceAlt : colors.background,
        borderWidth: 1,
        borderColor: colors.border,
        gap: 2,
      }}
    >
      <Text variant="small" tone="muted" strong>
        {who}
      </Text>
      <Text>{text}</Text>
    </View>
  );
}

/**
 * Today's question. Compact on Home (it links to the full card); in full it
 * lets you answer, and shows your partner's answer once you have.
 */
export function QuestionCard({
  compact = false,
  tone,
}: {
  compact?: boolean;
  tone?: CardProps['tone'];
}) {
  const { spacing } = useTheme();
  const me = useUserId();
  const workspace = useMyWorkspace().data;
  const partner = workspace?.members.find((m) => m.userId !== me);
  const today = useCoupleToday();
  const answers = useAnswers();
  const partnerAnswered = usePartnerAnswered(today);
  const save = useAnswerQuestion();
  const toast = useToast((s) => s.show);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');

  if (!workspace || !today || !me) return null;
  if (answers.isPending) {
    return (
      <Card>
        <ActivityIndicator />
      </Card>
    );
  }

  const todays = (answers.data ?? []).filter((a) => a.day === today);
  const mine = todays.find((a) => a.user_id === me);
  const theirs = todays.find((a) => a.user_id !== me);
  const question =
    questionById(theirs?.question_id ?? mine?.question_id ?? '') ??
    questionFor(today, workspace.coupleId);
  const streak = questionStreak(bothAnsweredDays(answers.data ?? [], me), today);
  const partnerName = partner?.displayName ?? 'Your partner';
  const theyDidIt = !!theirs || !!partnerAnswered.data;

  const submit = async () => {
    try {
      await save.mutateAsync({
        day: today,
        questionId: question.id,
        answer: text,
        existing: !!mine,
        me,
      });
      setEditing(false);
      toast(theyDidIt ? `Unlocked ${partnerName}’s answer` : 'Answered', 'success');
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  const header = (
    <View style={{ gap: 2 }}>
      <Text variant="small" tone="muted" strong>
        Question of the day · {KIND_LABEL[question.kind]}
        {streak > 1 ? ` · ${streak} days in a row` : ''}
      </Text>
      <Text variant="heading">{question.text}</Text>
    </View>
  );

  if (compact) {
    const status = mine
      ? theirs
        ? `You’ve both answered. See what ${partnerName} said.`
        : `You’ve answered. Waiting for ${partnerName}.`
      : theyDidIt
        ? `${partnerName} has answered. Answer to see theirs.`
        : 'Answer first, then see what they said.';
    return (
      <Card tone={tone} style={{ gap: spacing.md }}>
        {header}
        <Text tone="muted">{status}</Text>
        <Button
          label={mine ? 'Open' : 'Answer'}
          variant={mine ? 'secondary' : 'primary'}
          onPress={() => router.push('/grow')}
        />
      </Card>
    );
  }

  return (
    <Card>
      {header}
      {mine && !editing ? (
        <View style={{ gap: spacing.sm }}>
          <Bubble who="You" text={mine.answer} mine />
          {theirs ? (
            <Bubble who={partnerName} text={theirs.answer} mine={false} />
          ) : (
            <Text tone="muted">
              Waiting for {partnerName}. You’ll get a notification when they answer.
            </Text>
          )}
          <Button
            label="Edit my answer"
            variant="ghost"
            onPress={() => {
              setText(mine.answer);
              setEditing(true);
            }}
          />
        </View>
      ) : (
        <View style={{ gap: spacing.sm }}>
          {theyDidIt && !mine ? (
            <Text tone="muted">🔒 {partnerName} has answered. Answer to unlock theirs.</Text>
          ) : null}
          <TextField
            label="Your answer"
            value={text}
            onChangeText={setText}
            multiline
            maxLength={500}
            placeholder="Be honest, be silly, be you"
          />
          <Button
            label={mine ? 'Save' : 'Answer'}
            disabled={!text.trim() || save.isPending}
            loading={save.isPending}
            onPress={submit}
          />
        </View>
      )}
    </Card>
  );
}
