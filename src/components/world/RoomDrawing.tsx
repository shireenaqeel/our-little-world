import { memo, useEffect, useId, useState } from 'react';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  Image as SvgImage,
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
  type ObjectId,
  type Pt,
} from '@/features/world/geometry';
import { TAG_LABELS } from '@/features/world/objects';
import { floweredSlots, leafCount } from '@/features/world/plant';
import { BLOOM_ART, LAMP_LIT, LEAF_ART, ROOM_ART, type ArtLayer } from '@/features/world/room-art';
import type { RoomLighting, RoomTheme, RugShape } from '@/features/world/room-themes';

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

const BLOOM_COLORS = ['#ff7eb6', '#ffd166', '#c39bff', '#ff9e6d', '#7fd8ff', '#ff6b8b'];

/** The plant's leaves, and flowers on the tips once it has grown enough. */
export function Leaves({
  count,
  blooms = 0,
  big = true,
}: {
  count: number;
  blooms?: number;
  big?: boolean;
}) {
  const n = leafCount(count);
  const flowered = floweredSlots(n, blooms);
  return (
    <G>
      {Array.from({ length: n }, (_, i) => {
        const angle = -75 + (i * 150) / (n - 1);
        const len = (big ? 30 : 22) + (i % 3) * (big ? 8 : 6);
        const r = big ? 6 : 4.5;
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
            {flowered.has(i) ? (
              <G transform={`translate(0 ${-len * 2})`}>
                {[0, 72, 144, 216, 288].map((a) => (
                  <Circle
                    key={a}
                    cx={Math.cos((a * Math.PI) / 180) * r}
                    cy={Math.sin((a * Math.PI) / 180) * r}
                    r={r}
                    fill={BLOOM_COLORS[i % BLOOM_COLORS.length]}
                    stroke="#7a2f52"
                    strokeWidth={0.8}
                  />
                ))}
                <Circle r={r * 0.75} fill="#fff3b0" stroke="#7a2f52" strokeWidth={0.8} />
              </G>
            ) : null}
          </G>
        );
      })}
    </G>
  );
}

function Art({ layer }: { layer: ArtLayer }) {
  return (
    <SvgImage
      href={layer.src}
      x={layer.x}
      y={layer.y}
      width={layer.w}
      height={layer.h}
      preserveAspectRatio="none"
    />
  );
}

/** The rendered plant: one picture per leaf, so it can grow a leaf at a time. */
function PlantArt({ leaves, blooms }: { leaves: number; blooms: number }) {
  const n = leafCount(leaves);
  const flowered = floweredSlots(n, blooms);
  return (
    <G>
      {LEAF_ART.filter((l) => l.slot < n).map((l) => (
        <Art key={l.slot} layer={l} />
      ))}
      {[...flowered].map((slot) =>
        BLOOM_ART[slot] ? <Art key={slot} layer={BLOOM_ART[slot]} /> : null,
      )}
    </G>
  );
}

