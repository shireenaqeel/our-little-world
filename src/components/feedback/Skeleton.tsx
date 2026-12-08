import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, type DimensionValue } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

type SkeletonProps = { width?: DimensionValue; height?: number; radius?: number };

export function Skeleton({ width = '100%', height = 16, radius }: SkeletonProps) {
  const { colors, radii } = useTheme();
  const [opacity] = useState(() => new Animated.Value(0.6));
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduceMotion)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 700,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(opacity, {
          toValue: 0.6,
          duration: 700,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reduceMotion]);

  return (
    <Animated.View
      accessibilityLabel="Loading"
      style={{
        width,
        height,
        borderRadius: radius ?? radii.sm,
        backgroundColor: colors.surfaceAlt,
        opacity,
      }}
    />
  );
}
