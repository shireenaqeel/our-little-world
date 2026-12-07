import { render, screen } from '@testing-library/react-native';

import { AVATAR_OPTIONS, randomLook, type AvatarLook } from '@/features/avatar/look';

import { AvatarFigure } from '../AvatarFigure';

const base: AvatarLook = randomLook(() => 0);

describe('AvatarFigure', () => {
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
      const { unmount } = await render(<AvatarFigure look={{ ...base, ...v }} size={120} />);
      await unmount();
    }
  });

  it('labels the drawing when asked', async () => {
    await render(<AvatarFigure look={base} size={80} accessibilityLabel="Sam's avatar" />);
    expect(await screen.findByLabelText("Sam's avatar")).toBeTruthy();
  });
});