function CalendarNumber({ value }: { value: number }) {
  return (
    <SvgText
      x={31}
      y={56}
      textAnchor="middle"
      fontFamily="Fraunces_600SemiBold"
      fontSize={32}
      fill={INK}
    >
      {String(value)}
    </SvgText>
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

const SOFA = { u: 0.24, v: 0, w: 0.49, d: 0.16 };

/** Wallpaper for the left wall (`upper`) and the lower half of the right wall (`lower`). */
function WallPatterns({ theme: c, uid }: { theme: RoomTheme; uid: string }) {
  const upper = {
    dots: (
      <Pattern id={`upper${uid}`} width={26} height={26} patternUnits="userSpaceOnUse">
        <Circle cx={6} cy={6} r={3.2} fill={c.pattern} />
        <Circle cx={19} cy={19} r={3.2} fill={c.pattern} />
      </Pattern>
    ),
    floral: (
      <Pattern id={`upper${uid}`} width={52} height={52} patternUnits="userSpaceOnUse">
        {(
          [
            [13, 13, 1.35],
            [39, 39, 1.1],
          ] as const
        ).map(([x, y, k]) => (
          <G key={x} transform={`translate(${x} ${y}) scale(${k})`}>
            {[0, 72, 144, 216, 288].map((a) => (
              <Ellipse
                key={a}
                cx={0}
                cy={-4.5}
                rx={2.6}
                ry={4}
                fill={c.pattern}
                transform={`rotate(${a})`}
              />
            ))}
            <Circle r={2.2} fill="#f2c46b" />
          </G>
        ))}
        <Ellipse cx={33} cy={10} rx={4} ry={1.8} fill="#9cb58f" transform="rotate(-30 33 10)" />
        <Ellipse cx={11} cy={33} rx={4} ry={1.8} fill="#9cb58f" transform="rotate(25 11 33)" />
      </Pattern>
    ),
    brick: (
      <Pattern id={`upper${uid}`} width={44} height={24} patternUnits="userSpaceOnUse">
        <Rect x={1} y={1} width={42} height={10} fill={c.pattern} opacity={0.35} />
        <Rect x={-21} y={13} width={42} height={10} fill={c.pattern} opacity={0.55} />
        <Rect x={23} y={13} width={42} height={10} fill={c.pattern} opacity={0.25} />
        <Path
          d="M0 12 H44 M0 24 H44 M44 0 V12 M22 12 V24"
          stroke="#e8d5c9"
          strokeWidth={1.6}
          opacity={0.55}
        />
      </Pattern>
    ),
    hearts: (
      <Pattern id={`upper${uid}`} width={40} height={40} patternUnits="userSpaceOnUse">
        {(
          [
            [10, 10],
            [30, 30],
          ] as const
        ).map(([x, y]) => (
          <Path
            key={x}
            d={`M${x} ${y + 5} C${x - 9} ${y - 1} ${x - 4} ${y - 8} ${x} ${y - 3} C${x + 4} ${y - 8} ${x + 9} ${y - 1} ${x} ${y + 5} Z`}
            fill={c.pattern}
          />
        ))}
      </Pattern>
    ),
    jaali: (
      <Pattern id={`upper${uid}`} width={28} height={28} patternUnits="userSpaceOnUse">
        <Path d="M14 0 L28 14 L14 28 L0 14 Z" stroke={c.pattern} strokeWidth={2} fill="none" />
        <Circle cx={14} cy={14} r={3} fill={c.pattern} />
        <Circle cx={0} cy={0} r={2} fill={c.pattern} />
        <Circle cx={28} cy={28} r={2} fill={c.pattern} />
      </Pattern>
    ),
    waves: (
      <Pattern id={`upper${uid}`} width={40} height={22} patternUnits="userSpaceOnUse">
        <Path d="M0 11 Q10 3 20 11 T40 11" stroke={c.pattern} strokeWidth={3} fill="none" />
      </Pattern>
    ),
  }[c.leftPattern];

  const lower = {
    stripe: (
      <Pattern id={`lower${uid}`} width={22} height={10} patternUnits="userSpaceOnUse">
        <Rect width={11} height={10} fill={c.pattern} />
      </Pattern>
    ),
    panels: (
      <Pattern id={`lower${uid}`} width={60} height={100} patternUnits="userSpaceOnUse">
        <Rect x={7} y={14} width={46} height={68} rx={3} fill="#ffffff" opacity={0.18} />
        <Rect
          x={7}
          y={14}
          width={46}
          height={68}
          rx={3}
          fill="none"
          stroke="#000000"
          strokeOpacity={0.14}
          strokeWidth={2}
        />
      </Pattern>
    ),
    boards: (
      <Pattern id={`lower${uid}`} width={18} height={10} patternUnits="userSpaceOnUse">
        <Rect width={18} height={10} fill="#000000" opacity={0.12} />
        <Path d="M0 0 V10" stroke="#000000" strokeOpacity={0.3} strokeWidth={1.5} />
      </Pattern>
    ),
    brick: (
      <Pattern id={`lower${uid}`} width={44} height={24} patternUnits="userSpaceOnUse">
        <Rect x={1} y={1} width={42} height={10} fill={c.pattern} opacity={0.5} />
        <Rect x={-21} y={13} width={42} height={10} fill={c.pattern} opacity={0.5} />
        <Rect x={23} y={13} width={42} height={10} fill={c.pattern} opacity={0.5} />
      </Pattern>
    ),
  }[c.lowerWall];

  return (
    <>
      {upper}
      {lower}
    </>
  );
}

function Floor({ theme: c }: { theme: RoomTheme }) {
  if (c.floor === 'checker') {
    return (
      <G>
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
      </G>
    );
  }
  // Planks running along the left wall, with staggered joints.
  const rows = 10;
  const pieces: { u0: number; u1: number; v0: number; v1: number; k: number }[] = [];
  for (let j = 0; j < rows; j++) {
    const shift = ((j * 0.37) % 1) * 0.34;
    let u = 0;
    let k = j;
    for (let edge = shift || 0.34; u < 1; edge += 0.34) {
      const u1 = Math.min(1, edge);
      pieces.push({ u0: u, u1, v0: j / rows, v1: (j + 1) / rows, k: k++ });
      u = u1;
    }
  }
  return (
    <G>
      {pieces.map((pc, n) => (
        <Polygon
          key={n}
          points={pts([P(pc.u0, pc.v0), P(pc.u1, pc.v0), P(pc.u1, pc.v1), P(pc.u0, pc.v1)])}
          fill={pc.k % 3 === 0 ? c.floorB : c.floorA}
          stroke={c.slabRight}
          strokeOpacity={0.35}
          strokeWidth={1}
        />
      ))}
    </G>
  );
}

const STARS = [
  [22, 24],
  [40, 46],
  [16, 62],
  [86, 52],
  [58, 30],
  [30, 40],
] as const;

/**
 * Seconds since the room appeared, ticking a few times a second while `on`.
 * Only the small parts that move use it, so the rest of the room isn't redrawn.
 */
function useTick(on: boolean, fps = 10) {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!on) return;
    const start = Date.now();
    const id = setInterval(() => setT((Date.now() - start) / 1000), 1000 / fps);
    return () => clearInterval(id);
  }, [on, fps]);
  return on ? t : 0;
}

