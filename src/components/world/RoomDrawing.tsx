import { memo } from 'react';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  Pattern,
  Polygon,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';

import {
  DOORMAT,
  DUMBBELLS,
  FURNITURE,
  KETTLEBELL,
  JAR_ORIGIN,
  OBJECTS,
  P,
  PLANT_TOP,
  TAG_HEIGHT,
  VIEW,
  WALL_HEIGHT,
  boxFaces,
  leftWallMatrix,
  rightWallMatrix,
  tagWidth,
  up,
  type Box,
  type Pt,
} from '@/features/world/geometry';
import { TAG_LABELS } from '@/features/world/objects';
import type { RoomPalette } from '@/features/world/palette';

const INK = '#1d1535';
const pts = (a: Pt[]) => a.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

function BoxShape({ box, fill }: { box: Box; fill: string }) {
  const f = boxFaces(box);
  return (
    <G>
      <Polygon points={pts(f.left)} fill={fill} />
      <Polygon points={pts(f.left)} fill="#000000" opacity={0.2} />
      <Polygon points={pts(f.front)} fill={fill} />
      <Polygon points={pts(f.front)} fill="#000000" opacity={0.08} />
      <Polygon points={pts(f.top)} fill={fill} />
      <Polygon points={pts(f.top)} fill="#ffffff" opacity={0.18} />
    </G>
  );
}

export function Leaves({ count, big = true }: { count: number; big?: boolean }) {
  const n = Math.max(2, Math.min(13, count));
  return (
    <G>
      {Array.from({ length: n }, (_, i) => {
        const angle = -75 + (i * 150) / (n - 1);
        const len = (big ? 30 : 22) + (i % 3) * (big ? 8 : 6);
        return (
          <G key={i} transform={`rotate(${angle.toFixed(1)})`}>
            <Ellipse
              cx={0}
              cy={-len}
              rx={big ? 11 : 8.5}
              ry={len}
              fill={i % 2 ? '#2fbf71' : '#1f9e5a'}
              stroke="#145c36"
              strokeWidth={1.5}
            />
            <Path d={`M0 -4 L0 ${-len * 1.8}`} stroke="#145c36" strokeWidth={1.2} opacity={0.6} />
          </G>
        );
      })}
    </G>
  );
}

function Tag({ at, label }: { at: Pt; label: string }) {
  const [x, y] = at;
  const w = tagWidth(label);
  return (
    <G>
      <Rect x={x - w / 2} y={y - 13} width={w} height={TAG_HEIGHT} rx={12} fill={INK} />
      <Path d={`M${x - 5} ${y + 10} L${x} ${y + 16} L${x + 5} ${y + 10}`} fill={INK} />
      <SvgText
        x={x}
        y={y + 4}
        textAnchor="middle"
        fontFamily="Nunito_700Bold"
        fontSize={13}
        fill="#ffffff"
      >
        {label}
      </SvgText>
    </G>
  );
}

function StreakFlame({ at, weeks }: { at: Pt; weeks: number }) {
  const [x, y] = at;
  return (
    <G>
      <Path
        d={`M${x} ${y - 26} C${x + 14} ${y - 12} ${x + 14} ${y + 4} ${x} ${y + 8} C${x - 14} ${y + 4} ${x - 14} ${y - 10} ${x - 4} ${y - 16} C${x - 3} ${y - 8} ${x + 1} ${y - 10} ${x} ${y - 26} Z`}
        fill="#ff7a1a"
        stroke={INK}
        strokeWidth={2}
      />
      <Path
        d={`M${x} ${y - 10} C${x + 7} ${y - 2} ${x + 6} ${y + 5} ${x} ${y + 6} C${x - 6} ${y + 5} ${x - 6} ${y - 2} ${x} ${y - 10} Z`}
        fill="#ffd23f"
      />
      <Circle cx={x + 13} cy={y - 18} r={10} fill="#ffffff" stroke={INK} strokeWidth={2} />
      <SvgText
        x={x + 13}
        y={y - 14}
        textAnchor="middle"
        fontFamily="Nunito_700Bold"
        fontSize={11}
        fill={INK}
      >
        {weeks > 99 ? '99+' : weeks}
      </SvgText>
    </G>
  );
}

