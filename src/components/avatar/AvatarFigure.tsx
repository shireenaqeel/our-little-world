import { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, Rect } from 'react-native-svg';

import { shade, type AvatarLook } from '@/features/avatar/look';
import type { Pose } from '@/features/world/walking';

// The avatar is drawn on a 120 x 170 canvas with the feet at the bottom edge.
export const AVATAR_W = 120;
export const AVATAR_H = 170;

const INK = '#2b1730';
const SHOE = '#1d1535';
const BLUSH = '#ff6f8a';

type Framing = 'full' | 'head';
const VIEWBOX: Record<Framing, string> = { full: '0 0 120 170', head: '12 6 96 100' };

type Props = {
  look: AvatarLook;
  /** Rendered height in points; width follows the framing's aspect ratio. */
  size: number;
  framing?: Framing;
  /** Standing, sitting (feet dangling from a seat) or waving. */
  pose?: Pose;
  accessibilityLabel?: string;
};

/** In the sitting pose, the front edge of the seat sits at this height on the canvas. */
export const SEAT_EDGE_Y = 150;

export function AvatarFigure({
  look,
  size,
  framing = 'full',
  pose = 'stand',
  accessibilityLabel,
}: Props) {
  const [, , w, h] = VIEWBOX[framing].split(' ').map(Number) as [number, number, number, number];
  return (
    <Svg
      width={(size * w) / h}
      height={size}
      viewBox={VIEWBOX[framing]}
      accessible={!!accessibilityLabel}
      accessibilityLabel={accessibilityLabel}
    >
      <AvatarParts look={look} pose={pose} />
    </Svg>
  );
}