const CITY = [
  [8, 70, 16, 42],
  [25, 56, 15, 56],
  [41, 76, 18, 36],
  [60, 48, 15, 64],
  [76, 66, 20, 46],
] as const;

const RAIN = Array.from({ length: 22 }, (_, i) => [(i * 37) % 92, (i * 53) % 110] as const);

/** What you see through the window, by theme and time of day. */
function WindowView({
  view,
  lighting: lit,
  animate,
}: {
  view: RoomTheme['view'];
  lighting: RoomLighting;
  animate: boolean;
}) {
  const night = lit.phase === 'night';
  const moves =
    animate &&
    (view === 'rain' ||
      view === 'sea' ||
      (view === 'sky' && lit.phase === 'day') ||
      (view === 'city' && lit.lightsOn));
  const t = useTick(moves);
  const drift = ((t * 4) % 130) - 30;
  const sky =
    lit.phase === 'night' ? (
      <G>
        <Circle cx={68} cy={30} r={10} fill="#fff4c2" />
        <Circle cx={73} cy={26} r={9} fill={lit.skyTop} />
        {STARS.map(([x, y]) => (
          <Circle key={`${x}-${y}`} cx={x} cy={y} r={1.6} fill="#ffffff" />
        ))}
      </G>
    ) : lit.phase === 'dusk' ? (
      <Circle cx={34} cy={66} r={13} fill="#ffb347" opacity={0.95} />
    ) : lit.phase === 'dawn' ? (
      <Circle cx={72} cy={62} r={12} fill="#ffe08a" />
    ) : (
      <G>
        <Circle cx={70} cy={30} r={12} fill="#ffd23f" />
        <G transform={`translate(${animate ? drift : 0} 0)`}>
          <Ellipse cx={32} cy={42} rx={16} ry={6} fill="#ffffff" opacity={0.9} />
          <Ellipse cx={42} cy={38} rx={10} ry={6} fill="#ffffff" opacity={0.9} />
        </G>
      </G>
    );
  const swell = Math.sin(t * 1.4);
  const ground = {
    sky: <Ellipse cx={30} cy={92} rx={22} ry={8} fill="#ffffff" opacity={night ? 0.15 : 0.85} />,
    garden: (
      <G>
        <Path d="M8 90 Q32 74 58 88 T100 84 V112 H8 Z" fill={night ? '#22392d' : '#7cc96f'} />
        <Path d="M8 100 Q40 88 70 100 T100 96 V112 H8 Z" fill={night ? '#1a2e24' : '#5fb05a'} />
        <Rect x={27} y={70} width={4} height={18} fill={night ? '#2a1f18' : '#7a5235'} />
        <Circle cx={29} cy={66} r={11} fill={night ? '#1f3a2b' : '#3f9a4f'} />
      </G>
    ),
    city: (
      <G>
        {CITY.map(([x, y, w, h]) => (
          <G key={x}>
            <Rect
              x={x}
              y={y}
              width={w}
              height={h}
              fill={night ? '#171b33' : lit.phase === 'dusk' ? '#3b2d52' : '#6b7a99'}
            />
            {lit.lightsOn
              ? [0, 1, 2, 3].map((r) =>
                  [0, 1].map((col) => {
                    // A light now and then switches on or off.
                    const k = (x + r * 7 + col * 3) % 11;
                    const on = ((x + r + col) % 3 !== 0) !== (k === Math.floor(t / 1.5) % 11);
                    return on ? (
                      <Rect
                        key={`${r}-${col}`}
                        x={x + 3 + col * 6}
                        y={y + 5 + r * 9}
                        width={3}
                        height={4}
                        fill="#ffd978"
                      />
                    ) : null;
                  }),
                )
              : null}
          </G>
        ))}
      </G>
    ),
    sea: (
      <G>
        <Rect
          x={8}
          y={74}
          width={88}
          height={38}
          fill={night ? '#132a52' : lit.phase === 'dusk' ? '#6b4f8c' : '#2f8fd0'}
        />
        <Path d="M8 74 H96" stroke="#ffffff" strokeOpacity={0.5} strokeWidth={1.5} />
        <Path
          d="M14 88 q6 -3 12 0 M50 96 q6 -3 12 0 M70 84 q5 -3 10 0"
          stroke="#ffffff"
          strokeOpacity={0.5}
          strokeWidth={1.5}
          fill="none"
          transform={`translate(${(swell * 3).toFixed(2)} 0)`}
        />
        <G transform={`translate(0 ${(Math.sin(t * 1.1) * 1.2).toFixed(2)})`}>
          <Path d="M60 72 L60 52 L72 72 Z" fill="#ffffff" opacity={night ? 0.4 : 0.95} />
          <Path d="M54 73 H76 L72 78 H58 Z" fill={night ? '#2a2f45' : '#c0563f'} />
        </G>
      </G>
    ),
    rain: (
      <G>
        <Rect
          x={0}
          y={0}
          width={104}
          height={118}
          fill={night ? '#0b1324' : '#5d7286'}
          opacity={0.55}
        />
        <Path d="M8 84 Q30 70 52 80 T100 74 V112 H8 Z" fill={night ? '#1b2a2c' : '#4f7d6a'} />
        <Path d="M8 96 Q36 86 66 96 T100 92 V112 H8 Z" fill={night ? '#142224' : '#3f6c59'} />
        <Rect x={74} y={66} width={4} height={22} fill={night ? '#1b1712' : '#4a3a2a'} />
        <Circle cx={76} cy={60} r={13} fill={night ? '#183026' : '#356b4d'} />
        {RAIN.map(([x, y0], i) => {
          const y = (y0 + t * 70) % 118;
          return (
            <Path
              key={i}
              d={`M${8 + x} ${y.toFixed(1)} l-3 9`}
              stroke="#e6f0f7"
              strokeOpacity={night ? 0.35 : 0.7}
              strokeWidth={1.2}
              strokeLinecap="round"
            />
          );
        })}
      </G>
    ),
  }[view];
  return (
    <G>
      {sky}
      {ground}
    </G>
  );
}

