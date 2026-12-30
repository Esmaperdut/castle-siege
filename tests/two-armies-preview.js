// tests/two-armies-preview.js
// The Brimstone Host and the Thousand Lanterns as the game draws them: side by side, in a battle, and every unit
// standing, walking, attacking and falling. Only the canvases on screen are drawn.

import { drawAnyUnit, bakeAnyCastleBase } from '../js/artStyle.js';
import { CASTLES } from '../js/castles.js';
import { PIT_UNIT_TYPES, PIT_UNITS } from '../js/pitMeta.js';
import { LANTERN_UNIT_TYPES, LANTERN_UNITS } from '../js/lanternMeta.js';

const ARMIES = [
  { id: 'pit', name: 'THE BRIMSTONE HOST', types: PIT_UNIT_TYPES, units: PIT_UNITS,
    sub: 'Demons. Hell is full, and they are looking for somewhere with thick walls and a view. Wine red and black iron, bone horns, and fire that is always burning somewhere on them.',
    line: [['imp', 100], ['guard', 180], ['thrower', 265], ['hound', 360], ['gaoler', 465], ['nightmare', 580], ['fury', 700], ['lord', 850], ['duke', 985], ['mason', 1080]],
    crowd: ['imp', 'imp', 'guard', 'imp', 'guard', 'thrower', 'imp', 'guard', 'imp', 'hound'], big: ['lord', 'nightmare', 'gaoler', 'duke', 'fury'],
    more: { duke: ['the warlord, and your Commander if you defend with them', 'Perfectly polite. He has a list of who sleeps where, and your Keep is on it as "with view".'], mason: ['the builder', 'He does not lay stones, he pours them.'] } },
  { id: 'lantern', name: 'THE THOUSAND LANTERNS', types: LANTERN_UNIT_TYPES, units: LANTERN_UNITS,
    sub: 'An empire from the far east. Your castle stands where the Emperor\'s favourite painting shows a hill with a plum tree, and the Emperor does not change paintings. Black lacquer laced with cherry pink, paper white, straw and old gold.',
    line: [['spear', 95], ['blade', 170], ['bow', 250], ['shadow', 325], ['monk', 415], ['rider', 520], ['crane', 640], ['dragon', 845], ['general', 1000], ['joiner', 1085]],
    crowd: ['spear', 'spear', 'blade', 'spear', 'bow', 'spear', 'shadow', 'spear', 'blade', 'monk'], big: ['dragon', 'rider', 'monk', 'general', 'crane'],
    more: { general: ['the warlord, and your Commander if you defend with them', 'Has never raised their voice. The fan says when; the sword is for afterwards.'], joiner: ['the builder', 'Not one nail. The wall will hold because the pieces want it to.'] } },
];
const BIG = { pit_lord: 1.35, lantern_dragon: 1.25 }, WIDE = { pit_duke: 1.85, lantern_general: 1.85, pit_nightmare: 1.8, pit_fury: 1.7, lantern_rider: 1.8, lantern_crane: 1.7, pit_hound: 2, pit_gaoler: 2 }, page = document.getElementById('page'), seen = new Map();
const watch = new IntersectionObserver((l) => l.forEach((e) => { seen.get(e.target).on = e.isIntersecting; }));

function el(tag, cls, html, host = page) { const n = document.createElement(tag); if (cls) n.className = cls; n.innerHTML = html; host.appendChild(n); return n; }
function canvas(host, w, h, zoom, draw) {
  const c = document.createElement('canvas'); c.width = w * 2 * zoom; c.height = h * 2 * zoom; c.style.width = `${w * zoom}px`; c.style.height = `${h * zoom}px`; host.appendChild(c);
  const ctx = c.getContext('2d'); ctx.setTransform(2 * zoom, 0, 0, 2 * zoom, 0, 0); seen.set(c, { on: false, draw: (t) => draw(ctx, t) }); watch.observe(c);
}
const paper = (ctx, w, h) => { ctx.fillStyle = '#e7dcc0'; ctx.fillRect(0, 0, w, h); };
const label = (ctx, x, y, s, col = '#2a1f10', size = 11) => { ctx.font = `bold ${size}px Georgia, serif`; ctx.textAlign = 'center'; ctx.fillStyle = col; ctx.fillText(s, x, y); };
let ground = null;

