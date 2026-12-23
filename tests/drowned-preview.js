// tests/drowned-preview.js
// The Drowned Court as the game draws it: every unit and engine in every state, and the Great Anchor, the
// dragon's pass and the drake's climb at work: the reference for building them into the game.

import { WOODCUT_KIT } from '../js/woodcutArt.js';
import { drawAnyUnit, bakeAnyCastleBase } from '../js/artStyle.js';
import { CASTLES } from '../js/castles.js';
import { drawDrownedDragon } from '../js/drownedArt.js';
import { drawDrownedTower, drawDrownedRam, drawDrownedLadder, drawGreatAnchor, drawAnchor, drawChain, anchorMouth } from '../js/drownedSiegeArt.js';
import { DROWNED_UNIT_TYPES } from '../js/drownedMeta.js';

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
const NAME = (id) => DROWNED_UNIT_TYPES[id].name;
/** Which beat of a loop we are in: fighting, or a death that lasts 1.6 s and then nothing (null). */
const fate = (t, dieAt, live) => { const d = t - dieAt; return d < 0 ? live : d > 1.6 ? null : { state: 'death', phase: cl(d / 1.1) }; };
// --- the whole army side by side, a garrison soldier first, for scale
{
  const { ctx } = makeCanvas($('line'), 1120, 240), row = [['defender_shieldbearer', 42], ['drowned_blade', 122], ['drowned_spiner', 204], ['drowned_dancer', 286], ['drowned_netter', 372], ['drowned_drake', 510], ['drowned_dragon', 690], ['drowned_sisters', 890], ['drowned_prince', 1060]];
  animators.push((t) => { parchment(ctx, 1120, 240); for (const [id, x] of row) { drawAnyUnit(ctx, id, x, 204, { state: 'idle', phase: 0, facing: 1, time: t, seed: 3, scale: 1.75 }); label(ctx, x, 230, id.startsWith('dro') ? NAME(id) : 'Shieldbearer', id.startsWith('dro') ? '#2a1f10' : '#7a6a48', 10.5); } });
}
// --- one card per unit: standing, walking, attacking, falling; then at the size it has in the game
const UNITS = [
  ['drowned_blade', 'the line soldier', 'Tall, thin and quick. He cuts twice where your man cuts once, but he wears little and one good blow drops him.'],
  ['drowned_spiner', 'three shots at a time', 'His bow loads itself from a box. Three barbs in a row, each one weak, and all of them poisoned: the wound goes on hurting for a few seconds.'],
  ['drowned_dancer', 'fights in circles', 'Two hooked knives and no armour. She spins through a crowd and cuts everyone around her, and half the arrows only find her ribbons.'],
  ['drowned_netter', 'takes prisoners', 'He throws a net over one of your men, who can do nothing until a friend cuts him free. The others do the rest.'],
  ['drowned_drake', 'the cavalry', 'A young dragon that has not grown its wings yet. It runs low and fast, and it does not stop at the wall: it goes up it.'],
  ['drowned_dragon', 'boils the rampart', 'Flies along the wall over your men. What it breathes is not fire but scalding steam, and shields do not help. Only arrows and bolts can reach it.'],
  ['drowned_sisters', 'the big one: one dragon, three heads', 'Too old and heavy to fly. Each head fights a different man, so a crowd does not help you. As it is hurt the heads fall one by one. One per siege, two in the last wave.'],
];
function unitCard(host, id, idea, text, H, z) {
  const big = id === 'drowned_sisters', wide = big || id === 'drowned_dragon' || id === 'drowned_drake', { ctx } = makeCanvas(addCard(host, NAME(id), idea, text), 1100, H), X = big ? [105, 310, 515, 720, 890, 88] : wide ? [105, 300, 495, 700, 870, 92] : [100, 290, 480, 700, 860, 90];
  animators.push((t) => {
    parchment(ctx, 1100, H); const y = H - 34, put = (x, state, phase, scale = z) => drawAnyUnit(ctx, id, x, y, { facing: 1, time: t, seed: 3, state, phase, scale });
    put(X[0], 'idle', 0); put(X[1], 'walk', (t * (big ? 0.7 : 1.3)) % 1); put(X[2], 'attack', (t / (big ? 2.2 : 1.5)) % 1); put(X[3], 'death', Math.min(1, (t % 2.8) / 1.3));
    ['idle', 'walk', 'attack'].forEach((st, i) => put(X[4] + i * (wide ? 82 : 80), st, (t * (st === 'walk' ? 1.3 : 0.67)) % 1, big ? 0.8 : 1));
    ['standing', id === 'drowned_dragon' ? 'flying' : 'walking', 'attacking', 'falling'].forEach((l, i) => label(ctx, X[i], H - 8, l, '#6b5a3a', 11)); label(ctx, 950, H - 8, big ? 'a little smaller than in the game' : 'in the game', '#6b5a3a', 11);
  });
}
for (const [id, idea, text] of UNITS) unitCard('units', id, idea, text, { drowned_sisters: 200, drowned_dragon: 205, drowned_drake: 165 }[id] || 150, { drowned_sisters: 1.4, drowned_dragon: 1.6, drowned_drake: 1.75 }[id] || 2.4);
unitCard('lord', 'drowned_prince', 'he opened the sea gates himself', 'On his wedding day, with everyone inside. A dragon\'s horns for a crown, a dragon\'s wing for a cloak, and a whip made of blades that reaches three men deep. Dragons near him do not tire and do not run.', 170, 2.4);

