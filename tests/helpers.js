import assert from 'node:assert/strict';
import { WIDTH, HEIGHT, TOWERS, getMap, getPathLength, getTowerStats, createGame, canPlace, placeTower, upgradeTower, startWave, step, waveInfo } from '../src/engine.js';

export function pointAt(mapId, distance) {
  const path = getMap(mapId).path;
  let remaining = distance;
  for (let index = 1; index < path.length; index++) {
    const [x1, y1] = path[index - 1];
    const [x2, y2] = path[index];
    const length = Math.hypot(x2 - x1, y2 - y1);
    if (remaining <= length) return { x: x1 + (x2 - x1) * remaining / length, y: y1 + (y2 - y1) * remaining / length };
    remaining -= length;
  }
  throw new Error('Fixture lies beyond the path');
}

export function fixtureBloon(mapId, id, distance, layer = 7, extra = {}) {
  return {
    id, distance, layer, maxLayer: layer, kind: 'normal', shellHp: 0, maxShellHp: 0,
    slowTime: 0, slowFactor: 1, burnTime: 0,
    ...pointAt(mapId, distance), ...extra,
  };
}

export function finishWave(state, maxSeconds = 300) {
  for (let elapsed = 0; state.status === 'running' && elapsed < maxSeconds; elapsed += 0.25) step(state, 0.25);
  assert.notEqual(state.status, 'running', `${state.mapId} round ${state.round} exceeded ${maxSeconds} simulated seconds`);
}

export function attackFixture(type, extra = {}) {
  const state = createGame();
  state.cash = Math.max(state.cash, TOWERS[type].cost);
  let site;
  const range = TOWERS[type].range;
  for (let distance = 120; distance < getPathLength(state.mapId) - 400 && !site; distance += 20) {
    const target = pointAt(state.mapId, distance);
    const neighbor = pointAt(state.mapId, distance + 10);
    for (let y = 30; y < HEIGHT - 30 && !site; y += 10) {
      for (let x = 30; x < WIDTH - 30; x += 10) {
        if (Math.hypot(x - target.x, y - target.y) < range - 12
          && Math.hypot(x - neighbor.x, y - neighbor.y) < range - 12
          && canPlace(state, type, x, y).ok) { site = { x, y, distance }; break; }
      }
    }
  }
  assert.ok(site, `find a real attack site for ${type}`);
  const purchase = placeTower(state, type, site.x, site.y);
  assert.equal(purchase.ok, true);
  assert.equal(startWave(state).ok, true);
  state.wave.spawned = state.wave.total;
  const target = fixtureBloon(state.mapId, 1001, site.distance, 7, extra);
  state.bloons = [target];
  return { state, tower: purchase.tower, target, distance: site.distance };
}

export function distantBloon(state, tower, id = 1003, layer = 7) {
  for (let distance = 100; distance < getPathLength(state.mapId) - 200; distance += 50) {
    const point = pointAt(state.mapId, distance);
    if (Math.hypot(point.x - tower.x, point.y - tower.y) > TOWERS[tower.type].range + 220) {
      return fixtureBloon(state.mapId, id, distance, layer);
    }
  }
  throw new Error('No distant balloon fixture found');
}

const pathSamples = new Map();
export function bestBuildSpot(state, type, spreadFire = false) {
  if (!pathSamples.has(state.mapId)) {
    const samples = [];
    for (let distance = 20; distance < getPathLength(state.mapId); distance += 20) samples.push(pointAt(state.mapId, distance));
    pathSamples.set(state.mapId, samples);
  }
  const range = TOWERS[type].range + (type === 'plane' ? 50 : 0);
  let best = null;
  for (let y = 36; y <= HEIGHT - 36; y += 24) {
    for (let x = 36; x <= WIDTH - 36; x += 24) {
      if (!canPlace(state, type, x, y).ok) continue;
      const score = pathSamples.get(state.mapId).reduce((sum, point) => {
        if (Math.hypot(point.x - x, point.y - y) > range) return sum;
        const alreadyBurning = spreadFire && state.towers.some((tower) => tower.type === 'fire'
          && Math.hypot(point.x - tower.x, point.y - tower.y) <= getTowerStats(tower).range);
        return sum + (alreadyBurning ? 0.1 : 1);
      }, 0);
      if (!best || score > best.score) best = { x, y, score };
    }
  }
  return best;
}

export function investForCampaign(state) {
  const roster = ['dart', 'bomb', 'fire', 'plane', 'super', 'ice', 'bomb', 'fire', 'super', 'bomb'];
  if (state.towers.length >= 3) {
    for (const tower of state.towers) {
      while (tower.level < 3 && state.cash >= TOWERS[tower.type].upgrades[tower.level].cost) {
        assert.equal(upgradeTower(state, tower.id).ok, true);
      }
    }
  }
  const type = roster[state.towers.length % roster.length];
  if (state.cash >= TOWERS[type].cost) {
    const spot = bestBuildSpot(state, type);
    assert.ok(spot, `${state.mapId} has room for another defender`);
    assert.equal(placeTower(state, type, spot.x, spot.y).ok, true);
  }
}

