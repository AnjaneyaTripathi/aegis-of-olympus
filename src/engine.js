/** A deterministic, dependency-free tower defense simulation. */
import { WIDTH, HEIGHT, MAPS, DEFAULT_MAP_ID, getMap, ROAD_WIDTH, TOWER_RADIUS, TOWER_SPACING } from './maps.js';
import { HISTORICAL_MAPS_V2, HISTORICAL_FOOTPRINT_V2, HISTORICAL_COSTS_V2, getHistoricalMapV2 } from './map-history.js';
export { WIDTH, HEIGHT, MAPS, DEFAULT_MAP_ID, getMap, ROAD_WIDTH, TOWER_RADIUS, TOWER_SPACING };

// Retain the old geometry exclusively for validating and migrating version 1 saves.
const LEGACY_PATH = [
  [-30, 160], [160, 160], [160, 420], [360, 420], [360, 220],
  [580, 220], [580, 460], [760, 460], [760, 110], [930, 110],
];
export const PATH = getMap(DEFAULT_MAP_ID).path;

export const BLOON_COLORS = ['#ffffff', '#f65b68', '#56b7ef', '#66ce91', '#ffd65c', '#f894cf', '#596078', '#a397e8'];
const SPEEDS = [0, 64, 80, 98, 125, 145, 115, 132];
export const MAX_LEVEL = 5;
const MAX_SHOTS = 180;
const MAX_EFFECTS = 200;
const MAX_BLOONS = 180;
export const ENEMY_FAMILIES = Object.freeze({
  normal: 'spirit', bronze: 'armored', frost: 'spirit', ceramic: 'armored',
  blimp: 'giant', harpy: 'raider', titan: 'giant',
});
export const MAP_DIFFICULTY = {
  meadow: { health: 1, speed: 1, density: 1 },
  creek: { health: 1, speed: 1, density: 1 },
  dunes: { health: 1, speed: 1, density: 1 },
  frost: { health: 1.12, speed: 1.06, density: 1.06 },
  dusk: { health: 1.22, speed: 1.12, density: 1.12 },
};
function geometry(path) {
  const segments = path.slice(1).map((point, index) => ({
    from: path[index], to: point,
    length: Math.hypot(point[0] - path[index][0], point[1] - path[index][1]),
  }));
  return { path, segments, length: segments.reduce((sum, segment) => sum + segment.length, 0) };
}
const mapGeometry = new Map(Object.values(MAPS).map((map) => [map.id, geometry(map.path)]));
const historicalGeometryV2 = new Map(Object.values(HISTORICAL_MAPS_V2).map((map) => [map.id, geometry(map.path)]));
const legacyGeometry = geometry(LEGACY_PATH);
export const PATH_LENGTH = mapGeometry.get(DEFAULT_MAP_ID).length;

export function getPathLength(mapId = DEFAULT_MAP_ID) {
  return mapGeometry.get(getMap(mapId).id).length;
}

