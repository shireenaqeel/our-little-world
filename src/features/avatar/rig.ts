// The avatar's jointed rig: what a pose is, how poses blend over time, and the
// small movements (walking, breathing, blinking) laid on top.
//
// Everything is in rig units on a 120 x 200 canvas with the feet at y 196.
// Angles are degrees, positive clockwise on screen. `turn` runs from -1 (facing
// left) to 1 (facing right); the figure is mirrored when it's negative.

export type Eyes = 'open' | 'closed' | 'happy' | 'wide' | 'heart' | 'wink' | 'sleepy';
export type MouthShape = 'smile' | 'grin' | 'laugh' | 'o' | 'kiss' | 'flat' | 'sad' | 'yawn';
export type Prop = '' | 'phone' | 'heart';

export type Pose = {
  turn: number;
  /** Upper body lean round the hips. */
  lean: number;
  /** Lift off the ground. */
  bob: number;
  /** Squash (positive) or stretch (negative). */
  sq: number;
  /** Head tilt, and its nudge in x and y. */
  head: number;
  hx: number;
  hy: number;
  /** Sideways shift, for leaning into a hug. */
  dx: number;
  /** Shoulders (a) and elbows (e), left and right. */
  aL: number;
  eL: number;
  aR: number;
  eR: number;
  /** Hips (l) and knees (k). */
  lL: number;
  kL: number;
  lR: number;
  kR: number;
  /** 0 standing, 1 sitting. */
  sit: number;
  brow: number;
  sad: number;
  blush: number;
  gaze: number;
  /** Mouth moving as if talking. */
  talk: number;
  /** Drawn in front of the other person when above theirs. */
  z: number;
  eyes: Eyes;
  mouth: MouthShape;
  prop: Prop;
};

export const BASE: Pose = {
  turn: 0,
  lean: 0,
  bob: 0,
  sq: 0,
  head: 0,
  hx: 0,
  hy: 0,
  dx: 0,
  aL: 8,
  eL: -6,
  aR: -8,
  eR: 6,
  lL: 0,
  kL: 0,
  lR: 0,
  kR: 0,
  sit: 0,
  brow: 0,
  sad: 0,
  blush: 0,
  gaze: 0,
  talk: 0,
  z: 0,
  eyes: 'open',
  mouth: 'smile',
  prop: '',
};

type NumKey = { [K in keyof Pose]: Pose[K] extends number ? K : never }[keyof Pose];
type TextKey = Exclude<keyof Pose, NumKey>;
const NUM = (Object.keys(BASE) as (keyof Pose)[]).filter(
  (k) => typeof BASE[k] === 'number',
) as NumKey[];
const TEXT = (Object.keys(BASE) as (keyof Pose)[]).filter(
  (k) => typeof BASE[k] !== 'number',
) as TextKey[];

/** A step in a move: at `t` milliseconds, these fields have reached these values. */
export type Key = readonly [number, Partial<Pose>];

// ------------------------------------------------------------------ body sizes

/** The one body for now: the "regular" build at "mid" height. */
export const BODY = {
  shoulder: 19,
  waist: 16,
  hip: 17,
  thigh: 27,
  shin: 25,
} as const;
export const HIP_Y = 190 - BODY.thigh - BODY.shin;
export const FEET_Y = 196;
/** Where a sitting avatar meets the seat. */
export const SEAT_Y = HIP_Y + 8;
/** Thigh length when sitting: it points at you, so it's drawn short. */
const SEATED_THIGH = 7;

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
export const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** The point the avatar stands (or sits) on, in rig units, as it sits down. */
export const anchorY = (sit: number) => lerp(FEET_Y, SEAT_Y, sit);
export const thighLength = (sit: number) => lerp(BODY.thigh, SEATED_THIGH, sit);

// ------------------------------------------------------------------ motion

const fill = (prev: Pose, part: Partial<Pose>): Pose => ({ ...prev, ...part });

type Clip = { t0: number; keys: [number, Pose][]; done: () => void };

/**
 * One avatar's movement. `step` is called every frame with the clock; `play`
 * runs a move made of keys, easing from wherever the avatar is now. A move
 * returns to the resting pose afterwards unless it's kept.
 */
export class Motion {
  base: Pose;
  /** This frame's pose, with walking and breathing laid on. */
  pose: Pose;
  /** The pose before those, which moves ease from. */
  private smooth: Pose;
  private clip: Clip | null = null;
  private walkAmp = 0;
  private phase = 0;
  private nextBlink: number;
  private blinkUntil = 0;
  /** True for the frames the eyes are shut in a blink. */
  blinking = false;
  /** True while walking (or still slowing to a stop). */
  walking = false;