/** The rug's outline on the floor, `inset` in from its edge. */
function rugOutline(shape: RugShape, inset = 0): Pt[] {
  const [cu, cv, a, b] = [0.51, 0.445, 0.23 - inset, 0.175 - inset];
  if (shape === 'rect') {
    return [P(cu - a, cv - b), P(cu + a, cv - b), P(cu + a, cv + b), P(cu - a, cv + b)];
  }
  return Array.from({ length: 96 }, (_, i) => {
    const th = (i / 96) * Math.PI * 2;
    // Cloud: scalloped edge. Oval: a plain ellipse.
    const k = shape === 'cloud' ? 0.9 + 0.1 * Math.abs(Math.cos(5 * th)) : 1;
    return P(cu + a * k * Math.cos(th), cv + b * k * Math.sin(th));
  });
}

const BULB_COLOURS = ['#ffd23f', '#ff8fc7', '#9fe3c4', '#ffb26b', '#b8e2ff'];

/** Fairy light bulbs along the top of the left wall, in that wall's coordinates. */
const FAIRY_BULBS: Pt[] = Array.from({ length: 15 }, (_, i) => {
  const x = 10 + i * 24;
  const t = ((x - 8) % 115) / 115;
  return [x, 14 + 48 * t * (1 - t)];
});

const NEON_HEART = 'M30 46 C6 30 4 12 16 6 C24 2 30 8 30 14 C30 8 36 2 44 6 C56 12 54 30 30 46 Z';

