import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TOWERS, getMap, getTowerStats, createGame, canPlace, placeTower, upgradeTower,
  sellTower, serializeGame, restoreGame, step,
} from '../src/engine.js';
import { attackFixture, fixtureBloon, distantBloon, traceCampaign, investOptimizedCampaign, investLateCampaign } from './helpers.js';

function upgradeTo(state, tower, level) {
  while (tower.level < level) {
    state.cash += TOWERS[tower.type].upgrades[tower.level].cost;
    assert.equal(upgradeTower(state, tower.id).ok, true);
  }
}

const historical = {
  dart: { costs: [180, 200, 360, 650], stats: [[116, .64, 1], [116, .64, 2], [150, .52, 2], [150, .4, 3]], invested: 1390 },
  tack: { costs: [300, 240, 420, 780], stats: [[82, 1.05, 1], [102, 1.05, 1], [102, 1.05, 2], [102, .68, 3]], invested: 1740 },
  ice: { costs: [380, 240, 440, 860], stats: [[99, 1.65, 1], [119, 1.65, 1], [119, 1.65, 2], [139, 1.05, 2]], invested: 1920 },
  bomb: { costs: [520, 340, 560, 1050], stats: [[130, 1.35, 2], [130, 1.35, 3], [151, .95, 3], [151, .95, 5]], invested: 2470 },
  super: { costs: [1500, 900, 1500, 2700], stats: [[150, .15, 1], [172, .15, 2], [172, .1, 2], [189, .08, 3]], invested: 6600 },
  plane: { costs: [900, 440, 780, 1400], stats: [[140, .28, 1], [158, .28, 2], [158, .2, 2], [178, .15, 3]], invested: 3520 },
  fire: { costs: [650, 420, 680, 1250], stats: [[100, 1.25, 1], [116, 1.25, 1], [116, 1, 2], [134, 1, 3]], invested: 3000 },
};

test('the original seven gods retain their early prices and combat stats', () => {
  for (const [type, old] of Object.entries(historical)) {
    assert.deepEqual([TOWERS[type].cost, ...TOWERS[type].upgrades.slice(0, 3).map((item) => item.cost)], old.costs);
    for (let level = 0; level <= 3; level++) {
      const stats = getTowerStats({ type, level });
      assert.deepEqual([stats.range, stats.interval, stats.damage], old.stats[level]);
      assert.equal(stats.targets, 1);
      assert.equal(stats.bossDamage, 1);
      if (type === 'ice') {
        assert.equal(stats.slowFactor, [.55, .55, .35, .35][level]);
        assert.equal(stats.slowDuration, [2.3, 3.2, 3.2, 3.2][level]);
      }
      if (type === 'bomb') assert.equal(stats.splash, [47, 62, 62, 77][level]);
      if (type === 'fire') {
        assert.equal(stats.burnDps, [3, 5, 5, 9][level]);
        assert.equal(stats.burnDuration, [2, 3, 3, 3.5][level]);
      }
      if (type === 'plane') {
        assert.equal(stats.orbitRadiusX, [90, 90, 106, 106][level]);
        assert.equal(stats.orbitRadiusY, [55, 55, 64, 64][level]);
        assert.equal(stats.orbitSpeed, .9);
      }
    }
  }
});

test('every god gains stronger fourth and fifth tiers and refunds every tier correctly', () => {
  for (const [type, definition] of Object.entries(TOWERS)) {
    assert.equal(definition.upgrades.length, 5);
    for (let level = 4; level <= 5; level++) {
      const before = getTowerStats({ type, level: level - 1 });
      const after = getTowerStats({ type, level });
      assert.ok(after.range >= before.range && after.damage >= before.damage && after.interval <= before.interval);
      assert.ok(after.damage / after.interval > before.damage / before.interval);
    }
    for (let level = 0; level <= 5; level++) {
      const state = createGame(); const spot = getMap(state.mapId).start;
      state.cash = definition.cost - 1;
      assert.equal(placeTower(state, type, spot.x, spot.y).ok, false);
      assert.equal(state.cash, definition.cost - 1);
      state.cash = definition.cost;
      const purchase = placeTower(state, type, spot.x, spot.y);
      assert.equal(purchase.ok, true);
      upgradeTo(state, purchase.tower, level);
      const invested = definition.cost + definition.upgrades.slice(0, level).reduce((sum, item) => sum + item.cost, 0);
      assert.equal(state.cash, 0);
      assert.equal(sellTower(state, purchase.tower.id).refund, Math.floor(invested * 7 / 10));
    }
  }
});