export const TOWERS = {
  dart: {
    name: 'Apollo', cost: 180, range: 116, interval: 0.64, damage: 1,
    color: '#d5a851', description: 'The sun god fires precise golden arrows. A dependable first defender.',
    upgrades: [
      { name: 'Sharpened arrows', cost: 200, description: 'Golden arrows pierce two layers at once.' },
      { name: 'Sun sight', cost: 360, description: 'Longer reach and a quicker bow.' },
      { name: "Apollo's volley", cost: 650, description: 'A swift volley of three-layer arrows.' },
      { name: 'Radiant barrage', cost: 1800, description: 'Three powerful arrows strike different invaders at once.' },
      { name: 'Chariot of the sun', cost: 4500, description: 'Five searing arrows, immense reach, and relentless volleys.' },
    ],
  },
  tack: {
    name: 'Ares', cost: 300, range: 82, interval: 1.05, damage: 1,
    color: '#c56765', description: 'The war god sends spinning blades into every nearby cursed spirit.',
    upgrades: [
      { name: 'Longer blades', cost: 240, description: 'Spinning blades reach a wider circle.' },
      { name: 'Twin edges', cost: 420, description: 'Every blade cuts through two layers.' },
      { name: 'Whirlwind', cost: 780, description: 'Faster bursts of three-layer blades.' },
      { name: 'Spartan tempest', cost: 1900, description: 'Wider, faster storms of six-layer blades.' },
      { name: 'God of war', cost: 4800, description: 'A vast, relentless ring of ten-layer blades.' },
    ],
  },
  ice: {
    name: 'Poseidon', cost: 380, range: 99, interval: 1.65, damage: 1,
    color: '#67bfce', description: 'Slowing tides hold a crowd in place. Northwind Wraiths resist his waters.',
    upgrades: [
      { name: 'Rising tide', cost: 240, description: 'Wider waters slow enemies for longer.' },
      { name: 'Undertow', cost: 440, description: 'Two-layer waves with a stronger slowing current.' },
      { name: 'Tsunami', cost: 860, description: 'Frequent tidal surges across a huge area.' },
      { name: 'Abyssal current', cost: 2000, description: 'Wider surges drag invaders to one fifth of their speed.' },
      { name: 'Earthshaker', cost: 5200, description: 'Overwhelming tides nearly halt ordinary invaders; Wraiths and late elites resist.' },
    ],
  },
  bomb: {
    name: 'Hephaestus', cost: 520, range: 130, interval: 1.35, damage: 2,
    color: '#b68b67', description: 'Forge bombs blast groups apart and crack stubborn bronze armor.',
    upgrades: [
      { name: 'Bigger boom', cost: 340, description: 'A larger blast with three-layer damage.' },
      { name: 'Quick fuse', cost: 560, description: 'Faster reloads and a little more range.' },
      { name: 'Meteor shot', cost: 1050, description: 'Huge explosions shatter five cursed layers.' },
      { name: 'Olympian forge', cost: 2400, description: 'Ten-layer blasts deal double damage to giants.' },
      { name: 'Worldbreaker', cost: 6200, description: 'Huge eighteen-layer blasts deal triple damage to giants.' },
    ],
  },
  super: {
    name: 'Zeus', cost: 1500, range: 150, interval: 0.15, damage: 1,
    color: '#b9a4e5', description: 'The king of Olympus hurls a relentless storm of lightning bolts.',
    upgrades: [
      { name: 'Charged bolts', cost: 900, description: 'Long-range lightning pierces two layers.' },
      { name: 'Thunderclap', cost: 1500, description: 'A much faster storm of lightning bolts.' },
      { name: 'Storm king', cost: 2700, description: 'Three-layer lightning at dazzling speed.' },
      { name: 'Forked thunder', cost: 4500, description: 'Every attack strikes three different invaders with lightning.' },
      { name: 'Wrath of Olympus', cost: 10000, description: 'Six powerful lightning bolts sweep the battlefield at once.' },
    ],
  },
  plane: {
    name: 'Hermes', cost: 900, range: 140, interval: 0.28, damage: 1,
    color: '#e8b56a', description: 'The winged messenger circles his shrine and attacks from the sky.',
    upgrades: [
      { name: 'Winged sandals', cost: 440, description: 'Longer reach and two-layer sky bolts.' },
      { name: 'Swift messenger', cost: 780, description: 'Faster attacks across a wider patrol.' },
      { name: 'Sky herald', cost: 1400, description: 'A swift stream of three-layer sky bolts.' },
      { name: 'Celestial courier', cost: 2200, description: 'Three sky bolts per attack across a wider patrol.' },
      { name: 'Beyond the horizon', cost: 5500, description: 'Five six-layer sky bolts strike at breathtaking speed.' },
    ],
  },
  fire: {
    name: 'Hestia', cost: 650, range: 100, interval: 1.25, damage: 1,
    color: '#ee8553', description: 'Sacred flames burn cursed spirits and melt bronze armor over time.',
    upgrades: [
      { name: 'Sacred embers', cost: 420, description: 'Stronger flames burn longer and reach farther.' },
      { name: 'Blazing hearth', cost: 680, description: 'Faster pulses strike two layers at once.' },
      { name: 'Eternal flame', cost: 1250, description: 'A wide ring of fierce, long-lasting fire.' },
      { name: 'Sacred inferno', cost: 2400, description: 'Wider pulses ignite eighteen damage per second of sacred fire.' },
      { name: 'Heart of Olympus', cost: 6500, description: 'A vast hearth burns for thirty-two damage per second.' },
    ],
  },
  hades: {
    name: 'Hades', cost: 6000, range: 190, interval: 1.1, damage: 14,
    color: '#9576d8', description: 'Soul-fire crushes armored crowds, melts bronze, and deals triple damage to giants.',
    upgrades: [
      { name: 'Stygian embers', cost: 3200, description: 'Twenty-layer soul-fire erupts across a larger area.' },
      { name: 'Gates of Erebus', cost: 4800, description: 'Faster twenty-four-layer blasts and stronger damage against giants.' },
      { name: 'Lord of the dead', cost: 7000, description: 'Thirty-six-layer blasts deal quadruple damage to giants.' },
      { name: 'Tartarus unleashed', cost: 11000, description: 'Vast, rapid eruptions shatter fifty-two layers at once.' },
      { name: 'King of the underworld', cost: 18000, description: 'Eighty-layer soul-fire deals sixfold damage to giants.' },
    ],
  },
};

/** Effective stats are computed rather than stored, including after loading. */
export function getTowerStats(tower) {
  const base = TOWERS[tower?.type];
  if (!base) return null;
  const level = Math.max(0, Math.min(MAX_LEVEL, tower.level || 0));
  const stats = { range: base.range, interval: base.interval, damage: base.damage, splash: 0, slowFactor: 1, slowDuration: 0, targets: 1, bossDamage: 1, damageType: tower.type };
  switch (tower.type) {
    case 'dart':
      if (level >= 1) stats.damage = 2;
      if (level >= 2) { stats.range = 150; stats.interval = 0.52; }
      if (level >= 3) { stats.damage = 3; stats.interval = 0.4; }
      if (level >= 4) { stats.range = 175; stats.interval = 0.32; stats.damage = 4; stats.targets = 3; }
      if (level >= 5) { stats.range = 205; stats.interval = 0.24; stats.damage = 6; stats.targets = 5; }
      break;
    case 'tack':
      if (level >= 1) stats.range = 102;
      if (level >= 2) stats.damage = 2;
      if (level >= 3) { stats.damage = 3; stats.interval = 0.68; }
      if (level >= 4) { stats.range = 126; stats.interval = 0.5; stats.damage = 6; }
      if (level >= 5) { stats.range = 155; stats.interval = 0.32; stats.damage = 10; }
      break;
    case 'ice':
      stats.slowFactor = 0.55;
      stats.slowDuration = 2.3;
      if (level >= 1) { stats.range = 119; stats.slowDuration = 3.2; }
      if (level >= 2) { stats.damage = 2; stats.slowFactor = 0.35; }
      if (level >= 3) { stats.range = 139; stats.interval = 1.05; }
      if (level >= 4) { stats.range = 165; stats.interval = 0.8; stats.damage = 4; stats.slowFactor = 0.2; stats.slowDuration = 4; }
      if (level >= 5) { stats.range = 195; stats.interval = 0.65; stats.damage = 7; stats.slowFactor = 0.12; stats.slowDuration = 4.5; }
      break;
    case 'bomb':
      stats.splash = 47;
      if (level >= 1) { stats.splash = 62; stats.damage = 3; }
      if (level >= 2) { stats.interval = 0.95; stats.range = 151; }
      if (level >= 3) { stats.splash = 77; stats.damage = 5; }
      if (level >= 4) { stats.range = 180; stats.interval = 0.78; stats.damage = 10; stats.splash = 100; stats.bossDamage = 2; }
      if (level >= 5) { stats.range = 205; stats.interval = 0.58; stats.damage = 18; stats.splash = 125; stats.bossDamage = 3; }
      break;
    case 'super':
      if (level >= 1) { stats.range = 172; stats.damage = 2; }
      if (level >= 2) stats.interval = 0.1;
      if (level >= 3) { stats.range = 189; stats.damage = 3; stats.interval = 0.08; }
      if (level >= 4) { stats.range = 220; stats.damage = 4; stats.interval = 0.075; stats.targets = 3; }
      if (level >= 5) { stats.range = 255; stats.damage = 7; stats.interval = 0.055; stats.targets = 6; }
      break;
    case 'plane':
      stats.orbitRadiusX = 90;
      stats.orbitRadiusY = 55;
      stats.orbitSpeed = 0.9;
      if (level >= 1) { stats.range = 158; stats.damage = 2; }
      if (level >= 2) { stats.interval = 0.2; stats.orbitRadiusX = 106; stats.orbitRadiusY = 64; }
      if (level >= 3) { stats.range = 178; stats.damage = 3; stats.interval = 0.15; }
      if (level >= 4) { stats.range = 195; stats.damage = 4; stats.interval = 0.12; stats.targets = 3; stats.orbitRadiusX = 120; stats.orbitRadiusY = 72; }
      if (level >= 5) { stats.range = 220; stats.damage = 6; stats.interval = 0.09; stats.targets = 5; }
      break;
    case 'fire':
      stats.burnDps = 3;
      stats.burnDuration = 2;
      if (level >= 1) { stats.range = 116; stats.burnDps = 5; stats.burnDuration = 3; }
      if (level >= 2) { stats.damage = 2; stats.interval = 1; }
      if (level >= 3) { stats.range = 134; stats.damage = 3; stats.burnDps = 9; stats.burnDuration = 3.5; }
      if (level >= 4) { stats.range = 160; stats.interval = 0.8; stats.damage = 5; stats.burnDps = 18; stats.burnDuration = 4; }
      if (level >= 5) { stats.range = 190; stats.interval = 0.6; stats.damage = 8; stats.burnDps = 32; stats.burnDuration = 4.5; }
      break;
    case 'hades':
      stats.damageType = 'fire';
      stats.splash = 100;
      stats.bossDamage = 3;
      if (level >= 1) { stats.range = 205; stats.damage = 20; stats.splash = 112; }
      if (level >= 2) { stats.interval = 0.85; stats.damage = 24; stats.bossDamage = 3.5; }
      if (level >= 3) { stats.range = 225; stats.interval = 0.8; stats.damage = 36; stats.splash = 125; stats.bossDamage = 4; }
      if (level >= 4) { stats.range = 250; stats.interval = 0.65; stats.damage = 52; stats.splash = 145; stats.bossDamage = 4.5; }
      if (level >= 5) { stats.range = 280; stats.interval = 0.5; stats.damage = 80; stats.splash = 165; stats.bossDamage = 6; }
      break;
  }
  return stats;
}

