import { memo, useEffect, useId, useMemo, useState } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  Polygon,
  RadialGradient,
  Stop,
} from 'react-native-svg';

import { Text } from '@/components/ui/Text';

const COLORS = [
  '#ff6b9a',
  '#ffb347',
  '#ffe066',
  '#7bdcb5',
  '#4fc3f7',
  '#9b8cff',
  '#f78fb3',
  '#c3f584',
  '#ff8a65',
  '#e0aaff',
];

const SEGMENTS = 12;
const HALF = Math.PI / SEGMENTS;

/** A small seeded random, so the same idea always draws the same pattern. */
function seeded(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

type Shape = {
  kind: 'dot' | 'petal' | 'gem';
  x: number;
  y: number;
  size: number;
  turn: number;
  color: string;
};

/** Shapes for one wedge, kept inside it so mirrored copies tile cleanly. */
function wedgeShapes(seed: string, R: number): Shape[] {
  const rand = seeded(seed);
  const kinds: Shape['kind'][] = ['dot', 'petal', 'gem'];
  return Array.from({ length: 9 }, (_, i) => {
    const r = R * (0.16 + 0.8 * ((i + rand()) / 9));
    const a = (rand() * 1.6 - 0.8) * HALF;
    return {
      kind: kinds[Math.floor(rand() * kinds.length)]!,
      x: Math.cos(a) * r,
      y: Math.sin(a) * r,
      size: Math.max(4, r * Math.sin(HALF) * (0.45 + rand() * 0.5)),
      turn: rand() * 180,
      color: COLORS[Math.floor(rand() * COLORS.length)]!,
    };
  });
}

function ShapeView({ s }: { s: Shape }) {
  if (s.kind === 'dot') return <Circle cx={s.x} cy={s.y} r={s.size * 0.8} fill={s.color} />;
  if (s.kind === 'petal')
    return (
      <Ellipse
        cx={s.x}
        cy={s.y}
        rx={s.size * 1.2}
        ry={s.size * 0.5}
        fill={s.color}
        transform={`rotate(${s.turn} ${s.x} ${s.y})`}
      />
    );
  const k = s.size;
  return (
    <Polygon
      points={`${s.x},${s.y - k} ${s.x + k * 0.7},${s.y} ${s.x},${s.y + k} ${s.x - k * 0.7},${s.y}`}
      fill={s.color}
      transform={`rotate(${s.turn} ${s.x} ${s.y})`}
    />
  );
}

const Pattern = memo(function Pattern({ seed, size }: { seed: string; size: number }) {
  const R = size / 2 - 6;
  const shapes = useMemo(() => wedgeShapes(seed, R), [seed, R]);
  const bg = `kaleido${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Svg width={size} height={size} viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`}>
      <Defs>
        <RadialGradient id={bg} cx="0" cy="0" r={R} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#3b2a6b" />
          <Stop offset="1" stopColor="#140f2b" />
        </RadialGradient>
        <ClipPath id={`${bg}clip`}>
          <Circle r={R} />
        </ClipPath>
      </Defs>
      <Circle r={R + 4} fill="#fffdf7" />
      <Circle r={R} fill={`url(#${bg})`} />
      <G clipPath={`url(#${bg}clip)`}>
        {Array.from({ length: SEGMENTS }, (_, i) => (
          <G
            key={i}
            transform={`rotate(${(i * 360) / SEGMENTS}) scale(1 ${i % 2 ? -1 : 1})`}
            opacity={0.92}
          >
            {shapes.map((s, j) => (
              <ShapeView key={j} s={s} />
            ))}
          </G>
        ))}
      </G>
    </Svg>
  );
});

/**
 * A spinning kaleidoscope. Each idea draws its own pattern; a new `spin`
 * value turns it a couple of times and settles, unless motion is reduced.
 */
export function Kaleidoscope({
  seed,
  emoji,
  spin,
  size,
  reduced,
}: {
  seed: string;
  emoji: string | null;
  spin: number;
  size: number;
  reduced: boolean;
}) {
  const [turn] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!spin || reduced) return;
    turn.setValue(0);
    Animated.timing(turn, {
      toValue: 1,
      duration: 1400,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [spin, reduced, turn]);
  const rotate = turn.interpolate({ inputRange: [0, 1], outputRange: ['-540deg', '0deg'] });

  return (
    <View
      style={{ width: size, height: size, alignSelf: 'center' }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View style={{ transform: [{ rotate }] }}>
        <Pattern seed={seed} size={size} />
      </Animated.View>
      {emoji ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: size / 2 - size * 0.14,
            top: size / 2 - size * 0.14,
            width: size * 0.28,
            height: size * 0.28,
            borderRadius: 999,
            backgroundColor: '#fffdf7',
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: '#000',
            shadowOpacity: 0.25,
            shadowRadius: 8,
            elevation: 4,
          }}
        >
          <Text style={{ fontSize: size * 0.13, lineHeight: size * 0.18 }}>{emoji}</Text>
        </View>
      ) : null}
    </View>
  );
}