  constructor(
    base: Partial<Pose> = {},
    private seed = 0,
    private random: () => number = Math.random,
  ) {
    this.base = fill(BASE, base);
    this.pose = { ...this.base };
    this.smooth = { ...this.base };
    this.nextBlink = 1500 + seed * 900;
  }

  get busy() {
    return this.clip !== null;
  }

  /** Runs a move. Resolves when it (and the return to rest) is over. */
  play(keys: readonly Key[], now: number, opts: { keep?: boolean } = {}): Promise<void> {
    this.clip?.done();
    const start = { ...this.smooth };
    const full: [number, Pose][] = [[0, start]];
    let prev = start;
    for (const [t, part] of keys) {
      prev = fill(prev, part);
      full.push([t, prev]);
    }
    if (opts.keep) this.base = keys.reduce((b, [, part]) => fill(b, part), this.base);
    else full.push([full[full.length - 1]![0] + 380, { ...this.base }]);
    return new Promise((done) => {
      this.clip = { t0: now, keys: full, done };
    });
  }

  /** Sets the resting pose without a move, easing there over the next frames. */
  rest(part: Partial<Pose>) {
    this.base = fill(this.base, part);
  }

  /** Jumps straight to a resting pose, ending any move. */
  snap(part: Partial<Pose>) {
    this.stop();
    this.base = fill(this.base, part);
    this.smooth = { ...this.base };
    this.pose = { ...this.base };
  }

  stop() {
    const c = this.clip;
    this.clip = null;
    c?.done();
  }

  private clipPose(now: number): Pose {
    const c = this.clip;
    if (!c) return { ...this.base };
    const e = now - c.t0;
    const last = c.keys[c.keys.length - 1]!;
    if (e >= last[0]) {
      this.clip = null;
      c.done();
      return { ...last[1] };
    }
    let i = 0;
    while (i < c.keys.length - 2 && c.keys[i + 1]![0] <= e) i++;
    const [ta, pa] = c.keys[i]!;
    const [tb, pb] = c.keys[i + 1]!;
    const k = ease(clamp((e - ta) / Math.max(1, tb - ta), 0, 1));
    const out = { ...pa };
    for (const f of NUM) out[f] = lerp(pa[f], pb[f], k);
    for (const f of TEXT) (out as Record<TextKey, string>)[f] = k < 0.5 ? pa[f] : pb[f];
    return out;
  }

  /**
   * Works out this frame's pose. `walking` blends the walk cycle in and out;
   * `still` turns off breathing and blinking (reduced motion).
   */
  step(now: number, dt: number, walking: boolean, still = false): Pose {
    this.walkAmp = lerp(this.walkAmp, walking ? 1 : 0, Math.min(1, dt * 9));
    if (!walking && this.walkAmp < 0.02) this.walkAmp = 0;
    if (walking) this.phase += dt * 10.5;
    this.walking = walking || this.walkAmp > 0;
    const settled = !this.clip;
    const p = this.clipPose(now);
    if (settled) {
      // Ease toward the resting pose rather than jumping (a new facing, say).
      const k = Math.min(1, dt * 8);
      for (const f of NUM) p[f] = lerp(this.smooth[f], this.base[f], k);
    }
    this.smooth = { ...p };
    const a = this.walkAmp;
    if (a > 0) {
      const s = Math.sin(this.phase);
      p.lL = -26 * s * a;
      p.lR = 26 * s * a;
      p.kL = 30 * a * Math.max(0, Math.sin(this.phase + 1.3));
      p.kR = 30 * a * Math.max(0, -Math.sin(this.phase + 1.3));
      p.aL += 24 * s * a;
      p.aR += 24 * s * a;
      p.eL -= 18 * a;
      p.eR -= 18 * a;
      p.bob += 3.2 * a * (1 - Math.abs(s));
      p.lean += 5 * a;
    }
    if (!still) {
      p.bob += 0.7 * Math.sin(now / 520 + this.seed);
      if (now > this.nextBlink) {
        this.blinkUntil = now + 130;
        this.nextBlink = now + 2200 + this.random() * 3200;
      }
      this.blinking = now < this.blinkUntil;
    } else this.blinking = false;
    this.pose = p;
    return p;
  }
}

// ------------------------------------------------------------------ set moves

/** Moves the keys so the whole move takes `ms`. */
const fit = (keys: Key[], ms: number): Key[] => {
  const end = keys[keys.length - 1]![0];
  return keys.map(([t, p]) => [Math.round((t / end) * ms), p]);
};

