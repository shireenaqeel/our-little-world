import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useId, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';

import { AVATAR_H, AVATAR_W, AvatarFigure } from '@/components/avatar/AvatarFigure';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import type { AvatarLook } from '@/features/avatar/look';
import {
  OBJECTS,
  P,
  VIEW,
  hitTest,
  pixelToRoom,
  roomToPixel,
  type ObjectId,
} from '@/features/world/geometry';
import { MOODS, moodLabel, type Mood } from '@/features/world/mood';
import { OBJECT_INFO, OBJECT_ORDER, TAG_LABELS } from '@/features/world/objects';
import { skyPhase } from '@/features/distance/time';
import { roomLighting, roomTheme } from '@/features/world/room-themes';
import { useTheme } from '@/theme/ThemeProvider';

import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { RoomDrawing } from './RoomDrawing';
import { WeatherIcon } from './WeatherIcon';

export type RoomPerson = {
  id: string;
  name: string;
  look: AvatarLook;
  isMe: boolean;
  /** Today's mood, already checked with currentMood(). */
  mood: Mood | null;
  /** They've left you a note you haven't read; shows an envelope over their head. */
  hasNote?: boolean;
};
type Spot = { u: number; v: number };

const START: Record<'me' | 'partner', Spot> = {
  me: { u: 0.22, v: 0.78 },
  partner: { u: 0.7, v: 0.62 },
};
// Avatar height in room units (feet to the top of the hair).
const FIGURE_H = 113;

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduced)
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => sub.remove();
  }, []);
  return reduced;
}

/** Milliseconds to walk between two spots. */
const walkTime = (a: Spot, b: Spot) => {
  const [ax, ay] = P(a.u, a.v);
  const [bx, by] = P(b.u, b.v);
  return Math.min(1600, Math.max(250, (Math.hypot(bx - ax, by - ay) / 240) * 1000));
};