/** Aircraft heading follows its orbit; attacks use this same position. */
export function getTowerPosition(tower, time = 0) {
  if (tower.type !== 'plane') return { x: tower.x, y: tower.y, angle: tower.angle || 0 };
  const stats = getTowerStats(tower);
  const rx = Math.min(stats.orbitRadiusX, (WIDTH - 36) / 2);
  const ry = Math.min(stats.orbitRadiusY, (HEIGHT - 36) / 2);
  const centerX = Math.max(18 + rx, Math.min(WIDTH - 18 - rx, tower.x));
  const centerY = Math.max(18 + ry, Math.min(HEIGHT - 18 - ry, tower.y));
  const angle = (Number.isFinite(time) ? time : 0) * stats.orbitSpeed + (tower.id || 0) * 2.399963229728653;
  return {
    x: centerX + Math.cos(angle) * rx,
    y: centerY + Math.sin(angle) * ry,
    angle: Math.atan2(Math.cos(angle) * ry, -Math.sin(angle) * rx),
  };
}

export function createGame(mapId = DEFAULT_MAP_ID) {
  return {
    mapId: getMap(mapId).id,
    cash: 650, lives: 100, round: 0, status: 'ready',
    towers: [], bloons: [], shots: [], effects: [], pops: 0,
    wave: { total: 0, spawned: 0, remaining: 0, elapsed: 0, nextSpawn: 0 },
    time: 0, nextId: 1, checkpoint: null,
  };
}

