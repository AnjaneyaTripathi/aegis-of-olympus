import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as engine from '../src/engine.js';
import { earlyWaveFingerprint } from './wave-baseline.js';
import { attackFixture, distantBloon, fixtureBloon, investLateCampaign } from './helpers.js';

const fingerprints = JSON.parse(readFileSync(new URL('./early-wave-fingerprints.json', import.meta.url), 'utf8'));

test('every map preserves the exact wave settings and spawned enemies through wave sixty', () => {
  for (const [mapId, expected] of Object.entries(fingerprints)) {
    assert.equal(earlyWaveFingerprint(engine, mapId), expected, `${mapId}: rounds 1–60 changed from the frozen Hades baseline`);
  }
});

function spawnedEnemies(round, mapId = 'meadow') {
  const state = engine.createGame(mapId);
  state.round = round - 1;
  assert.equal(engine.startWave(state).ok, true);
  state.wave.nextSpawn = -100000;
  const enemies = [];
  while (state.wave.spawned < state.wave.total) {
    const before = state.wave.spawned;
    engine.step(state, .000001);
    assert.ok(state.wave.spawned > before, 'bounded spawn capture must keep advancing');
    enemies.push(...state.bloons);
    state.bloons = [];
  }
  return enemies;
}

function fundUpgrades(state, tower, level) {
  while (tower.level < level) {
    state.cash += engine.TOWERS[tower.type].upgrades[tower.level].cost;
    assert.equal(engine.upgradeTower(state, tower.id).ok, true);
  }
}

function lateAttackFixture(type, extra) {
  const fixture = attackFixture(type, extra);
  fixture.state.round = 75;
  // Isolate armor and offspring behavior from the difficulty multiplier.
  Object.assign(fixture.state.wave, engine.waveInfo(75), {
    total: 1, spawned: 1, remaining: 1, primaryTotal: 1, primarySpawned: 1,
    healthScale: 1, layerHealth: 1, nextSpawn: Infinity,
  });
  return fixture;
}

function checkpoint(name) {
  const saved = JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8'));
  const state = engine.restoreGame(saved);
  assert.ok(state, `${name} remains a valid earned checkpoint`);
  return state;
}

function measureWave(state, dt = .25) {
  const cash = state.cash; const pops = state.pops;
  assert.equal(engine.startWave(state).ok, true);
  let maxProgress = 0; let maxActive = 0;
  let elapsed = 0;
  for (; state.status === 'running' && elapsed < 600; elapsed += dt) {
    engine.step(state, dt);
    maxActive = Math.max(maxActive, state.bloons.length);
    assert.ok(state.bloons.length <= 180, 'late pressure must retain the active enemy cap');
    for (const enemy of state.bloons) maxProgress = Math.max(maxProgress, enemy.distance / engine.getPathLength(state.mapId));
  }
  assert.notEqual(state.status, 'running', `wave ${state.round} exceeded the bounded simulation`);
  assert.equal(state.cash - cash, state.pops - pops + (state.status === 'ready' ? engine.waveInfo(state.round, state.mapId).bonus : 0));
  return { round: state.round, status: state.status, lives: state.lives, maxProgress, maxActive, elapsed };
}

test('late previews match actual Harpy and Titan introductions and gradually growing giant cohorts', () => {
  for (const [kind, firstRound] of [['harpy', 65], ['titan', 75]]) {
    assert.ok(!engine.waveInfo(firstRound - 1).threats.some((threat) => threat.kind === kind));
    assert.ok(engine.waveInfo(firstRound).threats.some((threat) => threat.kind === kind));
    assert.ok(!spawnedEnemies(firstRound - 1).some((enemy) => enemy.kind === kind));
    assert.ok(spawnedEnemies(firstRound).some((enemy) => enemy.kind === kind));
  }
  const first = spawnedEnemies(75);
  const next = spawnedEnemies(76);
  assert.equal(first.filter((enemy) => enemy.kind === 'titan').length, 2, 'the first Titan wave introduces a small cohort');
  assert.equal(next.filter((enemy) => enemy.kind === 'titan').length, 4);
  const indices = first.flatMap((enemy, index) => enemy.kind === 'titan' ? [index] : []);
  assert.ok(indices[0] > first.length / 3 && indices[1] - indices[0] > first.length / 3, 'Titans arrive across the wave');
  const harpy = first.find((enemy) => enemy.kind === 'harpy');
  const titan = first.find((enemy) => enemy.kind === 'titan');
  assert.deepEqual([harpy.armorKind, ...harpy.armorLayers.map((plate) => plate.kind)], ['ceramic', 'bronze']);
  assert.deepEqual([titan.armorKind, ...titan.armorLayers.map((plate) => plate.kind)], ['ceramic', 'bronze', 'ceramic']);
  assert.equal(spawnedEnemies(95).find((enemy) => enemy.kind === 'harpy').armorRank, 3);
  const waves = [90, 120, 150].map((round) => engine.waveInfo(round));
  for (let index = 1; index < waves.length; index++) {
    for (const field of ['total', 'healthScale', 'layerHealth', 'speedScale']) assert.ok(waves[index][field] > waves[index - 1][field], `${field} increases beyond wave ninety`);
    assert.ok(waves[index].interval < waves[index - 1].interval);
  }
});

