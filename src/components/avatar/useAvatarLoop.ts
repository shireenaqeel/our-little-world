import { useEffect, type RefObject } from 'react';

import type { Motion } from '@/features/avatar/rig';

import type { AvatarRig } from './ShadedAvatar';

/**
 * Moves an avatar every frame while it's on screen. With `still` (the person
 * asked for less motion) it just takes its resting pose.
 */
export function useAvatarLoop(
  motion: Motion,
  rig: RefObject<AvatarRig | null>,
  { still, walking }: { still: boolean; walking?: RefObject<boolean> },
) {
  useEffect(() => {
    if (still) {
      motion.stop();
      rig.current?.apply(motion.step(0, 1, false, true));
      return;
    }
    let frame = 0;
    let prev = 0;
    const tick = (now: number) => {
      const dt = prev ? Math.min(0.05, (now - prev) / 1000) : 0.016;
      prev = now;
      const pose = motion.step(now, dt, walking?.current ?? false);
      rig.current?.apply(pose, motion.blinking);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [motion, rig, still, walking]);
}
