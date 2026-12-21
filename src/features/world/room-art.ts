// Made by tools/room-art/render.sh from the Blender scene in tools/room-art.
// Re-run that script instead of editing this file.
import type { ImageSourcePropType } from 'react-native';

import type { RoomThemeId } from './room-themes';

/** A rendered picture and where it sits, in room units. */
export type ArtLayer = { src: ImageSourcePropType; x: number; y: number; w: number; h: number };

export const ROOM_ART: Partial<Record<RoomThemeId, ArtLayer>> = {
  playful: {
    src: require('../../../assets/room/playful/room.webp'),
    x: 40,
    y: -86,
    w: 720,
    h: 700,
  },
  cottage: {
    src: require('../../../assets/room/cottage/room.webp'),
    x: 40,
    y: -86,
    w: 720,
    h: 700,
  },
  pastel: { src: require('../../../assets/room/pastel/room.webp'), x: 40, y: -86, w: 720, h: 700 },
  loft: { src: require('../../../assets/room/loft/room.webp'), x: 40, y: -86, w: 720, h: 700 },
  beach: { src: require('../../../assets/room/beach/room.webp'), x: 40, y: -86, w: 720, h: 700 },
  monsoon: {
    src: require('../../../assets/room/monsoon/room.webp'),
    x: 40,
    y: -86,
    w: 720,
    h: 700,
  },
};

export const LAMP_LIT: ArtLayer = {
  src: require('../../../assets/room/lamp-lit.webp'),
  x: 325.0,
  y: 108.5,
  w: 54.0,
  h: 65.0,
};

/** Leaves in the order they grow (slot), listed back to front for drawing. */
export const LEAF_ART: (ArtLayer & { slot: number })[] = [
  {
    slot: 9,
    ...{
      src: require('../../../assets/room/plant/leaf-09.webp'),
      x: 115.0,
      y: 294.0,
      w: 49.5,
      h: 92.0,
    },
  },
  {
    slot: 8,
    ...{
      src: require('../../../assets/room/plant/leaf-08.webp'),
      x: 101.0,
      y: 263.5,
      w: 57.5,
      h: 122.0,
    },
  },
  {
    slot: 6,
    ...{
      src: require('../../../assets/room/plant/leaf-06.webp'),
      x: 116.5,
      y: 322.5,
      w: 66.5,
      h: 63.5,
    },
  },
  {
    slot: 0,
    ...{
      src: require('../../../assets/room/plant/leaf-00.webp'),
      x: 101.5,
      y: 280.5,
      w: 53.0,
      h: 105.5,
    },
  },
  {
    slot: 3,
    ...{
      src: require('../../../assets/room/plant/leaf-03.webp'),
      x: 97.5,
      y: 273.5,
      w: 55.5,
      h: 112.5,
    },
  },
  {
    slot: 11,
    ...{
      src: require('../../../assets/room/plant/leaf-11.webp'),
      x: 116.5,
      y: 319.0,
      w: 59.5,
      h: 67.0,
    },
  },
  {
    slot: 2,
    ...{
      src: require('../../../assets/room/plant/leaf-02.webp'),
      x: 116.5,
      y: 299.0,
      w: 53.5,
      h: 87.0,
    },
  },
  {
    slot: 4,
    ...{
      src: require('../../../assets/room/plant/leaf-04.webp'),
      x: 106.0,
      y: 283.0,
      w: 54.5,
      h: 103.0,
    },
  },
  {
    slot: 10,
    ...{
      src: require('../../../assets/room/plant/leaf-10.webp'),
      x: 92.0,
      y: 317.5,
      w: 47.5,
      h: 68.5,
    },
  },
  {
    slot: 5,
    ...{
      src: require('../../../assets/room/plant/leaf-05.webp'),
      x: 90.5,
      y: 334.5,
      w: 49.0,
      h: 52.0,
    },
  },
  {
    slot: 1,
    ...{
      src: require('../../../assets/room/plant/leaf-01.webp'),
      x: 94.0,
      y: 305.5,
      w: 49.0,
      h: 80.5,
    },
  },
  {
    slot: 12,
    ...{
      src: require('../../../assets/room/plant/leaf-12.webp'),
      x: 98.5,
      y: 277.0,
      w: 56.5,
      h: 109.0,
    },
  },
  {
    slot: 7,
    ...{
      src: require('../../../assets/room/plant/leaf-07.webp'),
      x: 96.0,
      y: 299.5,
      w: 52.0,
      h: 86.5,
    },
  },
];