/** Decorations on the walls that some themes have. */
function WallExtras({
  theme: c,
  lighting: lit,
  rendered,
}: {
  theme: RoomTheme;
  lighting: RoomLighting;
  /** True when the rendered art already shows everything but the neon. */
  rendered: boolean;
}) {
  const has = (e: RoomTheme['extras'][number]) =>
    c.extras.includes(e) && (!rendered || e === 'neon');
  return (
    <G>
      {has('fairyLights') ? (
        <G transform={leftWallMatrix(0, WALL_HEIGHT)}>
          <Path
            d="M8 14 Q65 38 123 14 Q180 38 238 14 Q295 38 353 14"
            stroke={INK}
            strokeOpacity={0.55}
            strokeWidth={1.2}
            fill="none"
          />
          {FAIRY_BULBS.map(([x, y], i) => (
            <Circle
              key={i}
              cx={x}
              cy={y + 3}
              r={3}
              fill={lit.lightsOn ? '#fff6c7' : BULB_COLOURS[i % BULB_COLOURS.length]}
            />
          ))}
        </G>
      ) : null}
      {has('bunting') ? (
        <G transform={rightWallMatrix(0, WALL_HEIGHT)}>
          <Path
            d="M6 12 Q130 30 254 12"
            stroke={INK}
            strokeOpacity={0.45}
            strokeWidth={1.2}
            fill="none"
          />
          {Array.from({ length: 11 }, (_, i) => {
            const x = 12 + i * 22;
            const t = (x - 6) / 248;
            const y = 12 + 36 * t * (1 - t);
            const fill = [c.pillows[0], c.pillows[1], c.rug, c.curtain][i % 4];
            return (
              <Path key={i} d={`M${x - 8} ${y} L${x + 8} ${y} L${x} ${y + 16} Z`} fill={fill} />
            );
          })}
        </G>
      ) : null}
      {has('neon') ? (
        <G transform={rightWallMatrix(0.05, 292)}>
          <Rect x={-4} y={-2} width={68} height={56} rx={8} fill="#000000" opacity={0.18} />
          <Path
            d={NEON_HEART}
            stroke={lit.lightsOn ? '#ff5fae' : '#8a4a6c'}
            strokeWidth={3.5}
            fill="none"
            strokeLinejoin="round"
          />
        </G>
      ) : null}
      {has('shelf') ? (
        <G transform={rightWallMatrix(0.04, 178)}>
          <Rect x={0} y={0} width={86} height={6} rx={2} fill={c.table} />
          <Rect x={0} y={5} width={86} height={3} fill="#000000" opacity={0.2} />
          <Rect x={8} y={-14} width={14} height={14} rx={2} fill={c.pot} />
          <Circle cx={12} cy={-18} r={6} fill="#3f9a4f" />
          <Circle cx={19} cy={-20} r={5} fill="#57b062" />
          <Rect x={34} y={-22} width={6} height={22} fill={c.pillows[0]} />
          <Rect x={41} y={-19} width={6} height={19} fill={c.pillows[1]} />
          <Rect x={48} y={-24} width={6} height={24} fill={c.rug} />
          <Rect x={64} y={-12} width={12} height={12} rx={6} fill={c.pot} />
          <Path
            d="M70 -12 Q62 -26 66 -30 M70 -12 Q76 -28 80 -24"
            stroke="#3f9a4f"
            strokeWidth={2.5}
            fill="none"
          />
        </G>
      ) : null}
    </G>
  );
}

/** Where the Monsoon theme's lantern hangs (it's in the rendered art). */
const LANTERN = up(P(0.415, 0.055), 210);

/** Lights that shine through the evening and night wash. */
function WallLights({
  theme: c,
  uid,
  animate,
}: {
  theme: RoomTheme;
  uid: string;
  animate: boolean;
}) {
  const t = useTick(animate);
  // The neon sign stutters for a moment every few seconds.
  const neon = animate && t % 6 > 4.1 && t % 6 < 4.35 ? 0.35 : 1;
  return (
    <G>
      {c.extras.includes('fairyLights') ? (
        <G transform={leftWallMatrix(0, WALL_HEIGHT)}>
          {FAIRY_BULBS.map(([x, y], i) => (
            <G key={i} opacity={animate ? 0.7 + 0.3 * Math.sin(t * 2.2 + i * 1.7) : 1}>
              <Circle cx={x} cy={y + 3} r={9} fill={`url(#bulb${uid})`} />
              <Circle cx={x} cy={y + 3} r={2.6} fill="#fffbe0" />
            </G>
          ))}
        </G>
      ) : null}
      {c.extras.includes('neon') ? (
        <G transform={rightWallMatrix(0.05, 292)} opacity={neon}>
          <Path
            d={NEON_HEART}
            stroke="#ff5fae"
            strokeOpacity={0.35}
            strokeWidth={10}
            fill="none"
            strokeLinejoin="round"
          />
          <Path
            d={NEON_HEART}
            stroke="#ffd1ea"
            strokeWidth={2}
            fill="none"
            strokeLinejoin="round"
          />
        </G>
      ) : null}
      {c.extras.includes('lantern') ? (
        <G opacity={animate ? 0.85 + 0.15 * Math.sin(t * 3.1) : 1}>
          <Circle cx={LANTERN[0]} cy={LANTERN[1]} r={46} fill={`url(#bulb${uid})`} />
          <Circle cx={LANTERN[0]} cy={LANTERN[1]} r={5} fill="#fff3c4" />
        </G>
      ) : null}
    </G>
  );
}

