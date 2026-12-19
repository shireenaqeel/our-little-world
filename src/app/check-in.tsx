import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { HUG } from '@/components/distance/DistanceCard';
import { useToast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { useStackScreenOptions } from '@/components/layout/stack-options';
import { noteTime } from '@/components/notes/StickyNote';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { WeatherIcon } from '@/components/world/WeatherIcon';
import { useUserId } from '@/features/auth/auth-store';
import { useSendNote } from '@/features/notes/api';
import { ACTIVITIES, ENERGY, energyBar, energyLabel, snapshot } from '@/features/world/check-in';
import { MOODS, moodLabel, type Mood } from '@/features/world/mood';
import { useCheckIn, useMyWorkspace, type Workspace } from '@/features/workspace/api';
import { friendlyError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

type Member = Workspace['members'][number];

function PartnerNow({ partner }: { partner: Member }) {
  const { spacing, colors } = useTheme();
  const sendNote = useSendNote();
  const toast = useToast((s) => s.show);
  const now = snapshot(partner);
  const nothing = !now.mood && !now.status && !now.energy;
  const rough = now.mood === 'rain' || now.mood === 'storm' || (now.energy ?? 5) <= 1;

  const send = async (body: string, done: string) => {
    try {
      await sendNote.mutateAsync({ body });
      toast(done, 'success');
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  return (
    <Card>
      <Text variant="heading">{partner.displayName} right now</Text>
      {nothing ? (
        <Text tone="muted">
          They haven’t checked in today. A little nudge might make them smile.
        </Text>
      ) : (
        <View style={{ gap: spacing.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            {now.mood ? <WeatherIcon mood={now.mood} size={56} /> : null}
            <View style={{ flex: 1, gap: 2 }}>
              {now.mood ? <Text strong>Feeling {moodLabel(now.mood).toLowerCase()}</Text> : null}
              {now.energy ? (
                <Text tone="muted">
                  <Text style={{ color: colors.primary }}>{energyBar(now.energy)}</Text>{' '}
                  {energyLabel(now.energy)}
                </Text>
              ) : null}
              {now.status?.activity ? (
                <Text>
                  {now.status.activity.emoji} {now.status.activity.label}
                </Text>
              ) : null}
            </View>
          </View>
          {now.status?.text ? (
            <Text style={{ fontStyle: 'italic' }}>“{now.status.text}”</Text>
          ) : null}
          {now.at ? (
            <Text variant="small" tone="muted">
              Checked in {noteTime(now.at)}
            </Text>
          ) : null}
        </View>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {nothing ? (
          <Button
            label="Ask how they are 💭"
            variant="secondary"
            disabled={sendNote.isPending}
            onPress={() =>
              send('How are you doing today? Check in when you get a sec 💭', 'Asked 💭')
            }
          />
        ) : (
          <Button
            label={rough ? 'Send a hug 🤗' : 'Cheer them on 📣'}
            variant="secondary"
            disabled={sendNote.isPending}
            onPress={() =>
              rough
                ? send(HUG, `Hug sent to ${partner.displayName} 🤗`)
                : send('Rooting for you today! 📣💛', 'Sent 📣')
            }
          />
        )}
        <Button label="Write a note" variant="ghost" onPress={() => router.push('/notes')} />
      </View>
    </Card>
  );
}

export default function CheckInScreen() {
  const options = useStackScreenOptions();
  const { spacing, radii, colors } = useTheme();
  const me = useUserId();
  const members = useMyWorkspace().data?.members ?? [];
  const mine = members.find((m) => m.userId === me);
  const partner = members.find((m) => m.userId !== me);
  const save = useCheckIn();
  const toast = useToast((s) => s.show);

  const was = mine ? snapshot(mine) : null;
  const [mood, setMood] = useState<Mood | null>(was?.mood ?? null);
  const [energy, setEnergy] = useState<number | null>(was?.energy ?? null);
  const [activity, setActivity] = useState<string | null>(was?.status?.activity?.id ?? null);
  const [text, setText] = useState(was?.status?.text ?? '');

  const submit = async () => {
    if (!mood) return;
    try {
      await save.mutateAsync({ mood, energy, activity, text });
      toast(partner ? `${partner.displayName} can see how you’re doing` : 'Saved', 'success');
      if (router.canGoBack()) router.back();
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  const pill = (selected: boolean) => ({
    minHeight: 44,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: selected ? colors.primary : colors.border,
    backgroundColor: selected ? colors.surfaceAlt : colors.surface,
    justifyContent: 'center' as const,
  });

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ ...options, headerShown: true, title: 'How are you doing?' }} />
      {partner ? <PartnerNow partner={partner} /> : null}

      <Card>
        <Text variant="heading">How are you feeling?</Text>
        <View
          accessibilityRole="radiogroup"
          style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}
        >
          {MOODS.map((m) => {
            const selected = mood === m.id;
            return (
              <Pressable
                key={m.id}
                accessibilityRole="radio"
                accessibilityLabel={m.label}
                accessibilityState={{ checked: selected }}
                onPress={() => setMood(m.id)}
                style={{
                  width: 84,
                  alignItems: 'center',
                  gap: 2,
                  paddingVertical: spacing.sm,
                  borderRadius: radii.md,
                  borderWidth: 2,
                  borderColor: selected ? colors.primary : 'transparent',
                  backgroundColor: selected ? colors.surfaceAlt : 'transparent',
                }}
              >
                <WeatherIcon mood={m.id} size={40} />
                <Text variant="small" center>
                  {m.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text variant="heading">Energy</Text>
        <View
          accessibilityRole="radiogroup"
          style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}
        >
          {ENERGY.map((e) => {
            const selected = energy === e.level;
            return (
              <Pressable
                key={e.level}
                accessibilityRole="radio"
                accessibilityLabel={e.label}
                accessibilityState={{ checked: selected }}
                onPress={() => setEnergy(selected ? null : e.level)}
                style={pill(selected)}
              >
                <Text variant="small" strong={selected}>
                  {energyBar(e.level)} {e.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text variant="heading">What are you up to?</Text>
        <View
          accessibilityRole="radiogroup"
          style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}
        >
          {ACTIVITIES.map((a) => {
            const selected = activity === a.id;
            return (
              <Pressable
                key={a.id}
                accessibilityRole="radio"
                accessibilityLabel={a.label}
                accessibilityState={{ checked: selected }}
                onPress={() => setActivity(selected ? null : a.id)}
                style={pill(selected)}
              >
                <Text variant="small" strong={selected}>
                  {a.emoji} {a.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <TextField
          label="Anything else? (optional)"
          hint="Your partner sees this for the next six hours"
          value={text}
          onChangeText={setText}
          maxLength={80}
          placeholder="Big presentation at 3, wish me luck"
        />

        <Button
          label={mood ? 'Share with my partner' : 'Pick how you feel first'}
          disabled={!mood || save.isPending}
          loading={save.isPending}
          onPress={submit}
        />
        <Text variant="small" tone="muted">
          Feeling low or stressed sends {partner?.displayName ?? 'your partner'} a gentle heads-up,
          at most every six hours.
        </Text>
      </Card>
    </Screen>
  );
}
