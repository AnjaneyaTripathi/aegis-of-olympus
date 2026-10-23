import test from 'node:test';
import assert from 'node:assert/strict';
import { TOWERS, createGame, startWave, step, upgradeTower, waveInfo } from '../src/engine.js';
import { attackFixture, distantBloon } from './helpers.js';

function fundUpgrades(state, tower, levels) {
  state.cash += TOWERS[tower.type].upgrades.slice(0, levels).reduce((sum, item) => sum + item.cost, 0);
  for (let level = 0; level < levels; level++) assert.equal(upgradeTower(state, tower.id).ok, true);
}

test('damage breaks an outer clay layer but stops at resistant inner bronze', () => {
  const { state, tower, target } = attackFixture('dart', {
    kind: 'ceramic', armorKind: 'ceramic', shellHp: 1, maxShellHp: 1,
    armorLayers: [{ kind: 'bronze', hp: 4, maxHp: 4, reward: 3 }], armorRank: 2, armorStage: 0,
  });
  fundUpgrades(state, tower, 1);
  const cash = state.cash;
  step(state, 0.01);
  assert.equal(target.armorKind, 'bronze');
  assert.equal(target.shellHp, 4, 'unused dart damage must not penetrate bronze');
  assert.equal(target.armorStage, 1);
  assert.equal(target.layer, 7);
  assert.equal(state.pops, 6);
  assert.equal(state.cash, cash + 6);
  tower.cooldown = 0;
  step(state, 0.01);
  assert.equal(target.shellHp, 4);
  assert.equal(state.pops, 6, 'blocked follow-up hits must not repay the outer layer');
  assert.equal(state.cash, cash + 6);
});

test('bomb overflow carries exact damage through armor and into the underlying curses', () => {
  const { state, tower, target } = attackFixture('bomb', {
    kind: 'ceramic', armorKind: 'ceramic', shellHp: 2, maxShellHp: 2,
    armorLayers: [{ kind: 'bronze', hp: 4, maxHp: 4, reward: 3 }], armorRank: 2, armorStage: 0,
  });
  fundUpgrades(state, tower, 3);
  const cash = state.cash;
  step(state, 0.01);
  assert.equal(target.armorKind, 'bronze');
  assert.equal(target.shellHp, 1, 'a five-damage blast spends two on clay and three on bronze');
  assert.equal(target.layer, 7);
  assert.equal(state.pops, 6);
  assert.equal(state.cash, cash + 6);
  tower.cooldown = 0;
  step(state, 0.01);
  assert.equal(target.shellHp, 0);
  assert.equal(target.armorStage, 2);
  assert.equal(target.layer, 3, 'one damage finishes bronze, leaving four for ordinary curses');
  assert.equal(state.pops, 13);
  assert.equal(state.cash, cash + 13);
});

test('Hestia burn peels every armor stage and awards each stage exactly once', () => {
  const { state, tower, target } = attackFixture('fire', {
    kind: 'bronze', armorKind: 'bronze', shellHp: 1, maxShellHp: 1,
    armorLayers: [
      { kind: 'ceramic', hp: 1, maxHp: 1, reward: 6 },
      { kind: 'bronze', hp: 1, maxHp: 1, reward: 3 },
    ], armorRank: 3, armorStage: 0, layer: 2, maxLayer: 2,
  });
  state.bloons.push(distantBloon(state, tower));
  const cash = state.cash;
  step(state, 0.01);
  assert.equal(target.armorStage, 1);
  assert.equal(state.pops, 3);
  tower.cooldown = 100;
  step(state, 2);
  assert.ok(!state.bloons.includes(target));
  assert.equal(target.armorStage, 3);
  assert.equal(state.pops, 14);
  assert.equal(tower.pops, 14);
  assert.equal(state.cash, cash + 14);
  step(state, 3);
  assert.equal(state.pops, 14);
  assert.equal(state.cash, cash + 14);
});

