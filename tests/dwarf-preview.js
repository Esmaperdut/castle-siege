// tests/dwarf-preview.js
// The Grudge Hold as the game draws it: every unit and engine in every state, and the cannon and the
// copter's bombing run played out: the reference for building them into the game.

import { WOODCUT_KIT } from '../js/woodcutArt.js';
import { drawAnyUnit, bakeAnyCastleBase } from '../js/artStyle.js';
import { CASTLES } from '../js/castles.js';
import { drawDwarfCopter, bomb } from '../js/dwarfArt.js';
import { drawDwarfTower, drawDwarfRam, drawDwarfLadder, drawDwarfCannon, cannonMuzzle, FIRE_AT } from '../js/dwarfSiegeArt.js';
import { DWARF_UNIT_TYPES } from '../js/dwarfMeta.js';

const { TAU } = WOODCUT_KIT;

// =====================================================================================
// PAGE: rendering helpers
// =====================================================================================
const DPR = 2;
function makeCanvas(host, w, h, zoom = 1) {
  const c = document.createElement('canvas');
  c.width = w * DPR * zoom; c.height = h * DPR * zoom;
  c.style.width = `${w * zoom}px`; c.style.height = `${h * zoom}px`;
  host.appendChild(c);
  const ctx = c.getContext('2d');
  ctx.setTransform(DPR * zoom, 0, 0, DPR * zoom, 0, 0);
  ctx.imageSmoothingEnabled = zoom === 1;
  return { c, ctx, w, h };
}

function parchment(ctx, w, h) {
  ctx.fillStyle = '#e7dcc0'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(120,96,60,0.12)'; ctx.lineWidth = 1;
  for (let y = 6; y < h; y += 7) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y + 3); ctx.stroke(); }
}
function label(ctx, x, y, text, col = '#2a1f10', size = 12, align = 'center') {
  ctx.font = `bold ${size}px Georgia, serif`; ctx.textAlign = align; ctx.fillStyle = col; ctx.fillText(text, x, y);
}

const bases = {};
function terrain(id) {
  if (!bases[id]) bases[id] = bakeAnyCastleBase(CASTLES[id], 1);
  return bases[id];
}
function terrainCrop(ctx, id, sx, sy, w, h, dx = 0, dy = 0) {
  ctx.drawImage(terrain(id), sx, sy, w, h, dx, dy, w, h);
}

// =====================================================================================
// PAGE: sections
// =====================================================================================
const animators = [];
const T0 = performance.now();

const $ = (id) => document.getElementById(id);
const addCard = (host, name, idea, text = '') => { const c = document.createElement('div'); c.className = 'card'; c.innerHTML = `<h3>${name}<span>${idea}</span></h3>${text ? `<p>${text}</p>` : ''}`; $(host).appendChild(c); return c; };
const cl = (v) => Math.max(0, Math.min(1, v)), lerp = (a, b, t) => a + (b - a) * t, sm = (v) => { v = cl(v); return v * v * (3 - 2 * v); };
const NAME = (id) => DWARF_UNIT_TYPES[id].name;
/** Which beat of a loop we are in: fighting, or a death that lasts 1.6 s and then nothing (null). */
const fate = (t, dieAt, live) => { const d = t - dieAt; return d < 0 ? live : d > 1.6 ? null : { state: 'death', phase: cl(d / 1.1) }; };

