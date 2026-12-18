import { useId } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { Text } from '@/components/ui/Text';
import { WeatherIcon } from '@/components/world/WeatherIcon';
import { localHour, skyPhase, type SkyPhase } from '@/features/distance/time';
import type { Mood } from '@/features/world/mood';
import { formatTime } from '@/lib/zoned';

const SKIES: Record<SkyPhase, { top: string; bottom: string; ink: string; label: string }> = {
  night: { top: '#0b1638', bottom: '#2b2f6e', ink: '#ffffff', label: 'Night' },
  dawn: { top: '#f59fb5', bottom: '#ffd79a', ink: '#2b2233', label: 'Morning' },
  day: { top: '#4aa8ff', bottom: '#bfe6ff', ink: '#14213d', label: 'Day' },
  dusk: { top: '#5b3f94', bottom: '#ff8f5e', ink: '#ffffff', label: 'Evening' },
};

const STARS = [
  [18, 22],
  [40, 12],
  [62, 30],
  [88, 16],
  [112, 26],
  [136, 10],
  [148, 38],
  [28, 48],
  [100, 46],
];

/** One person's sky: coloured by their local time, with the sun or moon in place. */
export function SkyPanel({
  name,
  place,
  tz,
  mood,
  now,
}: {
  name: string;
  place: string;
  tz: string;
  mood: Mood | null;
  now: Date;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const hour = localHour(tz, now);
  const phase = skyPhase(hour);
  const sky = SKIES[phase];
  // The sun crosses from 6 am to 6 pm, the moon from 6 pm to 6 am.
  const t = (((hour - 6 + 24) % 12) / 12) as number;
  const up = hour >= 6 && hour < 18;
  // The arc runs between the names at the top and the clock at the bottom.
  const x = 24 + t * 122;
  const y = 98 - Math.sin(t * Math.PI) * 42;

  return (
    <View
      accessible
      accessibilityLabel={`${name}, ${place}: ${formatTime(now, tz)}, ${sky.label.toLowerCase()}`}
      style={{ flex: 1, height: 150, borderRadius: 18, overflow: 'hidden' }}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 160 150"
        preserveAspectRatio="xMidYMid slice"
        style={{ position: 'absolute' }}
      >
        <Defs>
          <LinearGradient id={`sky${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={sky.top} />
            <Stop offset="1" stopColor={sky.bottom} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={160} height={150} fill={`url(#sky${id})`} />
        {phase === 'night'
          ? STARS.map(([sx, sy], i) => (
              <Circle key={i} cx={sx} cy={sy} r={i % 3 ? 0.9 : 1.4} fill="#ffffff" opacity={0.85} />
            ))
          : null}
        {up ? (
          <>
            <Circle cx={x} cy={y} r={15} fill="#ffe27a" opacity={0.35} />
            <Circle cx={x} cy={y} r={10} fill="#ffd23f" />
          </>
        ) : (
          <>
            <Circle cx={x} cy={y} r={9} fill="#f6f1d3" />
            <Circle
              cx={x + 4}
              cy={y - 3}
              r={8}
              fill={sky.top}
              opacity={phase === 'night' ? 1 : 0.6}
            />
          </>
        )}
        {/* rooftops */}
        <Path
          d="M0 150 L0 118 L14 118 L14 104 L30 104 L30 122 L44 122 L44 96 L52 90 L60 96 L60 124 L76 124 L76 110 L92 110 L92 126 L106 126 L106 100 L122 100 L122 120 L134 120 L134 108 L148 108 L148 124 L160 124 L160 150 Z"
          fill="#000000"
          opacity={0.28}
        />
      </Svg>
      <View style={{ flex: 1, padding: 10, justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Text variant="small" strong style={{ color: sky.ink }} numberOfLines={1}>
              {name}
            </Text>
            <Text variant="small" style={{ color: sky.ink, opacity: 0.85 }} numberOfLines={1}>
              {place}
            </Text>
          </View>
          {mood ? <WeatherIcon mood={mood} size={28} /> : null}
        </View>
        <Text style={{ color: '#ffffff', fontSize: 26, fontWeight: '700' }}>
          {formatTime(now, tz)}
        </Text>
      </View>
    </View>
  );
}
