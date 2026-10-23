import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WIDTH, HEIGHT, MAPS, ROAD_WIDTH, TOWER_RADIUS, TOWER_SPACING, TOWERS,
  createGame, canPlace, placeTower, startWave, step,
  getMap, getPathLength, getTowerPosition, getTowerStats, serializeGame, restoreGame, waveInfo,
} from '../src/engine.js';
import { HISTORICAL_MAPS_V2 } from '../src/map-history.js';
import { fixtureBloon } from './helpers.js';

const maps = Object.values(MAPS);

function pointAt(map, distance) {
  let remaining = distance;
  for (let index = 1; index < map.path.length; index++) {
    const [x1, y1] = map.path[index - 1];
    const [x2, y2] = map.path[index];
    const length = Math.hypot(x2 - x1, y2 - y1);
    if (remaining <= length) return { x: x1 + (x2 - x1) * remaining / length, y: y1 + (y2 - y1) * remaining / length };
    remaining -= length;
  }
  throw new Error('Path sample is beyond the exit');
}

function legalSpots(state, spacing = 20) {
  const points = [];
  for (let y = 30; y <= HEIGHT - 30; y += spacing) {
    for (let x = 30; x <= WIDTH - 30; x += spacing) {
      if (canPlace(state, 'dart', x, y).ok) points.push({ x, y });
    }
  }
  return points;
}

test('five distinct loop maps are at least 35% longer and keep obstacles off their roads', () => {
  assert.deepEqual(new Set(maps.map((map) => map.id)), new Set(['meadow', 'creek', 'dunes', 'frost', 'dusk']));
  assert.equal(new Set(maps.map((map) => JSON.stringify(map.path))).size, maps.length);
  assert.equal(ROAD_WIDTH, 34);
  assert.equal(TOWER_RADIUS, 16);
  assert.equal(TOWER_SPACING, 34);
  for (const map of maps) {
    const oldPath = HISTORICAL_MAPS_V2[map.id].path;
    const oldLength = oldPath.slice(1).reduce((sum, point, index) => sum + Math.hypot(point[0] - oldPath[index][0], point[1] - oldPath[index][1]), 0);
    assert.ok(getPathLength(map.id) >= oldLength * 1.35, `${map.id} should be at least 35% longer`);
    assert.ok(new Set(map.path.map((point) => JSON.stringify(point))).size < map.path.length, `${map.id} should return through a real loop`);
    const state = createGame(map.id);
    assert.equal(canPlace(state, 'dart', map.start.x, map.start.y).ok, true);
    assert.ok(legalSpots(state, 40).length >= 25, `${map.id} must retain substantial buildable land`);
    for (let index = 1; index < map.path.length; index++) {
      const from = map.path[index - 1];
      const to = map.path[index];
      const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
      assert.ok(length > 0, `${map.id} has a zero-length segment`);
      for (let distance = 0; distance <= length; distance += 3) {
        const x = from[0] + (to[0] - from[0]) * distance / length;
        const y = from[1] + (to[1] - from[1]) * distance / length;
        for (const obstacle of map.obstacles) {
          const outside = ((x - obstacle.x) / (obstacle.rx + ROAD_WIDTH / 2)) ** 2
            + ((y - obstacle.y) / (obstacle.ry + ROAD_WIDTH / 2)) ** 2;
          assert.ok(outside >= 1, `${map.id} road intersects ${obstacle.type} at ${obstacle.x},${obstacle.y}`);
        }
      }
    }
  }
});

test('each map enforces terrain, edges, and overlap while allowing closer tower spacing', () => {
  for (const map of maps) {
    const state = createGame(map.id);
    for (const [x, y] of [[0, 100], [WIDTH, 100], [100, 0], [100, HEIGHT], map.path[1], ...map.obstacles.map((item) => [item.x, item.y])]) {
      assert.equal(canPlace(state, 'dart', x, y).ok, false, `${map.id}: reject ${x},${y}`);
    }
    const spot = legalSpots(state, 10).find(({ x, y }) => (
      canPlace(state, 'dart', x + 20, y).ok && canPlace(state, 'dart', x + 40, y).ok
    ));
    assert.ok(spot, `${map.id} must have useful buildable ground`);
    assert.equal(placeTower(state, 'dart', spot.x, spot.y).ok, true);
    assert.equal(canPlace(state, 'dart', spot.x + 20, spot.y).ok, false);
    assert.equal(placeTower(state, 'dart', spot.x + 40, spot.y).ok, true, '40px separation is usable with smaller towers');
  }
});

