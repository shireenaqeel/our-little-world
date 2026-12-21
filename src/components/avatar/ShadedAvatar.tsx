import {
  createContext,
  memo,
  useContext,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type Ref,
} from 'react';
import { Animated, Image, View, type ViewStyle } from 'react-native';
import Svg, { G } from 'react-native-svg';

import {
  itemsOf,
  partsFor,
  slotColours,
  type LookParts,
  type PlacedPart,
  type SlotColours,
} from '@/features/avatar/art';
import { ART_SCALE } from '@/features/avatar/avatar-art';
import type { AvatarLook } from '@/features/avatar/look';
import { sheetSource, usePacks } from '@/features/avatar/packs';
import { BODY, FEET_Y, HIP_Y, rigFrame, stillPose, type Pose } from '@/features/avatar/rig';

import { AvatarFace, type FaceState } from './AvatarFace';

// The avatar is built from shaded parts on a jointed rig (see features/avatar/rig).
// Each joint is a zero-size view placed at the joint, so turning it turns
// everything inside round that point. The joints are moved with Animated
// values every frame, without React rendering again; only changes that alter
// what's drawn (an arm going behind the body, a new expression) do that.

/** The neck joint the head turns round. */
const NECK = [60, 86] as const;
/** The part of the rig's canvas a full-length avatar shows: top of the hair to just under the feet. */
const FULL = { top: 16, bottom: FEET_Y + 2 };
/** A head-and-shoulders close-up, roomy enough for the afro. */
const HEAD = { left: 4, top: -6, size: 112 };

/** Changes when a full sheet arrives, so parts swap their preview for it. */
const Sheets = createContext(0);

export type Framing = 'full' | 'head';

/** The box an avatar of `size` takes up, and where in it the feet are. */
export function avatarBox(size: number, framing: Framing = 'full') {
  if (framing === 'head') return { k: size / HEAD.size, width: size, height: size, feetY: NaN };
  const k = size / (FULL.bottom - FULL.top);
  return { k, width: 120 * k, height: size, feetY: (FEET_Y - FULL.top) * k };
}

/** Something that moves an avatar: give it this frame's pose. */
export type AvatarRig = { apply(pose: Pose, blinking?: boolean): void };

type Shown = { behind: boolean; knees: boolean; farEar: boolean; face: FaceState };

const q = (x: number, step: number) => Math.round(x / step) * step;

function shownFor(p: Pose, blinking: boolean, now: number): Shown {
  const f = rigFrame(p);
  return {
    behind: f.farArmBehind,
    knees: f.knees,
    farEar: f.farEar,
    face: {
      t: q(f.t, 0.05),
      eyes: p.eyes,
      mouth: p.mouth,
      blinking,
      blush: q(p.blush, 0.1),
      brow: q(p.brow, 0.5),
      sad: q(p.sad, 0.1),
      gaze: q(p.gaze, 0.1),
      talk: p.talk > 0.5 ? Math.floor(now / 130) % 3 : -1,
    },
  };
}

const sameShown = (a: Shown, b: Shown) =>
  a.behind === b.behind &&
  a.knees === b.knees &&
  a.farEar === b.farEar &&
  (Object.keys(a.face) as (keyof FaceState)[]).every((k) => a.face[k] === b.face[k]);

const VALUES = [
  'shift',
  'bob',
  'drop',
  'sx',
  'sy',
  'lean',
  'torso',
  'head',
  'hx',
  'hy',
  'earL',
  'hair',
  'shL',
  'shR',
  'aL',
  'eL',
  'aR',
  'eR',
  'legL',
  'legR',
  'thL',
  'thR',
  'thS',
  'shinY',
  'knL',
  'knR',
] as const;
type Values = Record<(typeof VALUES)[number], Animated.Value>;