const optimizedPlans = new WeakMap();
export function investOptimizedCampaign(state) {
  let plan = optimizedPlans.get(state);
  if (!plan) {
    plan = {
      index: 0,
      actions: [
        ['buy', 'fire'], ['upgrade', 0], ['buy', 'bomb'], ['upgrade', 0],
        ['buy', 'ice'], ['upgrade', 2], ['upgrade', 2], ['upgrade', 0],
        ['upgrade', 1], ['upgrade', 1], ['upgrade', 1], ['buy', 'fire'],
        ['upgrade', 3], ['upgrade', 3], ['upgrade', 3], ['buy', 'bomb'],
        ['upgrade', 4], ['upgrade', 4], ['upgrade', 4], ['upgrade', 2],
      ],
    };
    optimizedPlans.set(state, plan);
  }
  while (true) {
    if (plan.index >= plan.actions.length) {
      const index = state.towers.length;
      plan.actions.push(['buy', index % 2 ? 'bomb' : 'fire'], ['upgrade', index], ['upgrade', index], ['upgrade', index]);
    }
    const [action, value] = plan.actions[plan.index];
    if (action === 'buy') {
      if (state.cash < TOWERS[value].cost) return;
      const spot = bestBuildSpot(state, value, value === 'fire');
      if (!spot) return;
      assert.equal(placeTower(state, value, spot.x, spot.y).ok, true);
    } else {
      const tower = state.towers[value];
      assert.ok(tower.level < 3, 'the original optimized baseline is explicitly capped at level three');
      if (state.cash < TOWERS[tower.type].upgrades[tower.level].cost) return;
      assert.equal(upgradeTower(state, tower.id).ok, true);
    }
    plan.index += 1;
  }
}

const latePlans = new WeakMap();
export function investLateCampaign(state) {
  let plan = latePlans.get(state);
  if (!plan) {
    plan = {
      index: 0,
      actions: [
        ['buy', 'fire'], ['upgrade', 0], ['buy', 'bomb'], ['upgrade', 0],
        ['buy', 'ice'], ['upgrade', 2], ['upgrade', 2], ['upgrade', 0],
        ['upgrade', 1], ['upgrade', 1], ['upgrade', 1], ['buy', 'hades'],
        ['upgrade', 0], ['upgrade', 2], ['upgrade', 2], ['upgrade', 3],
        ['upgrade', 3], ['upgrade', 1], ['upgrade', 0], ['upgrade', 2],
        ['upgrade', 3], ['upgrade', 1], ['upgrade', 3], ['upgrade', 3],
      ],
    };
    latePlans.set(state, plan);
  }
  while (true) {
    if (plan.index >= plan.actions.length) {
      const index = state.towers.length;
      plan.actions.push(['buy', 'hades'], ...Array.from({ length: 5 }, () => ['upgrade', index]));
    }
    const [action, value] = plan.actions[plan.index];
    if (action === 'buy') {
      if (state.cash < TOWERS[value].cost) return;
      const spot = bestBuildSpot(state, value, value === 'fire');
      if (!spot) return;
      assert.equal(placeTower(state, value, spot.x, spot.y).ok, true);
    } else {
      const tower = state.towers[value];
      assert.ok(tower.level < 5);
      if (state.cash < TOWERS[tower.type].upgrades[tower.level].cost) return;
      assert.equal(upgradeTower(state, tower.id).ok, true);
    }
    plan.index += 1;
  }
}

/** Record the former strategy without requiring it to survive the harder siege. */
export function traceCampaign(mapId = 'meadow', rounds = 31, invest = investForCampaign) {
  const state = createGame(mapId);
  let firstLeakRound = null;
  const history = [];
  for (let round = 1; round <= rounds; round++) {
    invest(state);
    const cashBefore = state.cash; const popsBefore = state.pops;
    assert.equal(startWave(state).ok, true);
    finishWave(state);
    assert.equal(state.round, round);
    if (state.lives < 100 && firstLeakRound === null) firstLeakRound = round;
    history.push({ round, lives: state.lives, cash: state.cash, towers: state.towers.length, status: state.status });
    if (state.status === 'lost') break;
    assert.equal(state.status, 'ready');
    assert.equal(state.cash - cashBefore, state.pops - popsBefore + waveInfo(round, state.mapId).bonus);
  }
  return { state, firstLeakRound, history };
}

/** A reproducible patrol funded exclusively by starting money, pops, and wave bonuses. */
export function playCampaign(mapId = 'meadow', rounds = 31) {
  const { state } = traceCampaign(mapId, rounds, investOptimizedCampaign);
  assert.equal(state.status, 'ready', `${mapId}: earned-income defense failed on wave ${state.round}`);
  assert.equal(state.round, rounds);
  return state;
}

export function playLateCampaign(mapId = 'meadow', rounds = 50) {
  const { state } = traceCampaign(mapId, rounds, investLateCampaign);
  assert.equal(state.status, 'ready', `${mapId}: late-game defense failed on wave ${state.round}`);
  assert.equal(state.round, rounds);
  return state;
}
