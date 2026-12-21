import { memo } from 'react';
import { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import { shade, type AvatarLook } from '@/features/avatar/look';
import type { Eyes, MouthShape } from '@/features/avatar/rig';

// Drawn in the face's own space (a 120-wide head centred on 60, 59), which the
// avatar scales onto the shaded head.

const INK = '#2b1730';
const FRAME = '#1d1535';
const r1 = (n: number) => Math.round(n * 10) / 10;

export type FaceState = {
  /** How far turned from facing you, 0 to 1, in steps of 0.05. */
  t: number;
  eyes: Eyes;
  mouth: MouthShape;
  blinking: boolean;
  blush: number;
  brow: number;
  sad: number;
  gaze: number;
  /** Which mouth shape talking is on, 0 to 2, or -1 when not talking. */
  talk: number;
};

export const REST_FACE: FaceState = {
  t: 0,
  eyes: 'open',
  mouth: 'smile',
  blinking: false,
  blush: 0,
  brow: 0,
  sad: 0,
  gaze: 0,
  talk: -1,
};

const BROWS: Record<AvatarLook['brows'], string> = {
  soft: 'M-5 -10 Q0 -13 5 -10',
  straight: 'M-5 -11 L5 -11',
  bold: 'M-5.5 -9.5 Q0 -14.5 5.5 -11',
  raised: 'M-5 -12 Q0 -17.5 5 -12',
};

const heart = (x: number, y: number, r: number) =>
  `M${r1(x)} ${r1(y + r * 0.9)} C${r1(x - r * 1.6)} ${r1(y - r * 0.1)} ${r1(x - r * 0.9)} ${r1(y - r * 1.3)} ${r1(x)} ${r1(y - r * 0.45)} C${r1(x + r * 0.9)} ${r1(y - r * 1.3)} ${r1(x + r * 1.6)} ${r1(y - r * 0.1)} ${r1(x)} ${r1(y + r * 0.9)}Z`;

const arc = (d: string) => (
  <Path d={d} fill="none" stroke={INK} strokeWidth={2.8} strokeLinecap="round" />
);

function Eye({
  cx,
  side,
  state,
  look,
  gaze,
}: {
  cx: number;
  side: -1 | 1;
  state: Eyes;
  look: AvatarLook;
  gaze: number;
}) {
  let st = state;
  if (st === 'wink') st = side > 0 ? 'happy' : 'open';
  if (st === 'happy') return arc(`M${r1(cx - 4.5)} 63.5 Q${r1(cx)} 57 ${r1(cx + 4.5)} 63.5`);
  if (st === 'closed') return arc(`M${r1(cx - 4.5)} 61 Q${r1(cx)} 65.5 ${r1(cx + 4.5)} 61`);
  if (st === 'heart') return <Path d={heart(cx, 61.5, 5.6)} fill="#ff3d6e" />;
  const big = st === 'wide';
  const gx = cx + gaze * 1.8;
  return (
    <G>
      <Ellipse cx={r1(gx)} cy={62} rx={big ? 5.4 : 4.4} ry={big ? 5.8 : 4.7} fill={INK} />
      <Circle cx={r1(gx + 1.6)} cy={60.3} r={big ? 2.1 : 1.5} fill="#ffffff" />
      {look.eyes === 'lashes' ? (
        <Path
          d={`M${r1(cx + side * 4)} 58.5 L${r1(cx + side * 7.5)} 56 M${r1(cx + side * 2)} 57 L${r1(cx + side * 3.5)} 53.5`}
          stroke={INK}
          strokeWidth={2}
          strokeLinecap="round"
        />
      ) : null}
      {st === 'sleepy' ? (
        <>
          <Path
            d={`M${r1(cx - 6.5)} 55 H${r1(cx + 6.5)} V61.5 Q${r1(cx)} 59.5 ${r1(cx - 6.5)} 61.5Z`}
            fill={look.skin}
          />
          <Path
            d={`M${r1(cx - 5.5)} 61.2 Q${r1(cx)} 59.6 ${r1(cx + 5.5)} 61.2`}
            fill="none"
            stroke={INK}
            strokeWidth={2}
          />
        </>
      ) : null}
    </G>
  );
}

function Mouth({ shape, x }: { shape: MouthShape | 'smirk'; x: number }) {
  switch (shape) {
    case 'grin':
      return (
        <>
          <Path d={`M${r1(x - 9)} 73 Q${r1(x)} 87 ${r1(x + 9)} 73Z`} fill={INK} />
          <Path
            d={`M${r1(x - 5)} 79.5 Q${r1(x)} 76.5 ${r1(x + 5)} 79.5 Q${r1(x)} 83 ${r1(x - 5)} 79.5Z`}
            fill="#ff7a8a"
          />
        </>
      );
    case 'laugh':
      return (
        <>
          <Ellipse cx={r1(x)} cy={77} rx={7} ry={6} fill={INK} />
          <Ellipse cx={r1(x)} cy={80} rx={4.2} ry={2.2} fill="#ff7a8a" />
        </>
      );
    case 'o':
      return <Ellipse cx={r1(x)} cy={77} rx={3.3} ry={3.9} fill={INK} />;
    case 'kiss':
      return (
        <Path
          d={`M${r1(x - 1)} 72.5 q4.5 1.8 0 3.6 q4.5 1.8 0 3.6`}
          fill="none"
          stroke={INK}
          strokeWidth={2.4}
          strokeLinecap="round"
        />
      );
    case 'flat':
      return (
        <Path
          d={`M${r1(x - 5)} 77 H${r1(x + 5)}`}
          stroke={INK}
          strokeWidth={2.6}
          strokeLinecap="round"
        />
      );
    case 'sad':
      return (
        <Path
          d={`M${r1(x - 6)} 79 Q${r1(x)} 73.5 ${r1(x + 6)} 79`}
          fill="none"
          stroke={INK}
          strokeWidth={2.6}
          strokeLinecap="round"
        />
      );
    case 'yawn':
      return (
        <>
          <Ellipse cx={r1(x)} cy={78} rx={5.2} ry={7} fill={INK} />
          <Ellipse cx={r1(x)} cy={82} rx={3.4} ry={2.2} fill="#ff7a8a" />
        </>
      );
    case 'smirk':
      return (
        <Path
          d={`M${r1(x - 7)} 77 Q${r1(x + 1)} 80 ${r1(x + 8)} 73`}
          fill="none"
          stroke={INK}
          strokeWidth={2.6}
          strokeLinecap="round"
        />
      );
    default:
      return (
        <Path
          d={`M${r1(x - 8)} 75 Q${r1(x)} 82 ${r1(x + 8)} 75`}
          fill="none"
          stroke={INK}
          strokeWidth={2.6}
          strokeLinecap="round"
        />
      );
  }
}

function FacialHair({ style, color }: { style: AvatarLook['facial']; color: string }) {
  if (style === 'stubble')
    return (
      <Path
        d="M33 66 Q36 92 60 94 Q84 92 87 66 Q80 85 60 87 Q40 85 33 66Z"
        fill={color}
        opacity={0.35}
      />
    );
  if (style === 'moustache')
    return (
      <Path d="M50 73 Q55 68 60 72 Q65 68 70 73 Q65 76.5 60 74 Q55 76.5 50 73Z" fill={color} />
    );
  if (style === 'beard')
    return (
      <Path
        d="M29 62 Q29 97 60 99 Q91 97 91 62 Q87 81 76 83 Q60 76 44 83 Q33 81 29 62Z"
        fill={color}
      />
    );
  return null;
}

function Glasses({ style }: { style: AvatarLook['glasses'] }) {
  if (style === 'round')
    return (
      <G>
        <G fill="#ffffff" fillOpacity={0.22} stroke={FRAME} strokeWidth={2.4}>
          <Circle cx={48} cy={62} r={8.5} />
          <Circle cx={72} cy={62} r={8.5} />
        </G>
        <Path d="M56.5 61 Q60 58 63.5 61" fill="none" stroke={FRAME} strokeWidth={2.4} />
      </G>
    );
  if (style === 'square')
    return (
      <G>
        <G fill="#ffffff" fillOpacity={0.22} stroke={FRAME} strokeWidth={2.4}>
          <Rect x={39} y={55} width={18} height={14} rx={4} />
          <Rect x={63} y={55} width={18} height={14} rx={4} />
        </G>
        <Path d="M57 61 h6" stroke={FRAME} strokeWidth={2.4} />
      </G>
    );
  return null;
}

/** Eyes, brows, nose, cheeks, mouth, facial hair, glasses and earrings. */
export const AvatarFace = memo(function AvatarFace({
  look,
  face,
}: {
  look: AvatarLook;
  face: FaceState;
}) {
  const { t } = face;
  const fx = 8 * t;
  const hd = shade(look.hairColor, -0.25);
  const kd = shade(look.skin, -0.18);
  const earX = look.face === 'oval' ? 30 : 33;

  // The look's own eyes and mouth are the resting expression.
  let eyes: Eyes = face.eyes;
  if (eyes === 'open' && look.eyes === 'happy') eyes = 'happy';
  if (eyes === 'open' && look.eyes === 'sleepy') eyes = 'sleepy';
  if (face.blinking && (eyes === 'open' || eyes === 'sleepy')) eyes = 'closed';
  let mouth: MouthShape | 'smirk' = face.mouth;
  if (mouth === 'smile' && look.mouth !== 'smile') mouth = look.mouth;
  if (face.talk >= 0) mouth = (['o', 'grin', 'smile'] as const)[face.talk]!;

  const exL = 48 + fx;
  const exR = 72 + fx * 0.8;
  const brow = (cx: number, side: -1 | 1) => (
    <Path
      transform={`translate(${r1(cx)} ${r1(62 - face.brow)}) scale(${-side} 1) rotate(${r1(-face.sad * 16)})`}
      d={BROWS[look.brows]}
      fill="none"
      stroke={hd}
      strokeWidth={look.brows === 'bold' ? 4.2 : 2.8}
      strokeLinecap="round"
    />
  );
  const blushRx = 5.5 + face.blush;
  const blushO = 0.42 + 0.5 * face.blush;

  return (
    <G>
      <G transform={`translate(${r1(fx * 0.6)} 0)`}>
        <FacialHair style={look.facial} color={look.hairColor} />
      </G>
      <Ellipse cx={r1(40 + fx)} cy={72} rx={blushRx} ry={3.5} fill="#ff6f8a" opacity={blushO} />
      {t < 0.6 ? (
        <Ellipse
          cx={r1(80 + fx * 0.7)}
          cy={72}
          rx={blushRx}
          ry={3.5}
          fill="#ff6f8a"
          opacity={blushO}
        />
      ) : null}
      <Path
        d={`M${r1(59.5 + fx * 1.25)} 66 Q${r1(57.5 + fx * 1.25)} 70.5 ${r1(61.5 + fx * 1.25)} 70.5`}
        fill="none"
        stroke={kd}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Eye cx={exL} side={-1} state={eyes} look={look} gaze={face.gaze} />
      {brow(exL, -1)}
      <G
        transform={`translate(${r1(exR)} 62) scale(${r1(1 - 0.25 * t)} 1) translate(${r1(-exR)} -62)`}
      >
        <Eye cx={exR} side={1} state={eyes} look={look} gaze={face.gaze} />
        {brow(exR, 1)}
      </G>
      <Mouth shape={mouth} x={60 + fx * 1.05} />
      <G transform={`translate(${r1(fx)} 0)`}>
        <Glasses style={look.glasses} />
      </G>
      {look.extra === 'earrings' ? (
        <G fill="#ffd23f" stroke="#c9a020">
          <Circle cx={r1(60 - earX + 9 * t)} cy={73} r={3.2} />
          {t < 0.35 ? <Circle cx={60 + earX} cy={73} r={3.2} /> : null}
        </G>
      ) : null}
    </G>
  );
});