test('Harpies expose resistant inner bronze while Titans alone receive giant damage bonuses', () => {
  const { state, tower, target } = attackFixture('dart', {
    kind: 'harpy', armorKind: 'ceramic', shellHp: 1, maxShellHp: 1, armorReward: 6,
    armorLayers: [{ kind: 'bronze', hp: 4, maxHp: 4, reward: 3 }], armorRank: 2,
  });
  fundUpgrades(state, tower, 1);
  engine.step(state, .01);
  assert.equal(target.armorKind, 'bronze');
  assert.equal(target.shellHp, 4, 'ordinary overflow stops at Harpy bronze');
  assert.equal(state.pops, 6);
  tower.cooldown = 0;
  engine.step(state, .01);
  assert.equal(target.shellHp, 4);
  assert.equal(state.pops, 6);
  for (const type of ['hades', 'bomb']) {
    const fixture = attackFixture(type, { kind: 'harpy', armorKind: 'bronze', shellHp: 1000, maxShellHp: 1000 });
    if (type === 'bomb') fundUpgrades(fixture.state, fixture.tower, 5);
    const titan = fixtureBloon(fixture.state.mapId, 1002, fixture.distance + 10, 7, { kind: 'titan', armorKind: 'bronze', shellHp: 1000, maxShellHp: 1000 });
    fixture.state.bloons.push(titan);
    const stats = engine.getTowerStats(fixture.tower);
    const cash = fixture.state.cash;
    engine.step(fixture.state, .01);
    assert.equal(fixture.target.shellHp, 1000 - stats.damage, `${type} opens Harpy bronze without a giant bonus`);
    assert.equal(titan.shellHp, 1000 - stats.damage * stats.bossDamage);
    assert.ok(stats.bossDamage > 1);
    assert.equal(fixture.state.cash, cash, 'bonus damage cannot manufacture armor rewards');
  }
});

test('Poseidon slows new raiders and giants only to their movement floors', () => {
  const actual = spawnedEnemies(75);
  for (const [kind, expectedRatio] of [['harpy', .55], ['titan', .8], ['blimp', .12], ['normal', .12]]) {
    const enemy = actual.find((item) => item.kind === kind);
    assert.ok(enemy);
    const { id, distance, x, y, ...physical } = enemy;
    const { state, target, tower } = attackFixture('ice', { ...physical, shellHp: 10000, maxShellHp: 10000 });
    fundUpgrades(state, tower, 5);
    engine.step(state, .01);
    assert.ok(target.slowTime > 0);
    const control = structuredClone(state);
    state.towers = []; control.towers = [];
    control.bloons[0].slowTime = 0;
    control.bloons[0].slowFactor = 1;
    const start = target.distance;
    engine.step(state, .1); engine.step(control, .1);
    const ratio = (target.distance - start) / (control.bloons[0].distance - start);
    assert.ok(Math.abs(ratio - expectedRatio) < 1e-9, `${kind} actual movement ratio ${ratio}`);
  }
});

