import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  Animated,
  Easing,
  Image,
  Platform,
  Pressable,
  ScrollView,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';

import { ShadedAvatar, avatarBox, type AvatarRig } from '@/components/avatar/ShadedAvatar';
import { useAvatarLoop } from '@/components/avatar/useAvatarLoop';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import type { AvatarLook } from '@/features/avatar/look';
import { pickMoment, withReach, type Pick, type Sparkle } from '@/features/avatar/moments';
import { FEET_Y, Motion, SEAT_Y, sitDown, standUp, stillPose, wave } from '@/features/avatar/rig';
import {
  OBJECTS,
  P,
  VIEW,
  hitTest,
  pixelToRoom,
  roomToPixel,
  up,
  type ObjectId,
} from '@/features/world/geometry';
import { FRONT_ART, type ArtLayer } from '@/features/world/room-art';
import {
  FIGURE_H,
  SEATS,
  SEAT_FRONT_V,
  SEAT_H,
  freeSpot,
  pathTime,
  piecesInFront,
  restingSpot,
  seat,
  seatAt,
  stepTime,
  tagsOver,
  walkPath,
  type FrontPiece,
  type Pose,
  type Spot,
} from '@/features/world/walking';
import { currentStatus, energyBar } from '@/features/world/check-in';
import { moodLabel, type Mood } from '@/features/world/mood';
import { OBJECT_INFO, OBJECT_ORDER, TAG_LABELS } from '@/features/world/objects';
import { skyPhase } from '@/features/distance/time';
import { roomLighting, roomTheme, type RoomLighting } from '@/features/world/room-themes';
import { useReducedMotion } from '@/lib/reduced-motion';
import { useTheme } from '@/theme/ThemeProvider';

import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { RoomDrawing, RoomTags } from './RoomDrawing';
import { Sparkles, type Spark } from './Sparkles';
import { WeatherIcon } from './WeatherIcon';

export type RoomPerson = {
  id: string;
  name: string;
  look: AvatarLook;
  isMe: boolean;
  /** Today's mood, already checked with currentMood(). */
  mood: Mood | null;
  /** Today's energy, 1 to 5. */
  energy?: number | null;
  /** What they're up to and their line, while it's fresh. */
  status?: ReturnType<typeof currentStatus>;
  /** They've left you a note you haven't read; shows an envelope over their head. */
  hasNote?: boolean;
};
const sameSpot = (a: Spot, b: Spot) => a.u === b.u && a.v === b.v && !!a.seat === !!b.seat;

/** A piece of furniture drawn again over an avatar standing behind it. */
function FrontPieceImage({
  layer,
  size,
  lighting,
}: {
  layer: ArtLayer;
  size: { w: number; h: number };
  lighting: RoomLighting;
}) {
  const p = roomToPixel(layer.x, layer.y, size.w, size.h);
  const style = {
    position: 'absolute' as const,
    left: p.x,
    top: p.y,
    width: layer.w * p.scale,
    height: layer.h * p.scale,
  };
  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}
    >
      <Image source={layer.src} style={style} />
      {/* the same time-of-day wash the room gets */}
      {lighting.shadeOpacity ? (
        <Image
          source={layer.src}
          style={[style, { tintColor: lighting.shade, opacity: lighting.shadeOpacity }]}
        />
      ) : null}
    </View>
  );
}