function distanceToSegment(x, y, from, to) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const fraction = Math.max(0, Math.min(1, ((x - from[0]) * dx + (y - from[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - from[0] - fraction * dx, y - from[1] - fraction * dy);
}

function allocateId(state) {
  if (!Number.isSafeInteger(state.nextId) || state.nextId < 1) {
    state.nextId = 1;
    state.idsWrapped = true;
  }
  if (state.idsWrapped) {
    while ([...state.towers, ...state.bloons, ...state.shots].some((item) => item.id === state.nextId)) state.nextId += 1;
  }
  const id = state.nextId;
  if (id === Number.MAX_SAFE_INTEGER) {
    state.nextId = 1;
    state.idsWrapped = true;
  } else {
    state.nextId += 1;
  }
  return id;
}

function positionCheck(towers, x, y, mapId = DEFAULT_MAP_ID, version = 3) {
  const legacy = version === 1;
  const footprint = version === 2 ? HISTORICAL_FOOTPRINT_V2 : {
    margin: legacy ? 25 : 18,
    clearance: legacy ? 50 : ROAD_WIDTH / 2 + TOWER_RADIUS,
    radius: legacy ? 22 : TOWER_RADIUS,
    spacing: legacy ? 48 : TOWER_SPACING,
  };
  const { margin, clearance, radius, spacing } = footprint;
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < margin || y < margin || x > WIDTH - margin || y > HEIGHT - margin) {
    return { ok: false, reason: 'Place the god within the battlefield.' };
  }
  const map = version === 2 ? getHistoricalMapV2(mapId) : getMap(mapId);
  if (!map) return { ok: false, reason: 'This battlefield is unavailable.' };
  const route = legacy ? legacyGeometry : (version === 2 ? historicalGeometryV2 : mapGeometry).get(map.id);
  if (route.segments.some(({ from, to }) => distanceToSegment(x, y, from, to) < clearance)) {
    return { ok: false, reason: 'Leave the invasion route clear.' };
  }
  const obstacles = legacy ? [{ type: 'pond', x: 442, y: 505, rx: 72, ry: 44 }] : map.obstacles;
  for (const obstacle of obstacles) {
    if (((x - obstacle.x) / (obstacle.rx + radius)) ** 2 + ((y - obstacle.y) / (obstacle.ry + radius)) ** 2 < 1) {
      return { ok: false, reason: obstacle.type === 'pond' ? 'Divine shrines need dry ground.' : 'Find a spot clear of the rocks.' };
    }
  }
  if (towers.some((tower) => Math.hypot(tower.x - x, tower.y - y) < spacing)) {
    return { ok: false, reason: 'Leave a little more room between the gods.' };
  }
  return { ok: true };
}

export function canPlace(state, type, x, y) {
  if (typeof type !== 'string' || !Object.hasOwn(TOWERS, type)) return { ok: false, reason: 'Choose a god first.' };
  if (state.status === 'lost' || state.status === 'won') return { ok: false, reason: 'Begin a new defense to summon again.' };
  const position = positionCheck(state.towers, x, y, state.mapId);
  if (!position.ok) return position;
  if (state.cash < TOWERS[type].cost) return { ok: false, reason: 'You need a few more coins.' };
  return { ok: true };
}

export function placeTower(state, type, x, y) {
  const result = canPlace(state, type, x, y);
  if (!result.ok) return result;
  const tower = { id: allocateId(state), type, x, y, level: 0, angle: -Math.PI / 2, cooldown: 0, pops: 0, invested: TOWERS[type].cost };
  state.cash -= tower.invested;
  state.towers.push(tower);
  return { ok: true, tower };
}

export function upgradeTower(state, id) {
  if (state.status === 'won' || state.status === 'lost') return { ok: false, reason: 'This defense has ended.' };
  const tower = state.towers.find((candidate) => candidate.id === id);
  if (!tower) return { ok: false, reason: 'Select a god to empower.' };
  const upgrade = TOWERS[tower.type].upgrades[tower.level];
  if (!upgrade) return { ok: false, reason: 'This god is fully empowered.' };
  if (state.cash < upgrade.cost) return { ok: false, reason: 'You need a few more coins.' };
  state.cash -= upgrade.cost;
  tower.invested += upgrade.cost;
  tower.level += 1;
  return { ok: true, tower };
}

export function sellTower(state, id) {
  if (state.status === 'won' || state.status === 'lost') return { ok: false, reason: 'This defense has ended.' };
  const index = state.towers.findIndex((tower) => tower.id === id);
  if (index < 0) return { ok: false, reason: 'Select a god to dismiss.' };
  const [tower] = state.towers.splice(index, 1);
  const refund = Math.floor(tower.invested * 7 / 10);
  state.cash += refund;
  return { ok: true, refund, tower };
}

/** A repeatable progression: no randomness is required to resume or test waves. */
export function waveInfo(round, mapId = DEFAULT_MAP_ID) {
  const numeric = Number(round);
  const number = Number.isFinite(numeric) ? Math.max(1, Math.min(Number.MAX_SAFE_INTEGER, Math.floor(numeric))) : 1;
  const selectedMap = getMap(mapId).id;
  const difficulty = MAP_DIFFICULTY[selectedMap];
  const maxLayer = number < 3 ? number : number < 4 ? 3 : number < 7 ? 4 : number < 11 ? 5 : number < 18 ? 6 : 7;
  const total = Math.min(420, Math.ceil((32 + (number - 1) * 5 + Math.floor(number / 5) * 8 + (number >= 25 ? 20 : 0)) * difficulty.density));
  const interval = Math.max(0.1, 0.48 - (number - 1) * 0.014) / difficulty.density;
  const bonus = Math.min(2200, 80 + number * 8);
  const healthScale = Math.min(1e9, (1 + Math.max(0, number - 9) * 0.085 + Math.max(0, number - 18) ** 1.18 * 0.06) * difficulty.health);
  const speedScale = Math.min(4.5, 1.32 * (1 + Math.min(number - 1, 50) * 0.025 + Math.sqrt(Math.max(0, number - 51)) * 0.024) * difficulty.speed);
  const layerHealth = Math.min(1e6, 1 + Math.max(0, number - 10) * 0.1 * difficulty.health);
  const threats = [];
  if (number >= 6) threats.push({ kind: 'bronze', name: 'Bronze Sentinels', hint: 'Bronze plates yield to forge bombs, sacred fire, and soul-fire.' });
  if (number >= 9) threats.push({ kind: 'frost', name: 'Northwind Wraiths', hint: "Wraiths ignore Poseidon's damage and slowing tides." });
  if (number >= 14) threats.push({ kind: 'ceramic', name: 'Amphora Knights', hint: 'Animated pottery protects several cursed layers.' });
  if (number >= 24) threats.push({ kind: 'blimp', name: 'Trojan Constructs', hint: 'Break every plate to release two Amphora Knights.' });
  if (number >= 12) threats.push({ kind: 'fortified', name: number >= 18 ? 'Mixed armor' : 'Layered armor', hint: number >= 18 ? 'Clay can hide bronze: keep fire or forge bombs ready.' : 'Sentinels now wear two armor stages.' });
  const descriptions = ['Shades approach. Apollo is a dependable first defender.', 'Blue Shades conceal a second curse beneath the first.', 'Green Shades carry three curses and move faster.', 'Swift yellow Shades test every bend of your defense.', 'Pink Shades rush the sanctuary at great speed.', 'Dark Shades carry six curses. Bring stronger powers.', 'Seven curses bind the strongest Shades.'];
  const introduction = { 6: 'Bronze Sentinels approach. Use forge bombs or divine fire.', 9: 'Northwind Wraiths ignore Poseidon. Mix your defenders.', 12: 'Fortified Sentinels carry two separate armor stages.', 14: 'Amphora Knights protect their curses with thick pottery.', 18: 'Layered pottery now conceals resistant bronze armor.', 24: 'Trojan Constructs release two Knights after every plate breaks.' }[number];
  const wave = { round: number, mapId: selectedMap, total, interval, bonus, maxLayer, threats, healthScale, speedScale, layerHealth, difficulty, description: introduction || (number > 30 ? 'The siege intensifies. Deeper curses and layered armor approach.' : descriptions[maxLayer - 1]) };
  // Preserve the complete established progression through wave sixty. Later
  // armies grow in several dimensions without increasing simultaneous actors.
  if (number > 60) {
    const late = number - 60;
    const pressure = 1 + late * 0.045 + late * late * 0.0008;
    wave.total = Math.min(2400, Math.ceil(total * (1 + late * 0.012 + late * late * 0.00009)));
    wave.interval = Math.max(0.02, interval / (1 + late * 0.012));
    wave.healthScale = Math.min(1e9, healthScale * pressure);
    wave.layerHealth = Math.min(1e6, layerHealth * pressure);
    wave.speedScale = Math.min(16, speedScale * (1 + late * 0.012 + late * late * 0.000035));
    if (number >= 65) threats.push({ kind: 'harpy', name: 'Ashwing Harpies', hint: 'Fast layered raiders resist deep slows. Cover the exit.' });
    if (number >= 75) {
      threats.push({ kind: 'titan', name: 'Obsidian Titans', hint: 'Slow-resistant giants release two Trojan Constructs.' });
      wave.titanQuota = Math.min(Math.floor(wave.total / 10), 2 + (number - 75) * 2);
    }
    wave.description = number === 65 ? 'Ashwing Harpies dive into battle. Their armor hides swift cursed wings.'
      : number === 75 ? 'Obsidian Titans approach. Giant-slaying powers must break every plate.'
        : 'The invasion accelerates: larger armies, deeper curses, and relentless armor.';
  }
  return wave;
}

export function startWave(state) {
  if (state.status !== 'ready') return { ok: false, reason: state.status === 'running' ? 'This wave is already underway.' : 'Begin a new defense to play again.' };
  if (!Number.isSafeInteger(state.round) || state.round >= Number.MAX_SAFE_INTEGER) return { ok: false, reason: 'This journey has reached the largest supported round number.' };
  state.checkpoint = checkpointData(state);
  state.round += 1;
  const info = waveInfo(state.round, state.mapId);
  state.wave = { ...info, spawned: 0, remaining: info.total, elapsed: 0, nextSpawn: 0.25, pendingChildren: [] };
  if (state.round > 60) Object.assign(state.wave, { primaryTotal: info.total, primarySpawned: 0 });
  state.status = 'running';
  return { ok: true };
}

function pointAt(distance, route) {
  let remaining = Math.max(0, distance);
  for (const segment of route.segments) {
    if (remaining <= segment.length) {
      const fraction = remaining / segment.length;
      return { x: segment.from[0] + (segment.to[0] - segment.from[0]) * fraction, y: segment.from[1] + (segment.to[1] - segment.from[1]) * fraction };
    }
    remaining -= segment.length;
  }
  return { x: route.path.at(-1)[0], y: route.path.at(-1)[1] };
}

function createEnemy(state, kind, layer, distance = 0) {
  const scale = state.wave.healthScale || 1;
  const plate = (material, health, reward = material === 'bronze' ? 3 : 6) => {
    const hp = Math.ceil(health * scale);
    return { kind: material, hp, maxHp: hp, reward };
  };
  const armor = [];
  if (kind === 'bronze') {
    if (state.round >= 18) armor.push(plate('ceramic', 5));
    armor.push(plate('bronze', 6));
    if (state.round >= 12 && state.round < 18) armor.push(plate('bronze', 4));
    if (state.round >= 30) armor.push(plate('bronze', 5));
  } else if (kind === 'ceramic') {
    armor.push(plate('ceramic', 18));
    if (state.round >= 18) armor.push(plate('bronze', 7));
    if (state.round >= 30) armor.push(plate('ceramic', 10));
  } else if (kind === 'blimp') {
    armor.push(plate('ceramic', 130, 20));
    if (state.round >= 24) armor.push(plate('bronze', 12));
    if (state.round >= 36) armor.push(plate('ceramic', 30));
  } else if (kind === 'harpy') {
    armor.push(plate('ceramic', 10), plate('bronze', 4));
    if (state.round >= 95) armor.push(plate('ceramic', 6));
  } else if (kind === 'titan') {
    armor.push(plate('ceramic', 175, 24), plate('bronze', 39, 6), plate('ceramic', 77, 12));
  }
  const outer = armor[0];
  const shellHp = outer?.hp || 0;
  const layerHp = state.wave.layerHealth || 1;
  const position = pointAt(distance, mapGeometry.get(state.mapId));
  const enemy = {
    id: allocateId(state), ...position, distance, layer, maxLayer: layer, kind,
    shellHp, maxShellHp: shellHp, armorKind: outer?.kind || null,
    armorReward: outer?.reward || 0, armorLayers: armor.slice(1),
    armorRank: armor.length, armorStage: 0, fortified: armor.length > 1,
    layerHp, maxLayerHp: layerHp, slowTime: 0, slowFactor: 1,
    burnTime: 0, burnDps: 0, burnSourceId: null,
  };
  if (kind === 'harpy') Object.assign(enemy, { baseSpeed: 170, slowFloor: 0.55 });
  if (kind === 'titan') Object.assign(enemy, { baseSpeed: 65, slowFloor: 0.8 });
  return enemy;
}

function spawnPendingChildren(state) {
  const pending = state.wave.pendingChildren ||= [];
  while (pending.length > 0 && state.bloons.length < MAX_BLOONS) {
    const child = pending.shift();
    state.bloons.push(createEnemy(state, child.kind, child.layer, child.distance));
  }
}

function spawnBloon(state) {
  const maxLayer = state.wave.maxLayer || waveInfo(state.round, state.mapId).maxLayer;
  const index = state.wave.primarySpawned ?? state.wave.spawned;
  const layer = state.round === 1 ? 1 : Math.max(1, maxLayer - (index % 5 === 0 ? 2 : index % 3 === 0 ? 1 : 0));
  let kind = 'normal';
  const titanQuota = state.wave.titanQuota || 0;
  const giantSlot = titanQuota > 0 && Math.floor((index + 1) * titanQuota / state.wave.primaryTotal) > Math.floor(index * titanQuota / state.wave.primaryTotal);
  const constructInterval = state.round > 60 ? Math.max(5, 8 - Math.floor((state.round - 60) / 15)) : Math.max(8, 28 - Math.floor((state.round - 24) / 3));
  if (giantSlot) kind = 'titan';
  else if (state.round >= 65 && index % Math.max(5, 11 - Math.floor((state.round - 65) / 6)) === 3) kind = 'harpy';
  else if (state.round >= 24 && (index + 1) % constructInterval === 0) kind = 'blimp';
  else if (state.round >= 14 && index % (state.round >= 22 ? 4 : 6) === (state.round >= 22 ? 1 : 3)) kind = 'ceramic';
  else if (state.round >= 9 && index % (state.round >= 18 ? 6 : 8) === 4) kind = 'frost';
  else if (state.round >= 6 && index % (state.round >= 12 ? 5 : 7) === 2) kind = 'bronze';
  state.bloons.push(createEnemy(state, kind, ENEMY_FAMILIES[kind] === 'giant' ? 7 : layer));
  state.wave.spawned += 1;
  if (state.wave.primarySpawned !== undefined) state.wave.primarySpawned += 1;
}

function effect(state, type, x, y, radius, color, ttl = 0.3) {
  if (state.effects.length >= MAX_EFFECTS) state.effects.shift();
  state.effects.push({ type, x, y, radius, color, ttl, maxTtl: ttl });
}

function shot(state, tower, target) {
  if (state.shots.length >= MAX_SHOTS) state.shots.shift();
  const ttl = tower.type === 'super' ? 0.1 : tower.type === 'bomb' ? 0.22 : 0.16;
  const position = getTowerPosition(tower, state.time);
  state.shots.push({ id: allocateId(state), type: tower.type, fromX: position.x, fromY: position.y, x: target.x, y: target.y, ttl, maxTtl: ttl, color: TOWERS[tower.type].color });
}

function award(state, tower, amount) {
  state.cash = Math.min(Number.MAX_SAFE_INTEGER, state.cash + amount);
  state.pops = Math.min(Number.MAX_SAFE_INTEGER, state.pops + amount);
  if (tower) tower.pops = Math.min(Number.MAX_SAFE_INTEGER, tower.pops + amount);
}

function splitGiant(state, bloon) {
  const pending = state.wave.pendingChildren ||= [];
  const kind = bloon.kind === 'titan' ? 'blimp' : 'ceramic';
  for (let index = 0; index < 2; index += 1) {
    pending.push({ kind, layer: 7, distance: Math.max(0, bloon.distance - (index + 1) * 10) });
  }
  // Include children in both totals so the wave cannot finish with offspring queued.
  state.wave.total += 2;
  state.wave.spawned += 2;
  bloon.layer = 0;
}

function hit(state, tower, bloon, damage, damageType = tower?.type) {
  if (bloon.layer <= 0 || damage <= 0) return;
  if (bloon.kind === 'frost' && damageType === 'ice') return;
  while (bloon.shellHp > 0 && damage > 1e-8) {
    const material = bloon.armorKind || (bloon.kind === 'bronze' ? 'bronze' : 'ceramic');
    if (material === 'bronze' && damageType !== 'bomb' && damageType !== 'fire') return;
    const absorbed = Math.min(bloon.shellHp, damage);
    bloon.shellHp = Math.max(0, bloon.shellHp - absorbed);
    damage -= absorbed;
    if (bloon.shellHp > 1e-8) return;
    bloon.shellHp = 0;
    award(state, tower, bloon.armorReward ?? (bloon.kind === 'blimp' ? 20 : material === 'bronze' ? 3 : 6));
    effect(state, 'pop', bloon.x, bloon.y, 18, material === 'bronze' ? '#d8a25c' : '#d6b698', 0.32);
    bloon.armorStage = (bloon.armorStage || 0) + 1;
    const next = bloon.armorLayers?.shift();
    if (next) {
      bloon.armorKind = next.kind;
      bloon.shellHp = next.hp;
      bloon.maxShellHp = next.maxHp ?? next.hp;
      bloon.armorReward = next.reward ?? (next.kind === 'bronze' ? 3 : 6);
    } else {
      bloon.armorKind = null;
      bloon.maxShellHp = 0;
      bloon.armorReward = 0;
      if (ENEMY_FAMILIES[bloon.kind] === 'giant') {
        splitGiant(state, bloon);
        return;
      }
    }
  }
  const previousLayer = bloon.layer;
  while (damage > 1e-8 && bloon.layer > 0) {
    const hp = bloon.layerHp ?? bloon.maxLayerHp ?? 1;
    const absorbed = Math.min(hp, damage);
    bloon.layerHp = hp - absorbed;
    damage -= absorbed;
    if (bloon.layerHp <= 1e-8) {
      bloon.layer -= 1;
      bloon.layerHp = bloon.maxLayerHp ?? 1;
      award(state, tower, 1);
    }
  }
  if (bloon.layer !== previousLayer) effect(state, 'pop', bloon.x, bloon.y, bloon.layer === 0 ? 12 : 7, BLOON_COLORS[previousLayer], bloon.layer === 0 ? 0.32 : 0.18);
}

function strike(state, tower, stats, enemy) {
  const multiplier = ENEMY_FAMILIES[enemy.kind] === 'giant' ? stats.bossDamage : 1;
  hit(state, tower, enemy, stats.damage * multiplier, stats.damageType);
}

function fire(state, tower, stats, target, targets = [target]) {
  const position = getTowerPosition(tower, state.time);
  tower.angle = Math.atan2(target.y - position.y, target.x - position.x);
  if (tower.type === 'ice' || tower.type === 'tack' || tower.type === 'fire') {
    const nearby = state.bloons.filter((bloon) => bloon.layer > 0 && Math.hypot(bloon.x - tower.x, bloon.y - tower.y) <= stats.range);
    if (tower.type === 'ice') {
      effect(state, 'frost', tower.x, tower.y, stats.range, '#b9edff', 0.45);
      for (const bloon of nearby) {
        if (bloon.kind === 'frost') continue;
        bloon.slowTime = Math.max(bloon.slowTime, stats.slowDuration);
        bloon.slowFactor = Math.max(bloon.slowFloor || 0, Math.min(bloon.slowFactor || 1, stats.slowFactor));
        strike(state, tower, stats, bloon);
      }
    } else if (tower.type === 'fire') {
      effect(state, 'fire', tower.x, tower.y, stats.range, '#f6a34f', 0.45);
      shot(state, tower, target);
      for (const bloon of nearby) {
        strike(state, tower, stats, bloon);
        if (bloon.layer <= 0) continue;
        if (!bloon.burnTime || stats.burnDps >= (bloon.burnDps || 0)) {
          bloon.burnDps = stats.burnDps;
          bloon.burnSourceId = tower.id;
        }
        bloon.burnTime = Math.max(bloon.burnTime || 0, stats.burnDuration);
      }
    } else {
      for (let index = 0; index < 8; index += 1) {
        const angle = index * Math.PI / 4;
        shot(state, tower, { x: tower.x + Math.cos(angle) * stats.range, y: tower.y + Math.sin(angle) * stats.range });
      }
      nearby.forEach((bloon) => strike(state, tower, stats, bloon));
    }
  } else if (tower.type === 'bomb' || tower.type === 'hades') {
    shot(state, tower, target);
    effect(state, tower.type === 'hades' ? 'soul' : 'blast', target.x, target.y, stats.splash, tower.type === 'hades' ? '#a58ae8' : '#ffd18c', tower.type === 'hades' ? 0.55 : 0.4);
    for (const bloon of state.bloons) {
      if (bloon.layer > 0 && Math.hypot(bloon.x - target.x, bloon.y - target.y) <= stats.splash) strike(state, tower, stats, bloon);
    }
  } else {
    for (const enemy of targets) {
      if (enemy.layer <= 0) continue;
      shot(state, tower, enemy);
      strike(state, tower, stats, enemy);
    }
  }
}

function tick(state, dt) {
  state.time += dt;
  for (const item of state.shots) item.ttl -= dt;
  for (const item of state.effects) item.ttl -= dt;
  state.shots = state.shots.filter((item) => item.ttl > 0);
  state.effects = state.effects.filter((item) => item.ttl > 0);
  if (state.status !== 'running') return;

  const info = state.wave;
  const route = mapGeometry.get(state.mapId);
  state.wave.elapsed += dt;
  const pending = state.wave.pendingChildren ||= [];
  spawnPendingChildren(state);
  while (pending.length === 0 && state.bloons.length < MAX_BLOONS && state.wave.spawned < state.wave.total && state.wave.elapsed >= state.wave.nextSpawn) {
    spawnBloon(state);
    state.wave.nextSpawn += info.interval;
  }

  for (const bloon of state.bloons) {
    if (bloon.burnTime > 0) {
      const duration = Math.min(dt, bloon.burnTime);
      bloon.burnTime = Math.max(0, bloon.burnTime - dt);
      hit(state, state.towers.find((tower) => tower.id === bloon.burnSourceId), bloon, duration * (bloon.burnDps || 0), 'fire');
    }
    if (bloon.layer <= 0) continue;
    const slowing = bloon.slowTime > 0 ? Math.max(bloon.slowFloor || 0, bloon.slowFactor || 0.55) : 1;
    bloon.slowTime = Math.max(0, bloon.slowTime - dt);
    if (!bloon.slowTime) bloon.slowFactor = 1;
    const speed = bloon.baseSpeed ?? (bloon.kind === 'blimp' ? 44 : bloon.kind === 'ceramic' && bloon.shellHp > 0 ? 88 : SPEEDS[bloon.layer]);
    bloon.distance += speed * info.speedScale * slowing * dt;
    Object.assign(bloon, pointAt(bloon.distance, route));
    if (bloon.distance >= route.length) {
      const shellPenalty = bloon.shellHp > 0 ? ({ bronze: 2, ceramic: 3, blimp: 25, harpy: 2, titan: 65 }[bloon.kind] || 0) : 0;
      state.lives = Math.max(0, state.lives - bloon.layer - shellPenalty);
      bloon.layer = 0;
      const exit = route.path.at(-1);
      effect(state, 'leak', Math.max(14, Math.min(WIDTH - 14, exit[0])), Math.max(14, Math.min(HEIGHT - 14, exit[1])), 22, '#f37978', 0.5);
    }
  }

  if (state.lives <= 0) {
    state.status = 'lost';
    state.bloons = [];
    state.wave.remaining = 0;
    state.checkpoint = null;
    return;
  }

  for (const tower of state.towers) {
    tower.cooldown = Math.max(0, tower.cooldown - dt);
    if (tower.cooldown > 0) continue;
    const stats = getTowerStats(tower);
    const position = getTowerPosition(tower, state.time);
    let target = null;
    const targets = [];
    for (const bloon of state.bloons) {
      if (stats.targets === 1 && target && bloon.distance <= target.distance) continue;
      if (bloon.layer <= 0 || Math.hypot(bloon.x - position.x, bloon.y - position.y) > stats.range) continue;
      if (!target || bloon.distance > target.distance) target = bloon;
      if (stats.targets > 1) targets.push(bloon);
    }
    if (target) {
      if (stats.targets > 1) {
        targets.sort((first, second) => second.distance - first.distance || first.id - second.id);
        targets.length = Math.min(targets.length, stats.targets);
        target = targets[0];
      }
      fire(state, tower, stats, target, stats.targets > 1 ? targets : [target]);
      tower.cooldown = stats.interval;
    }
  }

  state.bloons = state.bloons.filter((bloon) => bloon.layer > 0);
  spawnPendingChildren(state);
  state.wave.remaining = Math.max(0, state.wave.total - state.wave.spawned) + state.bloons.length + pending.length;
  if (state.wave.remaining === 0) {
    state.cash = Math.min(Number.MAX_SAFE_INTEGER, state.cash + info.bonus);
    state.status = 'ready';
    state.checkpoint = null;
    for (const tower of state.towers) tower.cooldown = 0;
  }
}

/** Invalid deltas are no-ops; bounded substeps prevent tunneling after a slow frame. */
export function step(state, dt) {
  if (!Number.isFinite(dt) || dt <= 0) return;
  let remaining = Math.min(dt, 5);
  while (remaining > 0) {
    const slice = Math.min(remaining, 1 / 60);
    tick(state, slice);
    remaining -= slice;
  }
}

function checkpointData(state) {
  return {
    version: 3, mapId: state.mapId, cash: state.cash, lives: state.lives, round: state.round,
    status: state.status, pops: state.pops, time: state.time,
    towers: state.towers.map(({ id, type, x, y, level, angle, pops, invested }) => ({ id, type, x, y, level, angle, pops, invested })),
  };
}

/** Save only wave boundaries; a reload during a wave retries that wave. */
export function serializeGame(state) {
  const data = state.status === 'running' ? state.checkpoint : checkpointData(state);
  return data ? JSON.parse(JSON.stringify(data)) : null;
}

const integer = (value, min, max) => Number.isSafeInteger(value) && value >= min && value <= max;
const LEGACY_COSTS = {
  dart: [180, 200, 360, 650], tack: [300, 240, 420, 780],
  ice: [380, 240, 440, 860], bomb: [520, 340, 560, 1050],
  super: [1500, 900, 1500, 2700],
};

/** Reject corrupted or incompatible storage without partially restoring it. */
export function restoreGame(input) {
  try {
    const data = typeof input === 'string' ? JSON.parse(input) : input;
    if (!data || typeof data !== 'object' || ![1, 2, 3].includes(data.version) || !['ready', 'won', 'lost'].includes(data.status)) return null;
    const legacy = data.version === 1;
    if (!legacy && (typeof data.mapId !== 'string' || !Object.hasOwn(MAPS, data.mapId))) return null;
    if (data.version === 2 && !getHistoricalMapV2(data.mapId)) return null;
    const cashLimit = legacy ? 1e9 : data.version === 2 ? 1e12 : Number.MAX_SAFE_INTEGER;
    const roundLimit = data.version < 3 ? 30 : Number.MAX_SAFE_INTEGER;
    const countLimit = data.version < 3 ? 1e9 : Number.MAX_SAFE_INTEGER;
    if (!integer(data.cash, 0, cashLimit) || !integer(data.lives, 0, 100) || !integer(data.round, 0, roundLimit) || !integer(data.pops, 0, countLimit)) return null;
    if (!Number.isFinite(data.time) || data.time < 0 || data.time > (data.version < 3 ? 1e9 : Number.MAX_SAFE_INTEGER)) return null;
    if (!Array.isArray(data.towers) || data.towers.length > (data.version < 3 ? 200 : 512)) return null;
    if ((data.status === 'lost') !== (data.lives === 0)) return null;
    if (data.status === 'won' && data.round !== 30) return null;
    if (data.version < 3 && data.status === 'ready' && data.round >= 30) return null;
    const state = createGame(legacy ? DEFAULT_MAP_ID : data.mapId);
    const ids = new Set();
    for (const saved of data.towers) {
      if (!saved || typeof saved !== 'object' || Array.isArray(saved) || typeof saved.type !== 'string' || !Object.hasOwn(TOWERS, saved.type) || !integer(saved.level, 0, data.version < 3 ? 3 : MAX_LEVEL)) return null;
      if (legacy && !Object.hasOwn(LEGACY_COSTS, saved.type)) return null;
      if (data.version === 2 && !Object.hasOwn(HISTORICAL_COSTS_V2, saved.type)) return null;
      if (!integer(saved.id, 1, countLimit) || ids.has(saved.id) || !integer(saved.pops, 0, data.pops) || !Number.isFinite(saved.angle)) return null;
      if (!positionCheck(state.towers, saved.x, saved.y, state.mapId, data.version).ok) return null;
      const costs = legacy ? LEGACY_COSTS[saved.type] : data.version === 2 ? HISTORICAL_COSTS_V2[saved.type] : [TOWERS[saved.type].cost, ...TOWERS[saved.type].upgrades.map((upgrade) => upgrade.cost)];
      const expectedCost = costs.slice(0, saved.level + 1).reduce((sum, cost) => sum + cost, 0);
      if (saved.invested !== expectedCost) return null;
      state.towers.push({ id: saved.id, type: saved.type, x: saved.x, y: saved.y, level: saved.level, angle: saved.angle, pops: saved.pops, invested: expectedCost, cooldown: 0 });
      ids.add(saved.id);
    }
    if (state.towers.reduce((sum, tower) => sum + tower.pops, 0) > data.pops) return null;
    const highestId = Math.max(0, ...ids);
    Object.assign(state, { cash: data.cash, lives: data.lives, round: data.round, status: data.status === 'won' ? 'ready' : data.status, pops: data.pops, time: data.time, nextId: highestId < Number.MAX_SAFE_INTEGER ? highestId + 1 : 1 });
    if (highestId === Number.MAX_SAFE_INTEGER) state.idsWrapped = true;
    if (data.version < 3) {
      // Validate the entire historical save before deciding which placements are
      // affected by new routes. Corrupt saves must never turn into refund credit.
      const retained = [];
      state.refundedTowers = 0;
      state.refundedCoins = 0;
      for (const tower of state.towers) {
        if (!legacy && positionCheck(retained, tower.x, tower.y, state.mapId).ok) {
          retained.push(tower);
        } else {
          state.refundedTowers += 1;
          state.refundedCoins += tower.invested;
        }
      }
      state.cash += state.refundedCoins;
      state.towers = retained;
      state.migrated = true;
    }
    return state;
  } catch {
    return null;
  }
}
