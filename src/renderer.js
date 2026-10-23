import { TOWERS, getTowerStats, getTowerPosition, canPlace } from './engine.js';
import { WIDTH, HEIGHT, ROAD_WIDTH, getMap } from './maps.js';

const COLORS = {
  ink: '#2e503c', grass: '#accd78', sand: '#f1dbab', sandEdge: '#b4bc77',
  red: '#f66360', blue: '#50b5e9', green: '#6ac679', yellow: '#f6cf56',
  pink: '#ef82ba', navy: '#434f6b', purple: '#a080df',
};
const SPIRIT_COLORS = ['', COLORS.red, COLORS.blue, COLORS.green, COLORS.yellow, COLORS.pink, COLORS.navy, COLORS.purple];
const backgrounds = new Map();
const TOWER_SCALE = .72;
const ENEMY_SCALE = .72;

function tint(hex, amount) {
  const color = hex.replace('#', '');
  const target = amount < 0 ? 0 : 255; const factor = Math.abs(amount);
  const components = [0, 2, 4].map(offset => {
    const value = parseInt(color.slice(offset, offset + 2), 16);
    return Math.round(value + (target - value) * factor).toString(16).padStart(2, '0');
  });
  return `#${components.join('')}`;
}

function circle(ctx, x, y, radius, fill, stroke, lineWidth = 1) {
  ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
}

function ellipse(ctx, x, y, rx, ry, fill, stroke, lineWidth = 1, rotation = 0) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
}

function line(ctx, points, color, width = 2) {
  ctx.beginPath(); points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
}

function polygon(ctx, points, fill, stroke, width = 1) {
  ctx.beginPath(); points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.stroke(); }
}

function roundRect(ctx, x, y, w, h, radius, fill, stroke, lineWidth = 1) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, radius);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
}

function rng(seed = 7319) {
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
}

function pathDistance(x, y, path) {
  let nearest = Infinity;
  for (let index = 1; index < path.length; index += 1) {
    const [ax, ay] = path[index - 1]; const [bx, by] = path[index];
    const dx = bx - ax; const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    nearest = Math.min(nearest, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return nearest;
}

function tuft(ctx, x, y, size, color) {
  line(ctx, [[x - size * .7, y], [x - size, y - size * .7], [x, y], [x + size * .2, y - size], [x + size * .3, y], [x + size, y - size * .5]], color, 1.5);
}

function flower(ctx, x, y, color, size = 2.1) {
  for (let i = 0; i < 5; i += 1) circle(ctx, x + Math.cos(i * 1.256) * size, y + Math.sin(i * 1.256) * size, size * .8, color);
  circle(ctx, x, y, size * .65, '#edbd4c');
}

function rock(ctx, x, y, size, shade = '#a3aa8a') {
  ellipse(ctx, x + 1, y + 3, size, size * .55, '#55754822');
  polygon(ctx, [[x - size, y + 1], [x - size * .65, y - size * .65], [x + size * .3, y - size * .8], [x + size, y], [x + size * .45, y + size * .4], [x - size * .5, y + size * .4]], shade);
  line(ctx, [[x - size * .55, y - size * .4], [x + size * .15, y - size * .55]], '#ffffff44', 1.4);
}

function tree(ctx, x, y, scale = 1, variation = 0, foliage = '#69a65f', snowy = false) {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  ellipse(ctx, 11, 17, 31, 13, '#52794927', null, 1, -.2);
  roundRect(ctx, -5, -14, 11, 35, 4, '#94794f');
  line(ctx, [[-1, 10], [-1, -8]], '#bc9964', 3);
  const base = tint(foliage, variation ? .07 : 0);
  const shades = [tint(base, -.17), base, tint(base, .18)];
  circle(ctx, 0, -21, 30, shades[0]);
  circle(ctx, -17, -24, 21, shades[1]); circle(ctx, 15, -23, 23, shades[1]);
  circle(ctx, 1, -41, 23, shades[1]); circle(ctx, -6, -41, 18, shades[2]);
  circle(ctx, -19, -29, 12, shades[2]); circle(ctx, 13, -27, 15, shades[2]);
  line(ctx, [[-17, -45], [-12, -49], [-7, -50]], `${tint(base, .45)}80`, 3);
  circle(ctx, 15, -13, 3, '#b8d48b66'); circle(ctx, -26, -21, 2, '#b8d48b88');
  if (snowy) {
    ellipse(ctx, -6, -50, 15, 8, '#ecf8f0'); ellipse(ctx, -20, -34, 12, 5, '#e6f5ed');
    ellipse(ctx, 14, -33, 13, 6, '#e6f5ed');
  }
  ctx.restore();
}

function bush(ctx, x, y, scale = 1, foliage = '#83b363') {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  ellipse(ctx, 2, 5, 22, 8, '#5c814526');
  circle(ctx, -11, 0, 11, tint(foliage, -.08)); circle(ctx, 9, 0, 13, tint(foliage, -.14)); circle(ctx, -1, -7, 13, foliage);
  circle(ctx, -5, -12, 6, tint(foliage, .15)); circle(ctx, 14, -4, 2.5, '#e5c86c');
  ctx.restore();
}

function pond(ctx, obstacle, theme) {
  ctx.save(); ctx.translate(obstacle.x, obstacle.y); ctx.scale(obstacle.rx / 72, obstacle.ry / 44);
  ellipse(ctx, 2, 6, 79, 49, `${tint(theme.grass, -.15)}88`); ellipse(ctx, 0, 0, 76, 47, tint(theme.sand, .06));
  ellipse(ctx, 0, -1, 71, 43, tint(theme.water, -.08)); ellipse(ctx, 0, -5, 68, 36, theme.water);
  ctx.beginPath(); ctx.ellipse(-2, -7, 57, 28, -.06, Math.PI * 1.1, Math.PI * 1.8);
  ctx.strokeStyle = '#a1e2ce'; ctx.lineWidth = 3; ctx.stroke();
  line(ctx, [[-36, 3], [-17, 3]], '#c5ead68c', 2); line(ctx, [[3, 16], [25, 16]], '#b8ead684', 2);
  line(ctx, [[16, -20], [29, -20]], '#c4efe09c', 2);
  const stones = [[-66, 18, 9], [-53, 34, 10], [-38, 41, 7], [62, 20, 8], [70, -2, 8], [58, -29, 9], [46, -36, 7]];
  for (const [x, y, r] of stones) rock(ctx, x, y, r, '#a5b3a0');
  for (const [x, y, r] of [[-32, -13, 10], [33, 5, 12]]) {
    ellipse(ctx, x, y + 2, r + 1, r * .58, '#328c8355');
    ctx.beginPath(); ctx.ellipse(x, y, r, r * .58, -.2, .3, Math.PI * 2 - .3); ctx.lineTo(x, y); ctx.closePath(); ctx.fillStyle = '#61a864'; ctx.fill();
    line(ctx, [[x - r * .5, y], [x + r * .2, y - 2]], '#91c778', 1);
  }
  flower(ctx, 35, 2, '#ffe0de', 2.9);
  for (let i = 0; i < 6; i += 1) {
    const x = -57 + i * 4; const y = -22 + Math.sin(i) * 4;
    line(ctx, [[x, y + 10], [x - 2, y - 9 - (i % 3) * 3]], '#62955a', 2);
    if (i % 2 === 0) line(ctx, [[x - 2, y - 8], [x - 2, y - 16]], '#997852', 3);
  }
  ctx.restore();
}

function boulder(ctx, obstacle, theme) {
  const { x, y, rx, ry } = obstacle;
  ellipse(ctx, x + 3, y + 5, rx + 2, ry + 2, '#49685524');
  const shade = tint(theme.foliage, .45);
  polygon(ctx, [[x - rx, y + ry * .25], [x - rx * .78, y - ry * .66], [x - rx * .12, y - ry], [x + rx * .72, y - ry * .65], [x + rx, y + ry * .15], [x + rx * .52, y + ry * .88], [x - rx * .55, y + ry]], shade, tint(shade, -.18), 1);
  polygon(ctx, [[x - rx * .78, y - ry * .66], [x - rx * .12, y - ry], [x + rx * .72, y - ry * .65], [x + rx * .15, y - ry * .1], [x - rx * .45, y]], tint(shade, .2));
  line(ctx, [[x + rx * .15, y - ry * .1], [x + rx * .3, y + ry * .4]], tint(shade, -.08), 1.5);
  if (theme.grass === getMap('frost').theme.grass) ellipse(ctx, x - rx * .1, y - ry * .65, rx * .6, ry * .3, '#ecf8f0');
}

function cactus(ctx, x, y, scale, foliage) {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  ellipse(ctx, 4, 5, 14, 5, '#77684a20');
  line(ctx, [[-10, -23], [-10, -12], [0, -12], [0, 1]], tint(foliage, -.1), 8);
  line(ctx, [[10, -31], [10, -19], [0, -19], [0, 1]], foliage, 8);
  line(ctx, [[0, 0], [0, -37]], foliage, 12);
  line(ctx, [[-2, -32], [-2, -3]], tint(foliage, .22), 2);
  flower(ctx, 1, -40, '#f0ab91', 2.8); ctx.restore();
}

function pathMarker(ctx, map, entrance) {
  const path = map.path;
  const a = entrance ? path[0] : path[path.length - 1];
  const b = entrance ? path[1] : path[path.length - 2];
  const dx = b[0] - a[0]; const dy = b[1] - a[1]; const length = Math.hypot(dx, dy);
  const ux = dx / length; const uy = dy / length;
  const tx = ux ? Math.max((14 - a[0]) / ux, (WIDTH - 14 - a[0]) / ux) : Infinity;
  const ty = uy ? Math.max((14 - a[1]) / uy, (HEIGHT - 14 - a[1]) / uy) : Infinity;
  // Move the outside endpoint just inside the visible board along its segment.
  let distance = 0;
  if (a[0] < 14 && ux > 0) distance = Math.max(distance, (14 - a[0]) / ux);
  if (a[0] > WIDTH - 14 && ux < 0) distance = Math.max(distance, (WIDTH - 14 - a[0]) / ux);
  if (a[1] < 14 && uy > 0) distance = Math.max(distance, (14 - a[1]) / uy);
  if (a[1] > HEIGHT - 14 && uy < 0) distance = Math.max(distance, (HEIGHT - 14 - a[1]) / uy);
  const x = a[0] + ux * Math.min(distance, tx, ty); const y = a[1] + uy * Math.min(distance, tx, ty);
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(uy, ux));
  if (entrance) {
    roundRect(ctx, 18, -38, 4, 17, 2, '#aa8655');
    polygon(ctx, [[5, -44], [28, -44], [35, -37], [28, -30], [5, -30]], '#b68b56', '#8d7046', 1.2);
    line(ctx, [[13, -37], [26, -37], [22, -40]], '#f8e5b9', 2); line(ctx, [[26, -37], [22, -34]], '#f8e5b9', 2);
  } else {
    for (const side of [-1, 1]) {
      roundRect(ctx, -2, side * (ROAD_WIDTH / 2 + 8) - 6, 5, 13, 2, '#ac8559');
      circle(ctx, .5, side * (ROAD_WIDTH / 2 + 8) - 6, 3, '#ddc394');
      polygon(ctx, [[3, side * (ROAD_WIDTH / 2 + 8) - 7], [13, side * (ROAD_WIDTH / 2 + 8) - 3], [3, side * (ROAD_WIDTH / 2 + 8) + 2]], map.theme.accent);
    }
  }
  ctx.restore();
}

function crossingBridge(ctx, crossing, theme) {
  ctx.save(); ctx.translate(crossing.x, crossing.y); ctx.rotate(crossing.angle);
  roundRect(ctx, -28, -ROAD_WIDTH / 2 - 3, 56, ROAD_WIDTH + 8, 2, '#58664725');
  roundRect(ctx, -28, -ROAD_WIDTH / 2, 56, ROAD_WIDTH, 1, tint(theme.sand, .12));
  for (const x of [-19, -7, 7, 19]) line(ctx, [[x, -ROAD_WIDTH / 2 + 3], [x, ROAD_WIDTH / 2 - 3]], `${theme.sandEdge}66`, .8);
  for (const side of [-1, 1]) {
    const y = side * (ROAD_WIDTH / 2 + 2);
    roundRect(ctx, -29, y - 2.2, 58, 4.4, 1.4, tint(theme.sandEdge, .18), tint(theme.sandEdge, -.12), .7);
    line(ctx, [[-27, y - 1], [27, y - 1]], tint(theme.sand, .35), 1.1);
    for (const x of [-27, 27]) roundRect(ctx, x - 2, y - 3.5, 4, 7, 1, tint(theme.sand, .16), theme.sandEdge, .6);
  }
  ctx.restore();
}

function buildBackground(map) {
  const canvas = document.createElement('canvas'); canvas.width = WIDTH * 2; canvas.height = HEIGHT * 2;
  const ctx = canvas.getContext('2d'); ctx.scale(2, 2);
  const random = rng(map.seed); const { theme, path, obstacles } = map;
  const clearOfObstacles = (x, y, margin = 8) => obstacles.every(obstacle => ((x - obstacle.x) / (obstacle.rx + margin)) ** 2 + ((y - obstacle.y) / (obstacle.ry + margin)) ** 2 > 1);
  const scenerySpace = (x, y, margin = 8) => pathDistance(x, y, path) > ROAD_WIDTH / 2 + margin && clearOfObstacles(x, y, margin);
  ctx.fillStyle = theme.grass; ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const wash = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  wash.addColorStop(0, `${tint(theme.grass, .35)}44`); wash.addColorStop(.5, `${theme.grass}00`); wash.addColorStop(1, `${tint(theme.foliage, -.1)}28`);
  ctx.fillStyle = wash; ctx.fillRect(0, 0, WIDTH, HEIGHT);
  for (let i = 0; i < 90; i += 1) {
    const x = random() * WIDTH; const y = random() * HEIGHT;
    ellipse(ctx, x, y, 12 + random() * 56, 8 + random() * 27, i % 2 ? `${tint(theme.grass, .25)}2b` : `${theme.foliage}14`, null, 1, random());
  }
  for (let i = 0; i < 1400; i += 1) {
    const x = random() * WIDTH; const y = random() * HEIGHT;
    circle(ctx, x, y, .3 + random() * .5, i % 2 ? `${tint(theme.grass, .45)}43` : `${theme.foliage}20`);
  }
  // A continuous footpath with soft, worn edges and little flecks of gravel.
  line(ctx, path.map(([x, y]) => [x + 1, y + 3]), `${tint(theme.foliage, -.1)}24`, ROAD_WIDTH + 9);
  line(ctx, path, theme.sandEdge, ROAD_WIDTH + 6);
  line(ctx, path, tint(theme.sand, -.05), ROAD_WIDTH + 2); line(ctx, path, theme.sand, ROAD_WIDTH);
  line(ctx, path.map(([x, y]) => [x, y - .5]), tint(theme.sand, .1), ROAD_WIDTH - 6);
  for (let i = 0; i < 700; i += 1) {
    const x = random() * WIDTH; const y = random() * HEIGHT; const d = pathDistance(x, y, path);
    if (d < ROAD_WIDTH / 2 - 3) {
      ellipse(ctx, x, y, .5 + random() * 1.2, .4 + random() * .5, random() > .6 ? `${tint(theme.sand, -.2)}4f` : `${tint(theme.sand, .45)}7a`);
    } else if (d > ROAD_WIDTH / 2 + 10 && clearOfObstacles(x, y) && random() > .5) {
      tuft(ctx, x, y, 2.5 + random() * 2, i % 3 ? `${theme.foliage}60` : `${tint(theme.grass, .45)}5c`);
    }
  }
  for (const crossing of map.crossings || []) crossingBridge(ctx, crossing, theme);
  for (const obstacle of obstacles) {
    if (obstacle.type === 'pond') pond(ctx, obstacle, theme);
    else boulder(ctx, obstacle, theme);
  }
  for (let group = 0; group < 16; group += 1) {
    const x = 20 + random() * (WIDTH - 40); const y = 20 + random() * (HEIGHT - 40);
    if (!scenerySpace(x, y, 20)) continue;
    for (let i = 0; i < 3 + group % 3; i += 1) {
      const fx = x + random() * 18; const fy = y + random() * 13;
      if (scenerySpace(fx, fy, 7)) flower(ctx, fx, fy, i % 3 ? tint(theme.accent, .6) : theme.accent, 1.4 + random() * .4);
    }
  }
  // Tiny edge plantings frame the route while leaving the center open for towers.
  for (let i = 0; i < 42; i += 1) {
    const side = i % 4; let x; let y;
    if (side < 2) { x = side ? WIDTH - 10 : 10; y = 35 + random() * (HEIGHT - 40); }
    else { x = 24 + random() * (WIDTH - 48); y = side === 2 ? 22 : HEIGHT + 5; }
    if (!scenerySpace(x, y - 15, 29) || !scenerySpace(x, y, 23)) continue;
    const scale = .47 + random() * .25;
    if (i % 3 === 0) bush(ctx, x, y, scale, theme.foliage);
    else if (map.id === 'dunes') cactus(ctx, x, y, scale * 1.25, theme.foliage);
    else tree(ctx, x, y, scale, i % 2, theme.foliage, map.id === 'frost');
  }
  pathMarker(ctx, map, true); pathMarker(ctx, map, false);
  return canvas;
}

function backgroundFor(mapId) {
  const map = getMap(mapId);
  if (!backgrounds.has(map.id)) backgrounds.set(map.id, buildBackground(map));
  return backgrounds.get(map.id);
}

export function drawMapPreview(canvas, mapId) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(backgroundFor(mapId), 0, 0, canvas.width, canvas.height);
}

