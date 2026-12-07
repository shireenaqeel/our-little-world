import type { ColorScheme } from '@/theme/types';

export type RoomPalette = {
  stage: string;
  onStage: string;
  chip: string;
  wallLeft: string;
  wallRight: string;
  wallDots: string;
  wallCap: string;
  floorA: string;
  floorB: string;
  slabLeft: string;
  slabRight: string;
  skyTop: string;
  skyBottom: string;
  /** Lamp glow strength: none by day, warm at night. */
  glow: number;
  night: boolean;
};

// The room keeps its own bright palette in every app theme, like a stage set.
export const ROOM_PALETTES: Record<ColorScheme, RoomPalette> = {
  light: {
    stage: '#2f4cff',
    onStage: '#ffffff',
    chip: 'rgba(0,0,0,0.2)',
    wallLeft: '#ff7a5c',
    wallRight: '#ff9b7f',
    wallDots: '#ffb4a0',
    wallCap: '#fff1e8',
    floorA: '#9ae8c6',
    floorB: '#7bd9b3',
    slabLeft: '#3fae86',
    slabRight: '#2f9670',
    skyTop: '#68c6ff',
    skyBottom: '#d8f3ff',
    glow: 0,
    night: false,
  },
  dark: {
    stage: '#110f36',
    onStage: '#ffffff',
    chip: 'rgba(255,255,255,0.12)',
    wallLeft: '#3a3478',
    wallRight: '#4a4392',
    wallDots: '#5b53a8',
    wallCap: '#6d65c2',
    floorA: '#2f6b6a',
    floorB: '#285e5d',
    slabLeft: '#1d4544',
    slabRight: '#173a39',
    skyTop: '#0a0d38',
    skyBottom: '#2a3274',
    glow: 0.38,
    night: true,
  },
};