/** The avatar's shapes without an <Svg> wrapper, for drawing inside a larger scene. */
export function AvatarParts({ look: o, pose = 'stand' }: { look: AvatarLook; pose?: Pose }) {
  const clipId = `torso-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const k = o.skin;
  const kd = shade(k, -0.2);
  const hc = o.hairColor;
  const hd = shade(hc, -0.25);
  const t = o.topColor;
  const td = shade(t, -0.22);
  const pants = o.top === 'overalls' ? '#3b5bdb' : '#2d2a5a';
  const torso = 'M38 142 L38 108 Q38 94 52 92 L68 92 Q82 94 82 108 L82 142 Z';
  const earX = o.face === 'oval' ? 30 : 33;

  return (
    <G>
      <HairBack style={o.hair} color={hc} />

      {/* legs, shoes, arms, hands */}
      {pose === 'sit' ? (
        <>
          {/* shins dangling from the seat's edge */}
          <Rect x={47} y={144} width={12} height={18} rx={5} fill={pants} />
          <Rect x={61} y={144} width={12} height={18} rx={5} fill={pants} />
          <Ellipse cx={52} cy={163} rx={8} ry={5} fill={SHOE} />
          <Ellipse cx={68} cy={163} rx={8} ry={5} fill={SHOE} />
        </>
      ) : (
        <>
          <Rect x={47} y={134} width={12} height={28} rx={5} fill={pants} />
          <Rect x={61} y={134} width={12} height={28} rx={5} fill={pants} />
          <Ellipse cx={52} cy={163} rx={9} ry={5} fill={SHOE} />
          <Ellipse cx={68} cy={163} rx={9} ry={5} fill={SHOE} />
        </>
      )}
      <Rect x={30} y={97} width={13} height={38} rx={6.5} fill={t} transform="rotate(14 36 100)" />
      {pose === 'wave' ? (
        <>
          <Rect
            x={77}
            y={97}
            width={13}
            height={36}
            rx={6.5}
            fill={t}
            transform="rotate(-140 84 100)"
          />
          <Circle cx={107} cy={72} r={6.5} fill={k} />
        </>
      ) : (
        <>
          <Rect
            x={77}
            y={97}
            width={13}
            height={38}
            rx={6.5}
            fill={t}
            transform="rotate(-14 84 100)"
          />
          <Circle cx={92} cy={134} r={6.5} fill={k} />
        </>
      )}
      <Circle cx={28} cy={134} r={6.5} fill={k} />

      {/* top */}
      <Path d={torso} fill={t} />
      {o.top === 'stripes' ? (
        <>
          <Defs>
            <ClipPath id={clipId}>
              <Path d={torso} />
            </ClipPath>
          </Defs>
          <G clipPath={`url(#${clipId})`} fill="#ffffff" opacity={0.8}>
            {[101, 113, 125, 137].map((y) => (
              <Rect key={y} x={30} y={y} width={60} height={5} />
            ))}
          </G>
        </>
      ) : null}
      {o.top === 'hoodie' ? (
        <>
          <Path
            d="M46 92 Q60 107 74 92"
            fill="none"
            stroke={td}
            strokeWidth={5}
            strokeLinecap="round"
          />
          <Path
            d="M55 101 v10 M65 101 v10"
            stroke="#ffffff"
            strokeWidth={2}
            strokeLinecap="round"
          />
          <Rect x={48} y={121} width={24} height={12} rx={5} fill={td} />
        </>
      ) : null}
      {o.top === 'overalls' ? (
        <>
          <Rect x={47} y={108} width={26} height={34} rx={5} fill={pants} />
          <Path
            d="M48 110 L45 94 M72 110 L75 94"
            stroke={pants}
            strokeWidth={4}
            strokeLinecap="round"
          />
          <Circle cx={50} cy={112} r={2} fill="#ffd23f" />
          <Circle cx={70} cy={112} r={2} fill="#ffd23f" />
        </>
      ) : null}
      {o.top === 'tee' ? (
        <Path d="M52 93 Q60 100 68 93" fill="none" stroke={td} strokeWidth={2.5} />
      ) : null}

      {pose === 'sit' ? (
        // Thighs coming toward you, over the bottom of the top.
        <Rect x={43} y={130} width={34} height={SEAT_EDGE_Y - 130} rx={9} fill={pants} />
      ) : null}

      {/* neck, ears, face */}
      <Rect x={53} y={82} width={14} height={14} rx={5} fill={kd} />
      {[60 - earX, 60 + earX].map((x) => (
        <G key={x}>
          <Circle cx={x} cy={63} r={7} fill={k} />
          <Circle cx={x} cy={63} r={3} fill={kd} />
        </G>
      ))}
      {o.face === 'square' ? (
        <Rect x={27} y={25} width={66} height={68} rx={24} fill={k} />
      ) : o.face === 'oval' ? (
        <Ellipse cx={60} cy={59} rx={30} ry={35} fill={k} />
      ) : (
        <Circle cx={60} cy={59} r={33} fill={k} />
      )}

      <FacialHair style={o.facial} color={hc} />

      {/* cheeks and nose */}
      <Ellipse cx={40} cy={72} rx={5.5} ry={3.5} fill={BLUSH} opacity={0.45} />
      <Ellipse cx={80} cy={72} rx={5.5} ry={3.5} fill={BLUSH} opacity={0.45} />
      <Path
        d="M59.5 66 Q57.5 70.5 61.5 70.5"
        fill="none"
        stroke={kd}
        strokeWidth={2}
        strokeLinecap="round"
      />

      {/* eyes and brows: drawn once, mirrored for the other side */}
      <EyeAndBrow eyes={o.eyes} brows={o.brows} browColor={hd} />
      <G transform="translate(120 0) scale(-1 1)">
        <EyeAndBrow eyes={o.eyes} brows={o.brows} browColor={hd} />
      </G>

      <Mouth style={o.mouth} />
      <HairFront style={o.hair} color={hc} />
      <Glasses style={o.glasses} />
      <Extra style={o.extra} topColor={t} topDark={td} earX={earX} />
    </G>
  );
}

function HairBack({ style, color }: { style: AvatarLook['hair']; color: string }) {
  switch (style) {
    case 'long':
      return <Path d="M25 58 Q21 21 60 20 Q99 21 95 58 L99 130 Q60 140 21 130 Z" fill={color} />;
    case 'afro':
      return (
        <G fill={color}>
          <Circle cx={60} cy={50} r={42} />
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2;
            return <Circle key={i} cx={60 + 40 * Math.cos(a)} cy={50 + 40 * Math.sin(a)} r={12} />;
          })}
        </G>
      );
    case 'braids':
      return (
        <G>
          {Array.from({ length: 6 }, (_, i) => (
            <G key={i} fill={color}>
              <Ellipse cx={27} cy={76 + i * 10} rx={6.5} ry={6} />
              <Ellipse cx={93} cy={76 + i * 10} rx={6.5} ry={6} />
            </G>
          ))}
          <Circle cx={27} cy={136} r={3.5} fill="#ff4f8b" />
          <Circle cx={93} cy={136} r={3.5} fill="#ff4f8b" />
        </G>
      );
    case 'bob':
      return <Path d="M22 58 Q19 19 60 19 Q101 19 98 58 L99 94 Q60 102 21 94 Z" fill={color} />;
    case 'bun':
      return <Circle cx={60} cy={19} r={14} fill={color} />;
    default:
      return null;
  }
}

