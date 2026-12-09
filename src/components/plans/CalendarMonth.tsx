import { Pressable, View } from 'react-native';

import { IconButton } from '@/components/ui/IconButton';
import { Text } from '@/components/ui/Text';
import { formatDate, formatMonth, parseISODate, toISODate } from '@/lib/dates';
import { useTheme } from '@/theme/ThemeProvider';

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** The 6×7 grid of days shown for a month, starting on Monday. */
export function monthGrid(month: string): string[] {
  const first = parseISODate(`${month}-01`)!;
  const offset = (first.getDay() + 6) % 7;
  const start = new Date(first.getFullYear(), first.getMonth(), 1 - offset);
  return Array.from({ length: 42 }, (_, i) =>
    toISODate(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)),
  );
}

export function shiftMonth(month: string, by: number): string {
  const d = parseISODate(`${month}-01`)!;
  return toISODate(new Date(d.getFullYear(), d.getMonth() + by, 1)).slice(0, 7);
}

type Props = {
  month: string;
  selected: string;
  today: string;
  /** Number of things on each day. */
  counts: Record<string, number>;
  onSelect: (day: string) => void;
  onMonth: (month: string) => void;
};

export function CalendarMonth({ month, selected, today, counts, onSelect, onMonth }: Props) {
  const { colors, spacing, radii } = useTheme();
  const days = monthGrid(month);

  return (
    <View style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton
          icon="chevron-back"
          tone="primary"
          label="Previous month"
          onPress={() => onMonth(shiftMonth(month, -1))}
        />
        <Text variant="heading" accessibilityRole="header">
          {formatMonth(month)}
        </Text>
        <IconButton
          icon="chevron-forward"
          tone="primary"
          label="Next month"
          onPress={() => onMonth(shiftMonth(month, 1))}
        />
      </View>
      <View style={{ flexDirection: 'row' }} importantForAccessibility="no-hide-descendants">
        {WEEK.map((d) => (
          <Text key={d} variant="caption" tone="muted" center style={{ flex: 1 }}>
            {d}
          </Text>
        ))}
      </View>
      {Array.from({ length: 6 }, (_, row) => (
        <View key={row} style={{ flexDirection: 'row' }}>
          {days.slice(row * 7, row * 7 + 7).map((day) => {
            const inMonth = day.startsWith(month);
            const isSelected = day === selected;
            const isToday = day === today;
            const count = counts[day] ?? 0;
            return (
              <Pressable
                key={day}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`${formatDate(day, 'weekday')}${isToday ? ', today' : ''}${
                  count ? `, ${count} ${count === 1 ? 'plan' : 'plans'}` : ''
                }`}
                onPress={() => onSelect(day)}
                style={{ flex: 1, alignItems: 'center', paddingVertical: 2 }}
              >
                <View
                  style={{
                    width: 40,
                    height: 44,
                    borderRadius: radii.md,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isSelected ? colors.primary : 'transparent',
                    borderWidth: isToday && !isSelected ? 1.5 : 0,
                    borderColor: colors.primary,
                  }}
                >
                  <Text
                    strong={isToday || isSelected}
                    style={{
                      color: isSelected
                        ? colors.onPrimary
                        : inMonth
                          ? colors.text
                          : colors.textMuted,
                    }}
                  >
                    {Number(day.slice(8))}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 2, height: 5 }}>
                    {Array.from({ length: Math.min(count, 3) }, (_, i) => (
                      <View
                        key={i}
                        style={{
                          width: 5,
                          height: 5,
                          borderRadius: 3,
                          backgroundColor: isSelected ? colors.onPrimary : colors.primary,
                        }}
                      />
                    ))}
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