/** Writes a pose into the joint values; lengths are in pixels at scale k. */
function write(v: Values, p: Pose, k: number) {
  const f = rigFrame(p);
  v.shift.setValue(f.shiftX * k);
  v.bob.setValue(-f.bob * k);
  v.drop.setValue(f.drop * k);
  v.sx.setValue(f.mirror * f.sqX);
  v.sy.setValue(f.sqY);
  v.lean.setValue(f.lean);
  v.torso.setValue(f.torsoScale);
  v.head.setValue(f.headRot);
  v.hx.setValue(f.headX * k);
  v.hy.setValue(f.headY * k);
  v.earL.setValue(f.earLX * k);
  v.hair.setValue(f.hairX * k);
  v.shL.setValue(f.shoulderLX * k);
  v.shR.setValue(f.shoulderRX * k);
  v.aL.setValue(f.aL);
  v.eL.setValue(f.eL);
  v.aR.setValue(f.aR);
  v.eR.setValue(f.eR);
  v.legL.setValue(f.legLX * k);
  v.legR.setValue(f.legRX * k);
  v.thL.setValue(f.thighL);
  v.thR.setValue(f.thighR);
  v.thS.setValue(f.thighScale);
  v.shinY.setValue(f.shinY * k);
  v.knL.setValue(f.shinL);
  v.knR.setValue(f.shinR);
}

const deg = (v: Animated.Value) =>
  v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '1deg'] });

/** A zero-size view at a point, which everything inside turns and scales round. */
function Joint({
  x,
  y,
  transform,
  children,
}: {
  x: number;
  y: number;
  transform?: Animated.WithAnimatedValue<ViewStyle['transform']>;
  children: React.ReactNode;
}) {
  return (
    <Animated.View
      pointerEvents="none"
      style={{ position: 'absolute', left: x, top: y, width: 0, height: 0, transform }}
    >
      {children}
    </Animated.View>
  );
}

/**
 * One shaded part: its colour layers, each tinted, under its shading. `at` is
 * the rig point the surrounding joint sits on.
 */
const Part = memo(function Part({
  p,
  at,
  k,
  colours,
}: {
  p: PlacedPart | null;
  at: readonly [number, number];
  k: number;
  colours: SlotColours;
}) {
  useContext(Sheets);
  if (!p) return null;
  const { part, item } = p;
  const src = sheetSource(p.id) ?? item.sheet.preview;
  const s = k / ART_SCALE;
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: (part.x - at[0]) * k,
        top: (part.y - at[1]) * k,
        width: part.w * k,
        height: part.h * k,
        overflow: 'hidden',
      }}
    >
      {part.layers.map((l) => (
        <Image
          key={l.slot}
          source={src}
          fadeDuration={0}
          resizeMode="stretch"
          style={{
            position: 'absolute',
            left: 0,
            top: -l.sy * s,
            width: item.sheet.w * s,
            height: item.sheet.h * s,
            tintColor: l.slot === 'light' ? undefined : colours[l.slot],
          }}
        />
      ))}
    </View>
  );
});

function Arm({
  parts,
  side,
  k,
  colours,
  v,
  origin,
}: {
  parts: LookParts;
  side: 'L' | 'R';
  k: number;
  colours: SlotColours;
  v: Values & { deg: Record<string, Animated.AnimatedInterpolation<string>> };
  origin: readonly [number, number];
}) {
  const upper = parts.upper[side];
  const fore = parts.fore[side];
  const shoulder = upper?.part.pivot ?? [side === 'L' ? 46 : 74, 97];
  const elbow = fore?.part.pivot ?? [shoulder[0], 117.5];
  return (
    <Joint
      x={(shoulder[0] - origin[0]) * k}
      y={(shoulder[1] - origin[1]) * k}
      transform={[
        { translateX: side === 'L' ? v.shL : v.shR },
        { rotate: side === 'L' ? v.deg.aL! : v.deg.aR! },
      ]}
    >
      <Part p={upper} at={shoulder} k={k} colours={colours} />
      <Joint
        x={(elbow[0] - shoulder[0]) * k}
        y={(elbow[1] - shoulder[1]) * k}
        transform={[{ rotate: side === 'L' ? v.deg.eL! : v.deg.eR! }]}
      >
        <Part p={fore} at={elbow} k={k} colours={colours} />
      </Joint>
    </Joint>
  );
}