// --- the Great Anchor pulls down a piece of Stonekeep's north wall
const GAP = [152, 156, 156, 162, 150, 170, 158, 182, 150, 196, 157, 210, 149, 226, 160, 231, 178, 229, 196, 232, 203, 222, 196, 206, 204, 192, 197, 178, 205, 166, 200, 156];
{
  const { ctx } = makeCanvas(addCard('special', 'Great Anchor', 'it does not knock on the wall, it takes it away', 'A bow on wheels throws a ship\'s anchor over the wall. Then they turn the capstan, slowly, until that piece of wall comes down. You have that long to stop them: break the engine, or send a man to cut the chain.'), 550, 262, 2);
  const LOOP = 10.5, E = [128, 62], K = 1.2, HIT = [176, 178], FIRE = 1, FLY = 0.45, HAUL = 2, BREAK = 5.6, path = (p) => { ctx.beginPath(); for (let i = 0; i < p.length; i += 2) ctx[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); };
  animators.push((T) => {
    const t = T % LOOP, down = t > BREAK, strain = cl((t - HAUL) / (BREAK - HAUL)), shake = !down && strain > 0.3 ? Math.sin(T * 40) * strain * 0.9 : 0; terrainCrop(ctx, 'stonekeep', 365, 0, 550, 262);
    if (down) { ctx.save(); path(GAP); ctx.save(); ctx.clip(); terrainCrop(ctx, 'stonekeep', 365 + 300, 66, 64, 84, 144, 149); ctx.restore(); ctx.strokeStyle = '#17110a'; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore(); }
    else if (strain > 0.15) { ctx.save(); ctx.strokeStyle = '#17110a'; ctx.lineJoin = 'round'; for (const [p, at] of [[[150, 158, 156, 170, 150, 182, 158, 196, 151, 212], 0.15], [[203, 158, 197, 172, 204, 186, 197, 200, 203, 220], 0.4], [[156, 190, 170, 184, 182, 194, 197, 188], 0.65]]) { const q = cl((strain - at) / 0.3); if (!q) continue; ctx.setLineDash([80 * q, 200]); ctx.lineWidth = 1 + q * 1.4; path(p); ctx.stroke(); } ctx.restore(); }
    const list = [], stone = (x, y, r, i) => { const a = i * 1.7; ctx.beginPath(); for (let n = 0; n < 6; n++) { const q = a + (n / 6) * TAU, R = r * (0.8 + ((n * 7 + i * 3) % 5) * 0.09); ctx[n ? 'lineTo' : 'moveTo'](x + Math.cos(q) * R, y + Math.sin(q) * R * 0.8); } ctx.closePath(); ctx.fillStyle = i % 3 ? '#d9cca6' : '#bfb088'; ctx.fill(); ctx.strokeStyle = '#17110a'; ctx.lineWidth = 1.4; ctx.stroke(); };
    [[120, 196, 99], [193, 199, BREAK - 0.05], [262, 194, 99], [298, 190, 99], [352, 196, 99], [400, 190, 99]].forEach(([x, y, die], i) => { const f = fate(t, die, { state: 'attack', phase: (T / 1.2 + i * 0.3) % 1 }); if (f) list.push({ y, draw: () => drawAnyUnit(ctx, i % 2 ? 'defender_crossbowman' : 'defender_longbowman', x, y + (f.state === 'death' ? 8 : 0), { ...f, facing: i > 3 ? -1 : 1, time: T, seed: i, scale: 1 }) }); });
    // engine, anchor and chain
    const u = cl((t - FIRE) / FLY), back = down ? sm((t - BREAK) / 1.6) : 0, turn = 0.4 + (t > HAUL ? Math.min(t - HAUL, BREAK - HAUL) * 1.1 + back * 4 : 0), m = anchorMouth('down'), mx = E[0] + m[0] * K, my = E[1] + m[1] * K, ax = t < FIRE ? 0 : lerp(lerp(mx, HIT[0], u), 150, back), ay = lerp(lerp(my, HIT[1], u) - Math.sin(u * Math.PI) * 26, 112, back) + shake;
    list.push({ y: E[1] + 20, draw: () => { put(ctx, 'anchor', E[0], E[1], K, { dir: 'down', loaded: t < FIRE, draw: t < FIRE ? 1 : 0, turn, time: T }); } });
    [[-19, -3], [24, 1]].forEach(([dx, dy], i) => list.push({ y: E[1] - 8 + dy, draw: () => drawAnyUnit(ctx, 'drowned_netter', E[0] + dx * 1.5, E[1] - 8 + dy, { state: t > HAUL && t < BREAK ? 'walk' : 'idle', phase: (T * 1.2 + i * 0.5) % 1, facing: i ? -1 : 1, time: T, seed: i, scale: 1 }) }));
    if (t >= FIRE) list.push({ y: down ? 150 : 189, draw: () => { drawChain(ctx, mx, my, ax - 6, ay - 17, u < 1 ? 0 : t < HAUL ? 5 : 0); drawAnchor(ctx, ax, ay, Math.PI / 2 - 0.25 + back * 0.4, 0.95); if (down) for (let i = 0; i < 4; i++) stone(ax - 9 + i * 6, ay + 5 + (i % 2) * 4, 4 + (i % 3), i); } });
    if (down) list.push({ y: 151, draw: () => { const q = cl((t - BREAK) / 0.5); for (let i = 0; i < 15; i++) { const x = 150 + ((i * 37) % 52), y = 156 + ((i * 23) % 74); if (x > 164 && x < 190) continue; stone(x, lerp(y - 14, y, q * q), 3.4 + (i % 4), i); } } });
    if (down && t < BREAK + 1.2) list.push({ y: 300, draw: () => { const q = (t - BREAK) / 1.2; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(152 + ((i * 29) % 50) + (i - 4) * q * 5, 168 + ((i * 17) % 56) - q * 14, (8 + (i % 3) * 3) * (1 - q * 0.6), 0, TAU); ctx.fillStyle = `rgba(214, 200, 164, ${(0.85 * (1 - q)).toFixed(2)})`; ctx.fill(); } } });
    [['blade', 226, 96, 0], ['dancer', 250, 84, 0.5], ['blade', 206, 80, 0.9], ['spiner', 276, 100, 9], ['blade', 298, 82, 9], ['dancer', 322, 98, 9], ['blade', 196, 104, 1.5]].forEach(([ty, x, y, wait], i) => { const go = BREAK + 0.7 + wait, a = cl((t - go) / 1.3), b = cl((t - go - 1.3) / 1.5), X = lerp(x, 177, sm(a)) + b * (i % 2 ? 14 : -10), Y = lerp(lerp(y, 146, a), 252, b); list.push({ y: Y, draw: () => drawAnyUnit(ctx, 'drowned_' + ty, X, Y, { state: a > 0 && b < 1 ? 'walk' : 'idle', phase: (T * 1.5 + i * 0.3) % 1, facing: a > 0 && a < 1 ? -1 : 1, time: T, seed: i, scale: 1 }) }); });
    list.sort((p, q) => p.y - q.y).forEach((e) => e.draw());
  });
}
// --- the dragon along the rampart, and the drake straight up it
{
  const { ctx } = makeCanvas(addCard('special', 'Dragon Rider and Drake Rider', 'one flies over your wall, the other walks up it', 'The dragon crosses the whole rampart in one pass, and everyone under the steam is boiled. The drake needs no ladder.'), 550, 262, 2);
  const LOOP = 8;
  animators.push((T) => {
    const t = T % LOOP; terrainCrop(ctx, 'stonekeep', 365, 0, 550, 262); const list = [], X = lerp(-80, 640, cl((t - 0.4) / 4.2)), Y = 212 - Math.sin(cl((t - 0.4) / 4.2) * Math.PI) * 4, inB = sm((X - 20) / 60) * (1 - sm((X - 330) / 70)), at = (x) => 0.4 + ((x - 62 + 80) / 720) * 4.2, KILL = 6.6;
    [[118, 198], [160, 192], [202, 200], [262, 194], [298, 190], [346, 198], [412, 194]].forEach(([x, y], i) => { const f = fate(t, i < 6 ? at(x) : KILL, { state: 'attack', phase: (T / 1.2 + i * 0.3) % 1 }); if (f) list.push({ y, draw: () => drawAnyUnit(ctx, i === 6 ? 'defender_shieldbearer' : i % 2 ? 'defender_crossbowman' : 'defender_longbowman', x, y, { ...f, facing: i === 6 ? -1 : i % 2 ? 1 : -1, time: T, seed: i, scale: 1 }) }); });
    [[200, 92, 'blade'], [226, 78, 'netter'], [252, 94, 'blade'], [282, 80, 'dancer'], [306, 96, 'spiner'], [160, 84, 'blade']].forEach(([x, y, ty], i) => list.push({ y, draw: () => drawAnyUnit(ctx, 'drowned_' + ty, x, y, { state: 'idle', phase: 0, facing: 1, time: T, seed: i, scale: 1 }) }));
    { const r = cl((t - 3) / 1.3), c = cl((t - 4.3) / 1), x = lerp(lerp(300, 352, r), 366, c), y = lerp(lerp(52, 150, r), 198, c), tilt = Math.sin(c * Math.PI) * 0.5; list.push({ y: c > 0 ? Math.max(y, 196) : y, draw: () => { ctx.save(); ctx.translate(x, y - Math.sin(c * Math.PI) * 6); ctx.rotate(tilt); drawAnyUnit(ctx, 'drowned_drake', 0, 0, { state: t < 3 || (c >= 1 && t > KILL + 0.4) ? 'idle' : c < 1 ? 'walk' : 'attack', phase: c < 1 ? (T * 1.6) % 1 : cl((t - 5.5) / 1.4) % 1, facing: 1, time: T, seed: 1, scale: 1 }); ctx.restore(); } }); }
    list.sort((a, b) => a.y - b.y).forEach((e) => e.draw());
    drawDrownedDragon(ctx, X, Y, { h: 58, facing: 1, time: T, breath: inB, aim: inB, glide: inB * 0.6, len: 40 });
  });
}
// --- engines: every facing, rolling in, at the wall, damaged, destroyed
const SIZE = 1.2;
function put(ctx, kind, x, y, k, o) { ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ({ tower: drawDrownedTower, ram: drawDrownedRam, ladder: drawDrownedLadder, anchor: drawGreatAnchor })[kind](ctx, 0, 0, { seed: 3, ...o }); ctx.restore(); }
for (const [kind, name, idea] of [['anchor', 'Great Anchor', 'here: loaded, winding, rolling, destroyed'], ['tower', 'Stern Tower', 'the back end of a warship: lit cabin windows, lanterns, and a folded dragon\'s wing at each side'], ['ram', 'Dragonwing Ram', 'two dragon\'s wings for a roof; the log ends in a carved dragon\'s head'], ['ladder', 'Boarding Ladder', 'two ship\'s spars bound in orange rope, with small anchors for hooks']]) {
  const h = kind === 'tower' ? 225 : 170, { ctx } = makeCanvas(addCard('eng', name, idea), 1100, h * 4), at = kind === 'ram' ? 'attack' : 'docked';
  const states = kind === 'anchor' ? [['idle', 1], ['wind', 1], ['move', 1], ['destroyed', 0]] : [['approach', 1], [at, 1], [at, 0.25], ['destroyed', 0]];
  animators.push((t) => {
    parchment(ctx, 1100, h * 4);
    ['right', 'down', 'left', 'up'].forEach((dir, r) => states.forEach(([state, hpPct], i) => put(ctx, kind, 140 + i * 270, r * h + (kind === 'tower' ? 92 : kind === 'anchor' ? 105 : 95), SIZE * 1.25, { dir, state: state === 'wind' ? 'idle' : state, loaded: state !== 'wind', draw: state === 'wind' ? 0 : 1, turn: state === 'wind' ? t * 1.1 : 0.4, hpPct, phase: kind === 'ram' ? (t / 1.9) % 1 : 1, raise: 1, time: t, reach: kind === 'ram' ? 23 : 12, faceH: 0, wreckT: t % 5 })));
  });
}
// --- in battle, twice the game size
{
  let s = 23; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, kinds = ['blade', 'dancer', 'blade', 'netter', 'blade', 'blade', 'dancer', 'blade', 'netter', 'blade'], list = [];
  const extra = [['sisters', 400, 104, 1, 0, 1], ['prince', 216, 98, 1, 0, 1], ['drake', 200, 62, 1, 1, 2], ['drake', 500, 72, -1, 1, 3]].map(([u, x, y, f, walk, i]) => ({ ty: 'drowned_' + u, x, y, f, walk, i, p: i / 5 }));
  for (let r = 0; r < 3; r++) for (let i = 0; i < 18; i++) {
    const x = 22 + i * 30 + (r % 2) * 15 + rnd() * 6, y = 42 + r * 27 + rnd() * 6;
    if (Math.abs(x - 120) < 42 || (Math.abs(x - 285) < 30 && y > 44) || extra.some((e) => Math.abs(x - e.x) < (e.ty.endsWith('sisters') ? 50 : 30) && Math.abs(y - e.y) < 18)) continue;
    list.push({ ty: 'drowned_' + (r === 0 && i % 2 ? 'spiner' : kinds[(i * 7 + r * 3) % 10]), x, y, f: x < 285 ? 1 : -1, p: rnd(), walk: r === 1, i });
  }
  ['longbowman', 'shieldbearer', 'crossbowman', 'commander', 'halberdier', 'longbowman', 'shieldbearer', 'mason', 'crossbowman'].forEach((d, i) => list.push({ ty: 'defender_' + d, x: [60, 160, 204, 258, 306, 346, 390, 462, 496][i], y: [150, 147, 160, 150, 146, 163, 152, 172, 150][i], f: i < 4 ? -1 : 1, p: rnd(), i }));
  list.push(...extra); list.sort((a, b) => a.y - b.y);
  const { ctx } = makeCanvas($('battle'), 550, 200, 2);
  animators.push((t) => {
    terrainCrop(ctx, 'stonekeep', 365, 40, 550, 200); let done = false;
    put(ctx, 'tower', 120, 84, SIZE, { dir: 'down', state: 'docked', phase: 1, hpPct: 1, time: t, reach: 15, faceClip: 6 });
    for (const m of list) {
      if (!done && m.y > 84) { done = true; put(ctx, 'ram', 285, 84, SIZE, { dir: 'down', state: 'attack', hpPct: 1, time: t, phase: (t / 1.9) % 1, reach: 23, faceH: 0 }); }
      drawAnyUnit(ctx, m.ty, m.x, m.y, { state: m.walk ? 'walk' : m.ty.endsWith('spiner') || m.ty.endsWith('netter') ? 'idle' : 'attack', phase: (t / (m.ty.endsWith('sisters') ? 2.2 : 1.5) + m.p) % 1, facing: m.f, time: t, seed: m.i, scale: 1 });
    }
    const b = sm(Math.sin(t * 1.1) * 1.4 + 0.5); drawDrownedDragon(ctx, 408, 190, { h: 46, facing: -1, time: t, breath: b, aim: b * 0.8, len: 34 });
  });
}

function frame(now) {
  const t = (now - T0) / 1000;
  for (const a of animators) a(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__PROPOSALS_READY__ = true;