function RoomAvatar({
  person,
  spot,
  pose,
  facing,
  motion,
  size,
  reduced,
  active,
  fronts,
  lighting,
  onSettle,
}: {
  person: RoomPerson;
  spot: Spot;
  /** How they stand once they've arrived. */
  pose: Pose;
  /** Which way they face once settled: -1 left, 0 at you, 1 right. */
  facing: number;
  motion: Motion;
  size: { w: number; h: number };
  reduced: boolean;
  /** False while the room is off screen, so nothing moves for no one. */
  active: boolean;
  fronts?: Record<FrontPiece, ArtLayer>;
  lighting: RoomLighting;
  /** Called with true once they've sat down, and false when they get up. */
  onSettle?: (seated: boolean) => void;
}) {
  const scale = Math.min(size.w / VIEW.w, size.h / VIEW.h);
  const h = FIGURE_H * scale;
  const box = avatarBox(h);
  const w = box.width;
  /** Top-left of the avatar's box at a spot, in pixels: feet (or seat) on the spot. */
  const place = (s: Spot) => {
    const [x, y] = s.seat ? up(P(s.u, s.v), SEAT_H) : P(s.u, s.v);
    const px = roomToPixel(x, y, size.w, size.h);
    return { x: px.x - w / 2, y: px.y - box.feetY };
  };
  const [pos] = useState(() => new Animated.ValueXY(place(spot)));
  // Where they are on the floor, to know what they're standing behind.
  const [floor] = useState(() => new Animated.ValueXY({ x: spot.u, y: spot.v }));
  const [walking, setWalking] = useState(false);
  const walkingNow = useRef(false);
  const [behind, setBehind] = useState<FrontPiece[]>(() => piecesInFront(spot.u, spot.v));
  const rig = useRef<AvatarRig>(null);
  const last = useRef(spot);
  const lastSize = useRef(size);
  const facingNow = useRef(facing);
  useEffect(() => {
    facingNow.current = facing;
  }, [facing]);

  useAvatarLoop(motion, rig, { still: reduced || !active, walking: walkingNow });

  const walk = (on: boolean) => {
    walkingNow.current = on;
    setWalking(on);
  };

  useEffect(() => {
    const id = floor.addListener(({ x, y: v }) => {
      const next = piecesInFront(x, v);
      setBehind((cur) => (cur.join() === next.join() ? cur : next));
    });
    return () => floor.removeListener(id);
  }, [floor]);

  useEffect(() => {
    const resized = lastSize.current.w !== size.w || lastSize.current.h !== size.h;
    lastSize.current = size;
    if (resized || reduced || sameSpot(last.current, spot)) {
      pos.setValue(place(spot));
      floor.setValue({ x: spot.u, y: spot.v });
      if (!sameSpot(last.current, spot) || !resized)
        motion.snap(stillPose(spot.seat ? 'sit' : 'stand', facingNow.current));
      last.current = spot;
      walk(false);
      return;
    }
    const from = last.current;
    last.current = spot;
    const path = walkPath(from, spot);
    const native = Platform.OS !== 'web';
    let stopped = false;
    let current: Animated.CompositeAnimation | null = null;
    const step = (i: number) => {
      if (stopped) return;
      const to = path[i];
      if (!to) {
        walk(false);
        return;
      }
      const at = i ? path[i - 1]! : from;
      const dx = P(to.u, to.v)[0] - P(at.u, at.v)[0];
      const duration = stepTime(at, to);
      if (to.seat) {
        // The hop onto the seat is the sitting down.
        walk(false);
        void motion.play(sitDown(facingNow.current, duration + 250), performance.now(), {
          keep: true,
        });
      } else {
        if (at.seat) void motion.play(standUp(duration), performance.now(), { keep: true });
        if (Math.abs(dx) > 1) motion.rest({ turn: dx < 0 ? -0.9 : 0.9 });
        walk(true);
      }
      const easing = Easing.inOut(Easing.quad);
      current = Animated.parallel([
        Animated.timing(pos, { toValue: place(to), duration, easing, useNativeDriver: native }),
        Animated.timing(floor, {
          toValue: { x: to.u, y: to.v },
          duration,
          easing,
          useNativeDriver: false,
        }),
      ]);
      current.start(({ finished }) => finished && step(i + 1));
    };
    step(0);
    return () => {
      stopped = true;
      current?.stop();
    };
    // Size changes are handled above; only a new spot should start a walk.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spot.u, spot.v, spot.seat, size.w, size.h, reduced]);

  const shown: Pose = walking ? 'stand' : pose;
  const seated = shown === 'sit';
  useEffect(() => onSettle?.(seated), [seated, onSettle]);

  // Once settled, turn to face the way they should (usually each other).
  useEffect(() => {
    if (walking) return;
    if (reduced) motion.snap({ turn: facing });
    else motion.rest({ turn: facing });
  }, [walking, facing, motion, reduced]);

  // Waving from the door when you're apart.
  useEffect(() => {
    if (walking || shown !== 'wave') return;
    if (reduced) {
      motion.snap(stillPose('wave'));
      return () => motion.snap(stillPose('stand', facingNow.current));
    }
    const hello = () => {
      if (!motion.busy) void motion.play(wave(1), performance.now());
    };
    const first = setTimeout(hello, 700);
    const again = setInterval(hello, 7000);
    return () => {
      clearTimeout(first);
      clearInterval(again);
    };
  }, [walking, shown, motion, reduced]);

  // Bubbles sit over the head, which is lower once they've sat down.
  const top = seated ? (FEET_Y - SEAT_Y) * box.k : 0;
  return (
    <>
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: w,
          height: h,
          transform: [{ translateX: pos.x }, { translateY: pos.y }],
        }}
      >
        {seated ? null : (
          // A soft shadow where they stand, darker right under the feet.
          <>
            <View
              style={{
                position: 'absolute',
                top: box.feetY - h * 0.09,
                left: w * 0.14,
                width: w * 0.72,
                height: h * 0.15,
                borderRadius: 999,
                backgroundColor: 'rgba(20,10,40,0.12)',
              }}
            />
            <View
              style={{
                position: 'absolute',
                top: box.feetY - h * 0.045,
                left: w * 0.28,
                width: w * 0.44,
                height: h * 0.08,
                borderRadius: 999,
                backgroundColor: 'rgba(20,10,40,0.18)',
              }}
            />
          </>
        )}
        <ShadedAvatar look={person.look} size={h} rig={rig} />
        {person.mood ? (
          <View
            style={{
              position: 'absolute',
              top: top - h * 0.36,
              left: w / 2 - h * 0.17,
              width: h * 0.34,
              height: h * 0.34,
              borderRadius: 999,
              backgroundColor: 'rgba(255,255,255,0.92)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <WeatherIcon mood={person.mood} size={h * 0.28} />
          </View>
        ) : null}
        {person.status?.activity ? (
          <View
            style={{
              position: 'absolute',
              top: top - h * 0.3,
              left: w / 2 + (person.mood ? h * 0.13 : -h * 0.12),
              width: h * 0.24,
              height: h * 0.24,
              borderRadius: 999,
              backgroundColor: 'rgba(255,255,255,0.92)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ fontSize: h * 0.14, lineHeight: h * 0.2 }}>
              {person.status.activity.emoji}
            </Text>
          </View>
        ) : null}
        {person.hasNote ? (
          <View style={{ position: 'absolute', left: 0, top, width: w, height: h }}>
            <NoteBubble h={h} w={w} reduced={reduced} />
          </View>
        ) : null}
      </Animated.View>
      {fronts
        ? behind.map((k) => (
            <FrontPieceImage key={k} layer={fronts[k]} size={size} lighting={lighting} />
          ))
        : null}
    </>
  );
}

/** A heart over the two of you when you're sitting together. */
function SofaHeart({ size, reduced }: { size: { w: number; h: number }; reduced: boolean }) {
  const [float] = useState(() => new Animated.Value(0));
  const [fade] = useState(() => new Animated.Value(reduced ? 1 : 0));
  const s = Math.min(size.w / VIEW.w, size.h / VIEW.h) * 30;
  useEffect(() => {
    if (reduced) return;
    const native = Platform.OS !== 'web';
    Animated.timing(fade, { toValue: 1, duration: 400, useNativeDriver: native }).start();
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(float, { toValue: -s * 0.25, duration: 900, useNativeDriver: native }),
        Animated.timing(float, { toValue: 0, duration: 900, useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [fade, float, reduced, s]);
  const mid = (SEATS[0] + SEATS[1]) / 2;
  const [x, y] = up(P(mid, SEAT_FRONT_V), SEAT_H + 118);
  const px = roomToPixel(x, y, size.w, size.h);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: px.x - s / 2,
        top: px.y - s / 2,
        opacity: fade,
        transform: [{ translateY: float }],
      }}
    >
      <Ionicons name="heart" size={s} color="#ff5a8a" />
    </Animated.View>
  );
}

/** A little envelope that bobs beside someone who left you a note. */
function NoteBubble({ h, w, reduced }: { h: number; w: number; reduced: boolean }) {
  const [float] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) return;
    const native = Platform.OS !== 'web';
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(float, { toValue: -h * 0.05, duration: 700, useNativeDriver: native }),
        Animated.timing(float, { toValue: 0, duration: 700, useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [float, h, reduced]);
  const s = h * 0.3;
  return (
    <Animated.View
      style={{
        position: 'absolute',
        top: -h * 0.12,
        left: w * 0.72,
        width: s,
        height: s,
        borderRadius: 999,
        backgroundColor: '#ffffff',
        borderWidth: 2,
        borderColor: '#1d1535',
        alignItems: 'center',
        justifyContent: 'center',
        transform: [{ translateY: float }],
      }}
    >
      <Text style={{ fontSize: s * 0.55, lineHeight: s * 0.75 }}>💌</Text>
    </Animated.View>
  );
}

/** Morning, day, evening or night where you are; checked every five minutes. */
function useSkyPhase() {
  const read = () => {
    const d = new Date();
    return skyPhase(d.getHours() + d.getMinutes() / 60);
  };
  const [phase, setPhase] = useState(read);
  useEffect(() => {
    const t = setInterval(() => setPhase(read()), 5 * 60_000);
    return () => clearInterval(t);
  }, []);
  return phase;
}

/**
 * The shared room on Home. Tap the floor to walk; tap an object to see what it
 * holds. Objects always win over avatars, so an avatar never blocks a tap.
 */
export function WorldStage({
  people,
  onCheckIn,
  gymStreak = 0,
  themeId,
  plant,
  apart = false,
}: {
  people: RoomPerson[];
  /** Opens "How are you doing?". */
  onCheckIn?: () => void;
  gymStreak?: number;
  /** The room theme you've both picked. */
  themeId?: string | null;
  /** How far your plant has grown from what you've done together. */
  plant?: { leaves: number; blooms: number };
  /** Long-distance mode: your partner waves from the door. */
  apart?: boolean;
}) {
  const { spacing, radii } = useTheme();
  const palette = roomTheme(themeId);
  const phase = useSkyPhase();
  const lighting = useMemo(() => roomLighting(phase), [phase]);
  const stageId = useId().replace(/[^a-zA-Z0-9]/g, '');
  const reduced = useReducedMotion();
  const box = useRef<ComponentRef<typeof Pressable>>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [spots, setSpots] = useState<Record<string, Spot>>({});
  const [open, setOpen] = useState<ObjectId | null>(null);
  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const me = people.find((p) => p.isMe);
  const focused = useIsFocused();

  useEffect(() => () => void (openTimer.current && clearTimeout(openTimer.current)), []);

  // One set of movements per person, kept for as long as the room is up.
  const [motions] = useState(() => new Map<string, Motion>());
  const motionOf = useCallback(
    (id: string) => {
      let m = motions.get(id);
      if (!m) motions.set(id, (m = new Motion({}, motions.size * 1.7)));
      return m;
    },
    [motions],
  );
  const [front, setFront] = useState<string | null>(null);
  const [sparks, setSparks] = useState<Spark[]>([]);
  const sparkId = useRef(0);
  const dropSpark = useCallback(
    (id: number) => setSparks((all) => all.filter((s) => s.id !== id)),
    [],
  );

  const evening = phase === 'dusk' || phase === 'night';
  const resting = (p: RoomPerson) => restingSpot(p, { evening, apart });
  const spotOf = (p: RoomPerson) => spots[p.id] ?? resting(p).spot;
  const poseOf = (p: RoomPerson): Pose =>
    spotOf(p).seat ? 'sit' : spots[p.id] ? 'stand' : resting(p).pose;
  const [seated, setSeated] = useState<Record<string, boolean>>({});
  const settle = useMemo(() => {
    const fns: Record<string, (on: boolean) => void> = {};
    return (id: string) =>
      (fns[id] ??= (on) => setSeated((s) => (s[id] === on ? s : { ...s, [id]: on })));
  }, []);

  const walkMeTo = (to: Spot) => {
    if (!me) return 0;
    // Walking off ends whatever the two of you were doing.
    for (const m of motions.values()) m.stop();
    setFront(null);
    const from = spotOf(me);
    setSpots((s) => ({ ...s, [me.id]: to }));
    return reduced ? 0 : pathTime(from, walkPath(from, to));
  };

  const openObject = (id: ObjectId) => {
    const stand = OBJECTS.find((o) => o.id === id)!.stand;
    const wait = walkMeTo(stand);
    if (openTimer.current) clearTimeout(openTimer.current);
    if (wait === 0) setOpen(id);
    else openTimer.current = setTimeout(() => setOpen(id), wait);
  };

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize({ w: width, h: height });
  };

  const onPress = (e: GestureResponderEvent) => {
    if (!size) return;
    let x = e.nativeEvent.locationX;
    let y = e.nativeEvent.locationY;
    if (Platform.OS === 'web') {
      // On the web the event target can be an inner shape; measure from the room's own box.
      const el = box.current as unknown as HTMLElement | null;
      const rect = el?.getBoundingClientRect();
      const ev = e.nativeEvent as unknown as { clientX?: number; pageX: number; pageY: number };
      if (rect) {
        x = (ev.clientX ?? ev.pageX) - rect.left;
        y =
          ((e.nativeEvent as unknown as { clientY?: number }).clientY ?? e.nativeEvent.pageY) -
          rect.top;
      }
    }
    const [rx, ry] = pixelToRoom(x, y, size.w, size.h);
    const hit = hitTest(rx, ry, TAG_LABELS);
    if (hit.kind === 'object') return openObject(hit.id);
    const onSofa = seatAt(rx, ry);
    if (onSofa !== null) {
      // Take the other seat if your partner is already in that one.
      const other = people.find((p) => !p.isMe);
      const taken = other && spotOf(other).seat && spotOf(other).u === SEATS[onSofa];
      walkMeTo(seat(taken ? ((1 - onSofa) as 0 | 1) : onSofa));
    } else if (hit.kind === 'floor') walkMeTo(freeSpot({ u: hit.u, v: hit.v }));
  };

  // Where each person's feet (or seat) are on screen, and how big an avatar is.
  const groundOf = (p: RoomPerson) => {
    const s = spotOf(p);
    const [x, y] = s.seat ? up(P(s.u, s.v), SEAT_H) : P(s.u, s.v);
    return size ? roomToPixel(x, y, size.w, size.h) : { x: 0, y: 0, scale: 1 };
  };
  const unit = size ? avatarBox(FIGURE_H * Math.min(size.w / VIEW.w, size.h / VIEW.h)).k : 1;
  const facingOf = (p: RoomPerson) => {
    const other = people.find((o) => o.id !== p.id);
    if (!other) return 0.15;
    const turn = spotOf(p).seat ? 0.35 : 0.6;
    return groundOf(other).x >= groundOf(p).x ? turn : -turn;
  };

  // The latest of everything, for the timers below.
  const latest = useRef({ people, groundOf, seated, unit });
  useEffect(() => {
    latest.current = { people, groundOf, seated, unit };
  });

  const sparkle = useCallback((kind: Sparkle, x: number, y: number, count = 1) => {
    setSparks((all) => [
      ...all,
      ...Array.from({ length: count }, (_, i) => ({
        id: ++sparkId.current,
        kind,
        x: x + (i % 2 ? 1 : -1) * i * 4,
        y,
        delay: i * 220,
      })),
    ]);
  }, []);

  const play = useCallback(
    (pick: Pick, timers: ReturnType<typeof setTimeout>[]) => {
      const { people: all, groundOf: at, unit: k, seated: sat } = latest.current;
      const now = performance.now();
      const { moment } = pick;
      const lead = moment.a.some(([, p]) => p.z)
        ? pick.a
        : moment.b?.some(([, p]) => p.z)
          ? pick.b
          : null;
      setFront(lead ?? null);
      const runs = [motionOf(pick.a).play(withReach(moment.a, pick.reach), now)];
      if (pick.b && moment.b)
        runs.push(motionOf(pick.b).play(withReach(moment.b, pick.reach), now));
      void Promise.all(runs).then(() => setFront((f) => (f === lead ? null : f)));
      const headOf = (id: string) => {
        const p = all.find((o) => o.id === id);
        if (!p) return null;
        const g = at(p);
        return { x: g.x, y: g.y - ((sat[id] ? SEAT_Y : FEET_Y) - 22) * k };
      };
      for (const s of moment.sparkles ?? []) {
        const a = headOf(pick.a);
        const b = pick.b ? headOf(pick.b) : null;
        const from =
          s.from === 'a'
            ? a
            : s.from === 'b'
              ? b
              : a && b
                ? { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) }
                : a;
        if (from) timers.push(setTimeout(() => sparkle(s.kind, from.x, from.y, s.count), s.at));
      }
    },
    [sparkle, motionOf],
  );

  // Now and then, when they're both free, the two of you do something together.
  const moving = !reduced && focused && !!size;
  useEffect(() => {
    if (!moving) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (fn: () => void, ms: number) => timers.push(setTimeout(fn, ms));
    // A wave hello when the room opens: from your partner, or from you if you're on your own.
    later(() => {
      const { people: all } = latest.current;
      const who = all.find((p) => !p.isMe) ?? all[0];
      const m = who && motionOf(who.id);
      if (m && !m.busy && !m.walking) void m.play(wave(1), performance.now());
    }, 900);
    const next = () =>
      later(
        () => {
          const { people: all, groundOf: at, seated: sat, unit: k } = latest.current;
          const pick = pickMoment(
            all.map((p) => {
              const m = motionOf(p.id);
              return { id: p.id, x: at(p).x / k, seated: !!sat[p.id], free: !m.busy && !m.walking };
            }),
          );
          if (pick) play(pick, timers);
          next();
        },
        7000 + Math.random() * 6000,
      );
    next();
    return () => timers.forEach(clearTimeout);
  }, [moving, play, motionOf]);

  // Nearer people (further down the screen) are drawn last, and anyone leaning in for a hug.
  const ordered = [...people].sort(
    (a, b) =>
      (a.id === front ? 1 : 0) - (b.id === front ? 1 : 0) ||
      P(spotOf(a).u, spotOf(a).v)[1] - P(spotOf(b).u, spotOf(b).v)[1],
  );
  const info = open ? OBJECT_INFO[open] : null;
  const partner = people.find((p) => !p.isMe);
  return (
    <View style={{ backgroundColor: palette.stage[1], borderRadius: radii.xl, overflow: 'hidden' }}>
      <Svg
        width="100%"
        height="100%"
        style={{ position: 'absolute' }}
        preserveAspectRatio="none"
        viewBox="0 0 10 10"
        pointerEvents="none"
      >
        <Defs>
          <LinearGradient id={`stage${stageId}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={palette.stage[0]} />
            <Stop offset="1" stopColor={palette.stage[1]} />
          </LinearGradient>
        </Defs>
        <Rect width={10} height={10} fill={`url(#stage${stageId})`} />
        {lighting.shadeOpacity ? (
          <Rect
            width={10}
            height={10}
            fill={lighting.shade}
            opacity={lighting.shadeOpacity * 0.8}
          />
        ) : null}
      </Svg>
      <Pressable
        ref={box}
        onPress={onPress}
        onLayout={onLayout}
        accessible={false}
        style={{ width: '100%', aspectRatio: VIEW.w / VIEW.h }}
      >
        {size ? (
          <>
            <RoomDrawing
              width={size.w}
              height={size.h}
              theme={palette}
              lighting={lighting}
              calendarNumber={new Date().getDate()}
              leaves={plant?.leaves ?? 5}
              blooms={plant?.blooms ?? 0}
              gymStreak={gymStreak}
              showTags={false}
              animate={!reduced}
            />
            {ordered.map((p) => (
              <RoomAvatar
                key={p.id}
                person={p}
                spot={spotOf(p)}
                pose={poseOf(p)}
                facing={facingOf(p)}
                motion={motionOf(p.id)}
                size={size}
                reduced={reduced}
                active={focused}
                fronts={FRONT_ART[palette.id]}
                lighting={lighting}
                onSettle={settle(p.id)}
              />
            ))}
            <RoomTags
              width={size.w}
              height={size.h}
              faded={tagsOver(people.map(spotOf), TAG_LABELS)}
            />
            <Sparkles sparks={sparks} size={unit * 18} onDone={dropSpark} />
            {people.length === 2 && people.every((p) => seated[p.id]) ? (
              <SofaHeart size={size} reduced={reduced} />
            ) : null}
            <View style={{ position: 'absolute', top: spacing.sm, right: spacing.sm }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Room theme: ${palette.name}. Change it`}
                onPress={() => router.push('/settings/room')}
                hitSlop={6}
                style={({ pressed }) => ({
                  width: 40,
                  height: 40,
                  borderRadius: 999,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: palette.chip,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <Ionicons name="color-palette-outline" size={20} color={palette.onStage} />
              </Pressable>
            </View>
          </>
        ) : null}
      </Pressable>

      <View style={{ gap: spacing.sm, paddingHorizontal: spacing.md, paddingBottom: spacing.md }}>
        {[me, partner].map((p) => {
          if (!p) return null;
          const doing = p.status?.activity;
          const said = p.isMe
            ? p.mood
              ? `You: ${moodLabel(p.mood)}${doing ? ` · ${doing.emoji} ${doing.label}` : ''}`
              : 'How are you doing?'
            : p.mood || doing
              ? `${p.name}: ${p.mood ? moodLabel(p.mood) : ''}${p.mood && doing ? ' · ' : ''}${doing ? `${doing.emoji} ${doing.label}` : ''}`
              : `${p.name} hasn’t checked in yet`;
          return (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              accessibilityLabel={
                p.isMe
                  ? p.mood
                    ? `${said}. Check in again`
                    : 'Check in: how are you doing?'
                  : `${said}${p.status?.text ? `, “${p.status.text}”` : ''}`
              }
              accessibilityHint={p.isMe ? undefined : 'Opens how you’re both doing'}
              disabled={!onCheckIn}
              onPress={onCheckIn}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.sm,
                minHeight: 48,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.xs,
                borderRadius: radii.lg,
                backgroundColor: p.isMe ? '#fffdf7' : palette.chip,
                opacity: pressed ? 0.8 : 1,
              })}
            >
              {p.mood ? (
                <WeatherIcon mood={p.mood} size={30} />
              ) : (
                <Text style={{ fontSize: 22 }}>{p.isMe ? '💭' : '🌫️'}</Text>
              )}
              <View style={{ flex: 1 }}>
                <Text
                  variant="small"
                  strong
                  style={{ color: p.isMe ? '#1d1535' : palette.onStage }}
                  numberOfLines={1}
                >
                  {said}
                </Text>
                {p.status?.text ? (
                  <Text
                    variant="small"
                    numberOfLines={2}
                    style={{ color: p.isMe ? '#1d1535' : palette.onStage, opacity: 0.85 }}
                  >
                    “{p.status.text}”
                  </Text>
                ) : null}
              </View>
              {p.energy ? (
                <Text
                  variant="small"
                  accessibilityLabel={`Energy ${p.energy} of 5`}
                  style={{ color: p.isMe ? '#1d1535' : palette.onStage }}
                >
                  {energyBar(p.energy)}
                </Text>
              ) : null}
              {p.isMe ? <Ionicons name="chevron-forward" size={18} color="#1d1535" /> : null}
            </Pressable>
          );
        })}
      </View>

      {info ? (
        <View
          style={{
            margin: spacing.md,
            marginTop: 0,
            padding: spacing.lg,
            borderRadius: radii.lg,
            backgroundColor: '#fffdf7',
            gap: spacing.sm,
          }}
          accessibilityLiveRegion="polite"
        >
          <Text variant="heading" style={{ color: '#1d1535' }}>
            {info.label}
          </Text>
          <Text style={{ color: '#4a3d40' }}>{info.description}</Text>
          {info.live ? null : (
            <Text variant="small" style={{ color: '#6b5f70' }}>
              Coming soon.{info.tab ? ` For now, ${info.tab.name} has room for it.` : ''}
            </Text>
          )}
          <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
            {info.tab ? (
              <Button label={`Open ${info.tab.name}`} onPress={() => router.push(info.tab!.href)} />
            ) : null}
            <Button label="Close" variant="secondary" onPress={() => setOpen(null)} />
          </View>
        </View>
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: spacing.sm, padding: spacing.md, paddingTop: 0 }}
        accessibilityLabel="Places in your room"
      >
        {OBJECT_ORDER.map((id) => (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityLabel={`${OBJECT_INFO[id].label}: ${OBJECT_INFO[id].description}`}
            onPress={() => openObject(id)}
            style={({ pressed }) => ({
              minHeight: 44,
              justifyContent: 'center',
              paddingHorizontal: spacing.lg,
              borderRadius: radii.pill,
              backgroundColor: palette.chip,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Text variant="small" strong style={{ color: palette.onStage }}>
              {OBJECT_INFO[id].label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}