function Leg({
  parts,
  side,
  k,
  colours,
  v,
  knees,
}: {
  parts: LookParts;
  side: 'L' | 'R';
  k: number;
  colours: SlotColours;
  v: Values & { deg: Record<string, Animated.AnimatedInterpolation<string>> };
  knees: boolean;
}) {
  const thigh = parts.thigh[side];
  const hip = thigh?.part.pivot ?? [side === 'L' ? 51.5 : 68.5, HIP_Y];
  const knee = [hip[0], HIP_Y + BODY.thigh] as const;
  return (
    <Joint
      x={(hip[0] - 60) * k}
      y={(hip[1] - FEET_Y) * k}
      transform={[
        { translateX: side === 'L' ? v.legL : v.legR },
        { rotate: side === 'L' ? v.deg.thL! : v.deg.thR! },
      ]}
    >
      <Joint x={0} y={0} transform={[{ scaleY: v.thS }]}>
        <Part p={thigh} at={hip} k={k} colours={colours} />
      </Joint>
      <Joint
        x={0}
        y={0}
        transform={[{ translateY: v.shinY }, { rotate: side === 'L' ? v.deg.knL! : v.deg.knR! }]}
      >
        <Part p={parts.shin[side]} at={knee} k={k} colours={colours} />
        {knees ? <Part p={parts.knee[side]} at={knee} k={k} colours={colours} /> : null}
      </Joint>
    </Joint>
  );
}

/**
 * The avatar as shaded parts on a jointed rig. Give it a `pose` for a still
 * avatar, or move it every frame through `rig` (see useAvatarMotion).
 */