test('all Titan armor stages must break before its complete descendant chain rewards exactly once', () => {
  const { state, tower, target } = lateAttackFixture('hades', {
    kind: 'titan', armorKind: 'ceramic', shellHp: 42, maxShellHp: 42, armorReward: 24,
    armorLayers: [{ kind: 'bronze', hp: 42, maxHp: 42, reward: 6 }, { kind: 'ceramic', hp: 42, maxHp: 42, reward: 12 }],
    armorRank: 3, armorStage: 0,
  });
  const cash = state.cash;
  for (const [stage, reward] of [[1, 24], [2, 30]]) {
    tower.cooldown = 0; engine.step(state, .01);
    assert.equal(target.armorStage, stage);
    assert.equal(state.bloons.length, 1);
    assert.equal(state.bloons[0], target);
    assert.equal(state.pops, reward);
    assert.equal(state.wave.total, 1);
  }
  tower.cooldown = 0; engine.step(state, .01);
  assert.equal(state.pops, 42);
  assert.equal(state.cash - cash, 42);
  assert.equal(state.status, 'running');
  assert.deepEqual(state.bloons.map((enemy) => enemy.kind), ['blimp', 'blimp']);
  assert.equal(state.wave.remaining, 2);
  assert.equal(state.wave.primarySpawned, 1);
  fundUpgrades(state, tower, 5);
  const fundedCash = state.cash;
  tower.cooldown = 0; engine.step(state, .01);
  assert.equal(state.pops, 100, 'two Constructs pay 29 each across their three armor stages');
  assert.equal(state.bloons.length, 4);
  assert.ok(state.bloons.every((enemy) => enemy.kind === 'ceramic'));
  assert.equal(state.wave.remaining, 4);
  assert.equal(state.wave.total, 7);
  assert.equal(state.wave.spawned, 7);
  assert.equal(state.wave.primarySpawned, 1, 'children cannot change the main army composition index');
  tower.cooldown = 0; engine.step(state, .01);
  assert.equal(state.status, 'ready');
  assert.equal(state.pops, 188, 'Titan 42 + Constructs 58 + Knights 88, including all underlying curses');
  assert.equal(tower.pops, 188);
  assert.equal(state.cash - fundedCash, 146 + engine.waveInfo(75).bonus);
  const paid = state.cash;
  engine.step(state, 3);
  assert.equal(state.cash, paid);
  assert.equal(state.pops, 188);
});

test('Titan descendants respect the crowd cap and do not skip or duplicate primary spawns', () => {
  const { state, tower } = lateAttackFixture('hades', { kind: 'titan', armorKind: 'ceramic', shellHp: 42, maxShellHp: 42, armorReward: 12, armorLayers: [] });
  const far = distantBloon(state, tower);
  state.bloons.push(...Array.from({ length: 179 }, (_, index) => ({ ...far, id: 2000 + index })));
  Object.assign(state.wave, { total: 181, spawned: 180, primaryTotal: 181, primarySpawned: 180, nextSpawn: -1000 });
  engine.step(state, .01);
  assert.equal(state.bloons.length, 180);
  assert.equal(state.wave.pendingChildren.length, 1);
  assert.equal(state.wave.remaining, 182, 'one primary, 180 active, and one queued child remain');
  assert.equal(state.wave.primarySpawned, 180);
  state.bloons.find((enemy) => enemy.id === 2000).layer = 0;
  engine.step(state, .01);
  assert.equal(state.wave.pendingChildren.length, 0);
  assert.equal(state.bloons.length, 180);
  assert.equal(state.wave.primarySpawned, 180, 'queued descendants get the available slot first');
  state.bloons.find((enemy) => enemy.id === 2001).layer = 0;
  engine.step(state, .01); engine.step(state, .01);
  assert.equal(state.bloons.length, 180);
  assert.equal(state.wave.primarySpawned, 181);
  assert.equal(state.wave.spawned, state.wave.total);
  assert.equal(state.wave.remaining, 180);
  assert.equal(state.status, 'running');
});

test('extreme endless waves retain finite settings, bounded active enemies, and valid checkpoint limits', () => {
  for (const mapId of Object.keys(engine.MAPS)) {
    for (const round of [1000, 100000, Number.MAX_SAFE_INTEGER]) {
      const info = engine.waveInfo(round, mapId);
      for (const field of ['total', 'interval', 'bonus', 'healthScale', 'layerHealth', 'speedScale']) assert.ok(Number.isFinite(info[field]) && info[field] > 0, `${mapId} ${round} ${field}`);
      assert.ok(info.total <= 2400 && info.interval >= .02 && info.speedScale <= 16);
      const state = engine.createGame(mapId); state.round = round - 1;
      assert.equal(engine.startWave(state).ok, true);
      state.wave.nextSpawn = -100000;
      engine.step(state, .01);
      assert.equal(state.bloons.length, 180);
      assert.ok(state.wave.primarySpawned < state.wave.primaryTotal);
      assert.ok(state.bloons.every((enemy) => [enemy.x, enemy.y, enemy.distance, enemy.shellHp, enemy.layerHp].every(Number.isFinite)));
    }
  }
  const limit = engine.createGame(); limit.round = Number.MAX_SAFE_INTEGER;
  const restored = engine.restoreGame(engine.serializeGame(limit));
  assert.ok(restored);
  assert.equal(engine.startWave(restored).ok, false, 'do not increment the round beyond precise integers');
});

