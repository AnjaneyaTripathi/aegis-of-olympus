import { createHash } from 'node:crypto';

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])]));
  return value;
}

/** Capture actual spawn composition as well as the wave settings, without combat. */
export function earlyWaveFingerprint(engine, mapId) {
  const waves = [];
  for (let round = 1; round <= 60; round++) {
    const state = engine.createGame(mapId);
    state.round = round - 1;
    engine.startWave(state);
    state.wave.nextSpawn = -100000;
    const source = engine.waveInfo(round, mapId);
    const info = Object.fromEntries(['round', 'total', 'interval', 'bonus', 'maxLayer', 'healthScale', 'speedScale', 'layerHealth', 'difficulty'].map((key) => [key, source[key]]));
    info.threats = source.threats.map((threat) => threat.kind);
    const enemies = [];
    while (state.wave.spawned < state.wave.total) {
      const before = state.wave.spawned;
      engine.step(state, 0.000001);
      if (state.wave.spawned === before) throw new Error(`Spawn capture stalled on ${mapId} wave ${round}`);
      for (const enemy of state.bloons) {
        const item = Object.fromEntries(['kind', 'layer', 'maxLayer', 'armorKind', 'shellHp', 'maxShellHp', 'armorReward', 'armorLayers', 'armorRank', 'armorStage', 'fortified', 'layerHp', 'maxLayerHp'].map((key) => [key, enemy[key]]));
        item.movement = Math.round(enemy.distance * 1e12) / 1e12;
        enemies.push(item);
      }
      state.bloons = [];
    }
    waves.push({ info, enemies });
  }
  return createHash('sha256').update(JSON.stringify(canonical(waves))).digest('hex');
}