function HairFront({ style, color }: { style: AvatarLook['hair']; color: string }) {
  switch (style) {
    case 'buzz':
      return (
        <Path
          d="M27 56 Q27 24 60 24 Q93 24 93 56 Q88 38 60 36 Q32 38 27 56 Z"
          fill={color}
          opacity={0.9}
        />
      );
    case 'crop':
      return (
        <Path
          d="M25 60 Q20 20 60 20 Q100 20 95 60 Q92 44 84 38 Q70 46 46 40 Q34 44 25 60 Z"
          fill={color}
        />
      );
    case 'side':
      return (
        <Path
          d="M25 62 Q18 18 62 19 Q100 22 95 58 Q90 40 80 34 Q58 42 38 30 Q30 42 25 62 Z"
          fill={color}
        />
      );
    case 'curly':
      return (
        <G fill={color}>
          <Path d="M27 56 Q29 25 60 24 Q91 25 93 56 Q80 41 60 41 Q40 41 27 56 Z" />
          {Array.from({ length: 11 }, (_, i) => {
            const a = Math.PI * (1.02 + i * 0.096);
            return <Circle key={i} cx={60 + 32 * Math.cos(a)} cy={56 + 30 * Math.sin(a)} r={10} />;
          })}
        </G>
      );
    case 'long':
      return (
        <Path
          d="M26 62 Q22 22 60 22 Q98 22 94 62 Q88 40 68 36 Q52 46 31 46 Q27 52 26 62 Z"
          fill={color}
        />
      );
    case 'bun':
    case 'braids':
      return (
        <Path
          d="M27 57 Q26 24 60 24 Q94 24 93 57 Q86 38 62 38 L60 31 L58 38 Q34 38 27 57 Z"
          fill={color}
        />
      );
    case 'afro':
      return <Path d="M27 56 Q28 28 60 27 Q92 28 93 56 Q84 42 60 41 Q36 42 27 56 Z" fill={color} />;
    case 'bob':
      return <Path d="M27 54 Q26 22 60 22 Q94 22 93 54 Q60 45 27 54 Z" fill={color} />;
  }
}

function FacialHair({ style, color }: { style: AvatarLook['facial']; color: string }) {
  switch (style) {
    case 'stubble':
      return (
        <Path
          d="M33 66 Q36 92 60 94 Q84 92 87 66 Q80 85 60 87 Q40 85 33 66 Z"
          fill={color}
          opacity={0.35}
        />
      );
    case 'moustache':
      return (
        <Path d="M50 73 Q55 68 60 72 Q65 68 70 73 Q65 76.5 60 74 Q55 76.5 50 73 Z" fill={color} />
      );
    case 'beard':
      return (
        <Path
          d="M29 62 Q29 97 60 99 Q91 97 91 62 Q87 81 76 83 Q60 76 44 83 Q33 81 29 62 Z"
          fill={color}
        />
      );
    default:
      return null;
  }
}

const BROWS: Record<AvatarLook['brows'], string> = {
  soft: 'M43 52 Q48 49 53 52',
  straight: 'M43 51 L53 51',
  bold: 'M42.5 52.5 Q48 47.5 53.5 51',
  raised: 'M43 50 Q48 44.5 53 50',
};

function EyeAndBrow({
  eyes,
  brows,
  browColor,
}: {
  eyes: AvatarLook['eyes'];
  brows: AvatarLook['brows'];
  browColor: string;
}) {
  const open = (
    <>
      <Circle cx={48} cy={62} r={4.4} fill={INK} />
      <Circle cx={49.6} cy={60.4} r={1.5} fill="#ffffff" />
    </>
  );
  const arc = (d: string) => (
    <Path d={d} fill="none" stroke={INK} strokeWidth={2.8} strokeLinecap="round" />
  );
  return (
    <G>
      {eyes === 'round' ? open : null}
      {eyes === 'happy' ? arc('M43.5 63.5 Q48 57 52.5 63.5') : null}
      {eyes === 'sleepy' ? arc('M43.5 61 Q48 66.5 52.5 61') : null}
      {eyes === 'lashes' ? (
        <>
          {open}
          <Path
            d="M44 58.5 L40.5 56 M46 57 L44.5 53.5"
            stroke={INK}
            strokeWidth={2}
            strokeLinecap="round"
          />
        </>
      ) : null}
      <Path
        d={BROWS[brows]}
        fill="none"
        stroke={browColor}
        strokeWidth={brows === 'bold' ? 4.2 : 2.8}
        strokeLinecap="round"
      />
    </G>
  );
}

