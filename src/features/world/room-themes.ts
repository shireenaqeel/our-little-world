import type { SkyPhase } from '@/features/distance/time';

export type RoomThemeId = 'playful' | 'cottage' | 'pastel' | 'loft' | 'beach' | 'monsoon';

export type WallPattern = 'dots' | 'floral' | 'brick' | 'hearts' | 'waves' | 'jaali';
export type LowerWall = 'stripe' | 'panels' | 'boards' | 'brick';
export type WindowView = 'sky' | 'garden' | 'city' | 'sea' | 'rain';
/** How the window is built; also sets the shape of the glass. */
export type WindowStyle = 'classic' | 'cottage' | 'steel' | 'porthole' | 'shutters';
export type RugShape = 'rect' | 'cloud' | 'oval';
/**
 * Pieces only some themes have. The first four are also in the vector room;
 * the rest exist only in the rendered art (tools/room-art).
 */
export type Extra =
  | 'fairyLights'
  | 'neon'
  | 'shelf'
  | 'bunting'
  | 'beanbag'
  | 'starGarland'
  | 'beams'
  | 'readingNook'
  | 'wreath'
  | 'heartMirror'
  | 'pouf'
  | 'pipes'
  | 'recordPlayer'
  | 'surfboard'
  | 'lifeRing'
  | 'plants'
  | 'chai'
  | 'toran'
  | 'lantern';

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
  window: WindowStyle;
  rugShape: RugShape;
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
    window: 'classic',
    rugShape: 'rect',
    extras: ['beanbag', 'starGarland'],
  },
  {
    id: 'cottage',
    name: 'Cosy cottage',
    description: 'Oak beams, a reading nook and fairy lights',
    stage: ['#4f6e52', '#304a36'],
    onStage: '#fbf6ea',
    chip: 'rgba(0,0,0,0.22)',
    wallLeft: '#f1e4cc',
    wallRight: '#e6d3b2',
    wallCap: '#fffaf0',
    pattern: '#d9a7a0',
    leftPattern: 'floral',
    lowerWall: 'panels',
    floor: 'planks',
    floorA: '#c8935e',
    floorB: '#b5814f',
    slabLeft: '#7d5232',
    slabRight: '#6a4429',
    rug: '#b8553a',
    rugTrim: '#f2d9b0',
    sofa: '#8fae8b',
    sofaArm: '#7a9a76',
    pillows: ['#e3b04b', '#c96f4a'],
    curtain: '#c96f4a',
    door: '#5f7f5b',
    table: '#8a5a37',
    lampShade: '#fff1d0',
    pot: '#b8643f',
    view: 'garden',
    window: 'cottage',
    rugShape: 'oval',
    extras: ['fairyLights', 'shelf', 'beams', 'readingNook', 'wreath'],
  },
  {
    id: 'pastel',
    name: 'Pastel dream',
    description: 'Lilac, a cloud rug and a heart mirror',
    stage: ['#f9c9dd', '#c7b5f5'],
    onStage: '#3b2350',
    chip: 'rgba(255,255,255,0.45)',
    wallLeft: '#ead9ff',
    wallRight: '#dccbfb',
    wallCap: '#fff7fd',
    pattern: '#ffbcd9',
    leftPattern: 'hearts',
    lowerWall: 'stripe',
    floor: 'checker',
    floorA: '#ffe6f0',
    floorB: '#fcd3e4',
    slabLeft: '#e4a9c6',
    slabRight: '#d494b5',
    rug: '#bfe6ff',
    rugTrim: '#ffffff',
    sofa: '#ffc2da',
    sofaArm: '#f6aecb',
    pillows: ['#bfe6ff', '#fff0a3'],
    curtain: '#bfe6ff',
    door: '#c2a5f2',
    table: '#f4e3cc',
    lampShade: '#fff0a3',
    pot: '#f7a8c4',
    view: 'sky',
    window: 'classic',
    rugShape: 'cloud',
    extras: ['bunting', 'heartMirror', 'pouf'],
  },
  {
    id: 'loft',
    name: 'City loft',
    description: 'Brick, a steel window and records',
    stage: ['#232842', '#10131f'],
    onStage: '#f3f1ff',
    chip: 'rgba(255,255,255,0.12)',
    wallLeft: '#b4553f',
    wallRight: '#4d5363',
    wallCap: '#cfccc4',
    pattern: '#94402f',
    leftPattern: 'brick',
    lowerWall: 'boards',
    floor: 'planks',
    floorA: '#5b4030',
    floorB: '#4b3426',
    slabLeft: '#2e2019',
    slabRight: '#221711',
    rug: '#1f2a36',
    rugTrim: '#e7b84b',
    sofa: '#2f5d62',
    sofaArm: '#264e52',
    pillows: ['#e7b84b', '#d9694f'],
    curtain: '#1f2a36',
    door: '#1e2129',
    table: '#2b211b',
    lampShade: '#ffe7a8',
    pot: '#3a3f4b',
    view: 'city',
    window: 'steel',
    rugShape: 'rect',
    extras: ['neon', 'shelf', 'pipes', 'recordPlayer'],
  },
  {
    id: 'beach',
    name: 'Beach house',
    description: 'A porthole, a surfboard and sea air',
    stage: ['#86d8f2', '#38a3d4'],
    onStage: '#08324a',
    chip: 'rgba(255,255,255,0.4)',
    wallLeft: '#f6fbff',
    wallRight: '#e3f1fa',
    wallCap: '#ffffff',
    pattern: '#bfe3f5',
    leftPattern: 'waves',
    lowerWall: 'stripe',
    floor: 'planks',
    floorA: '#efe0c4',
    floorB: '#e3d0ac',
    slabLeft: '#c9a978',
    slabRight: '#b69665',
    rug: '#e2cfa4',
    rugTrim: '#2f7fb5',
    sofa: '#ffffff',
    sofaArm: '#e6edf2',
    pillows: ['#2f7fb5', '#ff8a65'],
    curtain: '#2f7fb5',
    door: '#2f7fb5',
    table: '#d8b98a',
    lampShade: '#ffffff',
    pot: '#ff8a65',
    view: 'sea',
    window: 'porthole',
    rugShape: 'oval',
    extras: ['shelf', 'surfboard', 'lifeRing'],
  },
  {
    id: 'monsoon',
    name: 'Monsoon',
    description: 'Rain on the window, chai for two',
    stage: ['#4a6a82', '#2a3f52'],
    onStage: '#f4f8fb',
    chip: 'rgba(255,255,255,0.16)',
    wallLeft: '#5e9b8b',
    wallRight: '#4f8a7b',
    wallCap: '#f6efe2',
    pattern: '#7cb8a6',
    leftPattern: 'jaali',
    lowerWall: 'panels',
    floor: 'checker',
    floorA: '#f1e3c8',
    floorB: '#c96f43',
    slabLeft: '#9a4f2e',
    slabRight: '#7f4026',
    rug: '#2e3a87',
    rugTrim: '#f2a72b',
    sofa: '#f2a72b',
    sofaArm: '#de9420',
    pillows: ['#e0457b', '#2e3a87'],
    curtain: '#2c5f8a',
    door: '#2c5f8a',
    table: '#7a4a2a',
    lampShade: '#ffe0a0',
    pot: '#c96f43',
    view: 'rain',
    window: 'shutters',
    rugShape: 'rect',
    extras: ['plants', 'chai', 'toran', 'lantern'],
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
