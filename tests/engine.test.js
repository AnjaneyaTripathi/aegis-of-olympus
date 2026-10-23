import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WIDTH, HEIGHT, PATH, TOWERS, MAPS, getMap,
  createGame, placeTower, canPlace, startWave, upgradeTower, sellTower,
  step, getTowerStats, serializeGame, restoreGame,
} from '../src/engine.js';
import { fixtureBloon, finishWave, attackFixture, distantBloon, playCampaign, traceCampaign } from './helpers.js';

const pathLength = PATH.slice(1).reduce((total, point, index) => (
  total + Math.hypot(point[0] - PATH[index][0], point[1] - PATH[index][1])
), 0);
const starter = getMap().start;

test('placement respects the map, occupied space, tower type, and available cash', () => {
  const state = createGame();
  assert.equal(state.status, 'ready');
  assert.equal(state.round, 0);
  assert.equal(canPlace(state, 'dart', starter.x, starter.y).ok, true);
  const invalidLocations = [
    [10, 70], [WIDTH - 10, 70], [80, 10], [80, HEIGHT - 10],
    PATH[1], [getMap().obstacles[0].x, getMap().obstacles[0].y], [NaN, 70], [80, Infinity],
  ];
  for (const [x, y] of invalidLocations) {
    const before = structuredClone(state);
    assert.equal(placeTower(state, 'dart', x, y).ok, false, `placement at ${x}, ${y}`);
    assert.deepEqual(state, before, 'rejected placement must not mutate the game');
  }
  assert.equal(placeTower(state, 'missing', starter.x, starter.y).ok, false);
  assert.equal(placeTower(state, 'dart', starter.x, starter.y).ok, true);
  const afterPurchase = structuredClone(state);
  assert.equal(placeTower(state, 'dart', starter.x + 20, starter.y).ok, false);
  assert.deepEqual(state, afterPurchase);

  state.cash = TOWERS.dart.cost - 1;
  const beforeUnaffordable = structuredClone(state);
  assert.equal(placeTower(state, 'dart', 260, 70).ok, false);
  assert.deepEqual(state, beforeUnaffordable);
});

test('purchases, five upgrades, and selling account for the full investment', () => {
  for (const [type, definition] of Object.entries(TOWERS)) {
    const state = createGame();
    const totalCost = definition.cost + definition.upgrades.reduce((sum, upgrade) => sum + upgrade.cost, 0);
    state.cash = totalCost;
    const result = placeTower(state, type, starter.x, starter.y);
    assert.equal(result.ok, true, type);
    const tower = state.towers[0];
    assert.equal(tower.level, 0);
    assert.equal(state.cash, totalCost - definition.cost);
    const originalRange = getTowerStats(tower).range;
    for (const [index, upgrade] of definition.upgrades.entries()) {
      const beforeCash = state.cash;
      state.cash = upgrade.cost - 1;
      const unaffordable = structuredClone(state);
      assert.equal(upgradeTower(state, tower.id).ok, false);
      assert.deepEqual(state, unaffordable);
      state.cash = beforeCash;
      assert.equal(upgradeTower(state, tower.id).ok, true);
      assert.equal(tower.level, index + 1);
      assert.equal(state.cash, beforeCash - upgrade.cost);
    }
    assert.equal(tower.level, 5);
    assert.equal(state.cash, 0);
    assert.equal(tower.invested, totalCost);
    assert.ok(getTowerStats(tower).range >= originalRange);
    const beforeMaxUpgrade = structuredClone(state);
    assert.equal(upgradeTower(state, tower.id).ok, false);
    assert.deepEqual(state, beforeMaxUpgrade);
    assert.equal(sellTower(state, tower.id).ok, true);
    assert.equal(state.cash, Math.floor(totalCost * 7 / 10));
    assert.equal(state.towers.length, 0);
    const afterSale = structuredClone(state);
    assert.equal(sellTower(state, tower.id).ok, false);
    assert.equal(upgradeTower(state, tower.id).ok, false);
    assert.deepEqual(state, afterSale);
  }
});

test('selling a 180-coin starter tower refunds exactly 126 coins', () => {
  const state = createGame();
  const purchase = placeTower(state, 'dart', starter.x, starter.y);
  assert.equal(purchase.ok, true);
  assert.equal(state.cash, 470);
  const sale = sellTower(state, purchase.tower.id);
  assert.equal(sale.ok, true);
  assert.equal(sale.refund, 126);
  assert.equal(state.cash, 596);
  assert.equal(state.towers.length, 0);
});

test('an unaffordable upgrade leaves both tower and money unchanged', () => {
  const state = createGame();
  assert.equal(placeTower(state, 'dart', starter.x, starter.y).ok, true);
  state.cash = TOWERS.dart.upgrades[0].cost - 1;
  const before = structuredClone(state);
  assert.equal(upgradeTower(state, state.towers[0].id).ok, false);
  assert.deepEqual(state, before);
});

test('a running wave cannot be started twice and invalid time steps are inert', () => {
  const state = createGame();
  assert.equal(startWave(state).ok, true);
  assert.equal(state.round, 1);
  assert.equal(state.status, 'running');
  const before = structuredClone(state);
  assert.equal(startWave(state).ok, false);
  assert.deepEqual(state, before);
  for (const dt of [0, -1, NaN, Infinity, -Infinity]) {
    step(state, dt);
    assert.deepEqual(state, before, `step(${dt}) must be inert`);
  }
});