test('old level-three v3 checkpoints and new level-five gods roundtrip without repricing', () => {
  for (const [type, old] of Object.entries(historical)) {
    const state = createGame();
    const saved = { ...serializeGame(state), cash: 123, towers: [{ id: 1, type, ...getMap().start, level: 3, angle: 0, pops: 0, invested: old.invested }] };
    const restored = restoreGame(saved);
    assert.ok(restored);
    assert.equal(restored.towers[0].level, 3);
    assert.equal(restored.towers[0].invested, old.invested);
    assert.equal(restored.cash, 123);
    assert.deepEqual(serializeGame(restored), saved);
  }
  for (const type of Object.keys(TOWERS)) {
    const state = createGame(); state.cash = TOWERS[type].cost;
    const tower = placeTower(state, type, getMap().start.x, getMap().start.y).tower;
    upgradeTo(state, tower, 5);
    const saved = serializeGame(state);
    assert.deepEqual(serializeGame(restoreGame(saved)), saved);
  }
});

test('historical saves reject future gods and tiers even when their current investments are correct', () => {
  for (const version of [1, 2]) {
    const saved = {
      ...serializeGame(createGame()), version,
      towers: [{ id: 1, type: 'dart', ...(version === 1 ? { x: 80, y: 70 } : { x: 240, y: 175 }), level: 3, angle: 0, pops: 0, invested: 1390 }],
    };
    if (version === 1) delete saved.mapId;
    assert.ok(restoreGame(saved));
    const futureTier = structuredClone(saved);
    futureTier.towers[0].level = 4; futureTier.towers[0].invested = 3190;
    assert.equal(restoreGame(futureTier), null);
    for (const type of ['hades', 'fire']) {
      const futureGod = structuredClone(saved);
      Object.assign(futureGod.towers[0], { type, level: 0, invested: TOWERS[type].cost });
      assert.equal(restoreGame(futureGod), null);
    }
  }
});

test('Hades damages clustered armor, respects range, and applies his bonus only to Constructs', () => {
  const { state, target, tower, distance } = attackFixture('hades', { kind: 'bronze', armorKind: 'bronze', shellHp: 1000, maxShellHp: 1000 });
  const clay = fixtureBloon(state.mapId, 1002, distance + 10, 7, { kind: 'ceramic', armorKind: 'ceramic', shellHp: 1000, maxShellHp: 1000 });
  const boss = fixtureBloon(state.mapId, 1003, distance + 20, 7, { kind: 'blimp', armorKind: 'bronze', shellHp: 1000, maxShellHp: 1000 });
  const far = distantBloon(state, tower, 1004);
  state.bloons.push(clay, boss, far);
  const cash = state.cash;
  step(state, .01);
  assert.equal(target.shellHp, 986);
  assert.equal(clay.shellHp, 986);
  assert.equal(boss.shellHp, 958);
  assert.equal(far.layer, 7);
  assert.equal(state.pops, 0);
  assert.equal(state.cash, cash, 'large damage must not create reward before a shell breaks');
  assert.equal(target.burnTime, 0, 'Hades deals direct soulfire, not an additional burn');
});

test('Hades boss damage does not multiply shell rewards', () => {
  const { state, target } = attackFixture('hades', { kind: 'blimp', shellHp: 42, maxShellHp: 42 });
  const cash = state.cash;
  step(state, .01);
  assert.ok(!state.bloons.includes(target));
  assert.equal(state.pops, 20);
  assert.equal(state.cash, cash + 20);
  assert.equal(state.wave.remaining, 2);
});

test('late ordinary attacks still respect bronze and Poseidon still respects Wraith immunity', () => {
  for (const type of ['dart', 'tack', 'ice', 'super', 'plane']) {
    const { state, target, tower } = attackFixture(type, { kind: 'bronze', armorKind: 'bronze', shellHp: 1000, maxShellHp: 1000 });
    upgradeTo(state, tower, 5);
    const control = structuredClone(state);
    Object.assign(control.bloons[0], { kind: 'normal', armorKind: null, shellHp: 0, layerHp: 1000, maxLayerHp: 1000 });
    step(control, .01);
    assert.ok(control.bloons[0].layerHp < 1000, `${type} fixture must actually be in firing range`);
    step(state, .01);
    assert.equal(target.shellHp, 1000, `${type} cannot penetrate bronze at level five`);
    assert.equal(state.pops, 0);
  }
  const { state, target, tower } = attackFixture('ice', { kind: 'frost' });
  upgradeTo(state, tower, 5);
  step(state, .01);
  assert.equal(target.layer, 7);
  assert.equal(target.slowTime, 0);
});

