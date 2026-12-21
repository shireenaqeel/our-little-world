import { act, render, screen } from '@testing-library/react-native';
import { createRef } from 'react';

import { AVATAR_OPTIONS, randomLook, type AvatarLook } from '@/features/avatar/look';
import { BASE, stillPose } from '@/features/avatar/rig';

import { ShadedAvatar, avatarBox, type AvatarRig } from '../ShadedAvatar';

const base: AvatarLook = randomLook(() => 0);

describe('ShadedAvatar', () => {
  it('draws every hair style, top, face, mouth, eye, glasses, facial hair and extra', async () => {
    const variants: Partial<AvatarLook>[] = [
      ...AVATAR_OPTIONS.hair.map((hair) => ({ hair })),
      ...AVATAR_OPTIONS.top.map((top) => ({ top })),
      ...AVATAR_OPTIONS.face.map((face) => ({ face })),
      ...AVATAR_OPTIONS.mouth.map((mouth) => ({ mouth })),
      ...AVATAR_OPTIONS.eyes.map((eyes) => ({ eyes })),
      ...AVATAR_OPTIONS.glasses.map((glasses) => ({ glasses })),
      ...AVATAR_OPTIONS.facial.map((facial) => ({ facial })),
      ...AVATAR_OPTIONS.extra.map((extra) => ({ extra })),
    ];
    for (const v of variants) {
      const { unmount } = await render(<ShadedAvatar look={{ ...base, ...v }} size={120} />);
      await unmount();
    }
  });

  it('draws standing, sitting and waving differently', async () => {
    const drawn: string[] = [];
    for (const kind of ['stand', 'sit', 'wave'] as const) {
      const { unmount, toJSON } = await render(
        <ShadedAvatar look={base} size={120} pose={stillPose(kind, 0.4)} />,
      );
      drawn.push(JSON.stringify(toJSON()));
      await unmount();
    }
    expect(new Set(drawn).size).toBe(3);
  });

  it('moves through its rig', async () => {
    const rig = createRef<AvatarRig>();
    const { toJSON } = await render(<ShadedAvatar look={base} size={120} rig={rig} />);
    const before = JSON.stringify(toJSON());
    await act(() => rig.current!.apply({ ...BASE, aL: 30 }));
    expect(JSON.stringify(toJSON())).not.toBe(before);
    // Turning far enough sends the far arm behind the body.
    const facing = JSON.stringify(toJSON());
    await act(() => rig.current!.apply({ ...BASE, turn: 0.8 }));
    expect(JSON.stringify(toJSON())).not.toBe(facing);
  });

  it('labels the avatar when asked', async () => {
    await render(<ShadedAvatar look={base} size={80} accessibilityLabel="Sam's avatar" />);
    expect(await screen.findByLabelText("Sam's avatar")).toBeTruthy();
  });

  it('sizes its box from head to toe, or as a square close-up', () => {
    const full = avatarBox(182);
    expect(full.height).toBe(182);
    expect(full.k).toBeCloseTo(1);
    expect(full.feetY).toBeCloseTo(180);
    expect(avatarBox(64, 'head')).toMatchObject({ width: 64, height: 64 });
  });
});