function robe(ctx, color, trim = '#e5bc63', skin = '#e8b88e') {
  ellipse(ctx, -7, 18, 6, 3.2, '#8c694d'); ellipse(ctx, 7, 18, 6, 3.2, '#8c694d');
  polygon(ctx, [[-9, -1], [9, -1], [14, 17], [5, 21], [-5, 20], [-14, 17]], color, tint(color, -.24), 1.3);
  line(ctx, [[-2, 3], [-5, 16]], tint(color, .2), 1.5); line(ctx, [[4, 5], [7, 16]], tint(color, -.13), 1.2);
  line(ctx, [[-10, 5], [10, 5]], trim, 2.5);
  ellipse(ctx, -12, 3, 3.6, 6, skin, '#ad7b5f', .8, .3); ellipse(ctx, 12, 3, 3.6, 6, skin, '#ad7b5f', .8, -.3);
}

function face(ctx, { skin = '#edc49c', hair = '#d2a150', beard = false } = {}) {
  circle(ctx, -10.5, -9, 3.1, skin); circle(ctx, 10.5, -9, 3.1, skin);
  ellipse(ctx, 0, -11, 12, 13, hair, tint(hair, -.23), 1.1);
  ellipse(ctx, 0, -8.5, 9.6, 10.7, skin, '#a87b5e', .7);
  for (const [x, y, r] of [[-8, -18, 4.5], [-2, -21, 5], [5, -20, 4.7], [10, -16, 3.5]]) circle(ctx, x, y, r, hair);
  if (beard) {
    polygon(ctx, [[-9, -6], [-7, 6], [0, 12], [7, 6], [9, -6], [4, -3], [0, -5], [-4, -3]], hair, tint(hair, -.15), .8);
    line(ctx, [[-4, 1], [-1, 7]], tint(hair, -.13), 1); line(ctx, [[4, 1], [2, 7]], tint(hair, -.13), 1);
  }
  ellipse(ctx, -4, -10, 1.55, 2.1, '#3c4141'); ellipse(ctx, 4, -10, 1.55, 2.1, '#3c4141');
  circle(ctx, -4.4, -10.8, .5, '#fffdf0'); circle(ctx, 3.6, -10.8, .5, '#fffdf0');
  ellipse(ctx, 0, -5, 1.9, 1.25, '#cc956e');
  if (!beard) { ctx.beginPath(); ctx.arc(0, -3, 3.7, .3, Math.PI - .3); ctx.strokeStyle = '#a76c56'; ctx.lineWidth = 1; ctx.stroke(); }
}

