import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { Kaleidoscope } from '@/components/dates/Kaleidoscope';
import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { useStackScreenOptions } from '@/components/layout/stack-options';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip, ChipRow } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { useUserId } from '@/features/auth/auth-store';
import {
  useClearDateVote,
  useDateMatches,
  useMyDateVotes,
  useVoteOnDate,
} from '@/features/dates/api';
import {
  COST_LABEL,
  DATE_IDEAS,
  LENGTH_LABEL,
  VIBES,
  WHERE,
  drawIdea,
  filterIdeas,
  ideaById,
  type DateIdea,
  type Vibe,
  type Where,
} from '@/features/dates/ideas';
import { useMyWorkspace } from '@/features/workspace/api';
import { friendlyError } from '@/lib/errors';
import { useReducedMotion } from '@/lib/reduced-motion';
import { useTheme } from '@/theme/ThemeProvider';

const describe = (i: DateIdea) =>
  [
    i.where.map((w) => WHERE.find((x) => x.id === w)?.label).join(' or '),
    COST_LABEL[i.cost],
    LENGTH_LABEL[i.length],
  ].join(' · ');

const planIt = (i: DateIdea) =>
  router.push({ pathname: '/plan/event/new', params: { title: i.title, notes: i.detail } });

export default function DatesScreen() {
  const options = useStackScreenOptions();
  const { spacing, colors, radii } = useTheme();
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const toast = useToast((s) => s.show);
  const params = useLocalSearchParams<{ match?: string }>();
  const me = useUserId();
  const partner = useMyWorkspace().data?.members.find((m) => m.userId !== me);
  const votes = useMyDateVotes();
  const matches = useDateMatches();
  const vote = useVoteOnDate();
  const clear = useClearDateVote();

  const [where, setWhere] = useState<Where | null>(null);
  const [vibe, setVibe] = useState<Vibe | null>(null);
  const [free, setFree] = useState(false);
  const [current, setCurrent] = useState<DateIdea | null>(
    () => (params.match ? ideaById(params.match) : null) ?? drawIdea(DATE_IDEAS, new Set(), null),
  );
  const [spin, setSpin] = useState(0);

  const pool = useMemo(() => filterIdeas(DATE_IDEAS, { where, vibe, free }), [where, vibe, free]);
  const answered = useMemo(() => new Set(votes.data?.keys() ?? []), [votes.data]);
  const matched = (matches.data ?? [])
    .map((m) => ideaById(m.idea_id))
    .filter((i): i is DateIdea => !!i);
  const myAnswer = current ? votes.data?.get(current.id) : undefined;
  const isMatch = !!current && matched.some((m) => m.id === current.id);
  const left = pool.filter((i) => !answered.has(i.id)).length;

  const next = (from = pool) => {
    setCurrent(drawIdea(from, answered, current?.id ?? null));
    setSpin((n) => n + 1);
  };

  const setFilter = (f: () => void, nextPool: () => DateIdea[]) => {
    f();
    const p = nextPool();
    if (current && !p.some((i) => i.id === current.id)) next(p);
  };

  const answer = async (yes: boolean) => {
    if (!current) return;
    try {
      const matchNow = await vote.mutateAsync({ ideaId: current.id, yes });
      if (matchNow) {
        toast(`It’s a match! You both want to: ${current.title} 💛`, 'success');
        return;
      }
      next();
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  const size = Math.min(width - spacing.xl * 2, 300);

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ ...options, headerShown: true, title: 'Date ideas' }} />

      <View style={{ gap: spacing.sm }}>
        <ChipRow label="Where">
          {WHERE.map((w) => (
            <Chip
              key={w.id}
              label={`${w.emoji} ${w.label}`}
              accessibilityLabel={w.label}
              selected={where === w.id}
              onPress={() => {
                const v = where === w.id ? null : w.id;
                setFilter(
                  () => setWhere(v),
                  () => filterIdeas(DATE_IDEAS, { where: v, vibe, free }),
                );
              }}
            />
          ))}
          <Chip
            label="Free"
            role="checkbox"
            selected={free}
            onPress={() =>
              setFilter(
                () => setFree(!free),
                () => filterIdeas(DATE_IDEAS, { where, vibe, free: !free }),
              )
            }
          />
        </ChipRow>
        <ChipRow label="Vibe">
          {VIBES.map((v) => (
            <Chip
              key={v.id}
              label={v.label}
              selected={vibe === v.id}
              onPress={() => {
                const nv = vibe === v.id ? null : v.id;
                setFilter(
                  () => setVibe(nv),
                  () => filterIdeas(DATE_IDEAS, { where, vibe: nv, free }),
                );
              }}
            />
          ))}
        </ChipRow>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Spin for another idea"
        onPress={() => next()}
        disabled={!pool.length}
      >
        <Kaleidoscope
          seed={current?.id ?? 'empty'}
          emoji={current?.emoji ?? null}
          spin={spin}
          size={size}
          reduced={reduced}
        />
      </Pressable>

      {current ? (
        <Card>
          <View accessible accessibilityRole="summary" style={{ gap: spacing.xs }}>
            <Text variant="heading">
              {current.emoji} {current.title}
            </Text>
            <Text>{current.detail}</Text>
            <Text variant="small" tone="muted">
              {describe(current)}
            </Text>
            <Text variant="small" tone="muted">
              {current.vibes.map((v) => VIBES.find((x) => x.id === v)?.label).join(', ')}
            </Text>
          </View>

          {isMatch ? (
            <View
              style={{
                padding: spacing.md,
                borderRadius: radii.md,
                backgroundColor: colors.surfaceAlt,
                gap: spacing.sm,
              }}
            >
              <Text strong>💛 You both said yes to this one</Text>
              <Button label="Plan it" onPress={() => planIt(current)} />
            </View>
          ) : myAnswer !== undefined ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <Text tone="muted" style={{ flex: 1 }}>
                {myAnswer
                  ? `You said yes. If ${partner?.displayName ?? 'your partner'} does too, it’s a match.`
                  : 'You passed on this one.'}
              </Text>
              <Button
                label="Change"
                variant="ghost"
                disabled={clear.isPending}
                onPress={() => clear.mutate(current.id)}
              />
            </View>
          ) : (
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <Button
                  label="Not for us"
                  variant="secondary"
                  disabled={vote.isPending}
                  onPress={() => answer(false)}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  label="Yes please 💛"
                  disabled={vote.isPending}
                  onPress={() => answer(true)}
                />
              </View>
            </View>
          )}
          <Button label="Spin again 🔮" variant="ghost" onPress={() => next()} />
          <Text variant="small" tone="muted" center>
            Your answers are private. {partner?.displayName ?? 'Your partner'} only finds out when
            you both say yes.{' '}
            {left ? `${left} ideas left to answer here.` : 'You’ve answered every idea here.'}
          </Text>
        </Card>
      ) : (
        <Card>
          <Text tone="muted">No ideas match all of those. Try fewer filters.</Text>
        </Card>
      )}

      <Card>
        <Text variant="heading">You both said yes</Text>
        {matched.length ? (
          <View style={{ gap: spacing.sm }}>
            {matched.map((i) => (
              <View
                key={i.id}
                style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}
              >
                <Text style={{ fontSize: 24 }}>{i.emoji}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${i.title}. Show it`}
                  onPress={() => {
                    setCurrent(i);
                    setSpin((n) => n + 1);
                  }}
                  style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}
                >
                  <Text strong>{i.title}</Text>
                  <Text variant="small" tone="muted">
                    {describe(i)}
                  </Text>
                </Pressable>
                <Button label="Plan it" variant="secondary" onPress={() => planIt(i)} />
              </View>
            ))}
          </View>
        ) : (
          <Text tone="muted">
            Nothing yet. Say yes to the ideas you like; when{' '}
            {partner?.displayName ?? 'your partner'} likes the same one, it shows up here.
          </Text>
        )}
      </Card>
    </Screen>
  );
}
