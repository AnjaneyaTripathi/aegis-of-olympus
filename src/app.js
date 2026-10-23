import { WIDTH, HEIGHT, TOWERS, MAPS, DEFAULT_MAP_ID, getMap, createGame, placeTower, startWave, upgradeTower, sellTower, step, getTowerStats, getTowerPosition, serializeGame, restoreGame, waveInfo } from './engine.js';
import { drawGame, drawTowerIcon, drawMapPreview } from './renderer.js';

const $ = (selector) => document.querySelector(selector);
const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
// Keep the original storage namespace so the new title preserves every saved defense.
const LEGACY_SAVE_KEY = 'pop-patrol:checkpoint:v1';
const ACTIVE_MAP_KEY = 'pop-patrol:active-map';
const saveKey = (mapId) => `pop-patrol:checkpoint:v3:${mapId}`;
const previousSaveKey = (mapId) => `pop-patrol:checkpoint:v2:${mapId}`;
const sessionCheckpoints = new Map();
const SOUND_KEY = 'pop-patrol:sound';
const towerTypes = Object.keys(TOWERS);
const shortDescriptions = { dart: 'Sun arrows · steady aim', tack: 'Spinning blades · area attack', ice: 'Tidal waves · slows crowds', bomb: 'Forge bombs · breaks armor', super: 'Lightning · rapid strikes', plane: 'Winged flight · sky patrol', fire: 'Sacred fire · melts armor', hades: 'Soul fire · siege breaker' };
const artBackgrounds = { dart: '#f5ead5', tack: '#f4e0dc', ice: '#e0efec', bomb: '#e7e5ec', super: '#e7e8f4', plane: '#f2e4d6', fire: '#f8e5d9', hades: '#e9e0f4' };
const placeNames = { meadow: 'meadow', creek: 'creek', dunes: 'dunes', frost: 'pass', dusk: 'garden' };
const board = $('#board');
const ctx = board.getContext('2d');
const dialogs = [...document.querySelectorAll('dialog')];
const number = new Intl.NumberFormat('en');
let storageAvailable = true;
let game = createGame();
let resumed = false;
let sound = false;
try {
  const preferredMap = localStorage.getItem(ACTIVE_MAP_KEY);
  const mapId = Object.hasOwn(MAPS, preferredMap) ? preferredMap : DEFAULT_MAP_ID;
  game = createGame(mapId);
  const stored = storedPatrol(mapId);
  const restored = stored ? restoreGame(stored) : null;
  if (restored && restored.mapId === mapId) { game = restored; resumed = true; }
  sound = localStorage.getItem(SOUND_KEY) === 'on';
} catch { storageAvailable = false; }

let paused = false;
let speed = 1;
let selectedId = null;
let placing = null;
let pointer = null;
let keyboard = false;
let uiDirty = true;
let inspectorKey = '';
let forecastKey = '';
let toastTimer;
let autoDelay = 3;
let previousTime = 0;
let visualTime = 0;
let lastUiTime = 0;
let lastPopSound = 0;
let audioContext;
let dialogOpener = null;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function announce(message, duration = 2600) {
  clearTimeout(toastTimer);
  $('#toast').textContent = message;
  $('#toast').hidden = false;
  toastTimer = setTimeout(() => { $('#toast').hidden = true; }, duration);
}

function save() {
  const checkpoint = serializeGame(game);
  sessionCheckpoints.set(game.mapId, checkpoint);
  if (!storageAvailable) return;
  try {
    localStorage.setItem(saveKey(game.mapId), JSON.stringify(checkpoint));
    localStorage.setItem(ACTIVE_MAP_KEY, game.mapId);
  }
  catch { storageAvailable = false; }
  updateSaveStatus();
}

function storedPatrol(mapId) {
  return localStorage.getItem(saveKey(mapId)) || localStorage.getItem(previousSaveKey(mapId)) || (mapId === DEFAULT_MAP_ID ? localStorage.getItem(LEGACY_SAVE_KEY) : null);
}