function RoomAvatar({
  person,
  spot,
  size,
  reduced,
}: {
  person: RoomPerson;
  spot: Spot;
  size: { w: number; h: number };
  reduced: boolean;
}) {
  const scale = Math.min(size.w / VIEW.w, size.h / VIEW.h);
  const h = FIGURE_H * scale;
  const w = (h * AVATAR_W) / AVATAR_H;
  const target = () => {
    const [x, y] = P(spot.u, spot.v);
    const px = roomToPixel(x, y, size.w, size.h);
    return { x: px.x - w / 2, y: px.y - h };
  };
  const [pos] = useState(() => new Animated.ValueXY(target()));
  const [bob] = useState(() => new Animated.Value(0));
  const [y] = useState(() => Animated.add(pos.y, bob));
  const [facingLeft, setFacingLeft] = useState(false);
  const last = useRef(spot);
  const lastSize = useRef(size);

  useEffect(() => {
    const to = target();
    const resized = lastSize.current.w !== size.w || lastSize.current.h !== size.h;
    lastSize.current = size;
    if (resized || reduced) {
      pos.setValue(to);
      last.current = spot;
      return;
    }
    const duration = walkTime(last.current, spot);
    setFacingLeft(P(spot.u, spot.v)[0] < P(last.current.u, last.current.v)[0]);
    last.current = spot;
    const native = Platform.OS !== 'web';
    const steps = Math.max(1, Math.round(duration / 280));
    Animated.parallel([
      Animated.timing(pos, {
        toValue: to,
        duration,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: native,
      }),
      Animated.loop(
        Animated.sequence([
          Animated.timing(bob, { toValue: -4 * scale * 2, duration: 140, useNativeDriver: native }),
          Animated.timing(bob, { toValue: 0, duration: 140, useNativeDriver: native }),
        ]),
        { iterations: steps },
      ),
    ]).start();
    // Size changes are handled above; only a new spot should start a walk.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spot.u, spot.v, size.w, size.h, reduced]);

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: w,
        height: h,
        transform: [{ translateX: pos.x }, { translateY: y }],
      }}
    >
      <View
        style={{
          position: 'absolute',
          bottom: -h * 0.04,
          left: w * 0.15,
          width: w * 0.7,
          height: h * 0.12,
          borderRadius: 999,
          backgroundColor: 'rgba(0,0,0,0.18)',
        }}
      />
      <View style={{ transform: [{ scaleX: facingLeft ? -1 : 1 }] }}>
        <AvatarFigure look={person.look} size={h} />
      </View>
      {person.mood ? (
        <View
          style={{
            position: 'absolute',
            top: -h * 0.36,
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
      {person.hasNote ? <NoteBubble h={h} w={w} reduced={reduced} /> : null}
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
  onSetMood,
  savingMood = false,
  gymStreak = 0,
  themeId,
}: {
  people: RoomPerson[];
  onSetMood?: (mood: Mood | null) => Promise<unknown>;
  savingMood?: boolean;
  gymStreak?: number;
  /** The room theme you've both picked. */
  themeId?: string | null;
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

  useEffect(() => () => void (openTimer.current && clearTimeout(openTimer.current)), []);

  const spotOf = (p: RoomPerson) => spots[p.id] ?? (p.isMe ? START.me : START.partner);

  const walkMeTo = (to: Spot) => {
    if (!me) return 0;
    const from = spotOf(me);
    setSpots((s) => ({ ...s, [me.id]: to }));
    return reduced ? 0 : walkTime(from, to);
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
    if (hit.kind === 'object') openObject(hit.id);
    else if (hit.kind === 'floor') walkMeTo({ u: hit.u, v: hit.v });
  };

  // Nearer people (further down the screen) are drawn last.
  const ordered = [...people].sort(
    (a, b) => P(spotOf(a).u, spotOf(a).v)[1] - P(spotOf(b).u, spotOf(b).v)[1],
  );
  const info = open ? OBJECT_INFO[open] : null;
  const partner = people.find((p) => !p.isMe);
  const [picking, setPicking] = useState(false);

  const chooseMood = async (m: Mood | null) => {
    if (!onSetMood) return;
    try {
      await onSetMood(m);
      setPicking(false);
    } catch {
      // The caller shows the error; keep the picker open so they can retry.
    }
  };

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
              leaves={5}
              gymStreak={gymStreak}
              showTags
            />
            {ordered.map((p) => (
              <RoomAvatar key={p.id} person={p} spot={spotOf(p)} size={size} reduced={reduced} />
            ))}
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

      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: spacing.sm,
          paddingHorizontal: spacing.md,
          paddingBottom: spacing.md,
        }}
      >
        {me ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              me.mood
                ? `Your weather today: ${moodLabel(me.mood)}. Change it`
                : 'Set your weather for today'
            }
            accessibilityState={{ expanded: picking }}
            disabled={!onSetMood}
            onPress={() => setPicking((v) => !v)}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.xs,
              minHeight: 44,
              paddingHorizontal: spacing.md,
              borderRadius: radii.pill,
              backgroundColor: '#fffdf7',
              opacity: pressed ? 0.8 : 1,
            })}
          >
            {me.mood ? <WeatherIcon mood={me.mood} size={26} /> : null}
            <Text variant="small" strong style={{ color: '#1d1535' }}>
              {me.mood ? `You: ${moodLabel(me.mood)}` : "How's your weather?"}
            </Text>
          </Pressable>
        ) : null}
        {partner ? (
          <View
            accessible
            accessibilityLabel={
              partner.mood
                ? `${partner.name}'s weather today: ${moodLabel(partner.mood)}`
                : `${partner.name} hasn't set their weather today`
            }
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.xs,
              minHeight: 44,
              paddingHorizontal: spacing.md,
              borderRadius: radii.pill,
              backgroundColor: palette.chip,
            }}
          >
            {partner.mood ? <WeatherIcon mood={partner.mood} size={26} /> : null}
            <Text variant="small" strong style={{ color: palette.onStage }}>
              {partner.mood
                ? `${partner.name}: ${moodLabel(partner.mood)}`
                : `${partner.name}: not set yet`}
            </Text>
          </View>
        ) : null}
      </View>

      {picking && me ? (
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="Your weather today"
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: spacing.sm,
            marginHorizontal: spacing.md,
            marginBottom: spacing.md,
            padding: spacing.md,
            borderRadius: radii.lg,
            backgroundColor: '#fffdf7',
          }}
        >
          {MOODS.map((m) => {
            const selected = me.mood === m.id;
            return (
              <Pressable
                key={m.id}
                accessibilityRole="radio"
                accessibilityLabel={m.label}
                accessibilityState={{ checked: selected, disabled: savingMood }}
                disabled={savingMood}
                onPress={() => chooseMood(m.id)}
                style={{
                  width: 72,
                  alignItems: 'center',
                  gap: 2,
                  paddingVertical: spacing.sm,
                  borderRadius: radii.md,
                  borderWidth: 2,
                  borderColor: selected ? '#1d1535' : 'transparent',
                  backgroundColor: selected ? '#ffe9a8' : 'transparent',
                }}
              >
                <WeatherIcon mood={m.id} size={36} />
                <Text variant="small" center style={{ color: '#1d1535' }}>
                  {m.label}
                </Text>
              </Pressable>
            );
          })}
          {me.mood ? (
            <Button
              label="Clear"
              variant="secondary"
              disabled={savingMood}
              onPress={() => chooseMood(null)}
            />
          ) : null}
        </View>
      ) : null}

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