// --- the whole army side by side, a garrison soldier first, for scale
{
  const { ctx } = makeCanvas($('line'), 1120, 210), row = [['defender_shieldbearer', 52], ['dwarf_warrior', 140], ['dwarf_gunner', 230], ['dwarf_hammer', 330], ['dwarf_berserker', 430], ['dwarf_miner', 530], ['dwarf_crew', 630], ['dwarf_copter', 755], ['dwarf_ancestor', 900], ['dwarf_king', 1040]];
  animators.push((t) => { parchment(ctx, 1120, 210); for (const [id, x] of row) { drawAnyUnit(ctx, id, x, 172, { state: 'idle', phase: 0, facing: 1, time: t, seed: 3, scale: 2 }); label(ctx, x, 200, id.startsWith('dwarf') ? NAME(id) : 'Shieldbearer', id.startsWith('dwarf') ? '#2a1f10' : '#7a6a48', 10.5); } });
}
// --- one card per unit: standing, walking, attacking, falling; then at the size it has in the game
const UNITS = [
  ['dwarf_warrior', 'the basic soldier', 'Slower than a man, but twice as hard to kill. Carries ladders, fills the tower, guards the cannons.'],
  ['dwarf_gunner', 'slow, loud, and arrows cannot match it', 'One heavy shot that goes through shields, then a long reload. Short range: he has to come close to the wall.'],
  ['dwarf_hammer', 'the king\'s own guard', 'The heaviest foot soldier. Every third blow knocks your men back a step.'],
  ['dwarf_berserker', 'broke his oath, wants to die well', 'No armour and the fastest dwarf. The more wounded he is, the faster he strikes.'],
  ['dwarf_miner', 'brings the wall down from below', 'Walks up to the foot of the wall, sets down his keg and runs. The blast hits the wall and everyone standing above it. Shoot him on the way and the keg goes off among his friends.'],
  ['dwarf_crew', 'comes with every cannon', 'Loads and aims. A cannon with no crew does not fire, so your archers have a second target.'],
  ['dwarf_copter', 'flies over the wall and bombs it', 'Two bombs, then it goes home to load. Only arrows and bolts can reach it.'],
  ['dwarf_ancestor', 'the big one: a statue that got up and walked', 'Very slow, hardly feels arrows, breaks gates with its fists. One per siege, two in the last wave.'],
];
function unitCard(host, id, idea, text, H, z) {
  const { ctx } = makeCanvas(addCard(host, NAME(id), idea, text), 1100, H);
  animators.push((t) => {
    parchment(ctx, 1100, H); const y = H - 30, put = (x, state, phase, scale = z) => drawAnyUnit(ctx, id, x, y, { facing: 1, time: t, seed: 3, state, phase, scale });
    put(110, 'idle', 0); put(310, 'walk', (t * 1.2) % 1); put(520, 'attack', (t / 1.5) % 1); put(740, 'death', Math.min(1, (t % 2.6) / 1.2));
    ['idle', 'walk', 'attack'].forEach((st, i) => put(885 + i * 78, st, (t * (st === 'walk' ? 1.2 : 0.67)) % 1, 1));
    ['standing', 'walking', 'attacking', 'falling'].forEach((l, i) => label(ctx, [110, 310, 520, 740][i], H - 8, l, '#6b5a3a', 11)); label(ctx, 963, H - 8, 'in the game', '#6b5a3a', 11);
  });
}
for (const [id, idea, text] of UNITS) { const big = id === 'dwarf_ancestor' || id === 'dwarf_copter'; unitCard('units', id, idea, text, big ? 205 : 145, big ? 2 : 2.6); }
unitCard('lord', 'dwarf_king', 'carried to war standing on his shield', 'Slow, and he never stops walking. He keeps a book of grudges: each dwarf you kill near him makes the rest of them hit harder.', 210, 2);