function laurel(ctx, color = '#e3bb51') {
  for (const side of [-1, 1]) {
    line(ctx, [[side * 10, -13], [side * 10, -20], [side * 5, -24]], tint(color, -.18), 1.1);
    for (let i = 0; i < 3; i += 1) ellipse(ctx, side * (11 - i * 2), -16 - i * 3.5, 3.3, 1.6, color, null, 1, side * .8);
  }
}

function flame(ctx, x, y, size = 1, time = 0, color = '#ee8347', core = '#ffe4a0') {
  ctx.save(); ctx.translate(x, y); ctx.scale(size, size);
  const flicker = Math.sin(time * 6 + x) * 1.4;
  ctx.beginPath(); ctx.moveTo(0, -15 - flicker);
  ctx.bezierCurveTo(1, -7, 9, -7, 8, 0); ctx.bezierCurveTo(7, 8, -7, 8, -8, 1);
  ctx.bezierCurveTo(-10, -4, -4, -6, -3, -10); ctx.bezierCurveTo(-2, -5, 1, -6, 0, -15 - flicker);
  ctx.fillStyle = color; ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, -7); ctx.bezierCurveTo(4, -1, 5, 3, 1, 5); ctx.bezierCurveTo(-4, 6, -5, 1, 0, -7);
  ctx.fillStyle = core; ctx.fill(); ctx.restore();
}

function wing(ctx, x, y, scale = 1, flip = 1, flap = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(flap); ctx.scale(scale * flip, scale);
  polygon(ctx, [[0, 4], [-3, -1], [-13, -15], [-11, -5], [-19, -12], [-15, -1], [-22, -5], [-15, 5], [-6, 8]], '#fff2d4', '#c1aa7b', 1);
  line(ctx, [[-13, -6], [-5, 3]], '#e1d0a4', 1.2); line(ctx, [[-14, 2], [-7, 5]], '#e1d0a4', 1.2); ctx.restore();
}

function apollo(ctx, time = 0) {
  circle(ctx, 0, -13, 18, '#f7d57534');
  for (let i = 0; i < 8; i += 1) {
    const a = i * Math.PI / 4 + time * .045;
    line(ctx, [[Math.cos(a) * 17, -13 + Math.sin(a) * 17], [Math.cos(a) * 20, -13 + Math.sin(a) * 20]], '#e8c86d83', 1.6);
  }
  robe(ctx, '#fff0cb'); polygon(ctx, [[-8, -1], [-2, -1], [10, 17], [5, 19]], '#e2b950');
  face(ctx, { hair: '#d6a244' }); laurel(ctx, '#e5c555');
  ctx.save(); ctx.translate(17, -1); ctx.rotate(Math.sin(time * 1.8) * .025);
  ctx.beginPath(); ctx.moveTo(-1, -18); ctx.quadraticCurveTo(14, 0, -1, 18); ctx.strokeStyle = '#a8753f'; ctx.lineWidth = 3; ctx.stroke();
  line(ctx, [[-1, -18], [-1, 18]], '#eddeb2', 1); line(ctx, [[-8, 0], [7, 0]], '#a77f47', 1.7);
  polygon(ctx, [[7, -3], [13, 0], [7, 3]], '#ead58e', '#9f7d45', .8); ctx.restore();
  ellipse(ctx, 13, 1, 3.4, 3, '#eac099');
}

function ares(ctx, time = 0) {
  polygon(ctx, [[-11, -2], [-18, 18], [-6, 16], [1, 23], [14, 18], [10, -2]], '#bc5e57', '#8c4d47', 1.2);
  ctx.save(); ctx.translate(0, 12); ctx.scale(1, .55); ctx.rotate(time * .45);
  for (let i = 0; i < 6; i += 1) { ctx.rotate(Math.PI / 3); polygon(ctx, [[14, -3], [24, -4], [28, 0], [18, 4]], '#e2d8bd', '#a69575', 1); }
  ctx.restore();
  robe(ctx, '#b58755', '#e2bf7b');
  polygon(ctx, [[-9, 0], [0, -3], [9, 0], [8, 9], [0, 12], [-8, 9]], '#dab06a', '#997147', 1);
  line(ctx, [[0, 1], [0, 8]], '#f3d694', 1.5);
  face(ctx, { hair: '#7d5543', skin: '#d6a883' });
  ctx.beginPath(); ctx.ellipse(0, -12, 13, 14, 0, Math.PI, Math.PI * 2); ctx.lineTo(12, -5); ctx.lineTo(6, -3); ctx.lineTo(7, -16); ctx.lineTo(-7, -16); ctx.lineTo(-6, -3); ctx.lineTo(-12, -5); ctx.closePath(); ctx.fillStyle = '#c6a064'; ctx.fill(); ctx.strokeStyle = '#8f714d'; ctx.lineWidth = 1.2; ctx.stroke();
  roundRect(ctx, -2, -18, 4, 13, 1, '#e2bf78');
  ctx.beginPath(); ctx.moveTo(-10, -24); ctx.quadraticCurveTo(0, -36, 12, -24); ctx.lineTo(9, -20); ctx.quadraticCurveTo(0, -28, -8, -20); ctx.closePath(); ctx.fillStyle = '#bd5a50'; ctx.fill();
  ellipse(ctx, -16, 6, 8, 10, '#b78f55', '#866c48', 1.4); ellipse(ctx, -16, 5, 5.5, 7.5, '#ddbd7a');
  polygon(ctx, [[-17, 0], [-13, 4], [-16, 5], [-14, 9], [-19, 5], [-16, 4]], '#a87945');
}

function poseidon(ctx, time = 0) {
  ellipse(ctx, 0, 17, 22, 7, '#79c3be77');
  ctx.beginPath(); ctx.ellipse(0, 16, 20 + Math.sin(time * 2) * 1.4, 6, 0, .3, Math.PI * 1.8); ctx.strokeStyle = '#dbf3dd'; ctx.lineWidth = 1.6; ctx.stroke();
  robe(ctx, '#64b4b8', '#d5c27a'); polygon(ctx, [[-10, 0], [-5, 0], [10, 16], [3, 20]], '#b9e3d6');
  face(ctx, { hair: '#5b8d9c', beard: true, skin: '#dbbb99' });
  polygon(ctx, [[-10, -21], [-11, -28], [-5, -24], [0, -30], [5, -24], [11, -28], [10, -21]], '#d7be72', '#9c8f5e', 1);
  circle(ctx, 0, -24, 2, '#79cfca');
  line(ctx, [[20, 20], [20, -27]], '#bc9c53', 2.6);
  line(ctx, [[14, -24], [14, -15], [20, -11], [26, -15], [26, -24]], '#dbbf6b', 2.3);
  for (const [x, y] of [[14, -25], [20, -29], [26, -25]]) polygon(ctx, [[x, y - 4], [x - 2.3, y + 2], [x + 2.3, y + 2]], '#e7d391');
  ellipse(ctx, 18, 3, 3.4, 3, '#dbbb99');
}

function hephaestus(ctx, angle = -.65, time = 0) {
  robe(ctx, '#a16c49', '#e1aa60', '#cf9d76');
  polygon(ctx, [[-8, -1], [8, -1], [10, 16], [-10, 16]], '#b87d4e', '#855d42', 1);
  roundRect(ctx, -4, 5, 8, 5, 1, '#8f6042');
  face(ctx, { skin: '#d0a07b', hair: '#795449', beard: true });
  line(ctx, [[-10, -19], [10, -19]], '#a79264', 4);
  for (const x of [-5, 5]) { circle(ctx, x, -18, 4, '#c2a971', '#715d47', 1); circle(ctx, x, -18, 2.6, '#9bb6aa'); }
  line(ctx, [[-16, 8], [-20, -16]], '#795b42', 3.2);
  roundRect(ctx, -27, -23, 17, 9, 2, '#7d8c88', '#536663', 1.3); line(ctx, [[-25, -21], [-13, -21]], '#a8b8a6', 1.5);
  ellipse(ctx, -15, 5, 3.4, 3.4, '#d0a07b');
  ctx.save(); ctx.translate(9, 14); ctx.rotate(Math.max(-1.2, Math.min(.7, angle)) * .35);
  roundRect(ctx, -7, -6, 20, 13, 4, '#67716e', '#454e49', 1.3); roundRect(ctx, 8, -8, 7, 17, 2, '#9a8d6c', '#5b6152', 1);
  ellipse(ctx, 15, .5, 2.8, 6.7, '#3d4943'); ellipse(ctx, 15.4, .7, 1.7, 3.7, '#df8050');
  circle(ctx, -4, 8, 3.5, '#8f754e'); circle(ctx, 10, 8, 3.5, '#8f754e'); ctx.restore();
  circle(ctx, 23, 4 + Math.sin(time * 3), 1.2, '#f6c678');
}

function zeus(ctx, time = 0) {
  for (const [x, y, r] of [[-15, 17, 7], [-5, 19, 8], [8, 19, 8], [16, 16, 6]]) circle(ctx, x, y, r, '#e6e8df', '#bcc9c2', .7);
  robe(ctx, '#9283bf', '#e6c673'); polygon(ctx, [[-8, -1], [-2, -2], [12, 16], [5, 20]], '#eee9dc');
  face(ctx, { hair: '#f0eee0', beard: true, skin: '#dfb998' }); laurel(ctx, '#d8b85f');
  polygon(ctx, [[19, -20], [10, -3], [17, -4], [12, 17], [28, -6], [20, -4], [26, -20]], '#f6d469', '#bd9851', 1.1);
  line(ctx, [[21, -15], [16, -6], [21, -7]], '#fff1ad', 1.7);
  ellipse(ctx, 13, 3, 3, 3.4, '#dfb998');
  const pulse = .55 + Math.sin(time * 2) * .15;
  ctx.save(); ctx.globalAlpha *= pulse; line(ctx, [[-20, -14], [-20, -6]], '#fff5be', 1.5); line(ctx, [[-24, -10], [-16, -10]], '#fff5be', 1.5); ctx.restore();
}