function Mouth({ style }: { style: AvatarLook['mouth'] }) {
  switch (style) {
    case 'smile':
      return (
        <Path
          d="M52 75 Q60 82 68 75"
          fill="none"
          stroke={INK}
          strokeWidth={2.6}
          strokeLinecap="round"
        />
      );
    case 'grin':
      return (
        <>
          <Path d="M51 73 Q60 87 69 73 Z" fill={INK} />
          <Path d="M55 79.5 Q60 76.5 65 79.5 Q60 83 55 79.5 Z" fill="#ff7a8a" />
        </>
      );
    case 'laugh':
      return (
        <>
          <Ellipse cx={60} cy={77} rx={6.5} ry={5.5} fill={INK} />
          <Ellipse cx={60} cy={80} rx={4} ry={2} fill="#ff7a8a" />
        </>
      );
    case 'smirk':
      return (
        <Path
          d="M53 77 Q61 80 68 73"
          fill="none"
          stroke={INK}
          strokeWidth={2.6}
          strokeLinecap="round"
        />
      );
  }
}

function Glasses({ style }: { style: AvatarLook['glasses'] }) {
  if (style === 'round') {
    return (
      <G>
        <G fill="#ffffff" fillOpacity={0.22} stroke={SHOE} strokeWidth={2.4}>
          <Circle cx={48} cy={62} r={8.5} />
          <Circle cx={72} cy={62} r={8.5} />
        </G>
        <Path d="M56.5 61 Q60 58 63.5 61" fill="none" stroke={SHOE} strokeWidth={2.4} />
      </G>
    );
  }
  if (style === 'square') {
    return (
      <G>
        <G fill="#ffffff" fillOpacity={0.22} stroke={SHOE} strokeWidth={2.4}>
          <Rect x={39} y={55} width={18} height={14} rx={4} />
          <Rect x={63} y={55} width={18} height={14} rx={4} />
        </G>
        <Path d="M57 61 h6" stroke={SHOE} strokeWidth={2.4} />
      </G>
    );
  }
  return null;
}

function Extra({
  style,
  topColor,
  topDark,
  earX,
}: {
  style: AvatarLook['extra'];
  topColor: string;
  topDark: string;
  earX: number;
}) {
  switch (style) {
    case 'cap':
      return (
        <G>
          <Path d="M25 47 Q27 17 60 17 Q93 17 95 47 Z" fill={topColor} />
          <Path d="M60 45 Q88 38 106 47 Q88 52 60 49 Z" fill={topDark} />
          <Circle cx={60} cy={18} r={3.5} fill={topDark} />
        </G>
      );
    case 'headphones':
      return (
        <G>
          <Path d="M23 62 Q21 12 60 12 Q99 12 97 62" fill="none" stroke={SHOE} strokeWidth={6} />
          <Rect x={16} y={52} width={13} height={24} rx={6} fill="#ff4f8b" />
          <Rect x={91} y={52} width={13} height={24} rx={6} fill="#ff4f8b" />
        </G>
      );
    case 'flower':
      return (
        <G>
          {Array.from({ length: 5 }, (_, i) => {
            const a = (i / 5) * Math.PI * 2;
            return (
              <Circle
                key={i}
                cx={86 + 5.5 * Math.cos(a)}
                cy={33 + 5.5 * Math.sin(a)}
                r={4.6}
                fill="#ff8fc7"
              />
            );
          })}
          <Circle cx={86} cy={33} r={3.4} fill="#ffd23f" />
        </G>
      );
    case 'earrings':
      return (
        <G fill="#ffd23f" stroke="#c9a020">
          <Circle cx={60 - earX} cy={73} r={3.2} />
          <Circle cx={60 + earX} cy={73} r={3.2} />
        </G>
      );
    default:
      return null;
  }
}