function migrationNotice() {
  if (!game.migrated) return false;
  const count = game.refundedTowers || 0;
  announce(count ? `New routes! ${count} displaced ${count === 1 ? 'god was' : 'gods were'} refunded in full: ${number.format(game.refundedCoins)} coins. Redeploy on open ground.` : 'New routes, new gods, endless waves. Your defense is ready to continue.', 6500);
  delete game.migrated;
  delete game.refundedTowers;
  delete game.refundedCoins;
  return true;
}

function readPatrol(mapId) {
  let saved = sessionCheckpoints.get(mapId);
  if (!saved && storageAvailable) {
    try { saved = storedPatrol(mapId); }
    catch { storageAvailable = false; }
  }
  const restored = saved ? restoreGame(saved) : null;
  return restored?.mapId === mapId ? restored : null;
}

function updateSaveStatus() {
  $('#save-status').textContent = storageAvailable ? 'Each map saves your defense' : 'Saving unavailable in this browser';
}

function unlockAudio() {
  if (!sound) return;
  try {
    audioContext ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
  } catch { sound = false; updateSound(); }
}

function tone(kind = 'pop') {
  if (!sound || !audioContext || audioContext.state !== 'running') return;
  const now = audioContext.currentTime;
  if (kind === 'pop' && now - lastPopSound < 0.065) return;
  if (kind === 'pop') lastPopSound = now;
  const frequencies = { pop: [680, 190], place: [360, 620], upgrade: [580, 1000], start: [300, 540], finish: [660, 990], leak: [150, 80] };
  const [from, to] = frequencies[kind] || frequencies.pop;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  const duration = kind === 'pop' ? 0.055 : 0.17;
  oscillator.type = kind === 'leak' ? 'triangle' : 'sine';
  oscillator.frequency.setValueAtTime(from, now);
  oscillator.frequency.exponentialRampToValueAtTime(to, now + duration);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(kind === 'pop' ? 0.035 : 0.07, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  oscillator.connect(gain); gain.connect(audioContext.destination);
  oscillator.start(now); oscillator.stop(now + duration + 0.01);
  oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
}

function updateSound() {
  const button = $('#sound-button');
  button.innerHTML = icon(sound ? 'sound' : 'muted');
  button.setAttribute('aria-pressed', String(sound));
  button.setAttribute('aria-label', `Turn sound ${sound ? 'off' : 'on'}`);
  button.title = `Turn sound ${sound ? 'off' : 'on'} (M)`;
}

function toggleSound() {
  sound = !sound;
  unlockAudio();
  updateSound();
  try { localStorage.setItem(SOUND_KEY, sound ? 'on' : 'off'); } catch { /* Optional preference. */ }
  if (sound) tone('place');
}

function modalOpen() { return dialogs.some((dialog) => dialog.open); }

function openDialog(dialog) {
  if (modalOpen()) return;
  dialogOpener = document.activeElement;
  dialog.showModal();
}

for (const dialog of dialogs) {
  dialog.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', () => dialog.close()));
  dialog.addEventListener('close', () => {
    previousTime = performance.now();
    dialogOpener?.focus({ preventScroll: true });
    uiDirty = true;
  });
}

function replaceGame(nextGame) {
  game = nextGame;
  paused = false; placing = null; selectedId = null; pointer = null;
  keyboard = false; autoDelay = 3; inspectorKey = ''; forecastKey = ''; speed = 1;
  $('#auto-wave').checked = false;
  $('#pause-overlay').hidden = true;
  clearTimeout(toastTimer); $('#toast').hidden = true;
  dialogs.forEach((dialog) => { if (dialog.open) dialog.close(); });
  updateSpeed(); save(); updateUi();
  updateMapHeading();
  board.focus({ preventScroll: true });
}

function resetGame() { replaceGame(createGame(game.mapId)); }

function updateMapHeading() {
  const map = getMap(game.mapId);
  $('#map-name').textContent = map.name;
  $('#map-button').setAttribute('aria-label', `Change map. Current map: ${map.name}`);
  $('h1').innerHTML = `Defend the <span>${placeNames[map.id]}.</span>`;
  $('.game-card').setAttribute('aria-label', `${map.name} defense game`);
  board.setAttribute('aria-label', `${map.name} battlefield. Choose a god with keys 1 to ${towerTypes.length}, then click open ground to place. Use arrow keys and Enter for keyboard placement.`);
}

function showMaps() {
  for (const button of document.querySelectorAll('.map-card')) {
    const mapId = button.dataset.map;
    const current = mapId === game.mapId;
    button.classList.toggle('current-map', current);
    button.setAttribute('aria-pressed', String(current));
    const label = button.querySelector('.map-progress');
    const state = current ? game : readPatrol(mapId);
    label.textContent = current ? 'Defending here' : state?.status === 'lost' ? 'Give it another go' : state ? `Continue at wave ${number.format(state.round + 1)}` : 'Start a new defense';
  }
  openDialog($('#map-dialog'));
}

function switchMap(mapId) {
  if (!Object.hasOwn(MAPS, mapId)) return;
  if (mapId === game.mapId) { $('#map-dialog').close(); return; }
  save();
  replaceGame(readPatrol(mapId) || createGame(mapId));
  if (!migrationNotice()) announce(`Welcome to ${getMap(mapId).name}.`, 2400);
  if (game.status === 'lost') setTimeout(showResult, 0);
}

function createMapChooser() {
  $('#map-list').innerHTML = Object.values(MAPS).map((map) => `<button class="map-card" data-map="${map.id}" aria-pressed="false"><span class="map-preview"><canvas width="450" height="300" aria-hidden="true"></canvas><span class="map-difficulty">${map.difficulty}</span></span><span class="map-card-copy"><strong>${map.name}</strong><span class="map-description">${map.description}</span><span class="map-card-footer"><span class="map-progress">Start a new defense</span>${icon('arrow')}</span></span></button>`).join('');
  document.querySelectorAll('.map-card').forEach((button) => {
    drawMapPreview(button.querySelector('canvas'), button.dataset.map);
    button.addEventListener('click', () => switchMap(button.dataset.map));
  });
}

function chooseTower(type, viaKeyboard = false) {
  if (game.status === 'lost') return;
  if (TOWERS[type].cost > game.cash) { announce(`You need ${TOWERS[type].cost - game.cash} more coins for ${TOWERS[type].name}.`); return; }
  unlockAudio();
  placing = placing === type && !viaKeyboard ? null : type;
  selectedId = null;
  keyboard = viaKeyboard;
  if (viaKeyboard) {
    pointer ??= { ...getMap(game.mapId).start };
    board.focus({ preventScroll: true });
  }
  updateUi();
}

function cancelPlacement() { placing = null; selectedId = null; updateUi(); }

function interact(x, y, keepPlacing = false) {
  if (paused || modalOpen()) return;
  unlockAudio();
  if (placing) {
    const result = placeTower(game, placing, x, y);
    if (!result.ok) { announce(result.reason); return; }
    selectedId = result.tower.id;
    if (!keepPlacing || game.cash < TOWERS[placing].cost) placing = null;
    tone('place'); save(); autoDelay = 3;
    announce(`${TOWERS[result.tower.type].name} stands with Olympus.`, 1500);
  } else {
    const hit = game.towers.map((tower) => {
      const position = getTowerPosition(tower, game.time);
      const distance = Math.min(Math.hypot(tower.x - x, tower.y - y), Math.hypot(position.x - x, position.y - y));
      return { tower, distance };
    }).filter(({ distance }) => distance <= 23).sort((a, b) => a.distance - b.distance)[0];
    selectedId = hit?.tower.id ?? null;
  }
  updateUi();
}

function sendWave() {
  unlockAudio();
  if (game.status === 'lost') { openDialog($('#restart-dialog')); return; }
  if (game.status === 'running') { togglePause(); return; }
  if (!game.towers.length) { announce('Place a god on open ground first.'); return; }
  const result = startWave(game);
  if (result.ok) {
    paused = false; autoDelay = 3;
    tone('start'); save(); updateUi();
  } else announce(result.reason);
}

function togglePause() {
  if (game.status !== 'running') return;
  paused = !paused;
  $('#pause-overlay').hidden = !paused;
  updateUi();
}

function updateSpeed() {
  $('#speed-button').innerHTML = `${icon('speed')}<span>${speed}×</span>`;
  $('#speed-button').setAttribute('aria-label', `Game speed: ${speed} times. Click to change.`);
}
function cycleSpeed() { speed = speed === 1 ? 2 : speed === 2 ? 3 : 1; updateSpeed(); }

function showResult() {
  $('#result-eyebrow').textContent = 'THE CURSE BROKE THROUGH';
  $('#result-title').textContent = 'Even legends try again.';
  $('#result-description').textContent = `You reached wave ${number.format(game.round)} in ${getMap(game.mapId).name}. Cover the loops, upgrade your gods, and bring fire or forge bombs for bronze armor.`;
  $('#result-round').textContent = number.format(Math.max(0, game.round - 1));
  $('#result-pops').textContent = number.format(game.pops);
  $('#result-symbol').textContent = '↻';
  openDialog($('#result-dialog'));
}

function createShop() {
  $('#tower-shop').innerHTML = towerTypes.map((type, index) => {
    const tower = TOWERS[type];
    return `<button class="tower-card" data-type="${type}" aria-label="${tower.name}, ${tower.cost} coins. ${tower.description}" aria-pressed="false" title="${tower.description} (Key ${index + 1})"><span class="tower-key">${index + 1}</span><span class="tower-art" style="--art-bg:${artBackgrounds[type]}"><canvas width="98" height="98" aria-hidden="true"></canvas></span><span class="tower-copy"><strong>${tower.name}</strong><span>${shortDescriptions[type]}</span></span><span class="tower-price">${icon('coin')}${number.format(tower.cost)}</span></button>`;
  }).join('');
  document.querySelectorAll('.tower-card').forEach((button) => {
    drawTowerIcon(button.querySelector('canvas'), button.dataset.type);
    button.addEventListener('click', () => chooseTower(button.dataset.type));
  });
}

function updateInspector() {
  const tower = game.towers.find((candidate) => candidate.id === selectedId);
  const key = tower ? `${tower.id}:${tower.level}` : placing ? `placing:${placing}` : `idle:${game.round}:${game.status}`;
  if (key !== inspectorKey) {
    inspectorKey = key;
    if (tower) {
      const base = TOWERS[tower.type];
      const stats = getTowerStats(tower);
      const upgrade = base.upgrades[tower.level];
      const powers = [];
      if (stats.targets > 1) powers.push(`${stats.targets} enemies per volley`);
      if (stats.splash) powers.push(`${stats.splash} blast radius`);
      if (stats.bossDamage > 1) powers.push(`${stats.bossDamage}× damage vs giants`);
      if (stats.burnDps) powers.push(`${stats.burnDps} burn damage / sec`);
      if (stats.slowFactor < 1) powers.push(`${Math.round((1 - stats.slowFactor) * 100)}% slow`);
      $('#inspector').innerHTML = `<div class="selected-heading"><h3>${base.name} on guard</h3><span class="level-badge">Tier ${tower.level} / ${base.upgrades.length}</span></div><p>${tower.level ? base.upgrades[tower.level - 1].description : base.description}</p><div class="selected-stats"><span><strong>${stats.range}</strong>range</span><span><strong>${stats.damage}</strong>damage</span><span><strong id="tower-pops">${number.format(tower.pops)}</strong>renown</span></div>${powers.length ? `<p class="divine-powers">${powers.join(' · ')}</p>` : ''}${upgrade ? `<button id="upgrade-button" class="upgrade-button">${icon('up')}<span><strong>${upgrade.name}</strong><small>Upgrade to tier ${tower.level + 1}</small></span><b>${number.format(upgrade.cost)} coins</b></button><p class="upgrade-description">${upgrade.description}</p>` : '<div class="max-level">✦ Fully upgraded. Fully committed.</div>'}<button id="sell-button" class="sell-button">Recall god for ${number.format(Math.floor(tower.invested * 7 / 10))} coins</button>`;
      $('#upgrade-button')?.addEventListener('click', () => {
        const result = upgradeTower(game, selectedId);
        if (result.ok) { unlockAudio(); tone('upgrade'); save(); autoDelay = 3; updateUi(); $('#upgrade-button')?.focus({ preventScroll: true }); }
        else announce(result.reason);
      });
      $('#sell-button').addEventListener('click', () => {
        const result = sellTower(game, selectedId);
        if (result.ok) { selectedId = null; save(); autoDelay = 3; updateUi(); board.focus({ preventScroll: true }); announce(`Back in the bank: ${result.refund} coins.`); }
        else announce(result.reason);
      });
    } else if (placing) {
      $('#inspector').innerHTML = `<div class="inspector-idle">${icon('target')}<div><h3>A spot for ${TOWERS[placing].name}</h3><p>${TOWERS[placing].description}</p></div></div><div class="field-note">${icon('leaf')}<span>${placing === 'plane' ? 'Place a shrine on open ground. Hermes flies above it.' : 'Find open ground. Keep paths, water, and rocks clear.'}</span></div>`;
    } else {
      $('#inspector').innerHTML = `<div class="inspector-idle">${icon('target')}<div><h3>A little planning goes a long way.</h3><p>Cover several bends and mix divine powers. Upgrade early: the curse grows stronger with every wave.</p></div></div><div class="field-note">${icon('leaf')}<span id="next-wave-note"></span></div>`;
      $('#next-wave-note').textContent = waveInfo(game.round + (game.status === 'ready' ? 1 : 0), game.mapId).description;
    }
  }
  if (tower) {
    $('#tower-pops').textContent = number.format(tower.pops);
    const upgrade = TOWERS[tower.type].upgrades[tower.level];
    const ended = game.status === 'lost';
    if (upgrade) $('#upgrade-button').disabled = game.cash < upgrade.cost || ended;
    $('#sell-button').disabled = ended;
  }
}

function updateForecast() {
  const round = Math.max(1, game.round + (game.status === 'ready' ? 1 : 0));
  const key = `${round}:${game.status}`;
  if (key === forecastKey) return;
  forecastKey = key;
  const wave = waveInfo(round, game.mapId);
  const threats = wave.threats || [];
  $('#forecast-label').textContent = game.status === 'running' ? 'ON THE PATH' : 'NEXT WAVE';
  $('#forecast-types').innerHTML = threats.length ? threats.map(({ kind, name, hint }) => `<span class="threat-chip threat-${kind}" title="${hint}"><span class="threat-mark" aria-hidden="true"></span>${name}</span>`).join('') : '<span class="forecast-normal">Restless Shades approach.</span>';
  const hints = round > 60
    ? [wave.description, ...threats.filter(({ kind }) => kind === 'harpy' || kind === 'titan').map(({ hint }) => hint)]
    : threats.map(({ hint }) => hint);
  $('#forecast-hint').textContent = hints.length ? hints.join(' · ') : 'Waves continue endlessly, growing tougher as you go.';
  $('#wave-intel').hidden = game.status === 'lost';
}

function updateUi() {
  $('#lives').textContent = number.format(game.lives);
  $('#cash').textContent = number.format(game.cash);
  $('#round').textContent = String(game.round + (game.status === 'ready' ? 1 : 0)).padStart(2, '0');
  $('#pops').textContent = number.format(game.pops);
  $('.pops-stat').setAttribute('aria-label', `Renown: ${number.format(game.pops)}`);
  const ended = game.status === 'lost';
  for (const button of document.querySelectorAll('.tower-card')) {
    button.disabled = game.cash < TOWERS[button.dataset.type].cost || ended;
    button.classList.toggle('selected', placing === button.dataset.type);
    button.setAttribute('aria-pressed', String(placing === button.dataset.type));
  }
  $('#intro-hint').hidden = game.towers.length > 0 || game.round > 0 || !!placing;
  $('#placement-banner').hidden = !placing;
  if (placing) $('#placement-text').textContent = placing === 'plane' ? 'Place Hermes’ shrine on open ground' : `Place ${TOWERS[placing].name} on open ground`;
  $('#wave-dot').classList.toggle('running', game.status === 'running' && !paused);
  const button = $('#start-button');
  button.disabled = game.status === 'ready' && !game.towers.length;
  button.title = 'Start wave or pause (Space)';
  if (game.status === 'running') {
    button.innerHTML = `<span>${paused ? 'Resume' : 'Pause'}</span>${icon(paused ? 'play' : 'pause')}`;
    $('#wave-title').textContent = paused ? 'Battle paused' : `Wave ${game.round} is on its way`;
    $('#wave-subtitle').textContent = paused ? 'Take your time. We’ll be here.' : `${number.format(game.wave.remaining)} ${game.wave.remaining === 1 ? 'enemy' : 'enemies'} still advancing.`;
  } else if (ended) {
    button.innerHTML = `<span>New defense</span>${icon('reset')}`;
    $('#wave-title').textContent = 'Olympus needs another hero.';
    $('#wave-subtitle').textContent = `You made it to wave ${number.format(game.round)}.`;
  } else {
    button.innerHTML = `<span>Send wave ${game.round + 1}</span>${icon('play')}`;
    $('#wave-title').textContent = game.round ? `Wave ${game.round} cleared. Nice work!` : 'Ready when you are';
    $('#wave-subtitle').textContent = $('#auto-wave').checked && game.round > 0 && game.towers.length ? `Next wave in ${Math.max(1, Math.ceil(autoDelay))}…` : game.towers.length ? `${number.format(waveInfo(game.round + 1, game.mapId).total)} enemies ahead. Hold the line.` : 'Call on your first god to get started.';
  }
  const progress = game.wave.total ? (game.wave.total - game.wave.remaining) / game.wave.total : 0;
  $('#wave-progress-fill').style.width = `${Math.max(0, Math.min(100, progress * 100))}%`;
  $('#pause-overlay').hidden = !paused || game.status !== 'running';
  updateInspector(); updateForecast(); updateSaveStatus(); uiDirty = false;
}

function eventPoint(event) {
  const rect = board.getBoundingClientRect();
  return { x: (event.clientX - rect.left) * WIDTH / rect.width, y: (event.clientY - rect.top) * HEIGHT / rect.height };
}
board.addEventListener('pointermove', (event) => { if (event.pointerType !== 'touch') { pointer = eventPoint(event); keyboard = false; } });
board.addEventListener('pointerleave', () => { if (!keyboard) pointer = null; });
board.addEventListener('click', (event) => {
  pointer = eventPoint(event); keyboard = false;
  interact(pointer.x, pointer.y, event.shiftKey);
});
board.addEventListener('contextmenu', (event) => { event.preventDefault(); cancelPlacement(); });
board.addEventListener('keydown', (event) => {
  if (modalOpen() || paused) return;
  const movement = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[event.key];
  if (movement) {
    event.preventDefault(); keyboard = true; pointer ??= { ...getMap(game.mapId).start };
    const amount = event.shiftKey ? 5 : 20;
    pointer.x = Math.min(WIDTH - 18, Math.max(18, pointer.x + movement[0] * amount));
    pointer.y = Math.min(HEIGHT - 18, Math.max(18, pointer.y + movement[1] * amount));
  }
  if (event.key === 'Enter') {
    event.preventDefault(); keyboard = true; pointer ??= { ...getMap(game.mapId).start };
    interact(pointer.x, pointer.y, event.shiftKey);
  }
});

document.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.repeat || modalOpen()) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName) || event.target.isContentEditable) return;
  const key = event.key.toLowerCase();
  if (key >= '1' && key <= String(towerTypes.length)) { event.preventDefault(); chooseTower(towerTypes[Number(key) - 1], true); }
  else if (key === 'escape') { cancelPlacement(); board.focus({ preventScroll: true }); }
  else if (key === ' ' && event.target.tagName !== 'BUTTON') { event.preventDefault(); sendWave(); }
  else if (key === 'f') cycleSpeed();
  else if (key === 'm') toggleSound();
  else if (key === 'r') openDialog($('#restart-dialog'));
});

