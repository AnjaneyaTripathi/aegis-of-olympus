/** Shared board dimensions and the compact footprints used by every garden. */
export const WIDTH = 900;
export const HEIGHT = 600;
export const ROAD_WIDTH = 34;
export const TOWER_RADIUS = 16;
export const TOWER_SPACING = 34;
export const DEFAULT_MAP_ID = 'meadow';

/** Closed circuits and marked crossings are intentional parts of each route. */
export const MAPS = {
  meadow: {
    id: 'meadow',
    name: 'Meadow Loop',
    subtitle: 'Sunny fields & three garden circuits',
    description: 'Cursed spirits circle three garden islands before escaping south. Defend the loop entrances and the diagonal crossing between gardens.',
    difficulty: 'Balanced',
    start: { x: 145, y: 210 },
    theme: {
      grass: '#accd78', sand: '#f1dbab', sandEdge: '#b4bc77',
      foliage: '#609d58', accent: '#d8a64e', water: '#72cec3',
    },
    path: [
      [-25, 160], [80, 160],
      [80, 60], [360, 60], [360, 270], [80, 270], [80, 160],
      [500, 160], [500, 60], [820, 60], [820, 270], [500, 270], [500, 160],
      [420, 330], [450, 450], [240, 450],
      [240, 360], [660, 360], [660, 540], [240, 540], [240, 450],
      [80, 450], [80, 625],
    ],
    crossings: [
      { x: 360, y: 160, angle: 0 },
      { x: 427.5, y: 360, angle: Math.atan2(120, 30) },
    ],
    obstacles: [
      { type: 'pond', x: 660, y: 215, rx: 43, ry: 20 },
      { type: 'rock', x: 160, y: 355, rx: 25, ry: 20 },
      { type: 'rock', x: 555, y: 450, rx: 28, ry: 22 },
    ],
    seed: 7319,
  },
  creek: {
    id: 'creek',
    name: 'Willow Creek',
    subtitle: 'Quiet pools & a broad figure eight',
    description: 'Two sweeping diamond circuits loop around the water gardens and meet at a central crossing. Cover both halves of the figure eight.',
    difficulty: 'Balanced',
    start: { x: 140, y: 245 },
    theme: {
      grass: '#93c4a0', sand: '#eadcb7', sandEdge: '#8daf8f',
      foliage: '#528a76', accent: '#499e9d', water: '#66c4d4',
    },
    path: [
      [-25, 300], [450, 300],
      [100, 170], [450, 40], [800, 170], [450, 300],
      [100, 430], [450, 560], [800, 430], [450, 300], [925, 300],
    ],
    crossings: [{ x: 450, y: 300, angle: 0 }],
    obstacles: [
      { type: 'pond', x: 350, y: 170, rx: 45, ry: 25 },
      { type: 'pond', x: 570, y: 430, rx: 48, ry: 24 },
      { type: 'rock', x: 795, y: 70, rx: 25, ry: 18 },
    ],
    seed: 19237,
  },
  dunes: {
    id: 'dunes',
    name: 'Sunbaked Switchbacks',
    subtitle: 'Sandstone rings & an inward spiral',
    description: 'An outer sandstone circuit spirals into a second full lap, then cuts across both rings toward the southern gate.',
    difficulty: 'Balanced',
    start: { x: 170, y: 250 },
    theme: {
      grass: '#d4bd84', sand: '#f5e1b5', sandEdge: '#ba9a68',
      foliage: '#9b9c61', accent: '#cb8650', water: '#76bcb0',
    },
    path: [
      [-25, 300], [100, 300],
      [100, 70], [800, 70], [800, 530], [100, 530], [100, 300],
      [250, 300], [250, 170], [650, 170], [650, 430], [250, 430], [250, 300],
      [450, 300], [450, 625],
    ],
    crossings: [
      { x: 450, y: 430, angle: Math.PI / 2 },
      { x: 450, y: 530, angle: Math.PI / 2 },
    ],
    obstacles: [
      { type: 'rock', x: 170, y: 420, rx: 22, ry: 20 },
      { type: 'pond', x: 540, y: 270, rx: 38, ry: 25 },
      { type: 'rock', x: 720, y: 170, rx: 25, ry: 20 },
    ],
    seed: 34781,
  },
  frost: {
    id: 'frost',
    name: 'Frostfall Pass',
    subtitle: 'Cool pines & interlocking fortress loops',
    description: 'Two offset fortress circuits cross through a frozen pass. Their shared crossings reward towers with coverage in several directions.',
    difficulty: 'Tactical',
    start: { x: 150, y: 245 },
    theme: {
      grass: '#c0d7ce', sand: '#eff0dd', sandEdge: '#a4bdbb',
      foliage: '#6d9b97', accent: '#739dbb', water: '#9acddc',
    },
    path: [
      [-25, 300], [80, 300],
      [80, 60], [600, 60], [600, 380], [80, 380], [80, 300],
      [300, 300], [300, 220], [820, 220], [820, 540], [300, 540], [300, 300],
      [925, 300],
    ],
    crossings: [
      { x: 600, y: 220, angle: 0 },
      { x: 300, y: 380, angle: Math.PI / 2 },
      { x: 600, y: 300, angle: 0 },
      { x: 820, y: 300, angle: 0 },
    ],
    obstacles: [
      { type: 'pond', x: 450, y: 140, rx: 40, ry: 25 },
      { type: 'rock', x: 150, y: 440, rx: 25, ry: 20 },
      { type: 'rock', x: 710, y: 440, rx: 34, ry: 23 },
    ],
    seed: 41893,
  },
  dusk: {
    id: 'dusk',
    name: 'Moonlit Garden',
    subtitle: 'Lavender fields & a celestial circuit',
    description: 'A full star-shaped circuit weaves through five crossings before an outer moonlit escape. Spread coverage around the star and the final bend.',
    difficulty: 'Challenging',
    start: { x: 205, y: 120 },
    theme: {
      grass: '#b3afce', sand: '#e9d6d2', sandEdge: '#a59ab5',
      foliage: '#7e81a5', accent: '#9b77b8', water: '#9ba9d8',
    },
    path: [
      [-25, 60], [450, 60], [670, 530], [100, 240],
      [800, 240], [230, 530], [450, 60],
      [880, 60], [880, 530], [670, 530], [670, 625],
    ],
    crossings: [
      { x: 534.255319, y: 240, angle: 0 },
      { x: 585.369310, y: 349.198071, angle: Math.atan2(290, -570) },
      { x: 450, y: 418.070175, angle: Math.atan2(290, -570) },
      { x: 314.630690, y: 349.198071, angle: Math.atan2(-470, 220) },
      { x: 365.744681, y: 240, angle: 0 },
    ],
    obstacles: [
      { type: 'pond', x: 100, y: 450, rx: 38, ry: 25 },
      { type: 'rock', x: 770, y: 430, rx: 28, ry: 20 },
      { type: 'rock', x: 450, y: 330, rx: 28, ry: 20 },
    ],
    seed: 56333,
  },
};

/** Rendering and new-game selection can safely recover to the default garden. */
export function getMap(id = DEFAULT_MAP_ID) {
  return Object.hasOwn(MAPS, id) ? MAPS[id] : MAPS[DEFAULT_MAP_ID];
}