test('popping a layer pays once while preserving the remaining balloon layers', () => {
  const { state, tower, target } = attackFixture('dart');
  state.bloons.push(distantBloon(state, tower));
  const cash = state.cash;
  const pops = state.pops;
  for (let tick = 0; target.layer === 7 && tick < 30; tick++) step(state, 0.02);
  assert.ok(target.layer > 0 && target.layer < 7, 'one attack should strip some, but not all, layers');
  assert.equal(state.pops - pops, 7 - target.layer);
  assert.equal(state.cash - cash, 7 - target.layer);
  assert.ok(state.bloons.includes(target));
});

test('a leaked balloon costs lives equal to its remaining layers', () => {
  const state = createGame();
  assert.equal(startWave(state).ok, true);
  state.wave.spawned = state.wave.total;
  state.bloons = [fixtureBloon(state.mapId, 1001, pathLength - 0.1, 7)];
  const lives = state.lives;
  step(state, 0.05);
  assert.equal(state.lives, lives - 7);
  assert.equal(state.bloons.length, 0);
  assert.equal(state.status, 'ready');
});

test('area attacks damage nearby groups and Poseidon slows normal balloons temporarily', () => {
  for (const type of ['tack', 'ice', 'bomb']) {
    const { state, tower, target: first, distance } = attackFixture(type);
    const second = fixtureBloon(state.mapId, 1002, distance + 10, 7);
    const distant = distantBloon(state, tower);
    state.bloons = [first, second, distant];
    step(state, 0.01);
    assert.ok(first.layer < 7 && second.layer < 7, `${type} should hit the group`);
    assert.equal(first.layer, second.layer);
    assert.equal(distant.layer, 7, `${type} must respect its attack area`);

    if (type === 'ice') {
      assert.ok(first.slowTime > 0);
      assert.ok(first.slowFactor > 0 && first.slowFactor < 1);
      // Prevent another pulse so the first pulse's movement and expiry are observable.
      state.towers[0].cooldown = 100;
      const control = structuredClone(state);
      control.towers = [];
      control.bloons.forEach((bloon) => { bloon.slowTime = 0; bloon.slowFactor = 1; });
      step(state, 0.5);
      step(control, 0.5);
      assert.ok(first.distance < control.bloons[0].distance, 'chill must actually reduce movement');
      step(state, 3);
      assert.equal(first.slowTime, 0);
      assert.equal(first.slowFactor, 1);
    }
  }
});

test('a checkpoint roundtrips and a wave in progress resumes from its starting checkpoint', () => {
  const state = createGame();
  assert.equal(placeTower(state, 'dart', starter.x, starter.y).ok, true);
  const checkpoint = serializeGame(state);
  const restored = restoreGame(JSON.stringify(checkpoint));
  assert.ok(restored);
  assert.deepEqual(serializeGame(restored), checkpoint);
  assert.equal(startWave(state).ok, true);
  step(state, 2);
  const resumed = restoreGame(serializeGame(state));
  assert.ok(resumed);
  assert.equal(resumed.status, 'ready');
  assert.equal(resumed.round, 0);
  assert.equal(resumed.cash, checkpoint.cash);
  assert.deepEqual(serializeGame(resumed), checkpoint);
});

test('malformed checkpoints are rejected without throwing', () => {
  const state = createGame();
  assert.equal(placeTower(state, 'dart', starter.x, starter.y).ok, true);
  const checkpoint = serializeGame(state);
  const invalid = [null, undefined, 'broken JSON', [], {}, { ...checkpoint, version: 999 }];
  for (const [field, values] of Object.entries({
    cash: [-1, NaN, Infinity, '650'],
    lives: [-1, NaN, Infinity, '100'],
    round: [-1, Infinity, NaN, 1.5, '1'],
    status: ['running', 'unknown'],
  })) {
    for (const value of values) invalid.push({ ...checkpoint, [field]: value });
  }
  for (const change of [
    { type: 'missing' }, { type: ['dart'] }, { level: -1 }, { level: 6 }, { level: 0.5 },
    { x: NaN }, { x: PATH[1][0], y: PATH[1][1] }, { invested: -1 },
  ]) {
    invalid.push({ ...checkpoint, towers: [{ ...checkpoint.towers[0], ...change }] });
  }
  invalid.push({ ...checkpoint, towers: [checkpoint.towers[0], checkpoint.towers[0]] });
  for (const data of invalid) assert.equal(restoreGame(data), null);
});

test('an undefended game ends in defeat and cannot start another wave', () => {
  const state = createGame();
  for (let round = 1; round <= 30 && state.status !== 'lost'; round++) {
    assert.equal(startWave(state).ok, true);
    finishWave(state);
  }
  assert.equal(state.status, 'lost');
  assert.equal(state.lives, 0);
  assert.equal(startWave(state).ok, false);
});

test('a varied armor-countering defense reaches meaningful milestones using only earned coins', (t) => {
  for (const map of Object.values(MAPS)) {
    const state = playCampaign(map.id, map.id === 'meadow' ? 31 : 20);
    assert.equal(state.status, 'ready');
    assert.ok(state.lives > 0);
    t.diagnostic(`${map.id}: cleared ${state.round} waves with ${state.lives} lives, ${state.towers.length} towers, ${state.cash} coins remaining`);
    assert.equal(startWave(state).ok, true, 'surviving patrols can always continue');
  }
});

test('the former effortless strategy now leaks and fails before wave thirty-one', (t) => {
  const result = traceCampaign('meadow', 31);
  assert.ok(result.firstLeakRound !== null);
  assert.equal(result.state.status, 'lost');
  assert.ok(result.state.round <= 31);
  t.diagnostic(`Former strategy: first leak on wave ${result.firstLeakRound}, defeated on wave ${result.state.round}`);
});
