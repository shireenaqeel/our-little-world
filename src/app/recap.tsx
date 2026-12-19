import * as Sharing from 'expo-sharing';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useRef, type ComponentRef } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { ErrorState } from '@/components/feedback/ErrorState';
import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { useStackScreenOptions } from '@/components/layout/stack-options';
import { RecapCard } from '@/components/recap/RecapCard';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { IconButton } from '@/components/ui/IconButton';
import { ListRow } from '@/components/ui/ListRow';
import { Text } from '@/components/ui/Text';
import { useUserId } from '@/features/auth/auth-store';
import { useAnswers, useCoupleToday } from '@/features/grow/api';
import { questionById } from '@/features/grow/questions';
import { useWeeklyRecap } from '@/features/recap/api';
import { defaultWeek, mondayOf, weekLabel } from '@/features/recap/recap';
import { useMyWorkspace } from '@/features/workspace/api';
import { addDays, isISODate } from '@/lib/dates';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

export default function RecapScreen() {
  const options = useStackScreenOptions();
  const { spacing } = useTheme();
  const params = useLocalSearchParams<{ week?: string }>();
  const today = useCoupleToday();
  const me = useUserId();
  const workspace = useMyWorkspace().data;
  const mine = workspace?.members.find((m) => m.userId === me);
  const partner = workspace?.members.find((m) => m.userId !== me);
  const toast = useToast((s) => s.show);
  const card = useRef<ComponentRef<typeof View>>(null);

  const week =
    params.week && isISODate(params.week)
      ? mondayOf(params.week)
      : today
        ? defaultWeek(today)
        : null;
  const recap = useWeeklyRecap(week);
  const answers = useAnswers();
  const latest = today ? mondayOf(today) : null;

  const go = (w: string) => router.setParams({ week: w });

  // A moment from the week: the latest question you both answered (kept off the shared image).
  const moment = (() => {
    if (!week || !answers.data) return null;
    const end = addDays(week, 6);
    const inWeek = answers.data.filter((a) => a.day >= week && a.day <= end);
    const days = [...new Set(inWeek.map((a) => a.day))].sort().reverse();
    for (const d of days) {
      const pair = inWeek.filter((a) => a.day === d);
      const a = pair.find((x) => x.user_id === me);
      const b = pair.find((x) => x.user_id !== me);
      if (a && b)
        return { question: questionById(a.question_id), mine: a.answer, theirs: b.answer };
    }
    return null;
  })();

  const share = async () => {
    try {
      const uri = await captureRef(card, { format: 'png', quality: 1 });
      if (!(await Sharing.isAvailableAsync())) {
        toast('Sharing isn’t available on this device', 'info');
        return;
      }
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Share your week' });
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ ...options, headerShown: true, title: 'Your week together' }} />

      {week ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <IconButton
            icon="chevron-back"
            label="Previous week"
            onPress={() => go(addDays(week, -7))}
          />
          <Text strong center style={{ flex: 1 }}>
            {weekLabel(week)}
            {week === latest ? ' (so far)' : ''}
          </Text>
          <IconButton
            icon="chevron-forward"
            label="Next week"
            disabled={!latest || week >= latest}
            onPress={() => go(addDays(week, 7))}
          />
        </View>
      ) : null}

      {recap.isPending ? (
        <ActivityIndicator />
      ) : recap.isError ? (
        <ErrorState onRetry={() => recap.refetch()} />
      ) : (
        <RecapCard
          ref={card}
          recap={recap.data.recap}
          coverUrl={recap.data.coverUrl}
          me={mine?.displayName ?? 'You'}
          partner={partner?.displayName ?? 'Your partner'}
        />
      )}

      {Platform.OS !== 'web' && recap.data ? (
        <Button label="Share as a picture" variant="secondary" onPress={share} />
      ) : null}

      {moment?.question ? (
        <Card>
          <Text variant="small" tone="muted" strong>
            A moment from this week
          </Text>
          <Text variant="heading">{moment.question.text}</Text>
          <Text>You: {moment.mine}</Text>
          <Text>
            {partner?.displayName ?? 'Them'}: {moment.theirs}
          </Text>
        </Card>
      ) : null}

      <Card tone="alt">
        <ListRow
          icon="leaf-outline"
          label="Grow together"
          detail="Today’s question and your goals"
          onPress={() => router.push('/grow')}
        />
        <ListRow
          icon="sparkles-outline"
          label="Plan next week’s date"
          detail="Spin for an idea"
          onPress={() => router.push('/dates')}
        />
      </Card>
    </Screen>
  );
}