for (const A of ARMIES) {
  const T = (u) => `${A.id}_${u}`;
  el('h1', '', A.name); el('p', 'sub', A.sub);
  canvas(page, 1120, 200, 1, (ctx, t) => { paper(ctx, 1120, 200); for (const [u, x] of [['', 35], ...A.line]) { drawAnyUnit(ctx, u ? T(u) : 'defender_shieldbearer', x, 168, { state: 'idle', phase: 0, facing: 1, time: t, seed: 3, scale: 1.4 }); label(ctx, x, 190, u ? A.types[T(u)].name.replace(/^(General|Duke) /, '') : 'Yours', u ? '#2a1f10' : '#7a6a48', 10); } });
  el('p', 'cap', 'In battle, twice the game size');
  const men = []; let s = 37; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const B = [[A.big[0], 400, 96, -1], [A.big[1], 205, 60, 1], [A.big[2], 285, 104, 1], [A.big[3], 130, 104, 1], [A.big[4], 480, 122, -1]].map(([u, x, y, f], i) => ({ type: T(u), x, y, f, i, p: i / 5, st: i % 2 ? 'walk' : 'attack' }));
  for (let r = 0; r < 3; r++) for (let i = 0; i < 18; i++) { const x = 18 + i * 30 + (r % 2) * 15 + rnd() * 6, y = 40 + r * 28 + rnd() * 6; if (!B.some((b) => Math.abs(b.x - x) < (b === B[0] ? 62 : 30) && Math.abs(b.y - y) < 24)) men.push({ type: T(A.crowd[(i * 7 + r * 3) % 10]), x, y, f: x < 285 ? 1 : -1, i, p: rnd(), st: r === 2 ? 'attack' : 'walk' }); }
  ['longbowman', 'shieldbearer', 'crossbowman', 'commander', 'halberdier', 'longbowman', 'shieldbearer', 'mason', 'crossbowman'].forEach((d, i) => men.push({ type: `defender_${d}`, x: [60, 120, 176, 240, 300, 346, 400, 452, 505][i], y: 150 + (i % 2) * 5, f: i % 2 ? 1 : -1, i, p: i / 9, st: 'attack' }));
  men.push(...B); men.sort((a, b) => a.y - b.y);
  canvas(page, 550, 200, 2, (ctx, t) => { ground ||= bakeAnyCastleBase(CASTLES.stonekeep, 1); ctx.drawImage(ground, 365, 40, 550, 200, 0, 0, 550, 200); for (const m of men) drawAnyUnit(ctx, m.type, m.x, m.y, { state: m.st, phase: (t / 1.5 + m.p) % 1, facing: m.f, time: t, seed: m.i, scale: 1 }); });
  for (const id of Object.keys(A.types)) {
    const u = id.slice(A.id.length + 1), unit = A.units[id], [idea, text] = A.more[u] || [unit.plan, unit.blurb], c = el('div', 'card', `<h3>${A.types[id].name}<span>${idea}</span></h3><p>${text}</p>`), z = BIG[id] || WIDE[id] || 2.2, H = BIG[id] ? 175 : WIDE[id] ? (/fury|crane|duke|general/.test(id) ? 190 : 150) : 145, X = BIG[id] ? [120, 330, 540, 760] : [100, 280, 470, 680];
    canvas(c, 1096, H, 1, (ctx, t) => {
      paper(ctx, 1096, H); const put = (x, state, phase, scale = z) => drawAnyUnit(ctx, id, x, H - 30, { facing: 1, time: t, seed: Math.round(x / 90), state, phase, scale });
      put(X[0], 'idle', 0); put(X[1], 'walk', (t * (BIG[id] ? 0.7 : 1.3)) % 1); put(X[2], 'attack', (t / (BIG[id] ? 2.2 : 1.5)) % 1); put(X[3], 'death', Math.min(1, (t % 2.8) / 1.3));
      (BIG[id] ? ['attack'] : ['idle', 'walk', 'attack']).forEach((st, i) => put((BIG[id] ? 990 : 870) + i * 82, st, (t * (st === 'walk' ? 1.3 : 0.6)) % 1, 1));
      ['standing', 'moving', 'attacking', 'falling'].forEach((l, i) => label(ctx, X[i], H - 7, l, '#6b5a3a')); label(ctx, BIG[id] ? 990 : 950, H - 7, 'in the game', '#6b5a3a');
    });
  }
}
const T0 = performance.now();
(function frame(now) { for (const c of seen.values()) if (c.on) c.draw(((now || T0) - T0) / 1000); requestAnimationFrame(frame); })();