/** The flower at the tip of each leaf, by slot. */
export const BLOOM_ART: ArtLayer[] = [
  {
    src: require('../../../assets/room/plant/bloom-00.webp'),
    x: 114.0,
    y: 279.0,
    w: 26.5,
    h: 26.5,
  },
  { src: require('../../../assets/room/plant/bloom-01.webp'), x: 98.0, y: 304.5, w: 26.0, h: 27.0 },
  {
    src: require('../../../assets/room/plant/bloom-02.webp'),
    x: 142.5,
    y: 298.0,
    w: 26.5,
    h: 26.5,
  },
  {
    src: require('../../../assets/room/plant/bloom-03.webp'),
    x: 109.5,
    y: 272.0,
    w: 26.0,
    h: 27.0,
  },
  {
    src: require('../../../assets/room/plant/bloom-04.webp'),
    x: 123.5,
    y: 282.0,
    w: 26.0,
    h: 26.5,
  },
  { src: require('../../../assets/room/plant/bloom-05.webp'), x: 90.0, y: 333.0, w: 26.5, h: 26.5 },
  {
    src: require('../../../assets/room/plant/bloom-06.webp'),
    x: 157.0,
    y: 320.0,
    w: 26.5,
    h: 27.0,
  },
  {
    src: require('../../../assets/room/plant/bloom-07.webp'),
    x: 104.0,
    y: 299.0,
    w: 26.0,
    h: 26.5,
  },
  {
    src: require('../../../assets/room/plant/bloom-08.webp'),
    x: 117.0,
    y: 261.5,
    w: 26.5,
    h: 26.5,
  },
  {
    src: require('../../../assets/room/plant/bloom-09.webp'),
    x: 134.5,
    y: 292.0,
    w: 26.0,
    h: 26.5,
  },
  { src: require('../../../assets/room/plant/bloom-10.webp'), x: 92.0, y: 316.5, w: 26.5, h: 27.0 },
  {
    src: require('../../../assets/room/plant/bloom-11.webp'),
    x: 149.5,
    y: 317.0,
    w: 26.5,
    h: 26.5,
  },
  {
    src: require('../../../assets/room/plant/bloom-12.webp'),
    x: 112.0,
    y: 276.5,
    w: 26.5,
    h: 26.5,
  },
];

/** The pieces an avatar can walk behind, cut out to draw over it. */
export const FRONT_ART: Partial<Record<RoomThemeId, Record<'table' | 'gym', ArtLayer>>> = {
  playful: {
    table: {
      src: require('../../../assets/room/playful/front-table.webp'),
      x: 316.0,
      y: 336.5,
      w: 116.5,
      h: 85.5,
    },
    gym: {
      src: require('../../../assets/room/playful/front-gym.webp'),
      x: 200.5,
      y: 410.0,
      w: 142.0,
      h: 100.5,
    },
  },
  cottage: {
    table: {
      src: require('../../../assets/room/cottage/front-table.webp'),
      x: 316.0,
      y: 336.5,
      w: 116.5,
      h: 85.5,
    },
    gym: {
      src: require('../../../assets/room/cottage/front-gym.webp'),
      x: 200.5,
      y: 410.0,
      w: 142.0,
      h: 100.5,
    },
  },
  pastel: {
    table: {
      src: require('../../../assets/room/pastel/front-table.webp'),
      x: 316.0,
      y: 336.5,
      w: 116.5,
      h: 85.5,
    },
    gym: {
      src: require('../../../assets/room/pastel/front-gym.webp'),
      x: 200.5,
      y: 410.0,
      w: 142.0,
      h: 100.5,
    },
  },
  loft: {
    table: {
      src: require('../../../assets/room/loft/front-table.webp'),
      x: 316.0,
      y: 336.5,
      w: 116.5,
      h: 85.5,
    },
    gym: {
      src: require('../../../assets/room/loft/front-gym.webp'),
      x: 200.5,
      y: 410.0,
      w: 142.0,
      h: 100.5,
    },
  },
  beach: {
    table: {
      src: require('../../../assets/room/beach/front-table.webp'),
      x: 316.0,
      y: 336.5,
      w: 116.5,
      h: 85.5,
    },
    gym: {
      src: require('../../../assets/room/beach/front-gym.webp'),
      x: 200.5,
      y: 410.0,
      w: 142.0,
      h: 100.5,
    },
  },
  monsoon: {
    table: {
      src: require('../../../assets/room/monsoon/front-table.webp'),
      x: 316.0,
      y: 336.5,
      w: 116.5,
      h: 85.5,
    },
    gym: {
      src: require('../../../assets/room/monsoon/front-gym.webp'),
      x: 200.5,
      y: 410.0,
      w: 142.0,
      h: 100.5,
    },
  },
};
