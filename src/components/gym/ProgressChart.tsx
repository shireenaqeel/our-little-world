import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';

import { Text } from '@/components/ui/Text';
import { formatDate } from '@/lib/dates';
import { useTheme } from '@/theme/ThemeProvider';

export type ChartPoint = { date: string; value: number; best?: boolean };

type Props = {
  points: ChartPoint[];
  /** Formats a value for the axis and the summary, e.g. "42.5 kg". */
  format: (v: number) => string;
  /** What is plotted, for screen readers ("best weight"). */
  measure: string;
};

const HEIGHT = 170;
const PAD = { top: 14, right: 12, bottom: 24, left: 60 };

export function ProgressChart({ points, format, measure }: Props) {
  const { colors, fonts } = useTheme();
  const [width, setWidth] = useState(0);

  if (points.length < 2) {
    return (
      <Text tone="muted" variant="small">
        {points.length === 1
          ? 'Log this one more time to start a chart.'
          : 'Your progress shows here once you’ve logged it.'}
      </Text>
    );
  }

  const values = points.map((p) => p.value);
  const lowest = Math.min(...values);
  const highest = Math.max(...values);
  let min = lowest;
  let max = highest;
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const span = max - min;
  min = Math.max(0, min - span * 0.1);
  max = max + span * 0.1;

  const innerW = Math.max(1, width - PAD.left - PAD.right);
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const x = (i: number) =>
    PAD.left + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW);
  const y = (v: number) => PAD.top + innerH - ((v - min) / (max - min)) * innerH;

  const first = points[0]!;
  const last = points[points.length - 1]!;
  const summary = `${measure} went from ${format(first.value)} on ${formatDate(first.date)} to ${format(
    last.value,
  )} on ${formatDate(last.date)}, over ${points.length} sessions.`;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={summary}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ height: HEIGHT }}
    >
      {width > 0 ? (
        <Svg width={width} height={HEIGHT}>
          {[highest, (highest + lowest) / 2, lowest].map((v, i) => (
            <Line
              key={i}
              x1={PAD.left}
              x2={width - PAD.right}
              y1={y(v)}
              y2={y(v)}
              stroke={colors.border}
              strokeWidth={1}
              strokeDasharray={i === 2 ? undefined : '3 4'}
            />
          ))}
          {(highest === lowest ? [highest] : [highest, lowest]).map((v, i) => (
            <SvgText
              key={i}
              x={PAD.left - 12}
              y={y(v) + 4}
              fontSize={11}
              fontFamily={fonts.body}
              fill={colors.textMuted}
              textAnchor="end"
            >
              {format(v)}
            </SvgText>
          ))}
          <SvgText
            x={PAD.left}
            y={HEIGHT - 6}
            fontSize={11}
            fontFamily={fonts.body}
            fill={colors.textMuted}
          >
            {formatDate(first.date, 'short')}
          </SvgText>
          <SvgText
            x={width - PAD.right}
            y={HEIGHT - 6}
            fontSize={11}
            fontFamily={fonts.body}
            fill={colors.textMuted}
            textAnchor="end"
          >
            {formatDate(last.date, 'short')}
          </SvgText>
          <Polyline
            points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')}
            fill="none"
            stroke={colors.primary}
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {points.map((p, i) => (
            <Circle
              key={i}
              cx={x(i)}
              cy={y(p.value)}
              r={p.best ? 5 : 3.5}
              fill={p.best ? colors.primary : colors.surface}
              stroke={colors.primary}
              strokeWidth={2}
            />
          ))}
        </Svg>
      ) : null}
    </View>
  );
}