test('late volleys hit distinct targets up to their cap and never farm dead targets', () => {
  for (const type of ['dart', 'super', 'plane']) {
    for (const level of [4, 5]) {
      const { state, tower, distance } = attackFixture(type);
      upgradeTo(state, tower, level);
      const targets = Array.from({ length: 10 }, (_, index) => fixtureBloon(state.mapId, 1001 + index, distance + index, 7, { layerHp: 1000, maxLayerHp: 1000 }));
      const dead = fixtureBloon(state.mapId, 1100, distance + 20, 0);
      const distant = distantBloon(state, tower, 1200);
      state.bloons = [...targets, dead, distant];
      const cash = state.cash;
      const stats = getTowerStats(tower);
      assert.equal(stats.targets, level === 4 ? 3 : type === 'super' ? 6 : 5);
      step(state, .01);
      assert.equal(targets.filter((target) => target.layerHp < 1000).length, stats.targets);
      for (const [index, target] of targets.entries()) {
        assert.equal(target.layerHp, index >= 10 - stats.targets ? 1000 - stats.damage : 1000, 'volley prioritizes distinct leading enemies');
      }
      assert.equal(state.pops, 0);
      for (const target of targets) Object.assign(target, { layer: 1, maxLayer: 1, layerHp: 1, maxLayerHp: 1 });
      for (let tick = 0; tick < 5; tick++) { tower.cooldown = 0; step(state, .01); }
      assert.equal(state.pops, 10);
      assert.equal(state.cash, cash + 10);
      assert.equal(state.bloons.length, 1);
      assert.equal(state.bloons[0].id, distant.id);
    }
  }
});

test('a weaker Hestia refresh cannot stack with or replace the strongest active burn', () => {
  const { state, tower, target } = attackFixture('fire', { layerHp: 10000, maxLayerHp: 10000 });
  upgradeTo(state, tower, 5);
  step(state, .01);
  assert.equal(target.burnDps, 32);
  const source = target.burnSourceId;
  tower.cooldown = 100;
  state.cash = TOWERS.fire.cost;
  let weaker;
  for (let y = 18; y <= 582 && !weaker; y += 10) {
    for (let x = 18; x <= 882; x += 10) {
      if (Math.hypot(x - target.x, y - target.y) < TOWERS.fire.range - 10 && canPlace(state, 'fire', x, y).ok) {
        weaker = placeTower(state, 'fire', x, y).tower;
        break;
      }
    }
  }
  assert.ok(weaker);
  step(state, .01);
  assert.equal(target.burnDps, 32);
  assert.equal(target.burnSourceId, source);
  assert.equal(state.pops, 0);
});

test('earned Hades and late upgrades extend survival beyond the frozen level-three strategy', (t) => {
  const old = traceCampaign('meadow', 50, investOptimizedCampaign);
  assert.ok(old.state.towers.every((tower) => tower.level <= 3 && tower.type !== 'hades'));
  for (const mapId of ['meadow', 'creek', 'dunes', 'frost', 'dusk']) {
    const rounds = mapId === 'meadow' ? 50 : 40;
    const { state } = traceCampaign(mapId, rounds, investLateCampaign);
    assert.equal(state.status, 'ready', `${mapId}: purchased late-game powers must offer real survival`);
    assert.equal(state.round, rounds);
    assert.ok(state.towers.some((tower) => tower.type === 'hades'));
    assert.ok(state.towers.some((tower) => tower.level === 5));
    if (mapId === 'meadow') assert.ok(old.state.round < state.round || old.state.lives < state.lives);
    t.diagnostic(`${mapId}: late powers cleared ${state.round} waves with ${state.lives} lives`);
  }
  t.diagnostic(`Level-three comparison: ${old.state.status} on wave ${old.state.round}, ${old.state.lives} lives`);
});