function hestia(ctx, time = 0) {
  polygon(ctx, [[-12, -18], [-15, 17], [0, 22], [15, 17], [12, -18]], '#b96655', '#8e5149', 1.2);
  robe(ctx, '#d8815c', '#f2cc86');
  face(ctx, { hair: '#835743', skin: '#e7b38c' });
  ctx.beginPath(); ctx.moveTo(-13, -6); ctx.bezierCurveTo(-18, -29, 16, -31, 13, -6); ctx.lineTo(8, -14); ctx.bezierCurveTo(7, -23, -7, -23, -8, -14); ctx.closePath(); ctx.fillStyle = '#cf7655'; ctx.fill(); ctx.strokeStyle = '#aa5e48'; ctx.lineWidth = 1.1; ctx.stroke();
  line(ctx, [[-11, -18], [-8, -23], [0, -25], [8, -23], [11, -18]], '#edb979', 1.8);
  circle(ctx, 0, -23.5, 2, '#e9c272');
  ellipse(ctx, 0, 15, 13, 5, '#a67c4c');
  ctx.beginPath(); ctx.moveTo(-13, 10); ctx.quadraticCurveTo(0, 27, 13, 10); ctx.closePath(); ctx.fillStyle = '#bc965b'; ctx.fill(); ctx.strokeStyle = '#8e704a'; ctx.lineWidth = 1; ctx.stroke();
  ellipse(ctx, 0, 10, 13, 4, '#e2bf79', '#9a784c', 1);
  circle(ctx, 0, 5, 12, '#ffc97922'); flame(ctx, 0, 6, .76, time);
  ellipse(ctx, -12, 9, 3, 3, '#e7b38c'); ellipse(ctx, 12, 9, 3, 3, '#e7b38c');
}

function hades(ctx, time = 0) {
  circle(ctx, 0, -11, 18, '#a48ccb22');
  polygon(ctx, [[-10, -7], [-18, 17], [-7, 16], [0, 23], [13, 18], [11, -7]], '#564b72', '#433f5a', 1.2);
  robe(ctx, '#71628a', '#b4a5c8', '#cbb39a');
  polygon(ctx, [[-8, -1], [-3, -1], [10, 17], [4, 20]], '#a794bd');
  face(ctx, { hair: '#494553', beard: true, skin: '#cbb39a' });
  polygon(ctx, [[-10, -20], [-12, -29], [-6, -25], [-1, -32], [4, -25], [10, -29], [9, -20]], '#645875', '#433c56', 1.1);
  line(ctx, [[-8, -21], [7, -21]], '#beadcb', 1.5);
  polygon(ctx, [[-1, -28], [1.5, -24], [-1, -21], [-3.5, -24]], '#8ed6c5', '#d1e9d3', .6);
  line(ctx, [[20, 20], [20, -15]], '#76687d', 2.6);
  line(ctx, [[15, -26], [15, -18], [20, -14], [25, -18], [25, -26]], '#a799b3', 2.4);
  for (const x of [15, 25]) polygon(ctx, [[x, -31], [x - 2.4, -25], [x, -22], [x + 2.4, -25]], '#83749c', '#bcaecb', .6);
  roundRect(ctx, 18.5, 4, 3, 5, .8, '#c5b593'); ellipse(ctx, 17, 3, 3.2, 3.1, '#cbb39a');
  ellipse(ctx, -15, 5, 4.2, 2.6, '#cbb39a');
  circle(ctx, -17, -1, 10, '#8bdaca22');
  flame(ctx, -17, 0, .64, time, '#9c83cb', '#b9efdf');
  circle(ctx, -22, -13 + Math.sin(time * 2), 1, '#a8e3d1');
}

function hermes(ctx, time = 0) {
  const flap = Math.sin(time * 6) * .08;
  polygon(ctx, [[-7, -4], [-27, -13], [-22, -2], [-28, 5], [-9, 5]], '#cc8c66', '#ab7457', 1);
  wing(ctx, -18, -4, .58, 1, flap); wing(ctx, -17, 7, .58, 1, -.2 - flap);
  line(ctx, [[-6, -2], [-19, -3]], '#e0b78e', 4.5); line(ctx, [[-6, 5], [-17, 8]], '#e0b78e', 4.5);
  ellipse(ctx, -21, -2, 5, 2.8, '#c8a35a'); ellipse(ctx, -19, 9, 5, 2.8, '#c8a35a');
  ellipse(ctx, -4, 0, 11, 7, '#e9c471', '#ad8e55', 1.2); polygon(ctx, [[-12, -5], [-6, -7], [2, 4], [-6, 7]], '#f9edcd');
  ctx.save(); ctx.translate(12, 5); ctx.scale(.8, .8); face(ctx, { hair: '#ae7c46', skin: '#edc399' }); ctx.restore();
  ctx.beginPath(); ctx.ellipse(12, -8, 11, 5.5, -.05, Math.PI, Math.PI * 2); ctx.lineTo(24, -7); ctx.lineTo(1, -7); ctx.closePath(); ctx.fillStyle = '#e7ca80'; ctx.fill(); ctx.strokeStyle = '#af955f'; ctx.lineWidth = 1; ctx.stroke();
  wing(ctx, 8, -10, .58, 1, -.1 + flap); wing(ctx, 20, -10, .5, -1, .1 - flap);
  line(ctx, [[2, 4], [14, 10]], '#edc399', 4); line(ctx, [[10, 15], [22, 3]], '#b79a59', 1.8);
  ctx.beginPath(); ctx.arc(22, 2, 3, 0, Math.PI * 1.5); ctx.strokeStyle = '#d8bb6a'; ctx.lineWidth = 1.6; ctx.stroke();
}

function upgradePips(ctx, level, y = 26, scale = 1) {
  const count = Math.max(0, Math.min(5, Math.floor(level || 0)));
  for (let i = 0; i < count; i += 1) {
    const x = (i - (count - 1) / 2) * 5.5 * scale;
    circle(ctx, x, y, 2.05 * scale, count === 5 ? '#fce3a0' : '#f8d36c', '#ae8a4b', .8 * scale);
  }
}

function ascension(ctx, tower, time, airborne = false) {
  if (tower.level < 4) return;
  const y = airborne ? 4 : 17;
  ellipse(ctx, 0, y, airborne ? 29 : 22, airborne ? 15 : 9, '#f9d88a13', '#e1c37c70', 1);
  if (!airborne) {
    for (const side of [-1, 1]) {
      line(ctx, [[side * 15, 21], [side * 21, 13]], '#bba26099', .9);
      for (let i = 0; i < 3; i += 1) ellipse(ctx, side * (16 + i * 2), 19 - i * 2.5, 2.7, 1.2, '#edd391ad', null, 1, side * -.7);
    }
  }
  if (tower.level >= 5) {
    if (!airborne) circle(ctx, 0, -11, 19, null, '#f5d99862', 1);
    ctx.save(); ctx.globalAlpha *= .65 + Math.sin(time * 1.8) * .12;
    for (const [x, sy] of [[-23, -12], [23, airborne ? 9 : -16]]) {
      polygon(ctx, [[x, sy - 3], [x + 1.2, sy - 1], [x + 3, sy], [x + 1.2, sy + 1], [x, sy + 3], [x - 1.2, sy + 1], [x - 3, sy], [x - 1.2, sy - 1]], '#ffe9ac');
    }
    ctx.restore();
  }
}

function airstrip(ctx, tower) {
  ctx.save(); ctx.translate(tower.x, tower.y);
  ellipse(ctx, 2, 7, 17, 8, '#395f3a25');
  if (tower.level >= 4) ellipse(ctx, 0, 0, 18, 11, '#f8dc9714', '#e5cb8b9c', 1);
  ellipse(ctx, 0, 3, 16, 10, '#c8b98e', '#a89b77', 1);
  ellipse(ctx, 0, 0, 16, 9, '#eee5c9', '#bfb18b', 1);
  ellipse(ctx, 0, -1, 12, 6, '#d9cda6');
  wing(ctx, -2, 0, .37, 1, -.15); wing(ctx, 2, 0, .37, -1, .15);
  line(ctx, [[0, -7], [0, 5]], '#b49455', 1.5); circle(ctx, 0, -7, 2, '#ddbd70');
  upgradePips(ctx, tower.level, 14, .76);
  ctx.restore();
}

function drawAircraft(ctx, tower, time) {
  const position = getTowerPosition(tower, time);
  ctx.save();
  // The winged messenger follows the exact orbit used by combat, including pauses.
  for (let i = 4; i >= 1; i -= 1) {
    const previous = getTowerPosition(tower, time - i * .085);
    circle(ctx, previous.x, previous.y, 1.7 + i * .4, `#fff8d9${Math.round(32 - i * 5).toString(16).padStart(2, '0')}`);
  }
  ellipse(ctx, position.x + 7, position.y + 13, 15, 6, '#42593a1c', null, 1, position.angle);
  ctx.translate(position.x, position.y); ctx.rotate(position.angle); ctx.scale(TOWER_SCALE, TOWER_SCALE);
  ascension(ctx, tower, time, true); hermes(ctx, time); ctx.restore();
}

function drawOrbit(ctx, tower, time, valid = true) {
  const stats = getTowerStats(tower);
  const position = getTowerPosition(tower, time);
  const opposite = getTowerPosition(tower, time + Math.PI / stats.orbitSpeed);
  ctx.save(); ctx.setLineDash([3, 6]);
  ellipse(ctx, (position.x + opposite.x) / 2, (position.y + opposite.y) / 2, stats.orbitRadiusX, stats.orbitRadiusY, null, valid ? '#fff7d8b0' : '#ce756d99', 1.3);
  ctx.restore();
  circle(ctx, tower.x, tower.y, 17, null, valid ? '#fff8d7c0' : '#ce756dbb', 1.5);
}

