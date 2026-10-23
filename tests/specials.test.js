import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TOWERS, createGame, startWave, placeTower, sellTower, upgradeTower,
  getTowerStats, step, waveInfo, serializeGame, restoreGame,
} from '../src/engine.js';
import { attackFixture, fixtureBloon, distantBloon } from './helpers.js';

test('waves continue after 30 with finite and increasing long-term difficulty', () => {
  const waves = [31, 100, 1000].map((round) => waveInfo(round));
  for (const [index, info] of waves.entries()) {
    assert.equal(info.round, [31, 100, 1000][index]);
    for (const field of ['total', 'interval', 'bonus', 'healthScale', 'speedScale']) {
      assert.ok(Number.isFinite(info[field]) && info[field] > 0, `${field} remains finite and positive`);
    }
    assert.ok(info.total <= (info.round <= 60 ? 420 : 2400), 'endless difficulty must retain a bounded spawn budget');
    if (index) {
      assert.ok(info.healthScale > waves[index - 1].healthScale);
      assert.ok(info.speedScale > waves[index - 1].speedScale);
      assert.ok(info.total >= waves[index - 1].total);
      assert.ok(info.interval <= waves[index - 1].interval);
    }
  }
  for (const round of [31, 1000, 10000]) {
    const state = createGame(); state.round = round;
    const restored = restoreGame(serializeGame(state));
    assert.ok(restored);
    assert.equal(restored.round, round);
    assert.equal(startWave(restored).ok, true);
    assert.equal(restored.round, round + 1);
  }
});

test('old thirty-wave victories resume as playable endless checkpoints', () => {
  for (const version of [1, 2, 3]) {
    const saved = { ...serializeGame(createGame()), version, status: 'won', round: 30 };
    if (version === 1) delete saved.mapId;
    const restored = restoreGame(saved);
    assert.ok(restored);
    assert.equal(restored.status, 'ready');
    assert.equal(restored.round, 30);
    assert.equal(startWave(restored).ok, true);
    assert.equal(restored.round, 31);
  }
});

test('bronze armor blocks darts and lightning without paying for resisted hits', () => {
  for (const type of ['dart', 'super']) {
    const { state, target } = attackFixture(type, { kind: 'bronze', shellHp: 4, maxShellHp: 4 });
    const cash = state.cash;
    step(state, 0.01);
    assert.equal(target.shellHp, 4);
    assert.equal(target.layer, 7);
    assert.equal(state.cash, cash);
    assert.equal(state.pops, 0);
    assert.equal(state.status, 'running');
  }
});

test('bombs and fire open bronze armor so ordinary towers can pop its exposed layers', () => {
  for (const type of ['bomb', 'fire']) {
    const shellHp = TOWERS[type].damage;
    const { state, target, tower } = attackFixture(type, { kind: 'bronze', shellHp, maxShellHp: shellHp });
    const cash = state.cash;
    step(state, 0.01);
    assert.equal(target.shellHp, 0);
    assert.equal(state.pops, 3, 'bronze pays its shell reward exactly once');
    assert.equal(state.cash, cash + 3);
    assert.equal(target.layer, 7);
    assert.equal(sellTower(state, tower.id).ok, true);
    assert.equal(placeTower(state, 'dart', tower.x, tower.y).ok, true);
    target.burnTime = 0;
    const exposedCash = state.cash;
    step(state, 0.01);
    assert.equal(target.layer, 6);
    assert.equal(state.pops, 4);
    assert.equal(state.cash, exposedCash + 1);
  }
});

test('frost balloons ignore Poseidon while nearby ordinary balloons take damage and slow', () => {
  const { state, target, distance } = attackFixture('ice', { kind: 'frost' });
  const normal = fixtureBloon(state.mapId, 1002, distance + 10, 7);
  state.bloons.push(normal);
  step(state, 0.01);
  assert.equal(target.layer, 7);
  assert.equal(target.slowTime, 0);
  assert.equal(target.slowFactor, 1);
  assert.ok(normal.layer < 7);
  assert.ok(normal.slowTime > 0 && normal.slowFactor < 1);
});

