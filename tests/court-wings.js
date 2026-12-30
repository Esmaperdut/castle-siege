// All the Black Court's dragons, large and in every state (tests/court-wings.html).
import { drawAnyUnit } from '../js/artStyle.js';
import { wearBlue } from '../js/woodcutArt.js';
import '../js/courtGarrisonArt.js';
const cv = document.querySelector('canvas'), c = cv.getContext('2d'); c.fillStyle = '#e7dcc0'; c.fillRect(0, 0, cv.width, cv.height);
const put = (t, x, y, k, o) => { const R = 100, q = 2 * Math.max(1, k), m = document.createElement('canvas'); m.width = m.height = R * 2 * q; const p = m.getContext('2d'); p.scale(q, q); p.translate(R, R + 44); drawAnyUnit(p, t, 0, 0, { state: 'idle', phase: 0, facing: 1, time: 1, seed: 3, scale: 1.0001, ...o }); if (/wyrm|aloft/.test(t)) wearBlue(p, m, 'tomb_'); c.drawImage(m, x - R * k, y - (R + 44) * k, R * 2 * k, R * 2 * k); };
[['drowned_wyrm', 'Court Dragon, in the yard'], ['drowned_aloft', 'Court Dragon, flying'], ['drowned_dragon', 'Dragon Rider'], ['drowned_nerion', 'Prince Nerion'], ['drowned_drake', 'Drake Rider'], ['drowned_sisters', 'The Three Sisters']].forEach(([t, n], i) => {
  const X = (i % 3) * 640, Y = i < 3 ? 0 : 560, big = t.endsWith('sisters') ? 2.6 : 3; c.fillStyle = '#1d1610'; c.font = 'bold 26px Segoe UI'; c.fillText(n, X + 24, Y + 40); put(t, X + 320, Y + 330, big, {});
  [[{ state: 'walk', phase: 0.15 }], [{ state: 'walk', phase: 0.6, facing: -1 }], [{ state: 'attack', phase: 0.5 }], [{ state: 'death', phase: 1 }]].forEach(([o], j) => put(t, X + 90 + j * 155, Y + 510, 1.1, o));
});
document.title = 'ready';
