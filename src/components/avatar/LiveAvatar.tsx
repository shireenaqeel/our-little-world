import { useEffect, useRef, useState } from 'react';

import type { AvatarLook } from '@/features/avatar/look';
import { Motion, wave, type Key } from '@/features/avatar/rig';
import { useReducedMotion } from '@/lib/reduced-motion';

import { ShadedAvatar, type AvatarRig } from './ShadedAvatar';
import { useAvatarLoop } from './useAvatarLoop';

const HAPPY: Key[] = [
  [140, { sq: 0.08, eyes: 'happy', mouth: 'grin' }],
  [320, { sq: -0.06, bob: 7 }],
  [500, { sq: 0, bob: 0 }],
  [900, {}],
];

/** An avatar that breathes, blinks, waves hello and is pleased with each change. */
export function LiveAvatar({
  look,
  size,
  accessibilityLabel,
}: {
  look: AvatarLook;
  size: number;
  accessibilityLabel?: string;
}) {
  const still = useReducedMotion();
  const [motion] = useState(() => new Motion({ turn: 0.15 }));
  const rig = useRef<AvatarRig>(null);
  useAvatarLoop(motion, rig, { still });

  useEffect(() => {
    if (still) return;
    const t = setTimeout(() => void motion.play(wave(1), performance.now()), 500);
    return () => clearTimeout(t);
  }, [motion, still]);

  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!still && !motion.busy) void motion.play(HAPPY, performance.now());
  }, [look, motion, still]);

  return <ShadedAvatar look={look} size={size} rig={rig} accessibilityLabel={accessibilityLabel} />;
}