test('ceramic shells absorb damage before layers and do not reward partial shell damage', () => {
  const { state, target } = attackFixture('dart', { kind: 'ceramic', shellHp: 12, maxShellHp: 12 });
  const cash = state.cash;
  step(state, 0.01);
  assert.equal(target.shellHp, 11);
  assert.equal(target.layer, 7);
  assert.equal(state.cash, cash);
  assert.equal(state.pops, 0);
});

test('a destroyed blimp splits into live ceramics and each shell reward is paid once', () => {
  const { state, target, tower } = attackFixture('bomb', { kind: 'blimp', shellHp: 5, maxShellHp: 5 });
  state.cash = TOWERS.bomb.upgrades.slice(0, 3).reduce((sum, item) => sum + item.cost, 0);
  for (let level = 0; level < 3; level++) assert.equal(upgradeTower(state, tower.id).ok, true);
  assert.equal(getTowerStats(tower).damage, 5);
  const cash = state.cash;
  step(state, 0.01);
  assert.ok(!state.bloons.includes(target));
  assert.equal(state.status, 'running', 'queued children must keep the wave alive');
  assert.equal(state.wave.remaining, 2);
  step(state, 0.01);
  assert.equal(state.bloons.length, 2);
  assert.ok(state.bloons.every((bloon) => bloon.kind === 'ceramic' && bloon.shellHp > 0));
  assert.equal(state.status, 'running', 'children must keep the wave alive');
  assert.equal(state.wave.remaining, 2);
  assert.equal(state.pops, 20);
  for (let tick = 0; tick < 100 && state.status === 'running'; tick++) {
    tower.cooldown = 0;
    step(state, 0.01);
  }
  assert.equal(state.status, 'ready');
  assert.equal(state.bloons.length, 0);
  assert.equal(state.pops, 46, 'one blimp shell, two ceramic shells, and fourteen normal layers');
  assert.equal(state.cash - cash, 46 + waveInfo(1).bonus);
  const paidCash = state.cash;
  step(state, 3);
  assert.equal(state.cash, paidCash);
  assert.equal(state.pops, 46);
});

test('Hestia burn finishes its target, credits the source, and never rewards it twice', () => {
  const { state, target, tower } = attackFixture('fire', { layer: 4, maxLayer: 4 });
  state.bloons.push(distantBloon(state, tower));
  const cash = state.cash;
  step(state, 0.01);
  assert.equal(target.layer, 3);
  assert.ok(target.burnTime > 0);
  assert.equal(state.status, 'running');
  tower.cooldown = 100;
  step(state, 2);
  assert.ok(!state.bloons.includes(target));
  assert.equal(state.pops, 4);
  assert.equal(tower.pops, 4);
  assert.equal(state.cash, cash + 4);
  step(state, 3);
  assert.equal(state.pops, 4);
  assert.equal(state.cash, cash + 4);
});

test('announced special waves spawn tough shells and maintain a bounded active crowd', () => {
  for (const [round, kind, minimumHp] of [[6, 'bronze', 5], [14, 'ceramic', 14], [24, 'blimp', 100]]) {
    assert.ok(waveInfo(round).threats.some((item) => item.kind === kind));
    const state = createGame(); state.round = round - 1;
    startWave(state); state.wave.nextSpawn = -10000;
    step(state, 0.01);
    const special = state.bloons.find((bloon) => bloon.kind === kind);
    assert.ok(special, `round ${round} should actually contain its announced ${kind}`);
    assert.ok(special.shellHp >= minimumHp);
    assert.ok(special.maxShellHp >= minimumHp);
  }
  const late = createGame(); late.round = 999;
  startWave(late); late.wave.nextSpawn = -10000;
  step(late, 0.01);
  assert.equal(late.bloons.length, 180);
  assert.ok(late.wave.spawned < late.wave.total);
  const spawned = late.wave.spawned;
  late.bloons.shift();
  step(late, 0.01);
  assert.equal(late.bloons.length, 180);
  assert.equal(late.wave.spawned, spawned + 1, 'spawning resumes when the crowd has room');
});
