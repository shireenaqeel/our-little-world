import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import Svg, { G, Path, Rect } from 'react-native-svg';

import { useToast } from '@/components/feedback/Toast';
import { QuestionCard, bothAnsweredDays } from '@/components/grow/QuestionCard';
import { Screen } from '@/components/layout/Screen';
import { useStackScreenOptions } from '@/components/layout/stack-options';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip, ChipRow } from '@/components/ui/Chip';
import { ListRow } from '@/components/ui/ListRow';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { Leaves } from '@/components/world/RoomDrawing';
import { useUserId } from '@/features/auth/auth-store';
import {
  useAddGoal,
  useArchiveGoal,
  useGoals,
  useGrowth,
  useToggleCheck,
  type GrowthGoal,
} from '@/features/grow/api';
import { GOAL_IDEAS, goalProgress, growthPoints, plantStage } from '@/features/grow/progress';
import { questionById } from '@/features/grow/questions';
import { useMyWorkspace } from '@/features/workspace/api';
import { confirm } from '@/lib/confirm';
import { formatDate } from '@/lib/dates';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

const cadence = (perWeek: number) => (perWeek >= 7 ? 'Every day' : `${perWeek}× a week`);

/** The plant from your room, up close. */
function PlantPicture({ leaves, blooms }: { leaves: number; blooms: number }) {
  return (
    <Svg width={140} height={120} viewBox="-100 -130 200 170">
      <G>
        <Leaves count={leaves} blooms={blooms} />
      </G>
      <Path d="M-26 0 L26 0 L20 28 L-20 28 Z" fill="#c8693f" stroke="#7a3a1f" strokeWidth={2} />
      <Rect x={-30} y={-6} width={60} height={10} rx={3} fill="#de7d4f" stroke="#7a3a1f" />
    </Svg>
  );
}