test('version 3 checkpoints preserve the selected map and reject unknown maps', () => {
  for (const map of maps) {
    const state = createGame(map.id);
    const spot = legalSpots(state)[0];
    assert.equal(placeTower(state, 'dart', spot.x, spot.y).ok, true);
    const saved = serializeGame(state);
    assert.equal(saved.version, 3);
    assert.equal(saved.mapId, map.id);
    const restored = restoreGame(JSON.stringify(saved));
    assert.ok(restored);
    assert.deepEqual(serializeGame(restored), saved);
    assert.equal(restoreGame({ ...saved, mapId: 'missing-map' }), null);
    assert.equal(restoreGame({ ...saved, mapId: undefined }), null);
  }
});

function legacySave() {
  return {
    version: 1, cash: 123, lives: 67, round: 8, status: 'ready', pops: 30, time: 100,
    towers: [
      { id: 1, type: 'dart', x: 80, y: 70, level: 0, angle: 0, pops: 13, invested: 180 },
      { id: 2, type: 'bomb', x: 650, y: 350, level: 0, angle: 0, pops: 7, invested: 520 },
    ],
  };
}

test('legacy saves refund the entire old defense and preserve progress on the new meadow', () => {
  for (const status of ['ready', 'won', 'lost']) {
    const data = legacySave();
    data.status = status;
    if (status === 'won') data.round = 30;
    if (status === 'lost') data.lives = 0;
    const restored = restoreGame(data);
    assert.ok(restored);
    assert.equal(restored.migrated, true);
    assert.equal(restored.mapId, 'meadow');
    assert.equal(restored.cash, 823);
    assert.equal(restored.round, data.round);
    assert.equal(restored.lives, data.lives);
    assert.equal(restored.pops, 30);
    assert.equal(restored.status, status === 'won' ? 'ready' : status);
    assert.deepEqual(restored.towers, []);
    const upgradedSave = serializeGame(restored);
    assert.equal(upgradedSave.version, 3);
    assert.equal(Object.hasOwn(upgradedSave, 'migrated'), false);
    assert.equal(Object.hasOwn(upgradedSave, 'refundedTowers'), false);
    assert.equal(restoreGame(upgradedSave).cash, 823, 'migration must never refund twice');
  }
});

test('legacy migration validates the old geometry and prices before issuing refunds', () => {
  for (const change of [
    { invested: 181 }, { invested: -1 }, { invested: 1e12 }, { level: 3 },
    { type: 'plane' }, { type: 'missing' }, { x: 160, y: 160 }, { x: 442, y: 505 },
    { x: 20 }, { x: NaN }, { pops: 31 },
  ]) {
    const data = legacySave();
    data.towers[0] = { ...data.towers[0], ...change };
    assert.equal(restoreGame(data), null, `reject legacy change ${JSON.stringify(change)}`);
  }
  const overlapping = legacySave();
  overlapping.towers[1] = { ...overlapping.towers[0], id: 2, x: 120 };
  assert.equal(restoreGame(overlapping), null, 'old 48px spacing still applies during migration validation');
});

test('aircraft patrol a complete bounded orbit without moving their build pad', () => {
  for (const level of [0, 2, 3]) {
    for (const [x, y] of [[18, 18], [WIDTH - 18, HEIGHT - 18], [450, 300]]) {
      const tower = { id: 7, type: 'plane', level, x, y, angle: 0 };
      const before = structuredClone(tower);
      const period = 2 * Math.PI / getTowerStats(tower).orbitSpeed;
      const positions = [];
      for (let tick = 0; tick <= 128; tick++) {
        const position = getTowerPosition(tower, period * tick / 128);
        assert.ok(position.x >= 18 - 1e-9 && position.x <= WIDTH - 18 + 1e-9);
        assert.ok(position.y >= 18 - 1e-9 && position.y <= HEIGHT - 18 + 1e-9);
        assert.ok(Number.isFinite(position.angle));
        positions.push(position);
      }
      assert.ok(Math.hypot(positions[0].x - positions[64].x, positions[0].y - positions[64].y) > 50);
      assert.ok(Math.hypot(positions[0].x - positions[128].x, positions[0].y - positions[128].y) < 1e-8);
      assert.deepEqual(tower, before);
    }
  }
  const ground = { id: 1, type: 'dart', level: 0, x: 240, y: 280, angle: 1 };
  assert.deepEqual(getTowerPosition(ground, 100), { x: 240, y: 280, angle: 1 });
});