export function ShadedAvatar({
  look,
  size,
  framing = 'full',
  detail = 'full',
  pose,
  rig,
  accessibilityLabel,
}: {
  look: AvatarLook;
  /** Height in pixels: head to toe for a full avatar, the box for a close-up. */
  size: number;
  framing?: Framing;
  /**
   * `full` fetches the full sheets for this look (once; they're kept).
   * `preview` makes do with what's here, for thumbnails.
   */
  detail?: 'full' | 'preview';
  pose?: Pose;
  rig?: Ref<AvatarRig>;
  accessibilityLabel?: string;
}) {
  const box = avatarBox(size, framing);
  const { k } = box;
  const start = pose ?? stillPose('stand');
  const [v] = useState(() => {
    const vals = Object.fromEntries(VALUES.map((n) => [n, new Animated.Value(0)])) as Values;
    write(vals, start, k);
    const d = {
      lean: deg(vals.lean),
      head: deg(vals.head),
      aL: deg(vals.aL),
      eL: deg(vals.eL),
      aR: deg(vals.aR),
      eR: deg(vals.eR),
      thL: deg(vals.thL),
      thR: deg(vals.thR),
      knL: deg(vals.knL),
      knR: deg(vals.knR),
    };
    return { ...vals, deg: d };
  });
  const [moved, setShown] = useState(() => shownFor(start, false, 0));
  const last = useRef({ pose: start, k });

  useImperativeHandle(
    rig,
    () => ({
      apply(p, blinking = false) {
        last.current.pose = p;
        write(v, p, last.current.k);
        const next = shownFor(p, blinking, Date.now());
        setShown((cur) => (sameShown(cur, next) ? cur : next));
      },
    }),
    [v],
  );

  // A still avatar follows its pose; a moving one is redrawn at a new size.
  useEffect(() => {
    const p = pose ?? last.current.pose;
    last.current = { pose: p, k };
    write(v, p, k);
  }, [pose, k, v]);
  const still = useMemo(() => (pose ? shownFor(pose, false, 0) : null), [pose]);
  const shown = still ?? moved;

  const parts = useMemo(() => partsFor(look), [look]);
  const colours = useMemo(() => slotColours(look), [look]);
  const items = useMemo(() => (detail === 'full' ? itemsOf(parts) : []), [parts, detail]);
  const sheets = usePacks(items);
  const head = (front: boolean) => (
    <Joint
      x={0}
      y={(NECK[1] - HIP_Y) * k}
      transform={[{ translateX: v.hx }, { translateY: v.hy }, { rotate: v.deg.head }]}
    >
      {front ? (
        <>
          {shown.farEar ? <Part p={parts.earR} at={NECK} k={k} colours={colours} /> : null}
          <Animated.View style={{ position: 'absolute', transform: [{ translateX: v.earL }] }}>
            <Part p={parts.earL} at={NECK} k={k} colours={colours} />
          </Animated.View>
          <Part p={parts.head} at={NECK} k={k} colours={colours} />
          <Svg
            width={120 * k}
            height={120 * k}
            viewBox="0 0 120 120"
            style={{ position: 'absolute', left: -NECK[0] * k, top: -NECK[1] * k }}
            pointerEvents="none"
          >
            {/* Face features are drawn on a 120-wide head centred on 60, 59. */}
            <G transform="translate(60 52) scale(0.9) translate(-60 -59)">
              <AvatarFace look={look} face={shown.face} />
            </G>
          </Svg>
          <Animated.View style={{ position: 'absolute', transform: [{ translateX: v.hair }] }}>
            <Part p={parts.hair} at={NECK} k={k} colours={colours} />
            <Part p={parts.headwear} at={NECK} k={k} colours={colours} />
          </Animated.View>
        </>
      ) : (
        <Part p={parts.hairBack} at={NECK} k={k} colours={colours} />
      )}
    </Joint>
  );

  const origin = [60, HIP_Y] as const;
  const arm = (side: 'L' | 'R') => (
    <Arm parts={parts} side={side} k={k} colours={colours} v={v} origin={origin} />
  );
  const offset =
    framing === 'head'
      ? { left: -HEAD.left * k, top: -HEAD.top * k }
      : { left: 0, top: -FULL.top * k };

  return (
    <Sheets.Provider value={sheets}>
      <View
        accessible={!!accessibilityLabel}
        accessibilityRole={accessibilityLabel ? 'image' : undefined}
        accessibilityLabel={accessibilityLabel}
        pointerEvents="none"
        style={{
          width: box.width,
          height: box.height,
          overflow: framing === 'head' ? 'hidden' : 'visible',
        }}
      >
        <View style={{ position: 'absolute', ...offset }}>
          <Joint
            x={60 * k}
            y={FEET_Y * k}
            transform={[
              { translateX: v.shift },
              { translateY: v.bob },
              { scaleX: v.sx },
              { scaleY: v.sy },
            ]}
          >
            <Joint x={0} y={0} transform={[{ translateY: v.drop }]}>
              <Leg parts={parts} side="R" k={k} colours={colours} v={v} knees={shown.knees} />
              <Leg parts={parts} side="L" k={k} colours={colours} v={v} knees={shown.knees} />
              <Part p={parts.hips} at={[60, FEET_Y]} k={k} colours={colours} />
              <Joint x={0} y={(HIP_Y - FEET_Y) * k} transform={[{ rotate: v.deg.lean }]}>
                {head(false)}
                {shown.behind ? arm('R') : null}
                <Part p={parts.neck} at={origin} k={k} colours={colours} />
                <Joint x={0} y={0} transform={[{ scaleX: v.torso }]}>
                  <Part p={parts.torso} at={origin} k={k} colours={colours} />
                </Joint>
                {arm('L')}
                {shown.behind ? null : arm('R')}
                {head(true)}
              </Joint>
            </Joint>
          </Joint>
        </View>
      </View>
    </Sheets.Provider>
  );
}