function drawTower(ctx, tower, time = 0, scale = TOWER_SCALE) {
  ctx.save(); ctx.translate(tower.x || 0, tower.y || 0);
  ctx.scale(scale, scale);
  ellipse(ctx, 2, 20, 24, 9, '#395f3a2b');
  ascension(ctx, tower, time, tower.type === 'plane');
  if (tower.type === 'tack') ares(ctx, time);
  else if (tower.type === 'ice') poseidon(ctx, time);
  else if (tower.type === 'bomb') hephaestus(ctx, tower.angle ?? -.65, time);
  else if (tower.type === 'plane') { ctx.rotate(-.15); hermes(ctx, time); }
  else if (tower.type === 'super') zeus(ctx, time);
  else if (tower.type === 'fire') hestia(ctx, time);
  else if (tower.type === 'hades') hades(ctx, time);
  else apollo(ctx, time);
  upgradePips(ctx, tower.level);
  ctx.restore();
}

function snowflake(ctx, x, y, radius, color = '#efffff') {
  for (let i = 0; i < 6; i += 1) {
    const angle = i * Math.PI / 3;
    const ex = x + Math.cos(angle) * radius; const ey = y + Math.sin(angle) * radius;
    line(ctx, [[x, y], [ex, ey]], color, 1.3);
    for (const side of [-1, 1]) {
      const branch = angle + side * .65;
      line(ctx, [[ex - Math.cos(branch) * radius * .34, ey - Math.sin(branch) * radius * .34], [x + Math.cos(angle) * radius * .6, y + Math.sin(angle) * radius * .6]], color, 1);
    }
  }
}

function activeArmor(enemy) {
  if (!(enemy.shellHp > 0)) return null;
  if (enemy.armorKind) return enemy.armorKind;
  return enemy.kind === 'bronze' ? 'bronze' : 'ceramic';
}

function armorStages(enemy) {
  const material = activeArmor(enemy);
  return material ? [material, ...(enemy.armorLayers || []).map(layer => layer.kind)] : [];
}

function armorMarks(ctx, enemy, y = 23, large = false) {
  const stages = armorStages(enemy);
  if (stages.length < 2) return;
  const count = Math.min(7, stages.length); const gap = large ? 6.5 : 5;
  for (let i = 0; i < count; i += 1) {
    const x = (i - (count - 1) / 2) * gap;
    const color = stages[i] === 'bronze' ? '#dfb15e' : '#cb8e75';
    polygon(ctx, [[x - 2, y - 2], [x + 2, y - 2], [x + 2, y + 1], [x, y + 3], [x - 2, y + 1]], color, i ? '#76635399' : '#fff4d4', i ? .6 : 1);
  }
}

function curseAura(ctx, enemy, time, radius = 18) {
  if (!enemy.fortified && !(enemy.armorRank > 1)) return;
  const pulse = .8 + Math.sin(time * 2 + enemy.id) * .15;
  ctx.save(); ctx.globalAlpha *= pulse;
  ellipse(ctx, 0, 0, radius + 2, radius + 5, '#a88bd91a');
  ellipse(ctx, 0, 1, radius, radius + 2, null, '#b39adb64', .9);
  for (const side of [-1, 1]) {
    const x = side * (radius + 1); const y = -8 + side * Math.sin(time * 2) * 2;
    polygon(ctx, [[x, y - 2.5], [x + 1.7, y], [x, y + 2.5], [x - 1.7, y]], '#d8b8f0aa');
  }
  ctx.restore();
}

function spiritEyes(ctx, x = 0, y = -4, size = 1, glowing = false) {
  ctx.save(); ctx.translate(x, y); ctx.scale(size, size);
  if (glowing) { ellipse(ctx, -4, 0, 4, 3, '#d9b3ef44'); ellipse(ctx, 4, 0, 4, 3, '#d9b3ef44'); }
  ellipse(ctx, -4, 0, 2.6, 3.1, glowing ? '#e1c4f3' : '#fff2d5', null, 1, -.14);
  ellipse(ctx, 4, 0, 2.6, 3.1, glowing ? '#e1c4f3' : '#fff2d5', null, 1, .14);
  ellipse(ctx, -3.5, .5, 1.1, 1.6, '#4d475c'); ellipse(ctx, 3.5, .5, 1.1, 1.6, '#4d475c');
  ctx.restore();
}

function shade(ctx, enemy, time, icy = false) {
  const color = icy ? '#a9dfe8' : SPIRIT_COLORS[Math.min(7, enemy.layer)] || COLORS.red;
  const drift = Math.sin(time * 3 + enemy.id) * 1.4;
  const gradient = ctx.createLinearGradient(-9, -16, 9, 17);
  gradient.addColorStop(0, tint(color, .2)); gradient.addColorStop(.6, color); gradient.addColorStop(1, tint(color, -.18));
  // A little hood of mist tapers into a curling vapor tail, with no balloon outline.
  ctx.beginPath(); ctx.moveTo(4, -17); ctx.bezierCurveTo(1, -20, -9, -18, -12, -10);
  ctx.bezierCurveTo(-16, -1, -8, 3, -11, 9); ctx.bezierCurveTo(-9, 7, -6, 9, -5, 13);
  ctx.bezierCurveTo(-3, 18, 6 + drift, 18, 10 + drift, 11);
  ctx.bezierCurveTo(2, 14, 6, 7, 10, 3); ctx.bezierCurveTo(15, -1, 12, -11, 8, -13);
  ctx.bezierCurveTo(8, -17, 11, -19, 10, -21); ctx.bezierCurveTo(8, -18, 6, -17, 4, -17);
  ctx.closePath(); ctx.fillStyle = gradient; ctx.fill(); ctx.strokeStyle = icy ? '#79a8bc' : tint(color, -.25); ctx.lineWidth = 1.1; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-8, 8); ctx.bezierCurveTo(-15, 13, -5, 21, 3 + drift, 19); ctx.strokeStyle = `${tint(color, .23)}88`; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.stroke();
  spiritEyes(ctx, 0, -5, 1, enemy.layer >= 6);
  line(ctx, [[-8, -10], [-3, -8.5]], tint(color, -.3), .9); line(ctx, [[8, -10], [3, -8.5]], tint(color, -.3), .9);
  ellipse(ctx, 0, 2, 1.5, 1.8, tint(color, -.32));
  polygon(ctx, [[0, -15], [2, -12], [0, -10], [-2, -12]], '#fff2c6b3');
  if (enemy.layer >= 7) {
    line(ctx, [[-9, 3], [-6, 7], [-2, 8]], '#ebd5f9b3', 1.2);
    circle(ctx, 11, -15, 1.2, '#e6cff3aa'); circle(ctx, -13, 6, .9, '#e6cff3aa');
  }
  if (icy) {
    polygon(ctx, [[-10, -14], [-11, -23], [-5, -19], [-1, -27], [3, -19], [10, -24], [9, -14]], '#ceeef1', '#79a9bc', 1);
    line(ctx, [[-1, -24], [-1, -17]], '#ffffffbd', 1.3);
    snowflake(ctx, 0, 5, 4.3, '#f4ffff');
    ctx.beginPath(); ctx.moveTo(-15, 3); ctx.bezierCurveTo(-23, 11, -10, 15, -3, 12); ctx.strokeStyle = '#d4f4ecb0'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(13, 0); ctx.bezierCurveTo(20, 7, 13, 12, 10, 12); ctx.strokeStyle = '#d4f4ec90'; ctx.lineWidth = 1.3; ctx.stroke();
  }
}

function bronzeSentinel(ctx, enemy) {
  const damage = 1 - Math.max(0, enemy.shellHp / (enemy.maxShellHp || enemy.shellHp));
  const metal = ctx.createLinearGradient(-13, -18, 13, 17);
  metal.addColorStop(0, '#e7c381'); metal.addColorStop(.45, '#c2995e'); metal.addColorStop(1, '#967149');
  roundRect(ctx, -9, 11, 7, 7, 2, '#b08a56', '#816547', 1); roundRect(ctx, 2, 11, 7, 7, 2, '#b08a56', '#816547', 1);
  polygon(ctx, [[-10, -1], [10, -1], [9, 12], [0, 16], [-9, 12]], metal, '#876b4a', 1.2);
  roundRect(ctx, -14, -1, 7, 7, 2, '#d4ae70', '#99784e', .9); roundRect(ctx, 7, -1, 7, 7, 2, '#d4ae70', '#99784e', .9);
  line(ctx, [[-8, 8], [8, 8]], '#866948', 1.2); line(ctx, [[0, 0], [0, 7]], '#ead399', 1.1);
  polygon(ctx, [[-10, -6], [-11, -15], [-7, -19], [7, -19], [11, -15], [10, -6], [5, -2], [0, -4], [-5, -2]], metal, '#826848', 1.2);
  roundRect(ctx, -8, -12, 16, 6, 2, '#59515b');
  spiritEyes(ctx, 0, -9, .7, true);
  roundRect(ctx, -1.5, -18, 3, 14, 1, '#e3be7a', '#a28153', .5);
  polygon(ctx, [[-5, -19], [-4, -23], [4, -23], [6, -19]], '#bb935c', '#896e4a', .8);
  ellipse(ctx, -12, 7, 5, 7, '#cba667', '#8e724c', 1); polygon(ctx, [[-12, 2], [-9, 6], [-12, 11], [-15, 6]], '#e4c68b', '#a18050', .6);
  for (const [x, y] of [[-7, 2], [7, 2], [-6, 11], [6, 11]]) circle(ctx, x, y, .9, '#f1d99d');
  polygon(ctx, [[0, 0], [2, 3], [0, 6], [-2, 3]], '#c4a0dc');
  if (damage > .35) line(ctx, [[7, -17], [4, -14], [7, -11]], '#795d43', 1.2);
  if (damage > .7) line(ctx, [[6, 4], [2, 7], [4, 11], [1, 13]], '#795d43', 1.3);
}