type Props = {
  width: number;
  height: number;
  palette: RoomPalette;
  /** Number shown on the wall calendar. */
  calendarNumber: number;
  leaves: number;
  /** Weeks in a row you've both trained; shows a flame on the rack when above zero. */
  gymStreak?: number;
  showTags: boolean;
};

/** The static room. Avatars are drawn on top of it by the stage. */
export const RoomDrawing = memo(function RoomDrawing({
  width,
  height,
  palette: c,
  calendarNumber,
  leaves,
  gymStreak = 0,
  showTags,
}: Props) {
  const L = P(0, 0);
  const T = P(1, 0);
  const R = P(1, 1);
  const B = P(0, 1);
  const H = WALL_HEIGHT;
  const cap = (p: Pt, dx: number): Pt => [p[0] + dx, p[1] - H - 6.4];
  const lamp = P(0.77, 0.08);
  const handle = [up(P(0.84, 0.21), 150), up(P(0.84, 0.21), 112)];
  const mat = DOORMAT;
  const sealAt = P(0.885, 0.82);

  return (
    <Svg
      width={width}
      height={height}
      viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`}
      pointerEvents="none"
    >
      <Defs>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={c.skyTop} />
          <Stop offset="1" stopColor={c.skyBottom} />
        </LinearGradient>
        <Pattern id="dots" width={26} height={26} patternUnits="userSpaceOnUse">
          <Circle cx={6} cy={6} r={3.2} fill={c.wallDots} />
          <Circle cx={19} cy={19} r={3.2} fill={c.wallDots} />
        </Pattern>
        <Pattern id="stripe" width={22} height={10} patternUnits="userSpaceOnUse">
          <Rect width={11} height={10} fill={c.wallDots} />
        </Pattern>
        <RadialGradient id="glow">
          <Stop offset="0" stopColor="#ffd678" stopOpacity={c.glow} />
          <Stop offset="1" stopColor="#ffd678" stopOpacity={0} />
        </RadialGradient>
      </Defs>

      <Ellipse cx={400} cy={600} rx={380} ry={40} fill="#000000" opacity={0.18} />

      {/* floor slab and tiles */}
      <Polygon points={pts([L, B, up(B, -22), up(L, -22)])} fill={c.slabLeft} />
      <Polygon points={pts([B, R, up(R, -22), up(B, -22)])} fill={c.slabRight} />
      {Array.from({ length: 49 }, (_, n) => {
        const i = n % 7;
        const j = Math.floor(n / 7);
        const q = 1 / 7;
        return (
          <Polygon
            key={n}
            points={pts([
              P(i * q, j * q),
              P((i + 1) * q, j * q),
              P((i + 1) * q, (j + 1) * q),
              P(i * q, (j + 1) * q),
            ])}
            fill={(i + j) % 2 ? c.floorA : c.floorB}
          />
        );
      })}

      {/* walls */}
      <Polygon points={pts([L, T, up(T, H), up(L, H)])} fill={c.wallLeft} />
      <G transform={leftWallMatrix(0, H)}>
        <Rect width={358} height={H} fill="url(#dots)" />
      </G>
      <Polygon points={pts([T, R, up(R, H), up(T, H)])} fill={c.wallRight} />
      <G transform={rightWallMatrix(0, H)}>
        <Rect y={200} width={358} height={H - 200} fill="url(#stripe)" opacity={0.7} />
        <Rect y={194} width={358} height={8} fill={c.wallCap} />
      </G>
      <Polygon points={pts([up(L, H), up(T, H), cap(T, -12.8), cap(L, -12.8)])} fill={c.wallCap} />
      <Polygon points={pts([up(T, H), up(R, H), cap(R, 12.8), cap(T, 12.8)])} fill={c.wallCap} />
      <Polygon
        points={pts([L, up(L, H), cap(L, -12.8), [L[0] - 12.8, L[1] - 6.4]])}
        fill={c.wallCap}
        opacity={0.8}
      />
      <Polygon
        points={pts([R, up(R, H), cap(R, 12.8), [R[0] + 12.8, R[1] - 6.4]])}
        fill={c.wallCap}
        opacity={0.6}
      />

      {/* window */}
      <G transform={leftWallMatrix(0.07, 262)}>
        <Rect width={104} height={118} rx={8} fill="#ffffff" />
        <Rect x={8} y={8} width={88} height={102} rx={4} fill="url(#sky)" />
        {c.night ? (
          <G>
            <Circle cx={68} cy={34} r={11} fill="#fff4c2" />
            <Circle cx={74} cy={30} r={10} fill={c.skyTop} />
            {[
              [22, 24],
              [40, 50],
              [18, 70],
              [84, 80],
              [56, 92],
              [30, 96],
            ].map(([x, y]) => (
              <Circle key={`${x}-${y}`} cx={x} cy={y} r={1.8} fill="#ffffff" />
            ))}
          </G>
        ) : (
          <G>
            <Circle cx={70} cy={34} r={13} fill="#ffd23f" />
            <Ellipse cx={34} cy={78} rx={22} ry={9} fill="#ffffff" opacity={0.9} />
          </G>
        )}
        <Path d="M52 8 V110 M8 59 H96" stroke="#ffffff" strokeWidth={5} />
        <Path
          d="M-6 -4 Q14 60 0 124 L-10 124 L-10 -4 Z M110 -4 Q90 60 104 124 L114 124 L114 -4 Z"
          fill="#ff4f8b"
        />
      </G>

      {/* photo wall */}
      <G transform={leftWallMatrix(0.47, 270)}>
        {(
          [
            [0, 18, -6, '#ff9a5c'],
            [52, 4, 5, '#7fd0ff'],
            [104, 22, -3, '#2fb67c'],
            [26, 82, 4, '#ffd23f'],
            [80, 74, -5, '#ff8fc7'],
            [134, 90, 6, '#8a5cf6'],
          ] as const
        ).map(([x, y, r, fill]) => (
          <G key={`${x}-${y}`} transform={`translate(${x} ${y}) rotate(${r} 22 26)`}>
            <Rect width={44} height={52} fill="#ffffff" />
            <Rect x={5} y={5} width={34} height={32} fill={fill} />
            <Circle cx={16} cy={16} r={5} fill="#ffffff" opacity={0.7} />
            <Path d="M5 37 L18 24 L28 32 L39 22 V37 Z" fill={INK} opacity={0.25} />
          </G>
        ))}
        <Path d="M-6 6 Q90 -14 186 14" fill="none" stroke={INK} strokeWidth={1.5} />
      </G>

      {/* calendar */}
      <G transform={rightWallMatrix(0.3, 262)}>
        <Rect width={62} height={70} rx={6} fill="#ffffff" />
        <Rect width={62} height={18} rx={6} fill="#ff5a5f" />
        <SvgText
          x={31}
          y={56}
          textAnchor="middle"
          fontFamily="Fraunces_600SemiBold"
          fontSize={32}
          fill={INK}
        >
          {String(calendarNumber)}
        </SvgText>
        <Circle cx={16} cy={4} r={3} fill={INK} />
        <Circle cx={46} cy={4} r={3} fill={INK} />
      </G>

      {/* chore board */}
      <G transform={rightWallMatrix(0.5, 240)}>
        <Rect width={92} height={70} rx={5} fill="#d9a066" stroke="#9c6a37" strokeWidth={5} />
        {(
          [
            [10, 10, '#ffffff'],
            [48, 8, '#ffd23f'],
            [14, 40, '#ff8fc7'],
            [52, 38, '#9fe3c4'],
          ] as const
        ).map(([x, y, fill]) => (
          <G key={`${x}-${y}`}>
            <Rect x={x} y={y} width={30} height={22} fill={fill} />
            <Circle cx={x + 15} cy={y + 3} r={2.4} fill="#ff4f8b" />
          </G>
        ))}
      </G>

      {/* door */}
      <G transform={rightWallMatrix(0.74, 212)}>
        <Rect width={72} height={212} rx={6} fill="#2346ff" />
        <Rect x={10} y={14} width={52} height={70} rx={4} fill="#ffffff" opacity={0.18} />
        <Rect x={10} y={100} width={52} height={90} rx={4} fill="#ffffff" opacity={0.18} />
        <Circle cx={60} cy={110} r={5} fill="#ffd23f" />
        <Rect x={18} y={92} width={34} height={6} rx={3} fill={INK} />
      </G>

      {/* doormat with letters */}
      <Polygon points={pts(mat)} fill="#ffd23f" />
      <Polygon points={pts(mat)} fill="#c98a1a" opacity={0.25} />
      {(
        [
          [0.83, 0.78, '#ffffff'],
          [0.86, 0.84, '#ffe3ee'],
          [0.88, 0.79, '#ffffff'],
        ] as const
      ).map(([u, v, fill]) => (
        <Polygon
          key={`${u}-${v}`}
          points={pts([P(u, v), P(u + 0.05, v), P(u + 0.05, v + 0.06), P(u, v + 0.06)])}
          fill={fill}
          stroke={INK}
          strokeWidth={1.5}
        />
      ))}
      <Circle cx={sealAt[0]} cy={sealAt[1]} r={5} fill="#ff4f8b" />

      {/* rug */}
      <Polygon
        points={pts([P(0.28, 0.27), P(0.74, 0.27), P(0.74, 0.62), P(0.28, 0.62)])}
        fill="#ff4f8b"
      />
      <Polygon
        points={pts([P(0.31, 0.3), P(0.71, 0.3), P(0.71, 0.59), P(0.31, 0.59)])}
        fill="none"
        stroke="#ffd6e8"
        strokeWidth={4}
        strokeDasharray="10 8"
      />

      {/* plant */}
      <BoxShape box={FURNITURE.plantPot} fill="#e2733f" />
      <G transform={`translate(${PLANT_TOP[0]} ${PLANT_TOP[1]})`}>
        <Leaves count={leaves} />
      </G>

      {/* sofa */}
      <BoxShape box={{ u: 0.27, v: 0, w: 0.43, d: 0.045, h: 86 }} fill="#ffd23f" />
      <BoxShape box={{ u: 0.27, v: 0.045, w: 0.43, d: 0.11, h: 34 }} fill="#ffd23f" />
      <BoxShape box={{ u: 0.24, v: 0, w: 0.03, d: 0.16, h: 54 }} fill="#f2c12e" />
      <BoxShape box={{ u: 0.7, v: 0, w: 0.03, d: 0.16, h: 54 }} fill="#f2c12e" />
      <BoxShape box={{ u: 0.31, v: 0.05, w: 0.16, d: 0.06, h: 18, z: 34 }} fill="#2346ff" />
      <BoxShape box={{ u: 0.5, v: 0.05, w: 0.16, d: 0.06, h: 18, z: 34 }} fill="#ff8fc7" />

      {/* lamp */}
      <Circle cx={lamp[0]} cy={lamp[1] - 150} r={150} fill="url(#glow)" />
      <Ellipse cx={lamp[0]} cy={lamp[1]} rx={16} ry={7} fill={INK} />
      <Rect x={lamp[0] - 2.5} y={lamp[1] - 150} width={5} height={150} fill={INK} />
      <Path
        d={`M${lamp[0] - 24} ${lamp[1] - 140} L${lamp[0] + 24} ${lamp[1] - 140} L${lamp[0] + 14} ${lamp[1] - 182} L${lamp[0] - 14} ${lamp[1] - 182} Z`}
        fill="#fff1c9"
        stroke={INK}
        strokeWidth={2}
      />

      {/* fridge with notes, and the jar on top */}
      <BoxShape box={FURNITURE.fridge} fill="#e8f3ff" />
      <Polygon
        points={pts([
          up(P(0.84, 0.04), 118),
          up(P(0.84, 0.24), 118),
          up(P(0.84, 0.24), 116),
          up(P(0.84, 0.04), 116),
        ])}
        fill="#8aa6c4"
      />
      {(
        [
          [0.06, 150, '#ffd23f'],
          [0.15, 132, '#ff8fc7'],
          [0.1, 96, '#9fe3c4'],
        ] as const
      ).map(([v, h, fill]) => {
        const a = up(P(0.84, v), h);
        const b = up(P(0.84, v + 0.05), h);
        return (
          <Polygon
            key={`${v}`}
            points={pts([a, b, [b[0], b[1] + 20], [a[0], a[1] + 20]])}
            fill={fill}
          />
        );
      })}
      <Path
        d={`M${handle[0]![0]} ${handle[0]![1]} L${handle[1]![0]} ${handle[1]![1]}`}
        stroke="#8aa6c4"
        strokeWidth={5}
        strokeLinecap="round"
      />
      <G transform={`translate(${JAR_ORIGIN[0]} ${JAR_ORIGIN[1]})`}>
        <Rect
          x={0}
          y={8}
          width={32}
          height={38}
          rx={9}
          fill="#dff6ff"
          stroke={INK}
          strokeWidth={2}
        />
        {(
          [
            [8, 30, '#ff4f8b'],
            [18, 34, '#ffd23f'],
            [12, 22, '#2fb67c'],
            [22, 24, '#2346ff'],
          ] as const
        ).map(([x, y, fill]) => (
          <Rect
            key={`${x}-${y}`}
            x={x}
            y={y}
            width={8}
            height={6}
            rx={1}
            fill={fill}
            transform={`rotate(${x * 3} ${x} ${y})`}
          />
        ))}
        <Rect
          x={-2}
          y={2}
          width={36}
          height={9}
          rx={3}
          fill="#ff4f8b"
          stroke={INK}
          strokeWidth={2}
        />
      </G>

      {/* gym corner: dumbbell rack, kettlebell and the streak flame */}
      <BoxShape box={FURNITURE.rack} fill="#3a3f58" />
      <BoxShape box={{ ...FURNITURE.rack, h: 4, z: 26 }} fill="#6b7290" />
      {DUMBBELLS.map(([x, y], i) => {
        const plate = ['#ff4f8b', '#2346ff', '#ffd23f', '#2fb67c'][i]!;
        return (
          <G key={i}>
            <Path
              d={`M${x - 9} ${y + 4.5} L${x + 9} ${y - 4.5}`}
              stroke={INK}
              strokeWidth={3}
              strokeLinecap="round"
            />
            <Ellipse
              cx={x - 9}
              cy={y + 4.5}
              rx={4.5}
              ry={7}
              fill={plate}
              stroke={INK}
              strokeWidth={1.5}
            />
            <Ellipse
              cx={x + 9}
              cy={y - 4.5}
              rx={4.5}
              ry={7}
              fill={plate}
              stroke={INK}
              strokeWidth={1.5}
            />
          </G>
        );
      })}
      <Ellipse
        cx={KETTLEBELL[0]}
        cy={KETTLEBELL[1] + 2}
        rx={14}
        ry={5}
        fill="#000000"
        opacity={0.15}
      />
      <Path
        d={`M${KETTLEBELL[0] - 7} ${KETTLEBELL[1] - 20} Q${KETTLEBELL[0]} ${KETTLEBELL[1] - 34} ${KETTLEBELL[0] + 7} ${KETTLEBELL[1] - 20}`}
        stroke={INK}
        strokeWidth={4}
        fill="none"
      />
      <Circle cx={KETTLEBELL[0]} cy={KETTLEBELL[1] - 9} r={12} fill={INK} />
      <Circle cx={KETTLEBELL[0] - 4} cy={KETTLEBELL[1] - 13} r={3} fill="#ffffff" opacity={0.35} />
      {gymStreak > 0 ? <StreakFlame at={up(P(0.08, 0.56), 58)} weeks={gymStreak} /> : null}

      {/* coffee table with the date deck */}
      <BoxShape box={FURNITURE.table} fill="#c9834f" />
      <BoxShape box={FURNITURE.deck} fill="#ffffff" />
      <BoxShape box={{ u: 0.475, v: 0.392, w: 0.07, d: 0.045, h: 4, z: 37 }} fill="#ff4f8b" />

      {showTags ? OBJECTS.map((o) => <Tag key={o.id} at={o.tag} label={TAG_LABELS[o.id]} />) : null}
    </Svg>
  );
});
