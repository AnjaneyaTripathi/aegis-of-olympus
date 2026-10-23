/**
 * Frozen collision data for version 2 saves. Keep this independent of maps.js:
 * saved placements must be validated against the layout on which they were built.
 */
const VERSION_TWO_MAPS = {
  meadow: {
    id: 'meadow',
    path: [
      [-25, 80], [105, 80], [140, 115], [140, 485], [175, 520],
      [305, 520], [340, 485], [340, 115], [375, 80], [505, 80],
      [540, 115], [540, 485], [575, 520], [705, 520], [740, 485],
      [740, 115], [775, 80], [925, 80],
    ],
    obstacles: [
      { type: 'pond', x: 440, y: 370, rx: 43, ry: 28 },
      { type: 'rock', x: 60, y: 385, rx: 21, ry: 17 },
      { type: 'rock', x: 825, y: 430, rx: 27, ry: 20 },
    ],
  },
  creek: {
    id: 'creek',
    path: [
      [-25, 85], [760, 85], [760, 230], [140, 230],
      [140, 375], [760, 375], [760, 520], [925, 520],
    ],
    obstacles: [
      { type: 'pond', x: 440, y: 155, rx: 48, ry: 22 },
      { type: 'pond', x: 445, y: 445, rx: 42, ry: 23 },
      { type: 'rock', x: 70, y: 360, rx: 22, ry: 16 },
    ],
  },
  dunes: {
    id: 'dunes',
    path: [
      [-25, 100], [240, 100], [240, 240], [100, 240], [100, 500],
      [390, 500], [390, 100], [660, 100], [660, 500], [800, 500],
      [800, 260], [925, 260],
    ],
    obstacles: [
      { type: 'rock', x: 175, y: 380, rx: 25, ry: 18 },
      { type: 'pond', x: 525, y: 285, rx: 48, ry: 27 },
      { type: 'rock', x: 795, y: 145, rx: 35, ry: 23 },
    ],
  },
  frost: {
    id: 'frost',
    path: [
      [-25, 510], [105, 510], [105, 70], [800, 70], [800, 255],
      [285, 255], [285, 510], [580, 510], [580, 625],
    ],
    obstacles: [
      { type: 'pond', x: 460, y: 155, rx: 40, ry: 25 },
      { type: 'rock', x: 690, y: 420, rx: 34, ry: 23 },
      { type: 'rock', x: 190, y: 335, rx: 28, ry: 20 },
    ],
  },
  dusk: {
    id: 'dusk',
    path: [
      [-25, 95], [150, 95], [300, 245], [150, 395], [150, 520],
      [430, 520], [430, 360], [615, 175], [790, 175], [790, 385],
      [615, 385], [615, 520], [925, 520],
    ],
    obstacles: [
      { type: 'pond', x: 340, y: 380, rx: 37, ry: 25 },
      { type: 'rock', x: 700, y: 285, rx: 30, ry: 21 },
      { type: 'rock', x: 475, y: 145, rx: 27, ry: 20 },
    ],
  },
};

function deepFreeze(value) {
  for (const child of Object.values(value)) {
    if (child && typeof child === 'object') deepFreeze(child);
  }
  return Object.freeze(value);
}

export const HISTORICAL_MAPS_V2 = deepFreeze(VERSION_TWO_MAPS);
export const HISTORICAL_FOOTPRINT_V2 = Object.freeze({ margin: 18, clearance: 33, radius: 16, spacing: 34 });
export const HISTORICAL_COSTS_V2 = deepFreeze({
  dart: [180, 200, 360, 650], tack: [300, 240, 420, 780],
  ice: [380, 240, 440, 860], bomb: [520, 340, 560, 1050],
  super: [1500, 900, 1500, 2700], plane: [900, 440, 780, 1400],
});

/** Historical lookup intentionally rejects unknown IDs instead of falling back. */
export function getHistoricalMapV2(id) {
  return typeof id === 'string' && Object.hasOwn(HISTORICAL_MAPS_V2, id) ? HISTORICAL_MAPS_V2[id] : null;
}