function amphoraKnight(ctx, enemy) {
  const damage = 1 - Math.max(0, enemy.shellHp / (enemy.maxShellHp || enemy.shellHp));
  ellipse(ctx, -5, 16, 4, 2.4, '#9a7156'); ellipse(ctx, 5, 16, 4, 2.4, '#9a7156');
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(side * 11, -6, 4.3, 6.8, side * .2, 0, Math.PI * 2); ctx.strokeStyle = '#9c6c52'; ctx.lineWidth = 3.5; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(side * 11, -6.5, 4.3, 6.8, side * .2, Math.PI, Math.PI * 1.7); ctx.strokeStyle = '#e4b28a'; ctx.lineWidth = 1.3; ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(-7, -15); ctx.lineTo(7, -15); ctx.lineTo(7, -10); ctx.bezierCurveTo(17, -7, 14, 7, 7, 13); ctx.lineTo(6, 16); ctx.lineTo(-6, 16); ctx.lineTo(-7, 13); ctx.bezierCurveTo(-14, 7, -17, -7, -7, -10); ctx.closePath();
  ctx.fillStyle = '#cc9775'; ctx.fill(); ctx.strokeStyle = '#966c51'; ctx.lineWidth = 1.2; ctx.stroke();
  roundRect(ctx, -9, -17, 18, 4, 1.3, '#e0b58b', '#a37555', 1);
  line(ctx, [[-10, -6], [10, -6]], '#f0cfa0', 2.8); line(ctx, [[-8, 10], [8, 10]], '#ecc695', 2.5);
  for (const x of [-8, -2, 4]) line(ctx, [[x, -7], [x, -5], [x + 3, -5], [x + 3, -7]], '#a97758', .8);
  roundRect(ctx, -8, -3, 16, 5, 1.8, '#7c6260'); spiritEyes(ctx, 0, -.5, .67, true);
  polygon(ctx, [[0, 4], [2, 6], [0, 8], [-2, 6]], '#e6c3ef');
  line(ctx, [[4, -13], [1, -10], [4, -7]], '#a47859', 1.1);
  if (damage > .3) line(ctx, [[-8, 0], [-4, 3], [-6, 6], [-3, 9]], '#8d624d', 1.4);
  if (damage > .65) { line(ctx, [[4, -7], [1, -3], [5, 3], [2, 7], [5, 13]], '#825b49', 1.6); line(ctx, [[5, 3], [10, 5]], '#825b49', 1.1); }
}

function pathFacing(path, distance = 0) {
  let remaining = distance; let facing = 1;
  for (let i = 1; i < path.length; i += 1) {
    const dx = path[i][0] - path[i - 1][0]; const dy = path[i][1] - path[i - 1][1];
    if (Math.abs(dx) > .1) facing = Math.sign(dx);
    const length = Math.hypot(dx, dy);
    if (remaining <= length || i === path.length - 1) return facing;
    remaining -= length;
  }
  return facing;
}

function trojanConstruct(ctx, enemy, time, path) {
  const bob = Math.sin(time * 3 + enemy.id) * .45;
  const material = activeArmor(enemy);
  const health = Math.max(0, Math.min(1, enemy.shellHp / (enemy.maxShellHp || enemy.shellHp || 1)));
  ctx.save(); ctx.translate(enemy.x, enemy.y + bob);
  ellipse(ctx, 2, 20, 29, 7, '#495e3c25'); curseAura(ctx, enemy, time, 31);
  ctx.save(); ctx.scale(pathFacing(path, enemy.distance) * .88, .88);
  // An upright wooden horse on wheels carries the smaller possessed amphorae.
  line(ctx, [[-23, -5], [-30, -10], [-31, 0], [-34, 5]], '#8e6951', 4);
  roundRect(ctx, -23, -9, 45, 24, 6, '#c39b6e', '#8d7154', 1.4);
  polygon(ctx, [[8, -6], [11, -28], [22, -30], [27, -24], [34, -21], [32, -12], [23, -11], [24, 12], [13, 12]], '#d0ab7b', '#917151', 1.4);
  polygon(ctx, [[11, -28], [11, -35], [17, -30], [23, -35], [25, -27]], '#be9569', '#87694f', 1);
  line(ctx, [[10, -27], [8, -20], [8, -12]], '#8c7057', 3);
  for (const x of [-15, -5, 5, 15]) line(ctx, [[x, -7], [x, 13]], '#a1805c', .9);
  line(ctx, [[-19, 2], [12, 2]], '#dfb98b', 1.2); line(ctx, [[18, -24], [27, -18]], '#e7c89a', 1.2);
  roundRect(ctx, -7, -6, 17, 17, 2, '#a08065', '#886b54', 1);
  polygon(ctx, [[1, -2], [5, 3], [1, 8], [-3, 3]], '#b798d3', '#836790', .8);
  circle(ctx, 30, -15, 1.2, '#8d6d54');
  const plate = material === 'bronze' ? '#cba05c' : '#bb8569';
  const trim = material === 'bronze' ? '#efd18d' : '#e6bf93';
  for (const x of [-13, 15]) {
    roundRect(ctx, x - 2.3, -10, 4.6, 25, 1, plate, '#917049', .8);
    for (const y of [-6, 3, 11]) circle(ctx, x, y, 1, trim);
  }
  // Extra bronze plates clearly show when the active stage needs forge or fire.
  if (material === 'bronze') {
    polygon(ctx, [[-20, -6], [-9, -7], [-9, 11], [-20, 10]], '#cda762', '#96764a', 1);
    polygon(ctx, [[14, -25], [23, -27], [29, -22], [27, -16], [17, -15]], '#d2ae6c', '#96764a', 1);
    line(ctx, [[-17, -3], [-12, -3]], '#efd399', 1.2);
  } else {
    polygon(ctx, [[-18, -4], [-11, -4], [-11, 5], [-14, 9], [-18, 5]], '#c18c70', '#986f56', .8);
    line(ctx, [[-17, -2], [-12, -2]], '#ebc599', 1.5);
  }
  roundRect(ctx, 22, -24, 6, 5, 1.5, '#6c586b'); ellipse(ctx, 25, -21.5, 1.8, 1.5, '#dfb9ed');
  roundRect(ctx, -27, 15, 55, 5, 1.5, '#a98b60', '#806e50', 1);
  for (const x of [-17, 18]) {
    circle(ctx, x, 20, 6, '#b89b68', '#806f50', 1.3);
    ctx.save(); ctx.translate(x, 20); ctx.rotate(time * 1.8);
    for (const a of [0, Math.PI / 2]) line(ctx, [[Math.cos(a) * -4.5, Math.sin(a) * -4.5], [Math.cos(a) * 4.5, Math.sin(a) * 4.5]], '#ddc18a', 1.2);
    ctx.restore(); circle(ctx, x, 20, 1.8, '#8c7856');
  }
  if (health < .67) line(ctx, [[-19, -4], [-15, -1], [-18, 3], [-15, 7]], '#7e614c', 1.3);
  if (health < .34) line(ctx, [[16, -17], [19, -12], [16, -8], [19, -4]], '#7e614c', 1.4);
  if (enemy.burnTime > 0) { flame(ctx, -17, 1, .5, time); flame(ctx, 16, 7, .4, time + 2); }
  if (enemy.slowTime > 0) ellipse(ctx, 0, 0, 34, 27, '#d3f6ff19', '#daf9ff99', 1.3);
  ctx.restore();
  if (health < 1) { roundRect(ctx, -20, 27, 40, 3.5, 2, '#6c597055'); roundRect(ctx, -20, 27, Math.max(1, 40 * health), 3.5, 2, material === 'bronze' ? '#e2bb6c' : '#d7a087'); }
  armorMarks(ctx, enemy, health < 1 ? 35 : 28, true);
  ctx.restore();
}