test('Titan reinforcements appear only after the final plate and never split twice', () => {
  const { state, tower, target } = attackFixture('bomb', {
    kind: 'blimp', armorKind: 'ceramic', shellHp: 5, maxShellHp: 5, armorReward: 20,
    armorLayers: [{ kind: 'bronze', hp: 5, maxHp: 5, reward: 20 }], armorRank: 2, armorStage: 0,
  });
  fundUpgrades(state, tower, 3);
  const cash = state.cash;
  const total = state.wave.total;
  step(state, 0.01);
  assert.ok(state.bloons.includes(target));
  assert.equal(target.armorStage, 1);
  assert.equal(target.shellHp, 5);
  assert.equal(state.wave.remaining, 1);
  assert.equal(state.wave.total, total);
  assert.equal(state.pops, 20);
  // A final burn tick and a ready bomb tower share this simulation slice.
  target.burnTime = 0.01; target.burnDps = 500; target.burnSourceId = tower.id;
  tower.cooldown = 0;
  step(state, 0.01);
  assert.ok(!state.bloons.includes(target));
  assert.equal(state.wave.remaining, 2);
  assert.equal(state.wave.total, total + 2);
  assert.equal(state.wave.spawned, total + 2);
  assert.equal(state.status, 'running');
  assert.equal(state.pops, 40);
  assert.equal(state.cash, cash + 40);
  tower.cooldown = 100;
  step(state, 0.01);
  assert.equal(state.bloons.length, 2);
  assert.equal(state.wave.remaining, 2);
  assert.equal(state.wave.total, total + 2);
  assert.equal(state.pops, 40);
});

test('stronger ordinary curses require multiple hits without paying extra coins', () => {
  const { state, tower, target } = attackFixture('dart', { layer: 2, maxLayer: 2, layerHp: 3, maxLayerHp: 3 });
  state.bloons.push(distantBloon(state, tower));
  const cash = state.cash;
  for (let hit = 1; hit <= 6; hit++) {
    tower.cooldown = 0;
    step(state, 0.01);
    assert.equal(state.pops, Math.floor(hit / 3));
    assert.equal(state.cash, cash + Math.floor(hit / 3));
    if (hit === 3) {
      assert.equal(target.layer, 1);
      assert.equal(target.layerHp, 3, 'each newly exposed curse retains its increased health');
    }
  }
  assert.ok(!state.bloons.includes(target));
  const spawned = [31, 100].map((round) => {
    const late = createGame(); late.round = round - 1;
    startWave(late); step(late, 0.3);
    return late.bloons.find((spirit) => spirit.kind === 'normal');
  });
  assert.ok(spawned[0] && spawned[1]);
  assert.ok(spawned[0].maxLayerHp > 1);
  assert.ok(spawned[1].maxLayerHp > spawned[0].maxLayerHp);
});

test('harder maps apply their difficulty to the same wave while the default remains Meadow', () => {
  for (const round of [1, 12, 30, 100]) {
    const balanced = waveInfo(round, 'meadow');
    assert.deepEqual(waveInfo(round), balanced);
    for (const mapId of ['frost', 'dusk']) {
      const harder = waveInfo(round, mapId);
      assert.ok(harder.healthScale > balanced.healthScale, `${mapId} armor health`);
      assert.ok(harder.speedScale > balanced.speedScale, `${mapId} speed`);
      assert.ok(harder.total >= balanced.total);
      assert.ok(harder.interval <= balanced.interval);
      const state = createGame(mapId); state.round = round - 1;
      assert.equal(startWave(state).ok, true);
      assert.equal(state.wave.healthScale, harder.healthScale);
      assert.equal(state.wave.speedScale, harder.speedScale);
      assert.equal(state.wave.total, harder.total);
    }
  }
});

test('wave previews introduce stacked Sentinels and mixed Knights when they actually arrive', () => {
  assert.ok(!waveInfo(11).threats.some((item) => item.kind === 'fortified'));
  assert.ok(waveInfo(12).threats.some((item) => item.kind === 'fortified'));
  assert.match(waveInfo(12).description, /two|separate|stage|layer/i);
  assert.match(waveInfo(18).description, /bronze/i);
  for (const round of [11, 12, 18]) {
    const state = createGame(); state.round = round - 1;
    startWave(state); state.wave.nextSpawn = -10000;
    step(state, 0.01);
    if (round === 11) assert.ok(state.bloons.every((spirit) => (spirit.armorRank ?? 0) < 2));
    if (round === 12) assert.ok(state.bloons.some((spirit) => spirit.kind === 'bronze' && spirit.armorRank >= 2));
    if (round === 18) assert.ok(state.bloons.some((spirit) => spirit.armorKind === 'ceramic' && spirit.armorLayers.some((layer) => layer.kind === 'bronze')));
  }
});
