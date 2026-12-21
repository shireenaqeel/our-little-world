import type { ImageSourcePropType } from 'react-native';

/** The colours a part can be painted in. `light` is the shading laid over them. */
export type ArtSlot =
  | 'skin'
  | 'bottom'
  | 'top'
  | 'hair'
  | 'shoe'
  | 'cream'
  | 'ink'
  | 'pink'
  | 'gold'
  | 'petal'
  | 'pattern'
  | 'light';

/** One body part: where it sits on the rig's 120 x 200 canvas, and its layers in the sheet. */
export type PartArt = {
  x: number;
  y: number;
  w: number;
  h: number;
  /** The joint it turns round, if it moves on its own. */
  pivot: readonly [number, number] | null;
  /** Bottom to top. Each is the part's size, `sy` pixels down the sheet. */
  layers: readonly { slot: ArtSlot; sy: number }[];
};

export type ItemArt = {
  /**
   * `preview` is a half-size copy that ships with the app; `file` is the
   * full sheet on our site (see packs.ts). `w` and `h` are the full sheet's size.
   */
  sheet: { preview: ImageSourcePropType; file: string; w: number; h: number };
  parts: Record<string, PartArt>;
};