type Props = {
  width: number;
  height: number;
  theme: RoomTheme;
  lighting: RoomLighting;
  /** Number shown on the wall calendar. */
  calendarNumber: number;
  leaves: number;
  /** Flowers on the plant, 0 to 6. */
  blooms?: number;
  /** Weeks in a row you've both trained; shows a flame on the rack when above zero. */
  gymStreak?: number;
  showTags: boolean;
  /** Let the small things move (rain, waves, twinkling lights). Off for reduced motion. */
  animate?: boolean;
};

/** The static room. Avatars are drawn on top of it by the stage. */
export const RoomDrawing = memo(function RoomDrawing({
  width,
  height,
  theme: c,
  lighting: lit,
  calendarNumber,
  leaves,
  blooms = 0,
  gymStreak = 0,
  showTags,
  animate = false,
}: Props) {
  // Several rooms can share a page (the theme picker), and SVG ids are global there.
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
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
  // Rendered furniture for this theme, when there is some; otherwise it's drawn.
  const art = ROOM_ART[c.id];

  return (
    <Svg
      width={width}
      height={height}
      viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`}
      pointerEvents="none"
    >
      <Defs>
        <LinearGradient id={`sky${uid}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={lit.skyTop} />
          <Stop offset="1" stopColor={lit.skyBottom} />
        </LinearGradient>
        <LinearGradient id={`wallShade${uid}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#ffffff" stopOpacity={0.12} />
          <Stop offset="0.55" stopColor="#ffffff" stopOpacity={0} />
          <Stop offset="1" stopColor="#000000" stopOpacity={0.1} />
        </LinearGradient>
        <WallPatterns theme={c} uid={uid} />
        <RadialGradient id={`glow${uid}`}>
          <Stop offset="0" stopColor="#ffd678" stopOpacity={lit.glow} />
          <Stop offset="1" stopColor="#ffd678" stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id={`bulb${uid}`}>
          <Stop offset="0" stopColor="#fff3b0" stopOpacity={0.9} />
          <Stop offset="1" stopColor="#ffcf5a" stopOpacity={0} />
        </RadialGradient>
        <ClipPath id={`pane${uid}`}>
          {c.window === 'porthole' && art ? (
            <Circle cx={52} cy={59} r={45} />
          ) : (
            <Rect x={8} y={8} width={88} height={102} rx={4} />
          )}
        </ClipPath>
      </Defs>

      <Ellipse cx={400} cy={600} rx={380} ry={40} fill="#000000" opacity={0.18} />

      {/* floor slab and tiles */}
      <Polygon points={pts([L, B, up(B, -22), up(L, -22)])} fill={c.slabLeft} />
      <Polygon points={pts([B, R, up(R, -22), up(B, -22)])} fill={c.slabRight} />
      <Floor theme={c} />
      {/* soft shadow where the floor meets the walls */}
      <Polygon
        points={pts([L, T, P(1, 0.05), P(0.05, 0.05), P(0.05, 1), B])}
        fill="#000000"
        opacity={0.07}
      />

      {/* walls */}
      <Polygon points={pts([L, T, up(T, H), up(L, H)])} fill={c.wallLeft} />
      <G transform={leftWallMatrix(0, H)}>
        <Rect width={358} height={H} fill={`url(#upper${uid})`} />
      </G>
      <Polygon points={pts([L, T, up(T, H), up(L, H)])} fill={`url(#wallShade${uid})`} />
      <Polygon points={pts([T, R, up(R, H), up(T, H)])} fill={c.wallRight} />
      <G transform={rightWallMatrix(0, H)}>
        <Rect y={200} width={358} height={H - 200} fill={`url(#lower${uid})`} opacity={0.75} />
        <Rect y={194} width={358} height={8} fill={c.wallCap} />
      </G>
      <Polygon points={pts([T, R, up(R, H), up(T, H)])} fill={`url(#wallShade${uid})`} />
      <Polygon points={pts([T, R, up(R, H), up(T, H)])} fill="#000000" opacity={0.06} />
      {/* skirting boards */}
      <Polygon points={pts([L, T, up(T, 9), up(L, 9)])} fill={c.wallCap} />
      <Polygon points={pts([L, T, up(T, 9), up(L, 9)])} fill="#000000" opacity={0.08} />
      <Polygon points={pts([T, R, up(R, 9), up(T, 9)])} fill={c.wallCap} />
      <Polygon points={pts([T, R, up(R, 9), up(T, 9)])} fill="#000000" opacity={0.16} />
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
        {art ? null : <Rect width={104} height={118} rx={8} fill="#ffffff" />}
        <G clipPath={`url(#pane${uid})`}>
          <Rect x={8} y={8} width={88} height={102} fill={`url(#sky${uid})`} />
          <WindowView view={c.view} lighting={lit} animate={animate} />
        </G>
        {art ? null : (
          <>
            <Path d="M52 8 V110 M8 59 H96" stroke="#ffffff" strokeWidth={5} />
            <Rect x={-4} y={112} width={112} height={8} rx={2} fill={c.wallCap} />
            <Path
              d="M-6 -4 Q14 60 0 124 L-10 124 L-10 -4 Z M110 -4 Q90 60 104 124 L114 124 L114 -4 Z"
              fill={c.curtain}
            />
            <Path
              d="M-4 0 Q4 60 -2 122 M108 0 Q100 60 106 122"
              stroke="#000000"
              strokeOpacity={0.12}
              strokeWidth={2}
              fill="none"
            />
            <Rect x={-14} y={-8} width={132} height={5} rx={2.5} fill={INK} opacity={0.7} />
          </>
        )}
      </G>

      {/* photo wall */}
      {art ? null : (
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
      )}

      {/* calendar */}
      <G transform={rightWallMatrix(0.3, 262)}>
        {art ? null : (
          <>
            <Rect width={62} height={70} rx={6} fill="#ffffff" />
            <Rect width={62} height={18} rx={6} fill="#ff5a5f" />
          </>
        )}
        {art ? null : <CalendarNumber value={calendarNumber} />}
        {art ? null : (
          <>
            <Circle cx={16} cy={4} r={3} fill={INK} />
            <Circle cx={46} cy={4} r={3} fill={INK} />
          </>
        )}
      </G>

      {art ? null : (
        <>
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
            <Rect width={72} height={212} rx={6} fill={c.door} />
            <Rect x={10} y={14} width={52} height={70} rx={4} fill="#ffffff" opacity={0.18} />
            <Rect x={10} y={100} width={52} height={90} rx={4} fill="#ffffff" opacity={0.18} />
            <Circle cx={60} cy={110} r={5} fill="#ffd23f" />
            <Rect x={18} y={92} width={34} height={6} rx={3} fill={INK} />
          </G>
        </>
      )}

      <WallExtras theme={c} lighting={lit} rendered={!!art} />

      {art ? null : (
        <>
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
        </>
      )}

      {/* rug */}
      <Polygon points={pts(rugOutline(c.rugShape))} fill={c.rug} />
      <Polygon
        points={pts(rugOutline(c.rugShape, 0.03))}
        fill="none"
        stroke={c.rugTrim}
        strokeWidth={4}
        strokeDasharray={c.rugShape === 'cloud' ? undefined : '10 8'}
        opacity={c.rugShape === 'cloud' ? 0.8 : 1}
      />

      {/* sunlight from the window */}
      {lit.sunPatch ? (
        <Polygon
          points={pts([P(0.08, 0.02), P(0.36, 0.02), P(0.46, 0.4), P(0.18, 0.4)])}
          fill="#fffbe6"
          opacity={lit.sunPatch}
        />
      ) : null}

      {art ? (
        <>
          <Art layer={art} />
          <PlantArt leaves={leaves} blooms={blooms} />
        </>
      ) : (
        <>
          {/* contact shadows */}
          {[FURNITURE.plantPot, FURNITURE.rack, FURNITURE.table, FURNITURE.fridge, SOFA].map(
            (b, i) => (
              <Polygon
                key={i}
                points={pts([
                  P(b.u - 0.01, b.v),
                  P(b.u + b.w + 0.02, b.v),
                  P(b.u + b.w + 0.02, b.v + b.d + 0.035),
                  P(b.u - 0.01, b.v + b.d + 0.035),
                ])}
                fill="#000000"
                opacity={0.13}
              />
            ),
          )}

          {/* plant */}
          <BoxShape box={FURNITURE.plantPot} fill={c.pot} />
          <G transform={`translate(${PLANT_TOP[0]} ${PLANT_TOP[1]})`}>
            <Leaves count={leaves} blooms={blooms} />
          </G>

          {/* sofa */}
          <BoxShape box={{ u: 0.27, v: 0, w: 0.43, d: 0.045, h: 86 }} fill={c.sofa} />
          <BoxShape box={{ u: 0.27, v: 0.045, w: 0.43, d: 0.11, h: 34 }} fill={c.sofa} />
          <BoxShape box={{ u: 0.24, v: 0, w: 0.03, d: 0.16, h: 54 }} fill={c.sofaArm} />
          <BoxShape box={{ u: 0.7, v: 0, w: 0.03, d: 0.16, h: 54 }} fill={c.sofaArm} />
          <BoxShape
            box={{ u: 0.31, v: 0.05, w: 0.16, d: 0.06, h: 18, z: 34 }}
            fill={c.pillows[0]}
          />
          <BoxShape box={{ u: 0.5, v: 0.05, w: 0.16, d: 0.06, h: 18, z: 34 }} fill={c.pillows[1]} />
          <BoxShape box={{ u: 0.44, v: 0.1, w: 0.13, d: 0.05, h: 3, z: 34 }} fill={c.rugTrim} />

          {/* lamp */}
          <Ellipse cx={lamp[0]} cy={lamp[1]} rx={16} ry={7} fill={INK} />
          <Rect x={lamp[0] - 2.5} y={lamp[1] - 150} width={5} height={150} fill={INK} />
          <Path
            d={`M${lamp[0] - 24} ${lamp[1] - 140} L${lamp[0] + 24} ${lamp[1] - 140} L${lamp[0] + 14} ${lamp[1] - 182} L${lamp[0] - 14} ${lamp[1] - 182} Z`}
            fill={c.lampShade}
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
          <Circle
            cx={KETTLEBELL[0] - 4}
            cy={KETTLEBELL[1] - 13}
            r={3}
            fill="#ffffff"
            opacity={0.35}
          />

          {/* coffee table with the date deck */}
          <BoxShape box={FURNITURE.table} fill={c.table} />
          <BoxShape box={FURNITURE.deck} fill="#ffffff" />
          <BoxShape box={{ u: 0.475, v: 0.392, w: 0.07, d: 0.045, h: 4, z: 37 }} fill="#ff4f8b" />
        </>
      )}
      {art ? (
        <G transform={rightWallMatrix(0.3, 262)}>
          <CalendarNumber value={calendarNumber} />
        </G>
      ) : null}
      {gymStreak > 0 ? <StreakFlame at={up(P(0.08, 0.56), 58)} weeks={gymStreak} /> : null}

      {/* time-of-day wash over the room, then the lights that shine through it */}
      {lit.shadeOpacity ? (
        <Polygon
          points={pts([
            [L[0] - 12.8, L[1] - 6.4],
            cap(L, -12.8),
            cap(T, -12.8),
            cap(T, 12.8),
            cap(R, 12.8),
            [R[0] + 12.8, R[1] - 6.4],
            up(R, -22),
            up(B, -22),
            up(L, -22),
          ])}
          fill={lit.shade}
          opacity={lit.shadeOpacity}
        />
      ) : null}
      {lit.glow ? (
        <Circle cx={lamp[0]} cy={lamp[1] - 150} r={170} fill={`url(#glow${uid})`} />
      ) : null}
      {lit.glow && art ? <Art layer={LAMP_LIT} /> : null}
      {lit.glow && !art ? (
        <Path
          d={`M${lamp[0] - 24} ${lamp[1] - 140} L${lamp[0] + 24} ${lamp[1] - 140} L${lamp[0] + 14} ${lamp[1] - 182} L${lamp[0] - 14} ${lamp[1] - 182} Z`}
          fill="#fff3c4"
          opacity={0.85}
        />
      ) : null}
      {lit.lightsOn ? <WallLights theme={c} uid={uid} animate={animate} /> : null}

      {showTags ? OBJECTS.map((o) => <Tag key={o.id} at={o.tag} label={TAG_LABELS[o.id]} />) : null}
    </Svg>
  );
});

/**
 * The room's labels on their own layer, so the stage can draw them above the
 * avatars. A label someone is standing under fades so their face shows through.
 */
export const RoomTags = memo(function RoomTags({
  width,
  height,
  faded = [],
}: {
  width: number;
  height: number;
  faded?: ObjectId[];
}) {
  return (
    <Svg
      width={width}
      height={height}
      viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`}
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, top: 0 }}
    >
      {OBJECTS.map((o) => (
        <G key={o.id} opacity={faded.includes(o.id) ? 0.35 : 1}>
          <Tag at={o.tag} label={TAG_LABELS[o.id]} />
        </G>
      ))}
    </Svg>
  );
});
