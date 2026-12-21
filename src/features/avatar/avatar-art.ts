// Made by tools/avatar-art/render.sh from the Blender models in tools/avatar-art.
// Re-run that script instead of editing this file.
import type { ImageSourcePropType } from 'react-native';

import type { ArtSlot, ItemArt } from './avatar-art-types';

/** Pixels per rig unit in the sheets. */
export const ART_SCALE = 4;

/** How the grey renders were lit, so colours can be lit the same way. */
export const ART_LIGHT = { gain: 1.2346, tint: [1.0018, 0.9725, 1.0257] as const };

const sheet = (preview: ImageSourcePropType, file: string, w: number, h: number) => ({
  preview,
  file,
  w,
  h,
});

export const AVATAR_ART: Record<string, ItemArt> = {
  body: {
    sheet: sheet(require('../../../assets/avatar/body.webp'), 'body.b40e09fe025f.webp', 140, 2448),
    parts: {
      neck: {
        x: 52.75,
        y: 73.25,
        w: 14.5,
        h: 21.5,
        pivot: null,
        layers: [
          { slot: 'skin' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 88 },
        ],
      },
      hips: {
        x: 42.5,
        y: 123.75,
        w: 35,
        h: 21,
        pivot: null,
        layers: [
          { slot: 'bottom' as ArtSlot, sy: 176 },
          { slot: 'light' as ArtSlot, sy: 262 },
        ],
      },
      thighL: {
        x: 44.25,
        y: 131.25,
        w: 14.75,
        h: 38.5,
        pivot: [51.5, 138],
        layers: [
          { slot: 'bottom' as ArtSlot, sy: 348 },
          { slot: 'light' as ArtSlot, sy: 504 },
        ],
      },
      shinL: {
        x: 42.25,
        y: 161.25,
        w: 18.5,
        h: 36.75,
        pivot: [51.5, 165],
        layers: [
          { slot: 'bottom' as ArtSlot, sy: 660 },
          { slot: 'shoe' as ArtSlot, sy: 809 },
          { slot: 'cream' as ArtSlot, sy: 958 },
          { slot: 'light' as ArtSlot, sy: 1107 },
        ],
      },
      kneeL: {
        x: 42.5,
        y: 157.25,
        w: 18,
        h: 17.25,
        pivot: [51.5, 165],
        layers: [
          { slot: 'bottom' as ArtSlot, sy: 1256 },
          { slot: 'light' as ArtSlot, sy: 1327 },
        ],
      },
      thighR: {
        x: 61.25,
        y: 131.25,
        w: 14.5,
        h: 38.5,
        pivot: [68.5, 138],
        layers: [
          { slot: 'bottom' as ArtSlot, sy: 1398 },
          { slot: 'light' as ArtSlot, sy: 1554 },
        ],
      },
      shinR: {
        x: 59.25,
        y: 161.25,
        w: 18.5,
        h: 36.75,
        pivot: [68.5, 165],
        layers: [
          { slot: 'bottom' as ArtSlot, sy: 1710 },
          { slot: 'shoe' as ArtSlot, sy: 1859 },
          { slot: 'cream' as ArtSlot, sy: 2008 },
          { slot: 'light' as ArtSlot, sy: 2157 },
        ],
      },
      kneeR: {
        x: 59.5,
        y: 157.5,
        w: 18,
        h: 17.25,
        pivot: [68.5, 165],
        layers: [
          { slot: 'bottom' as ArtSlot, sy: 2306 },
          { slot: 'light' as ArtSlot, sy: 2377 },
        ],
      },
    },
  },
  'extra-cap-oval': {
    sheet: sheet(
      require('../../../assets/avatar/extra-cap-oval.webp'),
      'extra-cap-oval.19755433c6aa.webp',
      280,
      266,
    ),
    parts: {
      headwear: {
        x: 25,
        y: 15.75,
        w: 70,
        h: 32.75,
        pivot: null,
        layers: [
          { slot: 'top' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 133 },
        ],
      },
    },
  },
  'extra-cap-round': {
    sheet: sheet(
      require('../../../assets/avatar/extra-cap-round.webp'),
      'extra-cap-round.9aaf408aaf65.webp',
      280,
      266,
    ),
    parts: {
      headwear: {
        x: 25,
        y: 15.75,
        w: 70,
        h: 32.75,
        pivot: null,
        layers: [
          { slot: 'top' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 133 },
        ],
      },
    },
  },
  'extra-cap-square': {
    sheet: sheet(
      require('../../../assets/avatar/extra-cap-square.webp'),
      'extra-cap-square.48cbe1f7b65f.webp',
      280,
      266,
    ),
    parts: {
      headwear: {
        x: 25,
        y: 15.75,
        w: 70,
        h: 32.75,
        pivot: null,
        layers: [
          { slot: 'top' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 133 },
        ],
      },
    },
  },
  'extra-flower': {
    sheet: sheet(
      require('../../../assets/avatar/extra-flower.webp'),
      'extra-flower.3399479f2223.webp',
      76,
      238,
    ),
    parts: {
      headwear: {
        x: 74.5,
        y: 19,
        w: 19,
        h: 19.25,
        pivot: null,
        layers: [
          { slot: 'gold' as ArtSlot, sy: 0 },
          { slot: 'petal' as ArtSlot, sy: 79 },
          { slot: 'light' as ArtSlot, sy: 158 },
        ],
      },
    },
  },
  'extra-headphones-oval': {
    sheet: sheet(
      require('../../../assets/avatar/extra-headphones-oval.webp'),
      'extra-headphones-oval.ae028658c458.webp',
      298,
      660,
    ),
    parts: {
      headwear: {
        x: 23,
        y: 13.75,
        w: 74.25,
        h: 54.5,
        pivot: null,
        layers: [
          { slot: 'ink' as ArtSlot, sy: 0 },
          { slot: 'pink' as ArtSlot, sy: 220 },
          { slot: 'light' as ArtSlot, sy: 440 },
        ],
      },
    },
  },
  'extra-headphones-round': {
    sheet: sheet(
      require('../../../assets/avatar/extra-headphones-round.webp'),
      'extra-headphones-round.2d8525ddb6f2.webp',
      304,
      660,
    ),
    parts: {
      headwear: {
        x: 22,
        y: 13.75,
        w: 76,
        h: 54.5,
        pivot: null,
        layers: [
          { slot: 'ink' as ArtSlot, sy: 0 },
          { slot: 'pink' as ArtSlot, sy: 220 },
          { slot: 'light' as ArtSlot, sy: 440 },
        ],
      },
    },
  },
  'extra-headphones-square': {
    sheet: sheet(
      require('../../../assets/avatar/extra-headphones-square.webp'),
      'extra-headphones-square.2d8525ddb6f2.webp',
      304,
      660,
    ),
    parts: {
      headwear: {
        x: 22,
        y: 13.75,
        w: 76,
        h: 54.5,
        pivot: null,
        layers: [
          { slot: 'ink' as ArtSlot, sy: 0 },
          { slot: 'pink' as ArtSlot, sy: 220 },
          { slot: 'light' as ArtSlot, sy: 440 },
        ],
      },
    },
  },
  'face-oval': {
    sheet: sheet(
      require('../../../assets/avatar/face-oval.webp'),
      'face-oval.5db36f4cfd90.webp',
      222,
      756,
    ),
    parts: {
      head: {
        x: 32.25,
        y: 19.75,
        w: 55.5,
        h: 64.5,
        pivot: null,
        layers: [
          { slot: 'skin' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 260 },
        ],
      },
      earL: {
        x: 27.5,
        y: 48.5,
        w: 11,
        h: 14.25,
        pivot: null,
        layers: [
          { slot: 'skin' as ArtSlot, sy: 520 },
          { slot: 'light' as ArtSlot, sy: 579 },
        ],
      },
      earR: {
        x: 81.5,
        y: 48.5,
        w: 11,
        h: 14.25,
        pivot: null,
        layers: [
          { slot: 'skin' as ArtSlot, sy: 638 },
          { slot: 'light' as ArtSlot, sy: 697 },
        ],
      },
    },
  },
  'face-round': {
    sheet: sheet(
      require('../../../assets/avatar/face-round.webp'),
      'face-round.c1257155ac89.webp',
      244,
      728,
    ),
    parts: {
      head: {
        x: 29.5,
        y: 21.5,
        w: 61,
        h: 61,
        pivot: null,
        layers: [
          { slot: 'skin' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 246 },
        ],
      },
      earL: {
        x: 24.75,
        y: 48.5,
        w: 11,
        h: 14.25,
        pivot: null,
        layers: [
          { slot: 'skin' as ArtSlot, sy: 492 },
          { slot: 'light' as ArtSlot, sy: 551 },
        ],
      },
      earR: {
        x: 84.25,
        y: 48.5,
        w: 11,
        h: 14.25,
        pivot: null,
        layers: [
          { slot: 'skin' as ArtSlot, sy: 610 },
          { slot: 'light' as ArtSlot, sy: 669 },
        ],
      },
    },
  },
  'face-square': {
    sheet: sheet(
      require('../../../assets/avatar/face-square.webp'),
      'face-square.7e761fc648ea.webp',
      244,
      732,
    ),
    parts: {
      head: {
        x: 29.5,
        y: 21.25,
        w: 61,
        h: 61.5,
        pivot: null,
        layers: [
          { slot: 'skin' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 248 },
        ],
      },
      earL: {
        x: 24.75,
        y: 48.5,
        w: 11,
        h: 14.25,
        pivot: null,
        layers: [
          { slot: 'skin' as ArtSlot, sy: 496 },
          { slot: 'light' as ArtSlot, sy: 555 },
        ],
      },
      earR: {
        x: 84.25,
        y: 48.5,
        w: 11,
        h: 14.25,
        pivot: null,
        layers: [
          { slot: 'skin' as ArtSlot, sy: 614 },
          { slot: 'light' as ArtSlot, sy: 673 },
        ],
      },
    },
  },
  'hair-afro-back': {
    sheet: sheet(
      require('../../../assets/avatar/hair-afro-back.webp'),
      'hair-afro-back.c46d1f2f108f.webp',
      430,
      794,
    ),
    parts: {
      hairBack: {
        x: 6.25,
        y: 0,
        w: 107.5,
        h: 98.75,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 397 },
        ],
      },
    },
  },
  'hair-afro-oval': {
    sheet: sheet(
      require('../../../assets/avatar/hair-afro-oval.webp'),
      'hair-afro-oval.9ad3eeb6ae57.webp',
      264,
      318,
    ),
    parts: {
      hair: {
        x: 27,
        y: 18.5,
        w: 65.75,
        h: 39.25,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 159 },
        ],
      },
    },
  },
  'hair-afro-round': {
    sheet: sheet(
      require('../../../assets/avatar/hair-afro-round.webp'),
      'hair-afro-round.e829b7a3c93c.webp',
      264,
      300,
    ),
    parts: {
      hair: {
        x: 27,
        y: 18.5,
        w: 65.75,
        h: 37,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 150 },
        ],
      },
    },
  },
  'hair-afro-square': {
    sheet: sheet(
      require('../../../assets/avatar/hair-afro-square.webp'),
      'hair-afro-square.288bfe03333e.webp',
      264,
      300,
    ),
    parts: {
      hair: {
        x: 27,
        y: 18.5,
        w: 65.75,
        h: 37,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 150 },
        ],
      },
    },
  },
  'hair-bob-back': {
    sheet: sheet(
      require('../../../assets/avatar/hair-bob-back.webp'),
      'hair-bob-back.7d4646b12dd2.webp',
      280,
      526,
    ),
    parts: {
      hairBack: {
        x: 25,
        y: 25.5,
        w: 70,
        h: 65.25,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 263 },
        ],
      },
    },
  },
  'hair-bob-oval': {
    sheet: sheet(
      require('../../../assets/avatar/hair-bob-oval.webp'),
      'hair-bob-oval.88f9cf60e788.webp',
      280,
      438,
    ),
    parts: {
      hair: {
        x: 25,
        y: 15,
        w: 70,
        h: 54.25,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 219 },
        ],
      },
    },
  },
  'hair-bob-round': {
    sheet: sheet(
      require('../../../assets/avatar/hair-bob-round.webp'),
      'hair-bob-round.862f55d2725e.webp',
      280,
      424,
    ),
    parts: {
      hair: {
        x: 25,
        y: 15,
        w: 70,
        h: 52.5,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 212 },
        ],
      },
    },
  },
  'hair-bob-square': {
    sheet: sheet(
      require('../../../assets/avatar/hair-bob-square.webp'),
      'hair-bob-square.496b1a83cb57.webp',
      280,
      406,
    ),
    parts: {
      hair: {
        x: 25,
        y: 15,
        w: 70,
        h: 50.25,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 203 },
        ],
      },
    },
  },
  'hair-braids-back': {
    sheet: sheet(
      require('../../../assets/avatar/hair-braids-back.webp'),
      'hair-braids-back.922b42c4fb78.webp',
      296,
      766,
    ),
    parts: {
      hairBack: {
        x: 23,
        y: 60.25,
        w: 74,
        h: 63.25,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'pink' as ArtSlot, sy: 255 },
          { slot: 'light' as ArtSlot, sy: 510 },
        ],
      },
    },
  },
  'hair-braids-oval': {
    sheet: sheet(
      require('../../../assets/avatar/hair-braids-oval.webp'),
      'hair-braids-oval.fa0b79c0c0f1.webp',
      266,
      364,
    ),
    parts: {
      hair: {
        x: 26.75,
        y: 17.5,
        w: 66.5,
        h: 45,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 182 },
        ],
      },
    },
  },
  'hair-braids-round': {
    sheet: sheet(
      require('../../../assets/avatar/hair-braids-round.webp'),
      'hair-braids-round.8359305cc6eb.webp',
      266,
      344,
    ),
    parts: {
      hair: {
        x: 26.75,
        y: 17.5,
        w: 66.5,
        h: 42.5,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 172 },
        ],
      },
    },
  },
  'hair-braids-square': {
    sheet: sheet(
      require('../../../assets/avatar/hair-braids-square.webp'),
      'hair-braids-square.73b2155677d3.webp',
      266,
      338,
    ),
    parts: {
      hair: {
        x: 26.75,
        y: 17.5,
        w: 66.5,
        h: 41.75,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 169 },
        ],
      },
    },
  },
  'hair-bun-oval': {
    sheet: sheet(
      require('../../../assets/avatar/hair-bun-oval.webp'),
      'hair-bun-oval.18ea70864fae.webp',
      266,
      462,
    ),
    parts: {
      hair: {
        x: 26.75,
        y: 5.25,
        w: 66.5,
        h: 57.25,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 231 },
        ],
      },
    },
  },
  'hair-bun-round': {
    sheet: sheet(
      require('../../../assets/avatar/hair-bun-round.webp'),
      'hair-bun-round.bb36a2ef9df3.webp',
      266,
      442,
    ),
    parts: {
      hair: {
        x: 26.75,
        y: 5.25,
        w: 66.5,
        h: 54.75,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 221 },
        ],
      },
    },
  },
  'hair-bun-square': {
    sheet: sheet(
      require('../../../assets/avatar/hair-bun-square.webp'),
      'hair-bun-square.aa60f8b50e2e.webp',
      266,
      436,
    ),
    parts: {
      hair: {
        x: 26.75,
        y: 5.25,
        w: 66.5,
        h: 54,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 218 },
        ],
      },
    },
  },
  'hair-buzz-oval': {
    sheet: sheet(
      require('../../../assets/avatar/hair-buzz-oval.webp'),
      'hair-buzz-oval.5e9b31f9ad84.webp',
      260,
      342,
    ),
    parts: {
      hair: {
        x: 27.5,
        y: 18.75,
        w: 65,
        h: 42.25,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 171 },
        ],
      },
    },
  },
  'hair-buzz-round': {
    sheet: sheet(
      require('../../../assets/avatar/hair-buzz-round.webp'),
      'hair-buzz-round.de305294e922.webp',
      260,
      320,
    ),
    parts: {
      hair: {
        x: 27.5,
        y: 18.75,
        w: 65,
        h: 39.5,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 160 },
        ],
      },
    },
  },
  'hair-buzz-square': {
    sheet: sheet(
      require('../../../assets/avatar/hair-buzz-square.webp'),
      'hair-buzz-square.552046444105.webp',
      260,
      316,
    ),
    parts: {
      hair: {
        x: 27.5,
        y: 18.75,
        w: 65,
        h: 39,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 158 },
        ],
      },
    },
  },
  'hair-crop-oval': {
    sheet: sheet(
      require('../../../assets/avatar/hair-crop-oval.webp'),
      'hair-crop-oval.09a17a452083.webp',
      272,
      424,
    ),
    parts: {
      hair: {
        x: 26,
        y: 15.25,
        w: 68,
        h: 52.5,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 212 },
        ],
      },
    },
  },
  'hair-crop-round': {
    sheet: sheet(
      require('../../../assets/avatar/hair-crop-round.webp'),
      'hair-crop-round.a7b913301f88.webp',
      272,
      406,
    ),
    parts: {
      hair: {
        x: 26,
        y: 15.25,
        w: 68,
        h: 50.25,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 203 },
        ],
      },
    },
  },
  'hair-crop-square': {
    sheet: sheet(
      require('../../../assets/avatar/hair-crop-square.webp'),
      'hair-crop-square.986139cfbafc.webp',
      272,
      386,
    ),
    parts: {
      hair: {
        x: 26,
        y: 15.25,
        w: 68,
        h: 47.75,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 193 },
        ],
      },
    },
  },
  'hair-curly-oval': {
    sheet: sheet(
      require('../../../assets/avatar/hair-curly-oval.webp'),
      'hair-curly-oval.693169273314.webp',
      316,
      398,
    ),
    parts: {
      hair: {
        x: 20.5,
        y: 11,
        w: 78.75,
        h: 49.25,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 199 },
        ],
      },
    },
  },
  'hair-curly-round': {
    sheet: sheet(
      require('../../../assets/avatar/hair-curly-round.webp'),
      'hair-curly-round.92de96268b70.webp',
      316,
      392,
    ),
    parts: {
      hair: {
        x: 20.5,
        y: 11,
        w: 78.75,
        h: 48.5,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 196 },
        ],
      },
    },
  },
  'hair-curly-square': {
    sheet: sheet(
      require('../../../assets/avatar/hair-curly-square.webp'),
      'hair-curly-square.13d29db98d3e.webp',
      316,
      390,
    ),
    parts: {
      hair: {
        x: 20.5,
        y: 11,
        w: 78.75,
        h: 48.25,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 195 },
        ],
      },
    },
  },
  'hair-long-back': {
    sheet: sheet(
      require('../../../assets/avatar/hair-long-back.webp'),
      'hair-long-back.14a1a236151b.webp',
      266,
      830,
    ),
    parts: {
      hairBack: {
        x: 26.75,
        y: 27.5,
        w: 66.5,
        h: 103.25,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 415 },
        ],
      },
    },
  },
  'hair-long-oval': {
    sheet: sheet(
      require('../../../assets/avatar/hair-long-oval.webp'),
      'hair-long-oval.e149aeab8ba1.webp',
      280,
      420,
    ),
    parts: {
      hair: {
        x: 25,
        y: 15,
        w: 70,
        h: 52,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 210 },
        ],
      },
    },
  },
  'hair-long-round': {
    sheet: sheet(
      require('../../../assets/avatar/hair-long-round.webp'),
      'hair-long-round.882d9204df18.webp',
      280,
      406,
    ),
    parts: {
      hair: {
        x: 25,
        y: 15,
        w: 70,
        h: 50.25,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 203 },
        ],
      },
    },
  },
  'hair-long-square': {
    sheet: sheet(
      require('../../../assets/avatar/hair-long-square.webp'),
      'hair-long-square.d188cc99f078.webp',
      280,
      390,
    ),
    parts: {
      hair: {
        x: 25,
        y: 15,
        w: 70,
        h: 48.25,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 195 },
        ],
      },
    },
  },
  'hair-side-oval': {
    sheet: sheet(
      require('../../../assets/avatar/hair-side-oval.webp'),
      'hair-side-oval.3d63bb1becdd.webp',
      280,
      430,
    ),
    parts: {
      hair: {
        x: 25,
        y: 14.75,
        w: 70,
        h: 53.25,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 215 },
        ],
      },
    },
  },
  'hair-side-round': {
    sheet: sheet(
      require('../../../assets/avatar/hair-side-round.webp'),
      'hair-side-round.7eb98e893869.webp',
      280,
      416,
    ),
    parts: {
      hair: {
        x: 25,
        y: 14.75,
        w: 70,
        h: 51.5,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 208 },
        ],
      },
    },
  },
  'hair-side-square': {
    sheet: sheet(
      require('../../../assets/avatar/hair-side-square.webp'),
      'hair-side-square.c71e01f7288e.webp',
      280,
      398,
    ),
    parts: {
      hair: {
        x: 25,
        y: 14.75,
        w: 70,
        h: 49.25,
        pivot: null,
        layers: [
          { slot: 'hair' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 199 },
        ],
      },
    },
  },
  'top-hoodie': {
    sheet: sheet(
      require('../../../assets/avatar/top-hoodie.webp'),
      'top-hoodie.7539d3abf746.webp',
      152,
      2046,
    ),
    parts: {
      torso: {
        x: 41,
        y: 75,
        w: 38,
        h: 65.5,
        pivot: null,
        layers: [
          { slot: 'top' as ArtSlot, sy: 0 },
          { slot: 'cream' as ArtSlot, sy: 264 },
          { slot: 'light' as ArtSlot, sy: 528 },
        ],
      },
      upperL: {
        x: 39,
        y: 91.25,
        w: 14,
        h: 29.5,
        pivot: [46, 97],
        layers: [
          { slot: 'top' as ArtSlot, sy: 792 },
          { slot: 'light' as ArtSlot, sy: 912 },
        ],
      },
      foreL: {
        x: 38.75,
        y: 114.25,
        w: 14.5,
        h: 31.75,
        pivot: [46, 117.5],
        layers: [
          { slot: 'skin' as ArtSlot, sy: 1032 },
          { slot: 'top' as ArtSlot, sy: 1161 },
          { slot: 'light' as ArtSlot, sy: 1290 },
        ],
      },
      upperR: {
        x: 67,
        y: 91.25,
        w: 14,
        h: 29.5,
        pivot: [74, 97],
        layers: [
          { slot: 'top' as ArtSlot, sy: 1419 },
          { slot: 'light' as ArtSlot, sy: 1539 },
        ],
      },
      foreR: {
        x: 66.75,
        y: 114.25,
        w: 14.5,
        h: 31.75,
        pivot: [74, 117.5],
        layers: [
          { slot: 'skin' as ArtSlot, sy: 1659 },
          { slot: 'top' as ArtSlot, sy: 1788 },
          { slot: 'light' as ArtSlot, sy: 1917 },
        ],
      },
    },
  },
  'top-overalls': {
    sheet: sheet(
      require('../../../assets/avatar/top-overalls.webp'),
      'top-overalls.8771d232ab56.webp',
      152,
      2134,
    ),
    parts: {
      torso: {
        x: 41,
        y: 86.25,
        w: 38,
        h: 54.5,
        pivot: null,
        layers: [
          { slot: 'bottom' as ArtSlot, sy: 0 },
          { slot: 'top' as ArtSlot, sy: 220 },
          { slot: 'gold' as ArtSlot, sy: 440 },
          { slot: 'light' as ArtSlot, sy: 660 },
        ],
      },
      upperL: {
        x: 39,
        y: 91.25,
        w: 14,
        h: 29.5,
        pivot: [46, 97],
        layers: [
          { slot: 'top' as ArtSlot, sy: 880 },
          { slot: 'light' as ArtSlot, sy: 1000 },
        ],
      },
      foreL: {
        x: 38.75,
        y: 114.25,
        w: 14.5,
        h: 31.75,
        pivot: [46, 117.5],
        layers: [
          { slot: 'skin' as ArtSlot, sy: 1120 },
          { slot: 'top' as ArtSlot, sy: 1249 },
          { slot: 'light' as ArtSlot, sy: 1378 },
        ],
      },
      upperR: {
        x: 67,
        y: 91.25,
        w: 14,
        h: 29.5,
        pivot: [74, 97],
        layers: [
          { slot: 'top' as ArtSlot, sy: 1507 },
          { slot: 'light' as ArtSlot, sy: 1627 },
        ],
      },
      foreR: {
        x: 66.75,
        y: 114.25,
        w: 14.5,
        h: 31.75,
        pivot: [74, 117.5],
        layers: [
          { slot: 'skin' as ArtSlot, sy: 1747 },
          { slot: 'top' as ArtSlot, sy: 1876 },
          { slot: 'light' as ArtSlot, sy: 2005 },
        ],
      },
    },
  },
  'top-stripes': {
    sheet: sheet(
      require('../../../assets/avatar/top-stripes.webp'),
      'top-stripes.b8221055edb9.webp',
      152,
      2410,
    ),
    parts: {
      torso: {
        x: 41,
        y: 86.25,
        w: 38,
        h: 54.25,
        pivot: null,
        layers: [
          { slot: 'top' as ArtSlot, sy: 0 },
          { slot: 'pattern' as ArtSlot, sy: 219 },
          { slot: 'light' as ArtSlot, sy: 438 },
        ],
      },
      upperL: {
        x: 39,
        y: 91.25,
        w: 14,
        h: 29.5,
        pivot: [46, 97],
        layers: [
          { slot: 'top' as ArtSlot, sy: 657 },
          { slot: 'pattern' as ArtSlot, sy: 777 },
          { slot: 'light' as ArtSlot, sy: 897 },
        ],
      },
      foreL: {
        x: 38.75,
        y: 114.25,
        w: 14.5,
        h: 31.75,
        pivot: [46, 117.5],
        layers: [
          { slot: 'skin' as ArtSlot, sy: 1017 },
          { slot: 'top' as ArtSlot, sy: 1146 },
          { slot: 'pattern' as ArtSlot, sy: 1275 },
          { slot: 'light' as ArtSlot, sy: 1404 },
        ],
      },
      upperR: {
        x: 67,
        y: 91.25,
        w: 14,
        h: 29.5,
        pivot: [74, 97],
        layers: [
          { slot: 'top' as ArtSlot, sy: 1533 },
          { slot: 'pattern' as ArtSlot, sy: 1653 },
          { slot: 'light' as ArtSlot, sy: 1773 },
        ],
      },
      foreR: {
        x: 66.75,
        y: 114.25,
        w: 14.5,
        h: 31.75,
        pivot: [74, 117.5],
        layers: [
          { slot: 'skin' as ArtSlot, sy: 1893 },
          { slot: 'top' as ArtSlot, sy: 2022 },
          { slot: 'pattern' as ArtSlot, sy: 2151 },
          { slot: 'light' as ArtSlot, sy: 2280 },
        ],
      },
    },
  },
  'top-tee': {
    sheet: sheet(
      require('../../../assets/avatar/top-tee.webp'),
      'top-tee.a96310a335a0.webp',
      152,
      1698,
    ),
    parts: {
      torso: {
        x: 41,
        y: 86.25,
        w: 38,
        h: 54.25,
        pivot: null,
        layers: [
          { slot: 'top' as ArtSlot, sy: 0 },
          { slot: 'light' as ArtSlot, sy: 219 },
        ],
      },
      upperL: {
        x: 38.5,
        y: 90.25,
        w: 15,
        h: 30.5,
        pivot: [46, 97],
        layers: [
          { slot: 'skin' as ArtSlot, sy: 438 },
          { slot: 'top' as ArtSlot, sy: 562 },
          { slot: 'light' as ArtSlot, sy: 686 },
        ],
      },
      foreL: {
        x: 38.75,
        y: 114.25,
        w: 14.5,
        h: 31.75,
        pivot: [46, 117.5],
        layers: [
          { slot: 'skin' as ArtSlot, sy: 810 },
          { slot: 'light' as ArtSlot, sy: 939 },
        ],
      },
      upperR: {
        x: 66.75,
        y: 90.25,
        w: 14.75,
        h: 30.5,
        pivot: [74, 97],
        layers: [
          { slot: 'skin' as ArtSlot, sy: 1068 },
          { slot: 'top' as ArtSlot, sy: 1192 },
          { slot: 'light' as ArtSlot, sy: 1316 },
        ],
      },
      foreR: {
        x: 66.75,
        y: 114.25,
        w: 14.5,
        h: 31.75,
        pivot: [74, 117.5],
        layers: [
          { slot: 'skin' as ArtSlot, sy: 1440 },
          { slot: 'light' as ArtSlot, sy: 1569 },
        ],
      },
    },
  },
};