/** Sitting down on a seat over `ms`; `facing` is the turn to settle into. */
export const sitDown = (facing: number, ms = 700): Key[] =>
  fit(
    [
      [160, { turn: 0, sq: 0.07 }],
      [420, { sit: 1, sq: -0.05, lean: -3, aL: 18, eL: -40, aR: -18, eR: 40 }],
      [560, { sq: 0.05 }],
      [700, { sq: 0, turn: facing }],
    ],
    ms,
  );

export const standUp = (ms = 420): Key[] =>
  fit(
    [
      [120, { sq: 0.05, lean: 4 }],
      [420, { sit: 0, sq: 0, lean: 0, aL: 8, eL: -6, aR: -8, eR: 6 }],
    ],
    ms,
  );

/** A wave at you with the arm on the side given (1 right, -1 left). */
export function wave(side: 1 | -1): Key[] {
  const a = side > 0 ? 'aR' : 'aL';
  const e = side > 0 ? 'eR' : 'eL';
  const keys: Key[] = [
    [300, { turn: 0, gaze: 0, [a]: -150 * side, [e]: 10 * side, eyes: 'happy', mouth: 'grin' }],
  ];
  for (let i = 1; i <= 5; i++)
    keys.push([300 + i * 200, { [e]: (i % 2 ? -40 : 10) * side, bob: i % 2 ? 3 : 0 }]);
  keys.push([1700, { eyes: 'open', mouth: 'smile' }]);
  return keys;
}

// ------------------------------------------------------------------ joints

/** Where each joint is this frame, worked out from a pose. */
export type RigFrame = {
  /** 1 facing right, -1 facing left (the figure is drawn mirrored). */
  mirror: 1 | -1;
  /** How far turned from facing you, 0 to 1. */
  t: number;
  shiftX: number;
  /** How far the body drops so the seat, not the feet, sits on the ground point. */
  drop: number;
  bob: number;
  /** Squash and stretch, round the ground point. */
  sqX: number;
  sqY: number;
  lean: number;
  headRot: number;
  headX: number;
  headY: number;
  torsoScale: number;
  earLX: number;
  hairX: number;
  shoulderLX: number;
  shoulderRX: number;
  aL: number;
  eL: number;
  aR: number;
  eR: number;
  legLX: number;
  legRX: number;
  thighL: number;
  thighR: number;
  thighScale: number;
  shinY: number;
  shinL: number;
  shinR: number;
  /** Drawing order and what shows: the far arm goes behind when turned. */
  farArmBehind: boolean;
  seated: boolean;
  knees: boolean;
  farEar: boolean;
};

export function rigFrame(p: Pose): RigFrame {
  const t = clamp(Math.abs(p.turn), 0, 1);
  const sit = clamp(p.sit, 0, 1);
  const spread = BODY.hip * 0.5 * (1 - 0.3 * t) + 2.5 * sit;
  const tl = thighLength(sit);
  const anchor = anchorY(sit);
  return {
    mirror: p.turn < 0 ? -1 : 1,
    t,
    shiftX: p.dx,
    drop: FEET_Y - anchor,
    bob: p.bob,
    sqX: 1 + p.sq * 0.6,
    sqY: 1 - p.sq,
    lean: p.lean,
    headRot: p.head,
    headX: p.hx,
    headY: p.hy,
    torsoScale: 1 - 0.1 * t,
    earLX: 8.1 * t,
    hairX: 2.2 * t,
    shoulderLX: 3 * t,
    shoulderRX: -6 * t,
    aL: p.aL,
    eL: p.eL,
    aR: p.aR,
    eR: p.eR,
    legLX: BODY.hip * 0.5 - spread,
    legRX: spread * (1 - 0.4 * t) - BODY.hip * 0.5,
    thighL: p.lL * (1 - sit),
    thighR: p.lR * (1 - sit),
    thighScale: tl / BODY.thigh,
    shinY: tl,
    shinL: p.kL - p.lL * sit,
    shinR: p.kR - p.lR * sit,
    farArmBehind: t > 0.3,
    seated: sit > 0.5,
    knees: sit > 0.35,
    farEar: t < 0.35,
  };
}

/** The resting pose for standing, sitting or waving, facing `turn`. */
export function stillPose(kind: 'stand' | 'sit' | 'wave', turn = 0): Pose {
  if (kind === 'sit') return { ...BASE, turn, sit: 1, lean: -3, aL: 18, eL: -40, aR: -18, eR: 40 };
  if (kind === 'wave') return { ...BASE, turn: 0, aR: -150, eR: 10, eyes: 'happy', mouth: 'grin' };
  return { ...BASE, turn };
}