test('aircraft fire from their flying position when their build pad is out of range', () => {
  const state = createGame();
  state.cash = TOWERS.plane.cost;
  const map = getMap(state.mapId);
  const stats = getTowerStats({ type: 'plane', level: 0 });
  let scenario;
  for (const spot of legalSpots(state, 40)) {
    const candidate = { id: 1, type: 'plane', level: 0, ...spot };
    for (let time = 0; time < 7 && !scenario; time += 0.5) {
      const position = getTowerPosition(candidate, time + 0.01);
      for (let distance = 100; distance < getPathLength(map.id) - 100; distance += 20) {
        const point = pointAt(map, distance);
        if (Math.hypot(point.x - spot.x, point.y - spot.y) > stats.range + 20
          && Math.hypot(point.x - position.x, point.y - position.y) < stats.range - 20) {
          scenario = { spot, time, distance, point };
          break;
        }
      }
    }
    if (scenario) break;
  }
  assert.ok(scenario, 'a real map must expose the aircraft patrol advantage');
  assert.equal(placeTower(state, 'plane', scenario.spot.x, scenario.spot.y).ok, true);
  assert.equal(startWave(state).ok, true);
  state.wave.spawned = state.wave.total;
  state.time = scenario.time;
  const target = { id: 999, ...scenario.point, distance: scenario.distance, layer: 7, maxLayer: 7, slowTime: 0, slowFactor: 1 };
  state.bloons = [target];
  step(state, 0.01);
  assert.equal(target.layer, 6);
  assert.equal(state.shots.length, 1);
  const position = getTowerPosition(state.towers[0], state.time);
  assert.ok(Math.hypot(state.shots[0].fromX - position.x, state.shots[0].fromY - position.y) < 1e-8);
  assert.equal(state.towers[0].x, scenario.spot.x);
  assert.equal(state.towers[0].y, scenario.spot.y);
  const upgraded = getTowerStats({ type: 'plane', level: 3 });
  assert.ok(upgraded.range > stats.range && upgraded.damage > stats.damage && upgraded.interval < stats.interval);
});

test('every wave brings more balloons at a higher density than the original game', () => {
  for (let round = 1; round <= 30; round++) {
    const oldTotal = 20 + (round - 1) * 3 + Math.floor(round / 5) * 5 + (round === 30 ? 25 : 0);
    const oldInterval = Math.max(0.22, 0.68 - (round - 1) * 0.015);
    const info = waveInfo(round);
    assert.ok(info.total > oldTotal, `round ${round} count`);
    assert.ok(info.interval < oldInterval, `round ${round} density`);
  }
});

test('one unupgraded starter is not enough to defend any of the five maps', (t) => {
  for (const map of maps) {
    const state = createGame(map.id);
    assert.equal(placeTower(state, 'dart', map.start.x, map.start.y).ok, true);
    for (let round = 1; round <= 30 && state.status !== 'lost'; round++) {
      assert.equal(startWave(state).ok, true);
      for (let elapsed = 0; state.status === 'running' && elapsed < 300; elapsed += 0.25) step(state, 0.25);
      assert.notEqual(state.status, 'running', `${map.id}: wave must finish within 300 simulated seconds`);
    }
    assert.equal(state.status, 'lost', `${map.id}: upgrades and additional towers should matter`);
    assert.equal(state.lives, 0);
    assert.ok(state.round <= 5, `${map.id}: an unupgraded starter must face pressure in the opening waves`);
    t.diagnostic(`${map.id}: single starter lost on wave ${state.round}`);
  }
});

function historicalPlacementValid(map, x, y) {
  if (x < 18 || x > WIDTH - 18 || y < 18 || y > HEIGHT - 18) return false;
  for (let index = 1; index < map.path.length; index++) {
    const [ax, ay] = map.path[index - 1];
    const [bx, by] = map.path[index];
    const dx = bx - ax; const dy = by - ay;
    const fraction = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    if (Math.hypot(x - ax - dx * fraction, y - ay - dy * fraction) < 33) return false;
  }
  return map.obstacles.every((item) => ((x - item.x) / (item.rx + 16)) ** 2 + ((y - item.y) / (item.ry + 16)) ** 2 >= 1);
}