test('late waves overwhelm the fixed legally earned wave-sixty defenses', (t) => {
  for (const mapId of ['meadow', 'dusk']) {
    for (const round of [90, 120, 150]) {
      const state = checkpoint(`earned-wave60-${mapId}`);
      assert.equal(state.round, 60);
      const roster = state.towers.map(({ id, type, level, invested, x, y }) => ({ id, type, level, invested, x, y }));
      // Deliberately skip waves only in this fixed-defense stress test; grant no money or powers.
      state.round = round - 1;
      const result = measureWave(state);
      assert.ok(result.maxProgress > .75, `${mapId} wave ${round} must penetrate much farther than the old effortless siege`);
      assert.ok(state.lives < 100);
      assert.deepEqual(state.towers.map(({ id, type, level, invested, x, y }) => ({ id, type, level, invested, x, y })), roster);
      t.diagnostic(`${mapId} fixed wave-60 roster vs ${round}: ${result.status}, route ${(result.maxProgress * 100).toFixed(1)}%`);
    }
  }
});

test('an existing earned wave-ninety patrol needs affordable counterplay to survive the next wave', (t) => {
  const frozen = checkpoint('earned-wave90-meadow');
  assert.equal(frozen.round, 90);
  const former = measureWave(frozen, .05);
  assert.ok(former.maxProgress > .75, 'the old 90-wave Hades army previously held wave 91 near 12.6% of the route');
  assert.ok(frozen.lives < 100);
  const state = checkpoint('earned-wave90-meadow');
  assert.equal(state.cash, 27022);
  const hades = state.towers.find((tower) => tower.type === 'hades' && tower.level === 4);
  assert.ok(hades);
  assert.equal(engine.upgradeTower(state, hades.id).ok, true);
  for (const [type, x, y] of [['ice', 156, 492], ['bomb', 348, 492]]) {
    const bought = engine.placeTower(state, type, x, y);
    assert.equal(bought.ok, true);
    for (let level = 0; level < 4; level++) assert.equal(engine.upgradeTower(state, bought.tower.id).ok, true);
  }
  assert.equal(state.cash, 232, 'the complete response costs 26,790 of the 27,022 legitimately saved coins');
  const adapted = measureWave(state, .05);
  assert.equal(state.round, 91);
  assert.equal(state.status, 'ready');
  assert.ok(state.lives > frozen.lives);
  assert.ok(adapted.maxProgress > .5, 'counterplay should still face real late-route pressure');
  t.diagnostic(`Wave 91: existing patrol ${former.status}/${former.lives} lives, adapted ${adapted.status}/${adapted.lives} lives, ${(adapted.maxProgress * 100).toFixed(1)}% route reached`);
});

test('continuing to buy maximum Hades alone no longer clears the late siege effortlessly', (t) => {
  for (const mapId of ['meadow', 'dusk']) {
    const state = engine.createGame(mapId);
    let peak = 0; let firstLeak = null;
    for (let round = 1; round <= 150 && state.status !== 'lost'; round++) {
      investLateCampaign(state);
      const result = measureWave(state);
      if (round <= 60) assert.equal(state.lives, 100, `${mapId}: established early balance changed`);
      else peak = Math.max(peak, result.maxProgress);
      if (state.lives < 100 && firstLeak === null) firstLeak = round;
    }
    assert.ok(firstLeak > 60 && firstLeak <= 100, `${mapId}: the unchanged policy must encounter late pressure`);
    assert.ok(peak > .75);
    assert.ok(state.status === 'lost' || state.lives < 100);
    t.diagnostic(`${mapId}: repeated-Hades policy ${state.status} on ${state.round}, first leak ${firstLeak}, route ${(peak * 100).toFixed(1)}%`);
  }
});