function Tick({
  done,
  label,
  onPress,
  disabled,
  size = 44,
}: {
  done: boolean;
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  size?: number;
}) {
  const { colors } = useTheme();
  const body = (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: 999,
        borderWidth: 2,
        borderColor: done ? colors.success : colors.border,
        backgroundColor: done ? colors.success : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text strong style={{ color: done ? '#fff' : colors.textMuted, fontSize: size * 0.4 }}>
        {done ? '✓' : ''}
      </Text>
    </View>
  );
  if (!onPress) {
    return (
      <View accessible accessibilityLabel={label}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: done, disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={6}
    >
      {body}
    </Pressable>
  );
}

function GoalRow({
  goal,
  me,
  partner,
  today,
  checks,
}: {
  goal: GrowthGoal;
  me: string;
  partner: { userId: string; displayName: string } | null;
  today: string;
  checks: { goal_id: string; user_id: string; day: string }[];
}) {
  const { spacing } = useTheme();
  const toggle = useToggleCheck();
  const archive = useArchiveGoal();
  const toast = useToast((s) => s.show);
  const p = goalProgress(goal.id, goal.per_week, checks, me, partner?.userId ?? null, today);

  const flip = async () => {
    try {
      await toggle.mutateAsync({ goalId: goal.id, day: today, me, done: p.meToday });
      if (!p.meToday && p.partnerToday) toast(`You both did it today 🌱`, 'success');
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  const stop = async () => {
    const ok = await confirm(
      `Stop “${goal.title}”?`,
      'It leaves the list for both of you. The growth it gave your plant stays.',
      'Stop',
    );
    if (!ok) return;
    try {
      await archive.mutateAsync(goal.id);
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  const weekly = p.unit === 'week';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
      <Text style={{ fontSize: 26 }}>{goal.emoji}</Text>
      <Pressable
        style={{ flex: 1, gap: 2 }}
        onLongPress={stop}
        accessibilityHint="Long-press to stop this goal"
      >
        <Text strong>{goal.title}</Text>
        <Text variant="small" tone="muted">
          {cadence(goal.per_week)}
          {weekly
            ? ` · you ${p.myWeek}/${goal.per_week}${partner ? `, ${partner.displayName} ${p.partnerWeek}/${goal.per_week}` : ''}`
            : ''}
          {p.streak ? ` · 🔥 ${p.streak} ${p.unit}${p.streak === 1 ? '' : 's'}` : ''}
        </Text>
      </Pressable>
      {partner ? (
        <View style={{ alignItems: 'center', gap: 2 }}>
          <Tick
            done={p.partnerToday}
            size={30}
            label={`${partner.displayName} ${p.partnerToday ? 'did it today' : 'hasn’t yet today'}`}
          />
          <Text variant="small" tone="muted" numberOfLines={1} style={{ maxWidth: 56 }}>
            {partner.displayName}
          </Text>
        </View>
      ) : null}
      <View style={{ alignItems: 'center', gap: 2 }}>
        <Tick
          done={p.meToday}
          label={`${goal.title}: ${p.meToday ? 'done today' : 'not done today'}`}
          disabled={toggle.isPending}
          onPress={flip}
        />
        <Text variant="small" tone="muted">
          You
        </Text>
      </View>
    </View>
  );
}

function AddGoal({ taken, onDone }: { taken: Set<string>; onDone: () => void }) {
  const { spacing } = useTheme();
  const add = useAddGoal();
  const toast = useToast((s) => s.show);
  const [emoji, setEmoji] = useState('🌱');
  const [title, setTitle] = useState('');
  const [perWeek, setPerWeek] = useState(7);

  const save = async (g: { emoji: string; title: string; perWeek: number }) => {
    try {
      await add.mutateAsync(g);
      toast(`Added “${g.title}” for both of you`, 'success');
      onDone();
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  const ideas = GOAL_IDEAS.filter((g) => !taken.has(g.title.toLowerCase()));
  return (
    <View style={{ gap: spacing.md }}>
      <Text strong>Pick one</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {ideas.map((g) => (
          <Chip
            key={g.title}
            role="button"
            label={`${g.emoji} ${g.title}`}
            onPress={() => save(g)}
          />
        ))}
      </View>
      <Text strong>Or make your own</Text>
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <View style={{ width: 80 }}>
          <TextField label="Emoji" value={emoji} onChangeText={setEmoji} maxLength={8} />
        </View>
        <View style={{ flex: 1 }}>
          <TextField
            label="Goal"
            value={title}
            onChangeText={setTitle}
            maxLength={60}
            placeholder="Stretch before bed"
          />
        </View>
      </View>
      <ChipRow label="How often">
        {[7, 5, 3, 2, 1].map((n) => (
          <Chip key={n} label={cadence(n)} selected={perWeek === n} onPress={() => setPerWeek(n)} />
        ))}
      </ChipRow>
      <Button
        label="Add goal"
        disabled={!title.trim() || add.isPending}
        loading={add.isPending}
        onPress={() => save({ emoji, title, perWeek })}
      />
    </View>
  );
}

export default function GrowScreen() {
  const options = useStackScreenOptions();
  const { spacing } = useTheme();
  const me = useUserId();
  const workspace = useMyWorkspace().data;
  const partnerMember = workspace?.members.find((m) => m.userId !== me) ?? null;
  const goals = useGoals();
  const { today, answers, checks } = useGrowth();
  const [adding, setAdding] = useState(false);

  const both = me ? bothAnsweredDays(answers.data ?? [], me) : new Set<string>();
  const points = growthPoints(both.size, checks.data ?? [], partnerMember?.userId ?? null);
  const plant = plantStage(points);
  const past = [...both]
    .filter((d) => d !== today)
    .sort()
    .reverse()
    .slice(0, 7);

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ ...options, headerShown: true, title: 'Grow together' }} />

      <Card tone="alt">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <PlantPicture leaves={plant.leaves} blooms={plant.blooms} />
          <View style={{ flex: 1, gap: spacing.xs }}>
            <Text variant="heading">Your plant: {plant.label.toLowerCase()}</Text>
            <Text tone="muted">
              It grows each day you both answer the question, and each time you both keep a goal.
            </Text>
            <Text variant="small" strong>
              🌱 {points} growth{plant.next ? ` · ${plant.next} more to the next stage` : ''}
            </Text>
          </View>
        </View>
      </Card>

      <QuestionCard />

      <Card>
        <Text variant="heading">Growing together</Text>
        <Text tone="muted">
          Little habits you keep side by side. Tick yours off; you’ll see{' '}
          {partnerMember?.displayName ?? 'your partner'}’s too.
        </Text>
        {goals.isPending || checks.isPending ? (
          <ActivityIndicator />
        ) : goals.data?.length && me && today ? (
          <View style={{ gap: spacing.md }}>
            {goals.data.map((g) => (
              <GoalRow
                key={g.id}
                goal={g}
                me={me}
                partner={partnerMember}
                today={today}
                checks={checks.data ?? []}
              />
            ))}
            <Text variant="small" tone="muted">
              Long-press a goal to stop it.
            </Text>
          </View>
        ) : (
          <Text tone="muted">No goals yet. Start with one small thing.</Text>
        )}
        {adding ? (
          <AddGoal
            taken={new Set((goals.data ?? []).map((g) => g.title.toLowerCase()))}
            onDone={() => setAdding(false)}
          />
        ) : (
          <Button label="Add a goal" variant="secondary" onPress={() => setAdding(true)} />
        )}
      </Card>

      {past.length ? (
        <Card>
          <Text variant="heading">Your answers so far</Text>
          {past.map((day) => {
            const pair = (answers.data ?? []).filter((a) => a.day === day);
            const mine = pair.find((a) => a.user_id === me);
            const theirs = pair.find((a) => a.user_id !== me);
            const question = questionById(mine?.question_id ?? '');
            return (
              <View key={day} style={{ gap: 2 }}>
                <Text variant="small" tone="muted">
                  {formatDate(day)}
                </Text>
                <Text strong>{question?.text ?? 'A question'}</Text>
                <Text>You: {mine?.answer}</Text>
                <Text>
                  {partnerMember?.displayName ?? 'Them'}: {theirs?.answer}
                </Text>
              </View>
            );
          })}
        </Card>
      ) : null}

      <Card tone="alt">
        <ListRow
          icon="barbell-outline"
          label="My training"
          detail="Your own gym log and stats"
          onPress={() => router.push('/gym')}
        />
      </Card>
    </Screen>
  );
}