function ashwingHarpy(ctx, enemy, time) {
  const flap = Math.sin(time * 7 + enemy.id * 1.3);
  const material = activeArmor(enemy);
  const damage = material ? 1 - Math.max(0, enemy.shellHp / (enemy.maxShellHp || enemy.shellHp)) : 1;
  const plate = material === 'bronze' ? '#d0a965' : '#c28e77';
  const trim = material === 'bronze' ? '#efd497' : '#e5bda0';
  ctx.save(); ctx.translate(enemy.x, enemy.y + Math.sin(time * 3.8 + enemy.id) * 1.6);
  ellipse(ctx, 2, 17, 11 + flap * .6, 3.5, '#4c574322');
  ctx.scale(ENEMY_SCALE, ENEMY_SCALE);
  curseAura(ctx, enemy, time, 19);
  for (const side of [-1, 1]) {
    ctx.save(); ctx.translate(side * 5, -4); ctx.rotate(side * (.08 + flap * .24)); ctx.scale(side, 1);
    polygon(ctx, [[0, 1], [4, -8], [15, -17], [12, -7], [19, -11], [14, -1], [20, -3], [14, 7], [5, 8], [0, 4]], '#81717e', '#5d5467', 1.1);
    polygon(ctx, [[9, -8], [15, -17], [12, -7], [19, -11], [14, -1], [20, -3], [14, 6], [11, 5], [15, 0], [10, 0], [14, -6]], '#c48a75');
    line(ctx, [[3, 3], [11, -5]], '#b39aa6', 1.1); line(ctx, [[5, 5], [13, 1]], '#b39aa6', 1.1);
    ctx.restore();
  }
  polygon(ctx, [[-6, 7], [-8, 17], [-3, 13], [0, 19], [3, 13], [8, 17], [6, 7]], '#766477', '#574d61', .9);
  for (const side of [-1, 1]) {
    line(ctx, [[side * 4, 11], [side * 5, 17], [side * 9, 18]], '#b69b68', 1.8);
    line(ctx, [[side * 5, 17], [side * 3, 19]], '#d5ba80', 1.3);
  }
  ellipse(ctx, 0, 2, 8.5, 11, '#998297', '#66566e', 1.1);
  ellipse(ctx, 0, -11, 9, 10, '#6c5a70', '#50495b', 1);
  ellipse(ctx, 0, -8.5, 6.9, 7.5, '#c8b09f');
  polygon(ctx, [[-8, -14], [-9, -22], [-3, -18], [0, -24], [3, -18], [9, -22], [8, -14]], '#8d7182', '#62536c', .8);
  line(ctx, [[-7, -20], [-4, -17]], '#d39c7f', 1.5); line(ctx, [[7, -20], [4, -17]], '#d39c7f', 1.5);
  spiritEyes(ctx, 0, -9, .69, true);
  line(ctx, [[-6, -12], [-2, -11]], '#675367', 1); line(ctx, [[6, -12], [2, -11]], '#675367', 1);
  polygon(ctx, [[0, -6], [1.8, -3], [-1.8, -3]], '#d6b477');
  if (material) {
    polygon(ctx, [[-7, -1], [0, -3], [7, -1], [6, 8], [0, 12], [-6, 8]], plate, material === 'bronze' ? '#93744c' : '#956d5e', 1.1);
    line(ctx, [[-5, 1], [0, 3], [5, 1]], trim, 1.3);
    polygon(ctx, [[0, 3], [2, 6], [0, 9], [-2, 6]], '#cdb1e2');
    for (const x of [-5, 5]) circle(ctx, x, 5, .8, trim);
    if (damage > .4) line(ctx, [[3, -1], [1, 2], [4, 5]], '#85635c', 1);
    if (damage > .7) line(ctx, [[-4, 5], [-1, 7], [-3, 10]], '#85635c', 1.1);
  } else {
    const color = SPIRIT_COLORS[Math.min(7, enemy.layer)] || COLORS.purple;
    polygon(ctx, [[0, -1], [4, 4], [0, 10], [-4, 4]], color, '#c9b7dc', .7);
  }
  armorMarks(ctx, enemy, 25);
  if (enemy.slowTime > 0) {
    ctx.beginPath(); ctx.ellipse(0, 9, 13, 7, 0, .2, Math.PI * 1.8); ctx.strokeStyle = '#d7f6edb3'; ctx.lineWidth = 1.3; ctx.stroke();
    circle(ctx, -11, 6, 1.3, '#ecfff1'); circle(ctx, 12, 11, 1, '#ecfff1');
  }
  if (enemy.burnTime > 0) { flame(ctx, -9, 6, .36, time + enemy.id); flame(ctx, 8, 7, .32, time + 1); }
  ctx.restore();
}

function obsidianTitan(ctx, enemy, time) {
  const stride = Math.sin(time * 2 + enemy.id * .7);
  const material = activeArmor(enemy);
  const health = Math.max(0, Math.min(1, enemy.shellHp / (enemy.maxShellHp || enemy.shellHp || 1)));
  const plate = material === 'bronze' ? '#bf9b5f' : '#a67e70';
  const trim = material === 'bronze' ? '#e1c38b' : '#d4b39b';
  const plateEdge = material === 'bronze' ? '#897148' : '#7e6159';
  ctx.save(); ctx.translate(enemy.x, enemy.y + Math.abs(stride) * .55);
  ellipse(ctx, 1, 32, 28, 8, '#3443432d'); curseAura(ctx, enemy, time, 34);
  ctx.save(); ctx.scale(.93, .93);
  // Broad basalt limbs and heavy, changing armor keep this giant distinct from a carrier.
  for (const side of [-1, 1]) {
    const step = side * stride * 1.2;
    roundRect(ctx, side * 10 - 6, 15 + step, 12, 16, 3, '#505768', '#394351', 1.2);
    polygon(ctx, [[side * 10 - 8, 28 + step], [side * 10 + 7, 28 + step], [side * 10 + 9, 35 + step], [side * 10 - 9, 35 + step]], '#60687a', '#3f4a58', 1.2);
    line(ctx, [[side * 10 - 5, 31 + step], [side * 10 + 5, 31 + step]], '#88909b', 1.2);
  }
  polygon(ctx, [[-18, -10], [18, -10], [19, 12], [11, 22], [-11, 22], [-19, 12]], '#51596d', '#354250', 1.4);
  polygon(ctx, [[-17, -7], [-4, -10], [-3, 16], [-11, 19], [-17, 10]], '#6e7688');
  for (const side of [-1, 1]) {
    ctx.save(); ctx.translate(side * 22, -5); ctx.rotate(side * stride * .035);
    polygon(ctx, [[-9, -6], [1, -11], [10, -7], [11, 4], [7, 10], [-7, 9], [-11, 2]], '#677184', '#3b4857', 1.3);
    polygon(ctx, [[-8, -6], [1, -9], [8, -5], [7, -1], [-7, 0]], '#89909e');
    roundRect(ctx, -7, 7, 14, 14, 3, '#555e71', '#3c4755', 1.1);
    roundRect(ctx, -8, 15, 16, 7, 2, plate, plateEdge, .9);
    polygon(ctx, [[-7, 21], [7, 21], [9, 29], [4, 33], [-6, 31], [-9, 26]], '#626c7d', '#3e4959', 1.1);
    for (const x of [-3, 1, 5]) line(ctx, [[x, 24], [x + 1, 29]], '#414d5b', .8);
    line(ctx, [[-4, 10], [-1, 13], [-4, 16]], '#93c9c35e', 1.1);
    ctx.restore();
  }
  polygon(ctx, [[-13, -33], [-6, -39], [10, -37], [15, -30], [14, -13], [7, -7], [-9, -9], [-15, -18]], '#697284', '#3b4858', 1.4);
  polygon(ctx, [[-13, -32], [-6, -37], [10, -35], [12, -29], [-10, -27]], '#8b94a0');
  polygon(ctx, [[-13, -31], [-16, -42], [-8, -37], [-3, -44], [2, -36], [11, -40], [14, -31]], '#565c70', '#3d4657', 1.1);
  line(ctx, [[-10, -29], [10, -29]], plate, 3.2);
  roundRect(ctx, -10, -25, 20, 7, 2, '#354553');
  ellipse(ctx, -5, -21.5, 2.8, 1.7, '#a3e3d4'); ellipse(ctx, 5, -21.5, 2.8, 1.7, '#a3e3d4');
  line(ctx, [[-10, -26], [-2, -24]], '#485265', 2); line(ctx, [[10, -26], [2, -24]], '#485265', 2);
  polygon(ctx, [[-1, -21], [2, -15], [-3, -15]], '#8993a0');
  line(ctx, [[-5, -12], [5, -12]], '#435060', 1.3);
  if (material) {
    polygon(ctx, [[-15, -7], [-5, -10], [0, -6], [5, -10], [15, -7], [13, 10], [0, 18], [-13, 10]], plate, plateEdge, 1.3);
    polygon(ctx, [[-12, -5], [-5, -7], [-2, -3], [-3, 11], [-10, 7]], trim);
    line(ctx, [[1, -3], [10, -5]], trim, 1.3);
    for (const [x, y] of [[-10, -1], [10, -1], [-8, 9], [8, 9]]) circle(ctx, x, y, 1.2, trim, plateEdge, .5);
    if (health < .7) line(ctx, [[8, -7], [4, -3], [7, 1], [3, 6]], plateEdge, 1.4);
    if (health < .35) line(ctx, [[-11, 3], [-6, 6], [-8, 10], [-3, 13]], plateEdge, 1.5);
  }
  polygon(ctx, [[0, -3], [5, 4], [0, 12], [-5, 4]], '#6e668b', '#d1b1df', .9);
  polygon(ctx, [[0, 0], [2.5, 4], [0, 8], [-2.5, 4]], '#a9dfd0');
  line(ctx, [[-12, -15], [-8, -18], [-10, -22]], '#a0cfc580', 1.1);
  if (enemy.burnTime > 0) { flame(ctx, -20, 9, .5, time); flame(ctx, 18, 16, .46, time + 2); }
  if (enemy.slowTime > 0) {
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(side * 10, 28, 9, 4.5, 0, .15, Math.PI * 1.9); ctx.strokeStyle = '#b8e5dd8c'; ctx.lineWidth = 1.2; ctx.stroke();
    }
  }
  ctx.restore();
  roundRect(ctx, -24, 38, 48, 4.5, 2.2, '#35445370');
  roundRect(ctx, -24, 38, Math.max(1, 48 * health), 4.5, 2.2, material === 'bronze' ? '#dbb772' : '#c69a87');
  armorMarks(ctx, enemy, 48, true);
  ctx.restore();
}

function drawEnemy(ctx, enemy, time, path) {
  if (enemy.kind === 'blimp') { trojanConstruct(ctx, enemy, time, path); return; }
  if (enemy.kind === 'harpy') { ashwingHarpy(ctx, enemy, time); return; }
  if (enemy.kind === 'titan') { obsidianTitan(ctx, enemy, time); return; }
  const bob = Math.sin(time * 4 + enemy.id * 1.7) * 1.1;
  ctx.save(); ctx.translate(enemy.x, enemy.y + bob); ctx.rotate(Math.sin(time * 3 + enemy.id) * .065);
  ctx.scale(ENEMY_SCALE, ENEMY_SCALE);
  ellipse(ctx, 2, 18, 9, 3.4, '#4c774422');
  curseAura(ctx, enemy, time);
  const material = activeArmor(enemy);
  if (material === 'bronze') bronzeSentinel(ctx, enemy);
  else if (material === 'ceramic') amphoraKnight(ctx, enemy);
  else shade(ctx, enemy, time, enemy.kind === 'frost');
  if (material && enemy.kind === 'frost') snowflake(ctx, 0, -25, 3.7, '#e9ffff');
  armorMarks(ctx, enemy);
  if (enemy.slowTime > 0) {
    ellipse(ctx, 0, 1, 16, 20, '#d3f6ff22', '#dcfaffbb', 1.3);
    line(ctx, [[-14, -11], [-9, -6]], '#f5ffff', 1.2); line(ctx, [[12, 8], [16, 12]], '#f5ffff', 1.2);
  }
  if (enemy.burnTime > 0) { flame(ctx, -7, 7, .48, time + enemy.id); flame(ctx, 5, 9, .4, time + enemy.id + 1); }
  ctx.restore();
}

