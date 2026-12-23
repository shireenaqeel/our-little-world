import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';

import type { Mood } from '@/features/world/mood';

const INK = '#1d1535';

function Cloud({ x = 0, y = 0, fill = '#ffffff' }: { x?: number; y?: number; fill?: string }) {
  return (
    <Path
      transform={`translate(${x} ${y})`}
      d="M10 30 a8 8 0 0 1 2-15.8 a11 11 0 0 1 21-2 a8.5 8.5 0 0 1 4 17.8 Z"
      fill={fill}
      stroke={INK}
      strokeWidth={2}
      strokeLinejoin="round"
    />
  );
}

function Sun({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  return (
    <G>
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4;
        return (
          <Path
            key={i}
            d={`M${cx + Math.cos(a) * (r + 3)} ${cy + Math.sin(a) * (r + 3)} L${cx + Math.cos(a) * (r + 8)} ${cy + Math.sin(a) * (r + 8)}`}
            stroke="#ff9f1c"
            strokeWidth={3}
            strokeLinecap="round"
          />
        );
      })}
      <Circle cx={cx} cy={cy} r={r} fill="#ffd23f" stroke={INK} strokeWidth={2} />
    </G>
  );
}

/** A small weather drawing for a mood. Decorative: callers give the label. */
export function WeatherIcon({ mood, size = 32 }: { mood: Mood; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 44 44" accessible={false} pointerEvents="none">
      {mood === 'sun' ? <Sun cx={22} cy={22} r={10} /> : null}
      {mood === 'part' ? (
        <G>
          <Sun cx={28} cy={14} r={8} />
          <Cloud x={-2} y={8} />
        </G>
      ) : null}
      {mood === 'rain' ? (
        <G>
          <Cloud x={1} y={-2} fill="#dbe7ff" />
          {[12, 21, 30].map((x) => (
            <Path
              key={x}
              d={`M${x} 32 l-3 7`}
              stroke="#2f7dff"
              strokeWidth={3}
              strokeLinecap="round"
            />
          ))}
        </G>
      ) : null}
      {mood === 'storm' ? (
        <G>
          <Cloud x={1} y={-3} fill="#b9b3d6" />
          <Path
            d="M23 26 L16 35 L22 35 L18 43 L29 31 L23 31 L26 26 Z"
            fill="#ffd23f"
            stroke={INK}
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
        </G>
      ) : null}
      {mood === 'rainbow' ? (
        <G>
          {['#ff4f8b', '#ff9f1c', '#ffd23f', '#2fb67c', '#2f7dff', '#8a5cf6'].map((c, i) => (
            <Path
              key={c}
              d={`M${5 + i * 2.6} 32 a${17 - i * 2.6} ${17 - i * 2.6} 0 0 1 ${34 - i * 5.2} 0`}
              stroke={c}
              strokeWidth={2.8}
              fill="none"
            />
          ))}
          <Cloud x={-6} y={14} />
        </G>
      ) : null}
      {mood === 'sleepy' ? (
        <G>
          <Path
            d="M26 8 a14 14 0 1 0 10 22 a11 11 0 1 1 -10 -22 Z"
            fill="#c7b8ff"
            stroke={INK}
            strokeWidth={2}
          />
          <SvgText x={28} y={20} fontSize={11} fontFamily="Figtree_700Bold" fill={INK}>
            z
          </SvgText>
          <SvgText x={34} y={12} fontSize={8} fontFamily="Figtree_700Bold" fill={INK}>
            z
          </SvgText>
        </G>
      ) : null}
    </Svg>
  );
}
