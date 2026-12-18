import { useEffect, useRef, useState } from 'react';
import { Platform, Vibration, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

type Timer = { startedAt: number; endsAt: number } | null;

/** Rest timer state for a workout; it remembers the length you last picked. */
export function useRestTimer(initialSeconds = 90) {
  const [length, setLength] = useState(initialSeconds);
  const [timer, setTimer] = useState<Timer>(null);
  return {
    timer,
    start: () => {
      const now = Date.now();
      setTimer({ startedAt: now, endsAt: now + length * 1000 });
    },
    adjust: (by: number) => {
      setLength((l) => Math.min(600, Math.max(15, l + by)));
      setTimer((t) => t && { ...t, endsAt: Math.max(Date.now() + 1000, t.endsAt + by * 1000) });
    },
    skip: () => setTimer(null),
  };
}

const SHOW_DONE_MS = 4000;

export function RestTimer({ rest }: { rest: ReturnType<typeof useRestTimer> }) {
  const { colors, spacing, layout } = useTheme();
  const { timer } = rest;
  const [now, setNow] = useState(() => Date.now());
  const buzzed = useRef<number | null>(null);

  useEffect(() => {
    if (!timer) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= timer.endsAt && buzzed.current !== timer.endsAt) {
        buzzed.current = timer.endsAt;
        if (Platform.OS !== 'web') Vibration.vibrate([0, 300, 150, 300]);
      }
      if (t >= timer.endsAt + SHOW_DONE_MS) clearInterval(id);
    }, 250);
    return () => clearInterval(id);
  }, [timer]);

  if (!timer) return null;
  const current = Math.max(now, timer.startedAt);
  const done = current >= timer.endsAt;
  if (done && current >= timer.endsAt + SHOW_DONE_MS) return null;
  const left = Math.max(0, Math.ceil((timer.endsAt - current) / 1000));

  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        borderTopWidth: 1,
        borderTopColor: colors.border,
        backgroundColor: done ? colors.primary : colors.surface,
      }}
    >
      <View
        style={{
          width: '100%',
          maxWidth: layout.maxContentWidth,
          alignSelf: 'center',
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          paddingHorizontal: spacing.xl,
          paddingVertical: spacing.sm,
        }}
      >
        {done ? (
          <Text strong style={{ flex: 1, color: colors.onPrimary }}>
            Rest’s over. Next set! 💪
          </Text>
        ) : (
          <>
            <View style={{ flex: 1 }}>
              <Text variant="caption" tone="muted">
                Rest
              </Text>
              <Text variant="heading" accessibilityLabel={`${left} seconds of rest left`}>
                {clock(left)}
              </Text>
            </View>
            <Button variant="ghost" label="−15s" onPress={() => rest.adjust(-15)} />
            <Button variant="ghost" label="+15s" onPress={() => rest.adjust(15)} />
            <Button variant="secondary" label="Skip" onPress={rest.skip} />
          </>
        )}
      </View>
    </View>
  );
}
