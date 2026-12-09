import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { Text } from '@/components/ui/Text';
import { envelope } from '@/features/letters/api';

type Props = {
  style: string;
  /** Shown on the front, like "To Alex". */
  label?: string;
  locked?: boolean;
  opened?: boolean;
  width?: number;
};

/** A drawn envelope in one of the letter styles. Decorative; callers label it. */
export function Envelope({ style, label, locked, opened, width = 280 }: Props) {
  const e = envelope(style);
  const h = width * 0.62;
  const w = width;
  return (
    <View
      style={{ width: w, height: h, alignSelf: 'center' }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
        <Rect
          x={1}
          y={1}
          width={w - 2}
          height={h - 2}
          rx={3}
          fill={e.paper}
          stroke={e.ink}
          strokeOpacity={0.25}
        />
        <Path
          d={`M1 ${h - 1} L${w / 2} ${h * 0.5} L${w - 1} ${h - 1}`}
          fill="none"
          stroke={e.ink}
          strokeOpacity={0.2}
          strokeWidth={1.5}
        />
        {opened ? (
          <Path
            d={`M1 1 L${w / 2} ${-h * 0.35} L${w - 1} 1`}
            fill={e.paper}
            stroke={e.ink}
            strokeOpacity={0.25}
          />
        ) : (
          <Path
            d={`M1 1 L${w / 2} ${h * 0.55} L${w - 1} 1`}
            fill={e.paper}
            stroke={e.ink}
            strokeOpacity={0.3}
            strokeWidth={1.5}
          />
        )}
        {style === 'starry'
          ? [
              [0.12, 0.2],
              [0.85, 0.18],
              [0.2, 0.75],
              [0.78, 0.8],
              [0.62, 0.12],
            ].map(([x, y], i) => <Circle key={i} cx={w * x!} cy={h * y!} r={2} fill={e.seal} />)
          : null}
        {style === 'floral'
          ? [
              [0.1, 0.82],
              [0.9, 0.78],
            ].map(([x, y], i) => (
              <Circle key={i} cx={w * x!} cy={h * y!} r={9} fill={e.seal} opacity={0.35} />
            ))
          : null}
        {!opened ? <Circle cx={w / 2} cy={h * 0.55} r={w * 0.07} fill={e.seal} /> : null}
      </Svg>
      {!opened ? (
        <View
          style={{
            position: 'absolute',
            left: w / 2 - 12,
            top: h * 0.55 - 12,
            width: 24,
            height: 24,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name={locked ? 'lock-closed' : 'heart'} size={16} color="#fffaf0" />
        </View>
      ) : null}
      {label ? (
        <Text
          variant="small"
          strong
          style={{
            position: 'absolute',
            bottom: h * 0.1,
            left: 0,
            right: 0,
            textAlign: 'center',
            color: e.ink,
          }}
        >
          {label}
        </Text>
      ) : null}
    </View>
  );
}