// --- the cannon and the copter at work on Stonekeep
function burst(ctx, x, y, q, s = 1) { // powder blast with flying stones, q 0..1
  if (q < 0 || q > 1) return; const e = 1 - Math.pow(1 - q, 3); ctx.save();
  for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.3, d = (6 + e * (20 + (i % 3) * 8)) * s; ctx.globalAlpha = cl((1 - q) * 2); ctx.fillStyle = '#c9c2ae'; ctx.strokeStyle = '#17110a'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.rect(x + Math.cos(a) * d - 2, y + Math.sin(a) * d * 0.6 - Math.sin(q * Math.PI) * 16 * s, 4, 3.4); ctx.fill(); ctx.stroke(); }
  ctx.globalAlpha = 1; const z = cl((1 - q) * 2.2);
  for (const [w, c] of [[1, '#17110a'], [0, '#f3eee0']]) for (let i = 0; i < 7; i++) { const a = i * 0.9, d = (i ? 5 + e * 9 : 0) * s; ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y - 4 - e * 7 + Math.sin(a) * d * 0.7, ((3.4 + e * 4 + (i % 3)) * s + w) * z, 0, TAU); ctx.fillStyle = c; ctx.fill(); }
  ctx.globalAlpha = 1;
  if (q < 0.2) { const r = 15 * s * (1 - q * 2); ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, d = i % 2 ? r * 0.5 : r; ctx.lineTo(x + Math.cos(a) * d, y - 4 + Math.sin(a) * d); } ctx.closePath(); ctx.fillStyle = '#ffb53d'; ctx.fill(); ctx.strokeStyle = '#17110a'; ctx.lineWidth = 1.2; ctx.stroke(); }
  ctx.restore();
}
{
  const { ctx } = makeCanvas(addCard('special', 'Great Cannon', 'a siege that never comes close', 'It stops far from the wall and shoots at it. Each ball breaks a piece of the wall and hits the men standing there. Longbows can just reach the crew; waiting behind the walls no longer works.'), 550, 220, 2);
  const LOOP = 7, guns = [{ x: 92, y: 82, at: 0.6, hx: 294, hy: 68 }, { x: 58, y: 178, at: 3.4, hx: 294, hy: 160 }], SHOT = 3.2, FLY = 0.42;
  const men = [[328, 40, 0, 99], [326, 74, 0.4, 0.6 + SHOT * FIRE_AT + FLY], [330, 118, 0.7, 99], [326, 168, 0.2, 3.4 + SHOT * FIRE_AT + FLY], [330, 204, 0.5, 99]];
  animators.push((T) => {
    const t = T % LOOP; terrainCrop(ctx, 'stonekeep', 100, 215, 550, 220);
    const list = men.map(([x, y, p, die], i) => ({ y, draw: () => { const f = fate(t, die, { state: 'attack', phase: (T / 1.2 + p) % 1 }); if (f) drawAnyUnit(ctx, i % 2 ? 'defender_crossbowman' : 'defender_longbowman', x + (f.state === 'death' ? f.phase * 16 : 0), y, { ...f, facing: -1, time: T, seed: i, scale: 1 }); } }));
    for (const g of guns) {
      const p = (t - g.at) / SHOT, on = p >= 0 && p <= 1;
      list.push({ y: g.y, draw: () => drawDwarfCannon(ctx, g.x, g.y, { dir: 'right', state: on ? 'fire' : 'idle', phase: cl(p), time: T }) });
      const load = on && p > 0.45 && p < 0.95; list.push({ y: g.y + 15, draw: () => drawAnyUnit(ctx, 'dwarf_crew', g.x + 14, g.y + 15, { state: load ? 'attack' : 'idle', phase: load ? ((p - 0.45) / 0.25) % 1 : 0, facing: 1, time: T, seed: 1, scale: 1 }) }, { y: g.y - 7, draw: () => drawAnyUnit(ctx, 'dwarf_crew', g.x - 26, g.y - 7, { state: 'idle', phase: 0, facing: 1, time: T, seed: 2, scale: 1 }) });
    }
    [[150, 118], [172, 132], [150, 146], [176, 104]].forEach(([x, y], i) => list.push({ y, draw: () => drawAnyUnit(ctx, i % 2 ? 'dwarf_hammer' : 'dwarf_warrior', x, y, { state: 'idle', phase: 0, facing: 1, time: T, seed: i, scale: 1 }) }));
    list.sort((a, b) => a.y - b.y).forEach((e) => e.draw());
    for (const g of guns) {
      const s = t - g.at - SHOT * FIRE_AT; if (s < 0) continue; const [mx, my] = cannonMuzzle('right'), u = s / FLY;
      if (u < 1) { const x = lerp(g.x + mx, g.hx, u), y = lerp(g.y + my, g.hy, u) - Math.sin(u * Math.PI) * 13; ctx.fillStyle = 'rgba(23,17,10,0.3)'; ctx.beginPath(); ctx.ellipse(x, lerp(g.y, g.hy + 8, u), 4, 1.8, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#2c2c33'; ctx.strokeStyle = '#17110a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, 3.6, 0, TAU); ctx.fill(); ctx.stroke(); } else burst(ctx, g.hx + 4, g.hy, (s - FLY) / 0.9, 1.1);
    }
  });
}
{
  const { ctx } = makeCanvas(addCard('special', 'Steam-Copter', 'over the wall', 'It flies along the rampart, drops its two bombs and turns for home. Its shadow shows where it is, and where the bombs will fall.'), 550, 270, 2);
  const H = 46, LOOP = 8, Y = 196, SP = 118, DROP = 0.55, at = (t) => -70 + t * SP, hits = [1.95, 2.75].map((t) => [t, at(t) + 14]);
  animators.push((T) => {
    const t = T % LOOP; terrainCrop(ctx, 'stonekeep', 365, 0, 550, 270);
    [[118, 192, 99], [hits[0][1] + 2, 196, hits[0][0] + DROP], [hits[1][1] - 6, 190, hits[1][0] + DROP], [hits[1][1] + 14, 204, hits[1][0] + DROP], [402, 196, 99], [440, 190, 99]].forEach(([x, y, die], i) => { const f = fate(t, die, { state: 'attack', phase: (T / 1.2 + i * 0.3) % 1 }); if (f) drawAnyUnit(ctx, i % 2 ? 'defender_longbowman' : 'defender_crossbowman', x, y, { ...f, facing: t > 2.4 ? 1 : -1, time: T, seed: i, scale: 1 }); });
    for (let i = 0; i < 7; i++) drawAnyUnit(ctx, i % 3 === 1 ? 'dwarf_gunner' : 'dwarf_warrior', 60 + i * 30 + (i > 2 ? 40 : 0), 66 + (i % 2) * 14, { state: 'walk', phase: (T * 1.1 + i * 0.3) % 1, facing: 1, time: T, seed: i, scale: 1 });
    for (const [h, x] of hits) { const s = t - h; if (s > 0 && s < DROP) { const u = s / DROP; bomb(ctx, x + u * 4 - 4, lerp(Y - H - 2, Y - 3, u * u), 0.86, u * 0.5); } burst(ctx, x, Y, (s - DROP) / 0.9, 1.15); }
    const left = hits.filter(([h]) => t < h).length, turn = sm((t - 3.9) / 0.9);
    if (t < 4.35) drawDwarfCopter(ctx, at(t) - 0, Y - turn * 30, { h: H + Math.sin(t * 3) * 2 + turn * 14, time: T, bombs: left, pitch: 0.1 - turn * 0.28 });
    else { const u = (t - 4.35) / 3.2; drawDwarfCopter(ctx, lerp(at(4.35), -80, u), lerp(Y - 30, 138, sm(u * 1.6)), { h: H + 12, facing: -1, time: T, bombs: 0, pitch: lerp(-0.14, 0.12, sm(u * 4)) }); }
  });
}
// --- engines: every facing, rolling in, at the wall, damaged, destroyed
const SIZE = 1.2, engine = { tower: drawDwarfTower, ram: drawDwarfRam, ladder: drawDwarfLadder, cannon: drawDwarfCannon };
function put(ctx, kind, x, y, k, o) { ctx.save(); ctx.translate(x, y); ctx.scale(k, k); engine[kind](ctx, 0, 0, { seed: 3, ...o }); ctx.restore(); }
for (const [kind, name, idea] of [['cannon', 'Great Cannon', 'here: waiting, firing, reloading, destroyed'], ['tower', 'Rolling Hold', 'riveted iron, four smoking chimneys, and a bronze ancestor over the door on every side'], ['ram', 'Forge Ram', 'an iron roof on wheels with a boiler; the log ends in a bronze dwarf\'s head'], ['ladder', 'Iron Ladder', 'copper rungs close together for short legs, claws that bite the wall']]) {
  const h = kind === 'tower' ? 225 : 170, { ctx } = makeCanvas(addCard('eng', name, idea), 1100, h * 4), at = kind === 'ram' ? 'attack' : 'docked';
  const states = kind === 'cannon' ? [['idle', 1], ['fire', 1], ['fire2', 1], ['destroyed', 0]] : [['approach', 1], [at, 1], [at, 0.25], ['destroyed', 0]];
  animators.push((t) => {
    parchment(ctx, 1100, h * 4);
    ['right', 'down', 'left', 'up'].forEach((dir, r) => states.forEach(([state, hpPct], i) => put(ctx, kind, 140 + i * 270, r * h + (kind === 'tower' ? 92 : 95), SIZE * 1.25, { dir, state: state === 'fire2' ? 'fire' : state, hpPct, phase: state === 'fire' ? (t / 3) % 1 : state === 'fire2' ? 0.3 : kind === 'ram' ? (t / 1.8) % 1 : 1, raise: 1, time: t, reach: kind === 'ram' ? 23 : 12, faceH: 0, wreckT: t % 5 })));
  });
}
// --- in battle, twice the game size
{
  let s = 17; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, kinds = ['warrior', 'hammer', 'warrior', 'berserker', 'warrior', 'miner', 'warrior', 'hammer', 'berserker', 'warrior'], list = [];
  const extra = [['ancestor', 372, 112, 1, 0, 1], ['king', 212, 78, 1, 1, 1], ['copter', 436, 186, -1, 1, 3]].map(([u, x, y, f, walk, i]) => ({ ty: 'dwarf_' + u, x, y, f, walk, i, p: i / 5 }));
  for (let r = 0; r < 4; r++) for (let i = 0; i < 19; i++) {
    const x = 26 + i * 28 + (r % 2) * 14 + rnd() * 5, y = 34 + r * 22 + rnd() * 5;
    if (Math.abs(x - 120) < 38 || (Math.abs(x - 285) < 28 && y > 52) || extra.some((e) => Math.abs(x - e.x) < 27 && Math.abs(y - e.y) < 15)) continue;
    list.push({ ty: 'dwarf_' + (r === 0 && i % 2 ? 'gunner' : kinds[(i * 7 + r * 3) % 10]), x, y, f: x < 285 ? 1 : -1, p: rnd(), walk: r === 1, i });
  }
  ['longbowman', 'shieldbearer', 'crossbowman', 'commander', 'halberdier', 'longbowman', 'shieldbearer', 'mason', 'crossbowman'].forEach((d, i) => list.push({ ty: 'defender_' + d, x: [60, 160, 204, 258, 306, 346, 398, 456, 492][i], y: [150, 147, 160, 150, 146, 163, 150, 165, 150][i], f: i < 4 ? -1 : 1, p: rnd(), i }));
  list.push(...extra); list.sort((a, b) => a.y - b.y);
  const { ctx } = makeCanvas($('battle'), 550, 200, 2);
  animators.push((t) => {
    terrainCrop(ctx, 'stonekeep', 365, 40, 550, 200); let done = false;
    put(ctx, 'tower', 120, 84, SIZE, { dir: 'down', state: 'docked', phase: 1, hpPct: 1, time: t, reach: 15, faceClip: 6 });
    for (const m of list) {
      if (!done && m.y > 84) { done = true; put(ctx, 'ram', 285, 84, SIZE, { dir: 'down', state: 'attack', hpPct: 1, time: t, phase: (t / 1.8) % 1, reach: 23, faceH: 0 }); }
      drawAnyUnit(ctx, m.ty, m.x, m.y, { state: m.walk ? 'walk' : 'attack', phase: (t / 1.4 + m.p) % 1, facing: m.f, time: t, seed: m.i, scale: 1 });
    }
  });
}

function frame(now) {
  const t = (now - T0) / 1000;
  for (const a of animators) a(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__PROPOSALS_READY__ = true;