test('version 2 migration keeps valid towers and refunds only new road conflicts', () => {
  for (const map of maps) {
    const historical = HISTORICAL_MAPS_V2[map.id];
    const state = createGame(map.id);
    const retained = []; const displaced = []; const previouslyInvalid = [];
    for (let y = 30; y <= HEIGHT - 30; y += 10) {
      for (let x = 30; x <= WIDTH - 30; x += 10) {
        const oldValid = historicalPlacementValid(historical, x, y);
        const newValid = canPlace(state, 'dart', x, y).ok;
        if (oldValid && newValid) retained.push({ x, y });
        if (oldValid && !newValid) displaced.push({ x, y });
        if (!oldValid && newValid) previouslyInvalid.push({ x, y });
      }
    }
    assert.ok(retained.length && displaced.length && previouslyInvalid.length, `${map.id} should exercise old and new geometry`);
    const keep = retained[0];
    const refund = displaced.find((point) => Math.hypot(point.x - keep.x, point.y - keep.y) >= 34);
    assert.ok(refund);
    const saved = {
      version: 2, mapId: map.id, cash: 123, lives: 67, round: 12, status: 'ready', pops: 50, time: 100,
      towers: [
        { id: 1, type: 'dart', ...keep, level: 2, angle: 0.3, pops: 30, invested: 740 },
        { id: 9, type: 'bomb', ...refund, level: 0, angle: 0, pops: 20, invested: 520 },
      ],
    };
    const restored = restoreGame(saved);
    assert.ok(restored);
    assert.equal(restored.cash, 643);
    assert.equal(restored.refundedCoins, 520);
    assert.equal(restored.refundedTowers, 1);
    assert.equal(restored.towers.length, 1);
    assert.equal(restored.towers[0].id, 1);
    assert.equal(restored.towers[0].level, 2);
    assert.equal(restored.towers[0].pops, 30);
    assert.equal(restored.round, 12);
    assert.equal(restored.lives, 67);
    assert.equal(restored.pops, 50);
    assert.ok(restored.nextId > 9);
    const current = serializeGame(restored);
    for (const property of ['migrated', 'refundedCoins', 'refundedTowers']) assert.equal(Object.hasOwn(current, property), false);
    assert.equal(restoreGame(current).cash, 643, 'reload must never issue the migration refund again');
    for (const change of [{ type: ['dart'] }, { type: 'fire' }, { invested: 741 }, previouslyInvalid[0]]) {
      const invalid = structuredClone(saved);
      invalid.towers[0] = { ...invalid.towers[0], ...change };
      assert.equal(restoreGame(invalid), null, 'validate the entire historical save before refunding anything');
    }
  }
});

test('loop revisits follow cumulative distance and leak only at the final exit', () => {
  for (const map of maps) {
    const visited = new Map();
    let distance = 0; let loop;
    for (let index = 0; index < map.path.length; index++) {
      if (index) distance += Math.hypot(map.path[index][0] - map.path[index - 1][0], map.path[index][1] - map.path[index - 1][1]);
      const key = JSON.stringify(map.path[index]);
      if (visited.has(key) && distance < getPathLength(map.id) - 10) {
        loop = { first: visited.get(key), second: distance };
        break;
      }
      visited.set(key, distance);
    }
    assert.ok(loop && loop.second - loop.first > 100, `${map.id} needs a nontrivial loop`);
    const first = fixtureBloon(map.id, 1, loop.first, 1);
    const second = fixtureBloon(map.id, 2, loop.second, 1);
    assert.ok(Math.hypot(first.x - second.x, first.y - second.y) < 1e-8);
    for (const target of [first, second]) {
      const state = createGame(map.id);
      startWave(state); state.wave.spawned = state.wave.total; state.bloons = [target];
      const previousDistance = target.distance;
      step(state, 0.01);
      assert.equal(state.status, 'running');
      assert.equal(state.lives, 100);
      assert.ok(target.distance > previousDistance);
    }
    const state = createGame(map.id);
    startWave(state); state.wave.spawned = state.wave.total;
    state.bloons = [fixtureBloon(map.id, 3, getPathLength(map.id) - 0.1, 1)];
    step(state, 0.01);
    assert.equal(state.lives, 99);
    assert.equal(state.status, 'ready');
  }
});

test('a legally packed patrol with over two hundred towers survives a checkpoint roundtrip', () => {
  const state = createGame('creek');
  state.cash = 100000;
  for (let y = 18; y <= HEIGHT - 18; y += 34) {
    for (let x = 18; x <= WIDTH - 18; x += 34) {
      if (canPlace(state, 'dart', x, y).ok) assert.equal(placeTower(state, 'dart', x, y).ok, true);
    }
  }
  assert.ok(state.towers.length > 200, 'the fixture must exercise actual board capacity');
  const saved = serializeGame(state);
  const restored = restoreGame(saved);
  assert.ok(restored);
  assert.equal(restored.towers.length, state.towers.length);
  assert.deepEqual(serializeGame(restored), saved);
});