$('#help-button').addEventListener('click', () => openDialog($('#help-dialog')));
$('#map-button').addEventListener('click', showMaps);
$('#restart-button').addEventListener('click', () => openDialog($('#restart-dialog')));
$('#confirm-restart').addEventListener('click', resetGame);
$('#play-again').addEventListener('click', resetGame);
$('#sound-button').addEventListener('click', toggleSound);
$('#start-button').addEventListener('click', sendWave);
$('#resume-button').addEventListener('click', togglePause);
$('#speed-button').addEventListener('click', cycleSpeed);
$('#cancel-placement').addEventListener('click', cancelPlacement);
$('#auto-wave').addEventListener('change', () => { autoDelay = 3; updateUi(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (game.status === 'running' && !paused) togglePause();
    save();
  }
  previousTime = performance.now();
});
window.addEventListener('pagehide', save);

function resizeCanvas() {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  board.width = WIDTH * ratio; board.height = HEIGHT * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}
window.addEventListener('resize', resizeCanvas);

function frame(now) {
  const dt = previousTime ? Math.min((now - previousTime) / 1000, .1) : 0;
  previousTime = now;
  if (!document.hidden && !paused && !modalOpen()) {
    visualTime += dt;
    const oldStatus = game.status; const oldPops = game.pops; const oldLives = game.lives;
    step(game, dt * speed);
    if (game.pops > oldPops) tone('pop');
    if (game.lives < oldLives) tone('leak');
    if (oldStatus === 'running' && game.status !== 'running') {
      autoDelay = 3; uiDirty = true; save();
      if (game.status === 'ready') { tone('finish'); announce(`${game.round % 10 === 0 ? 'A legendary milestone! ' : ''}Wave ${game.round} cleared. +${number.format(waveInfo(game.round, game.mapId).bonus)} coins.`, 2700); }
      else { placing = null; showResult(); }
    }
    if (game.status === 'ready' && game.round > 0 && game.towers.length && $('#auto-wave').checked) {
      autoDelay -= dt;
      if (autoDelay <= 0) sendWave();
    }
  }
  if (!document.hidden) {
    drawGame(ctx, game, { selectedId, placing, pointer, keyboard, time: reducedMotion ? 0 : visualTime });
    if (uiDirty || now - lastUiTime > 120) { updateUi(); lastUiTime = now; }
  }
  requestAnimationFrame(frame);
}

createShop(); createMapChooser(); resizeCanvas(); updateSound(); updateSpeed(); updateUi(); updateMapHeading();
if (resumed) {
  const migrated = game.migrated;
  if (migrated) { save(); migrationNotice(); }
  if (game.status === 'lost') showResult();
  else if (!migrated) announce(`Welcome back. Your defense is ready for wave ${game.round + 1}.`, 3500);
}
requestAnimationFrame(frame);