function drawShot(ctx, shot) {
  const life = Math.max(0, shot.ttl / (shot.maxTtl || .2));
  ctx.save(); ctx.globalAlpha = Math.min(1, life * 1.6);
  if (shot.type === 'bomb') {
    line(ctx, [[shot.fromX, shot.fromY], [shot.x, shot.y]], '#fbdd8e88', 3);
    circle(ctx, shot.x, shot.y, 4.5, '#405263', '#273c48', 1);
  } else if (shot.type === 'ice') {
    line(ctx, [[shot.fromX, shot.fromY], [shot.x, shot.y]], '#e7ffffaa', 2);
  } else if (shot.type === 'fire') {
    line(ctx, [[shot.fromX, shot.fromY], [shot.x, shot.y]], '#f6ad5d66', 2.4);
    circle(ctx, shot.x, shot.y, 7, '#ffd88a33');
    flame(ctx, shot.x, shot.y, .46, 1 - life);
  } else if (shot.type === 'hades') {
    const dx = shot.x - shot.fromX; const dy = shot.y - shot.fromY; const length = Math.hypot(dx, dy) || 1;
    const nx = -dy / length * 4; const ny = dx / length * 4;
    const points = [[shot.fromX, shot.fromY], [shot.fromX + dx * .4 + nx, shot.fromY + dy * .4 + ny], [shot.fromX + dx * .72 - nx * .5, shot.fromY + dy * .72 - ny * .5], [shot.x, shot.y]];
    line(ctx, points, '#9576d873', 3.2); line(ctx, points, '#c1eaddaa', 1.1);
    circle(ctx, shot.x, shot.y, 7, '#a995dc22'); flame(ctx, shot.x, shot.y, .48, 1 - life, '#a18acd', '#bfeedd');
  } else if (shot.type === 'super') {
    const dx = shot.x - shot.fromX; const dy = shot.y - shot.fromY; const length = Math.hypot(dx, dy) || 1;
    const nx = -dy / length * 4; const ny = dx / length * 4;
    const points = [[shot.fromX, shot.fromY], [shot.fromX + dx * .35 + nx, shot.fromY + dy * .35 + ny], [shot.fromX + dx * .55 - nx, shot.fromY + dy * .55 - ny], [shot.x, shot.y]];
    line(ctx, points, '#f4cf6c88', 3.3); line(ctx, points, '#fff2bddd', 1.4);
    circle(ctx, shot.x, shot.y, 2, '#fff2bd');
  } else {
    const dx = shot.x - shot.fromX; const dy = shot.y - shot.fromY; const length = Math.hypot(dx, dy) || 1;
    line(ctx, [[shot.fromX, shot.fromY], [shot.x, shot.y]], shot.type === 'super' ? '#ffdea66e' : '#fff6d05e', 1.5);
    line(ctx, [[shot.x - dx / length * 10, shot.y - dy / length * 10], [shot.x, shot.y]], shot.color || '#6e694f', 2.4);
    circle(ctx, shot.x, shot.y, 2, '#fff2bd');
  }
  ctx.restore();
}

function drawEffect(ctx, effect) {
  const life = Math.max(0, effect.ttl / (effect.maxTtl || .3)); const progress = 1 - life;
  ctx.save(); ctx.translate(effect.x, effect.y); ctx.globalAlpha = life;
  const radius = (effect.radius || 20) * (.25 + progress * .85) * (effect.type === 'pop' ? .8 : 1);
  if (effect.type === 'blast') {
    circle(ctx, 0, 0, radius, '#ffe4a24a', '#f4ae5f', 2.5 * life);
    circle(ctx, 0, 0, radius * .6, '#ffebbd44');
    for (let i = 0; i < 8; i += 1) {
      const a = i * Math.PI / 4 + .2; const r = radius * .8;
      circle(ctx, Math.cos(a) * r, Math.sin(a) * r, 3.5 * life, '#fff0bd');
    }
  } else if (effect.type === 'frost') {
    circle(ctx, 0, 0, radius, '#c9f9ff19', '#d6ffffbb', 1.8);
    circle(ctx, 0, 0, radius * .83, null, '#a4e9e977', 1);
    for (let i = 0; i < 8; i += 1) {
      const a = i * Math.PI / 4 + .2;
      circle(ctx, Math.cos(a) * radius, Math.sin(a) * radius, 1.8 * life + .4, '#edffefbb');
    }
  } else if (effect.type === 'fire') {
    circle(ctx, 0, 0, radius, '#ffc77312', '#f0b56f9c', 1.7);
    circle(ctx, 0, 0, radius * .83, null, '#ffe2a84d', 1.1);
    for (let i = 0; i < 9; i += 1) {
      const a = i * Math.PI * 2 / 9 + .3;
      flame(ctx, Math.cos(a) * radius, Math.sin(a) * radius, .25 + life * .2, progress * 2 + i);
    }
  } else if (effect.type === 'soul') {
    circle(ctx, 0, 0, radius, '#9c82ca0f', '#b69bd6a3', 1.8);
    circle(ctx, 0, 0, radius * .83, null, '#addfd280', 1.2);
    circle(ctx, 0, 0, radius * .63, '#b4dacf08', '#cbd2e647', .8);
    for (let i = 0; i < 10; i += 1) {
      const a = i * Math.PI / 5 + progress * .25;
      const x = Math.cos(a) * radius; const y = Math.sin(a) * radius;
      flame(ctx, x, y, .25 + life * .2, progress * 2 + i, '#a18acd', '#c3f0df');
      circle(ctx, Math.cos(a + .08) * radius * .94, Math.sin(a + .08) * radius * .94, 1 + life, '#d7efde88');
    }
  } else if (effect.type === 'leak') {
    circle(ctx, 0, 0, radius, '#f4876455', '#f88664', 2);
  } else {
    for (let i = 0; i < 6; i += 1) {
      const a = i * Math.PI / 3 + .35; const inner = radius * .48;
      line(ctx, [[Math.cos(a) * inner, Math.sin(a) * inner], [Math.cos(a) * radius, Math.sin(a) * radius]], i % 2 ? '#fff9dd' : (effect.color || '#ffcd77'), 2.5 * life + .5);
    }
    circle(ctx, 0, 0, 4 * life, '#fff7d8');
  }
  ctx.restore();
}

function drawRange(ctx, x, y, range, valid = true, selected = false) {
  circle(ctx, x, y, range, selected ? '#fff8d51c' : valid ? '#f5ffe52b' : '#ed756831', selected ? '#fffbdfaa' : valid ? '#f5ffe4ce' : '#d57469bb', 2);
  ctx.save(); ctx.setLineDash([3, 4]); circle(ctx, x, y, 17, null, valid ? '#fffce6b3' : '#d66f63bb', 1.3); ctx.restore();
}

export function drawGame(ctx, state, view = {}) {
  const simulationTime = state.time ?? 0;
  const time = view.time ?? simulationTime;
  const map = getMap(state.mapId);
  ctx.clearRect(0, 0, WIDTH, HEIGHT); ctx.drawImage(backgroundFor(map.id), 0, 0, WIDTH, HEIGHT);
  const selected = state.towers.find(tower => tower.id === view.selectedId);
  if (selected) {
    const position = getTowerPosition(selected, simulationTime);
    drawRange(ctx, position.x, position.y, getTowerStats(selected).range, true, true);
    if (selected.type === 'plane') drawOrbit(ctx, selected, simulationTime);
  }
  let placement;
  if (view.placing && view.pointer && TOWERS[view.placing]) {
    const { x, y } = view.pointer;
    placement = { id: state.nextId, type: view.placing, x, y, level: 0 };
    const valid = canPlace(state, view.placing, x, y).ok;
    const position = getTowerPosition(placement, simulationTime);
    drawRange(ctx, position.x, position.y, getTowerStats(placement).range, valid);
    if (placement.type === 'plane') drawOrbit(ctx, placement, simulationTime, valid);
    if (!valid) {
      line(ctx, [[x - 6, y - 6], [x + 6, y + 6]], '#d96c61', 2);
      line(ctx, [[x + 6, y - 6], [x - 6, y + 6]], '#d96c61', 2);
    }
  }
  for (const tower of state.towers) {
    if (tower.type === 'plane') airstrip(ctx, tower);
    else drawTower(ctx, tower, time);
  }
  for (const enemy of state.bloons) drawEnemy(ctx, enemy, time, map.path);
  for (const shot of state.shots) drawShot(ctx, shot);
  for (const tower of state.towers) if (tower.type === 'plane') drawAircraft(ctx, tower, simulationTime);
  for (const effect of state.effects) drawEffect(ctx, effect);
  if (placement) {
    ctx.save(); ctx.globalAlpha = .62;
    if (placement.type === 'plane') { airstrip(ctx, placement); drawAircraft(ctx, placement, simulationTime); }
    else drawTower(ctx, placement, time);
    ctx.restore();
  }
  if (view.keyboard && view.pointer) {
    const { x, y } = view.pointer;
    ctx.save(); ctx.setLineDash([3, 4]); circle(ctx, x, y, 21, null, '#fffde3', 1.5); ctx.restore();
    for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) line(ctx, [[x + Math.cos(a) * 23, y + Math.sin(a) * 23], [x + Math.cos(a) * 27, y + Math.sin(a) * 27]], '#fffde3', 1.5);
  }
}

export function drawTowerIcon(canvas, type) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save(); ctx.translate(canvas.width / 2, canvas.height / 2 + canvas.height * .065);
  const scale = Math.min(canvas.width, canvas.height) / 64 * .97; ctx.scale(scale, scale);
  drawTower(ctx, { type, x: 0, y: 0, level: 0 }, 0, 1); ctx.restore();
}
