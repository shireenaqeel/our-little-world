import type { SkyPhase } from '@/features/distance/time';

export type RoomThemeId = 'playful' | 'cottage' | 'pastel' | 'loft' | 'beach';

export type WallPattern = 'dots' | 'floral' | 'brick' | 'hearts' | 'waves';
export type LowerWall = 'stripe' | 'panels' | 'boards' | 'brick';
export type WindowView = 'sky' | 'garden' | 'city' | 'sea';
export type Extra = 'fairyLights' | 'neon' | 'shelf' | 'bunting';

export type RoomTheme = {
  id: RoomThemeId;
  name: string;
  description: string;
  /** Behind the room: top and bottom of the stage. */
  stage: [string, string];
  onStage: string;
  chip: string;
  wallLeft: string;
  wallRight: string;
  wallCap: string;
  /** Ink for the wallpaper patterns. */
  pattern: string;
  leftPattern: WallPattern;
  lowerWall: LowerWall;
  floor: 'checker' | 'planks';
  floorA: string;
  floorB: string;
  slabLeft: string;
  slabRight: string;
  rug: string;
  rugTrim: string;
  sofa: string;
  sofaArm: string;
  pillows: [string, string];
  curtain: string;
  door: string;
  table: string;
  lampShade: string;
  pot: string;
  view: WindowView;
  extras: Extra[];
};

export const ROOM_THEMES: RoomTheme[] = [
  {
    id: 'playful',
    name: 'Playful',
    description: 'Bright and bold, the original',
    stage: ['#3d5bff', '#2236d9'],
    onStage: '#ffffff',
    chip: 'rgba(0,0,0,0.2)',
    wallLeft: '#ff7a5c',
    wallRight: '#ff9b7f',
    wallCap: '#fff1e8',
    pattern: '#ffb4a0',
    leftPattern: 'dots',
    lowerWall: 'stripe',
    floor: 'checker',
    floorA: '#9ae8c6',
    floorB: '#7bd9b3',
    slabLeft: '#3fae86',
    slabRight: '#2f9670',
    rug: '#ff4f8b',
    rugTrim: '#ffd6e8',
    sofa: '#ffd23f',
    sofaArm: '#f2c12e',
    pillows: ['#2346ff', '#ff8fc7'],
    curtain: '#ff4f8b',
    door: '#2346ff',
    table: '#c9834f',
    lampShade: '#fff1c9',
    pot: '#e2733f',
    view: 'sky',
    extras: [],
  },
  {
    id: 'cottage',
    name: 'Cosy cottage',
    description: 'Warm wood, sage and fairy lights',
    stage: ['#8c6a52', '#5e4535'],
    onStage: '#fff8ee',
    chip: 'rgba(0,0,0,0.22)',
    wallLeft: '#f3e3c8',
    wallRight: '#ead6b5',
    wallCap: '#fffaf0',
    pattern: '#d9a7a0',
    leftPattern: 'floral',
    lowerWall: 'panels',
    floor: 'planks',
    floorA: '#c8935e',
    floorB: '#b98552',
    slabLeft: '#8a5a33',
    slabRight: '#764b29',
    rug: '#c96f4a',
    rugTrim: '#f4d3b8',
    sofa: '#8fae8b',
    sofaArm: '#7b9a77',
    pillows: ['#f4d3b8', '#d9a7a0'],
    curtain: '#c96f4a',
    door: '#6f8f6b',
    table: '#9a6a43',
    lampShade: '#fff3d6',
    pot: '#b8643f',
    view: 'garden',
    extras: ['fairyLights', 'shelf'],
  },
  {
    id: 'pastel',
    name: 'Pastel dream',
    description: 'Soft lilac, hearts and clouds',
    stage: ['#f7c6dd', '#c9b6f2'],
    onStage: '#3b2350',
    chip: 'rgba(255,255,255,0.45)',
    wallLeft: '#e6d5ff',
    wallRight: '#d9c4fb',
    wallCap: '#fff7fd',
    pattern: '#ffb8d9',
    leftPattern: 'hearts',
    lowerWall: 'stripe',
    floor: 'checker',
    floorA: '#ffe3ef',
    floorB: '#fbd0e2',
    slabLeft: '#e3a6c4',
    slabRight: '#d391b3',
    rug: '#b8e2ff',
    rugTrim: '#ffffff',
    sofa: '#ffc7dd',
    sofaArm: '#f7b3cf',
    pillows: ['#b8e2ff', '#fff2a8'],
    curtain: '#b8e2ff',
    door: '#c3a6f2',
    table: '#f2e1c9',
    lampShade: '#fff2a8',
    pot: '#f7a8c4',
    view: 'sky',
    extras: ['bunting'],
  },
  {
    id: 'loft',
    name: 'City loft',
    description: 'Brick, dark wood and a neon glow',
    stage: ['#1f2438', '#0e111d'],
    onStage: '#f3f1ff',
    chip: 'rgba(255,255,255,0.12)',
    wallLeft: '#b4553f',
    wallRight: '#5a6073',
    wallCap: '#d9d6cf',
    pattern: '#94402f',
    leftPattern: 'brick',
    lowerWall: 'boards',
    floor: 'planks',
    floorA: '#5b4030',
    floorB: '#4e3628',
    slabLeft: '#2e2019',
    slabRight: '#231812',
    rug: '#2c3e57',
    rugTrim: '#e7c26b',
    sofa: '#3d4a5c',
    sofaArm: '#334050',
    pillows: ['#e7c26b', '#d9694f'],
    curtain: '#2c3e57',
    door: '#2a2d36',
    table: '#3b2a20',
    lampShade: '#ffe7a8',
    pot: '#2a2d36',
    view: 'city',
    extras: ['neon', 'shelf'],
  },
  {
    id: 'beach',
    name: 'Beach house',
    description: 'Sea breeze, sand and blue stripes',
    stage: ['#7fd3f0', '#3aa6d6'],
    onStage: '#08324a',
    chip: 'rgba(255,255,255,0.4)',
    wallLeft: '#f7fbff',
    wallRight: '#e6f3fb',
    wallCap: '#ffffff',
    pattern: '#bfe3f5',
    leftPattern: 'waves',
    lowerWall: 'stripe',
    floor: 'planks',
    floorA: '#efe0c4',
    floorB: '#e5d3b2',
    slabLeft: '#c9a978',
    slabRight: '#b69665',
    rug: '#d9c29a',
    rugTrim: '#2f7fb5',
    sofa: '#ffffff',
    sofaArm: '#e9eef2',
    pillows: ['#2f7fb5', '#ffb37a'],
    curtain: '#2f7fb5',
    door: '#2f7fb5',
    table: '#d8b98a',
    lampShade: '#ffffff',
    pot: '#2f7fb5',
    view: 'sea',
    extras: ['shelf'],
  },
];

