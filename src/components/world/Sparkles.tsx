import { useEffect, useState } from 'react';
import { Animated, Platform, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { Sparkle } from '@/features/avatar/moments';

export type Spark = { id: number; kind: Sparkle; x: number; y: number; delay: number };

const PATHS: Record<Exclude<Sparkle, 'z'>, { d: string; fill: string }> = {
  heart: {
    d: 'M12 21C4 15 1 11 1 7a5 5 0 0 1 11-2 5 5 0 0 1 11 2c0 4-3 8-11 14Z',
    fill: '#ff4f8b',
  },
  bigheart: {
    d: 'M12 21C4 15 1 11 1 7a5 5 0 0 1 11-2 5 5 0 0 1 11 2c0 4-3 8-11 14Z',
    fill: '#ff2e6e',
  },
  star: { d: 'M12 1l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1Z', fill: '#ffd23f' },
  note: { d: 'M9 3h11v4H12v10a4 4 0 1 1-3-4Z', fill: '#8a5cf6' },
};

function One({
  spark,
  size,
  onDone,
}: {
  spark: Spark;
  size: number;
  onDone: (id: number) => void;
}) {
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const run = Animated.timing(t, {
      toValue: 1,
      duration: 1500,
      delay: spark.delay,
      useNativeDriver: Platform.OS !== 'web',
    });
    run.start(() => onDone(spark.id));
    return () => run.stop();
    // Each sparkle runs once, from when it appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const s = spark.kind === 'bigheart' ? size * 1.4 : size;
  const drift = ((spark.id % 5) - 2) * size * 0.35;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: spark.x - s / 2,
        top: spark.y - s / 2,
        width: s,
        height: s,
        opacity: t.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0] }),
        transform: [
          { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, drift] }) },
          { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 2.6] }) },
          { scale: t.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.4, 1, 0.85] }) },
        ],
      }}
    >
      {spark.kind === 'z' ? (
        <Text style={{ fontSize: s * 0.9, fontWeight: '800', color: '#6b5b95' }}>z</Text>
      ) : (
        <Svg width={s} height={s} viewBox="0 0 24 24">
          <Path d={PATHS[spark.kind].d} fill={PATHS[spark.kind].fill} />
        </Svg>
      )}
    </Animated.View>
  );
}

/** Little hearts, stars and notes floating up from the avatars. `onDone` should keep its identity. */
export function Sparkles({
  sparks,
  size,
  onDone,
}: {
  sparks: Spark[];
  size: number;
  onDone: (id: number) => void;
}) {
  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}
    >
      {sparks.map((s) => (
        <One key={s.id} spark={s} size={size} onDone={onDone} />
      ))}
    </View>
  );
}