export const DEFAULT_ROOM_THEME: RoomThemeId = 'playful';

export const roomTheme = (id: string | null | undefined): RoomTheme =>
  ROOM_THEMES.find((t) => t.id === id) ?? ROOM_THEMES[0]!;

export type RoomLighting = {
  phase: SkyPhase;
  skyTop: string;
  skyBottom: string;
  /** A wash over the whole room: deep blue at night, warm at dusk. */
  shade: string;
  shadeOpacity: number;
  /** Lamp glow strength. */
  glow: number;
  /** Fairy lights and the neon sign light up. */
  lightsOn: boolean;
  /** Sunlight falling on the floor from the window. */
  sunPatch: number;
};

const LIGHTING: Record<SkyPhase, Omit<RoomLighting, 'phase'>> = {
  dawn: {
    skyTop: '#f59fb5',
    skyBottom: '#ffd79a',
    shade: '#ff9a7a',
    shadeOpacity: 0.08,
    glow: 0.15,
    lightsOn: false,
    sunPatch: 0.1,
  },
  day: {
    skyTop: '#68c6ff',
    skyBottom: '#d8f3ff',
    shade: '#ffffff',
    shadeOpacity: 0,
    glow: 0,
    lightsOn: false,
    sunPatch: 0.16,
  },
  dusk: {
    skyTop: '#5b3f94',
    skyBottom: '#ff8f5e',
    shade: '#ff7a3d',
    shadeOpacity: 0.12,
    glow: 0.32,
    lightsOn: true,
    sunPatch: 0,
  },
  night: {
    skyTop: '#0a0d38',
    skyBottom: '#2a3274',
    shade: '#130f45',
    shadeOpacity: 0.36,
    glow: 0.5,
    lightsOn: true,
    sunPatch: 0,
  },
};

export const roomLighting = (phase: SkyPhase): RoomLighting => ({ phase, ...LIGHTING[phase] });
