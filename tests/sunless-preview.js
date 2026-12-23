// tests/sunless-preview.js
// The Sunless as the game draws them: every unit and engine in every state, and the Black Sun, the harpoon
// and the raven's catch at work: the reference for building them into the game.

import { WOODCUT_KIT } from '../js/woodcutArt.js';
import { drawAnyUnit, bakeAnyCastleBase } from '../js/artStyle.js';
import { CASTLES } from '../js/castles.js';
import { drawSunlessRaven, drawSunlessHarpooner } from '../js/sunlessArt.js';
import { drawSunlessTower, drawSunlessRam, drawSunlessLadder, drawBlackSun, nightfall } from '../js/sunlessSiegeArt.js';
import { SUNLESS_UNIT_TYPES } from '../js/sunlessMeta.js';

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
const NAME = (id) => SUNLESS_UNIT_TYPES[id].name;
/** Which beat of a loop we are in: fighting, or a death that lasts 1.6 s and then nothing (null). */
const fate = (t, dieAt, live) => { const d = t - dieAt; return d < 0 ? live : d > 1.6 ? null : { state: 'death', phase: cl(d / 1.1) }; };
// --- the whole army side by side, a garrison soldier first, for scale
{
  const { ctx } = makeCanvas($('line'), 1120, 230), row = [['defender_shieldbearer', 52], ['sunless_reaver', 140], ['sunless_harpooner', 235], ['sunless_sworn', 340], ['sunless_halfbear', 450], ['sunless_elk', 570], ['sunless_raven', 710], ['sunless_mammoth', 880], ['sunless_queen', 1035]];
  animators.push((t) => { parchment(ctx, 1120, 230); for (const [id, x] of row) { drawAnyUnit(ctx, id, x, 194, { state: 'idle', phase: 0, facing: 1, time: t, seed: 3, scale: 1.9 }); label(ctx, x, 220, id.startsWith('sun') ? NAME(id) : 'Shieldbearer', id.startsWith('sun') ? '#2a1f10' : '#7a6a48', 10.5); } });
}
// --- one card per unit: standing, walking, attacking, falling; then at the size it has in the game
const UNITS = [
  ['sunless_reaver', 'the line soldier', 'Bare arms, a wolf\'s fur and the black sun on his shield. One of him is worth two of your Shieldbearers, and he costs the enemy accordingly: they come in tens, never in hundreds.'],
  ['sunless_harpooner', 'pulls your men off the wall', 'A whale hunter. His harpoon has a rope on it: whoever it hits is dragged over the parapet and down into the crowd. A shield stops it.'],
  ['sunless_sworn', 'the heavy one', 'Gave his face to the dark and grew antlers for it. Black iron from head to foot and a sword as long as he is, which hits everyone in front of him.'],
  ['sunless_halfbear', 'half man, half bear', 'The change has started and the bear is winning. No armour, but his wounds close while he is killing.'],
  ['sunless_elk', 'the cavalry', 'A black elk with antlers wider than a gate. It leaps over barricades and over the first line of your men.'],
  ['sunless_raven', 'takes men away', 'As big as a horse. It dives on the rampart, picks up one bowman and drops him outside. Only arrows and bolts can reach it.'],
  ['sunless_mammoth', 'the big one: it looks over your wall', 'The tallest thing in the game. It needs no ram, its tusks break the wall themselves, and the harpooner on its back is level with your men. One per siege, two in the last wave.'],
];
function unitCard(host, id, idea, text, H, z) {
  const { ctx } = makeCanvas(addCard(host, NAME(id), idea, text), 1100, H), big = id === 'sunless_mammoth', X = big ? [105, 305, 505, 710, 875, 70] : [100, 290, 480, 700, 860, 90];
  animators.push((t) => {
    parchment(ctx, 1100, H); const y = H - 34, put = (x, state, phase, scale = z) => drawAnyUnit(ctx, id, x, y, { facing: 1, time: t, seed: 3, state, phase, scale });
    put(X[0], 'idle', 0); put(X[1], 'walk', (t * (big ? 0.8 : 1.3)) % 1); put(X[2], 'attack', (t / (big ? 2 : 1.5)) % 1); put(X[3], 'death', Math.min(1, (t % 2.8) / 1.3));
    ['idle', 'walk', 'attack'].forEach((st, i) => put(X[4] + i * (big ? 84 : 80), st, (t * (st === 'walk' ? 1.3 : 0.67)) % 1, 1));
    ['standing', id === 'sunless_raven' ? 'flying' : 'walking', 'attacking', 'falling'].forEach((l, i) => label(ctx, X[i], H - 8, l, '#6b5a3a', 11)); label(ctx, 950, H - 8, 'in the game', '#6b5a3a', 11);
  });
}
for (const [id, idea, text] of UNITS) { const H = { sunless_mammoth: 210, sunless_raven: 190, sunless_elk: 205, sunless_sworn: 180 }[id] || 150; unitCard('units', id, idea, text, H, { sunless_mammoth: 1.75, sunless_raven: 1.9, sunless_elk: 2.1 }[id] || 2.4); }
unitCard('lord', 'sunless_queen', 'she wears the sun she put out', 'A broken burning ring at her back, a white braid and a long black sword. Night follows her: around her your bowmen see half as far. She fights in the front line, so she can be killed there.', 190, 2.3);

// --- the Black Sun over Stonekeep's north wall
{
  const { ctx } = makeCanvas(addCard('special', 'Black Sun', 'an iron sun on a mast: where it looks, it is night', 'It stands out of bowshot and does no damage at all. But on the stretch of wall it faces, night falls: your bowmen there cannot see to shoot, and that is where the ladders come. Send men to fight in the dark, or break the sun.'), 550, 262, 2);
  const LOOP = 11, N = [166, 190];
  animators.push((T) => {
    const t = T % LOOP, k = sm((t - 0.8) / 1.4) * (1 - sm((t - 9.6) / 1)); terrainCrop(ctx, 'stonekeep', 365, 0, 550, 262);
    const list = [[116, 194, 99], [152, 190, 7.4], [196, 196, 8.6], [262, 194, 99], [298, 190, 99], [352, 196, 99], [400, 190, 99]].map(([x, y, die], i) => { const dark = i < 3 && k > 0.6, f = fate(t, die, { state: dark ? 'idle' : 'attack', phase: dark ? 0 : (T / 1.2 + i * 0.3) % 1 }); return { y, draw: () => f && drawAnyUnit(ctx, i % 2 ? 'defender_crossbowman' : 'defender_longbowman', x, y, { ...f, facing: dark && Math.sin(T * 1.4 + i * 2) > 0 ? -1 : 1, time: T, seed: i, scale: 1 }) }; });
    const came = sm((t - 2.4) / 1.6), docked = t > 4;
    list.push({ y: 60, draw: () => put(ctx, 'sun', 92, 72, 1.1, { dir: 'down', lit: k, time: T }) }, { y: 130, draw: () => put(ctx, 'ladder', 174, lerp(60, 138, came), 1.2, { dir: 'down', state: docked ? 'docked' : 'approach', raise: cl((t - 4) / 0.5), time: T }) });
    [[0, 5], [1, 6.2]].forEach(([i, at]) => { const u = cl((t - at) / 1.2), on = u >= 1, X = [162, 186][i], y = lerp(116, 190 + i * 4, u); list.push({ y: on ? y : 131, draw: () => drawAnyUnit(ctx, i ? 'sunless_sworn' : 'sunless_reaver', on ? X : lerp(174, X, u), t < at ? lerp(24, 104, came) - i * 18 : y, { state: t < 4 || (t > at && !on) ? 'walk' : on ? 'attack' : 'idle', phase: (T / 1.3 + i * 0.4) % 1, facing: i ? 1 : -1, time: T, seed: i, scale: 1 }) }); });
    [[330, 66], [360, 80], [300, 84], [392, 70], [430, 84]].forEach(([x, y], i) => list.push({ y, draw: () => drawAnyUnit(ctx, i % 2 ? 'sunless_sworn' : 'sunless_reaver', x, y, { state: 'idle', phase: 0, facing: 1, time: T, seed: i, scale: 1 }) }));
    list.sort((a, b) => a.y - b.y).forEach((e) => e.draw()); nightfall(ctx, N[0], N[1], 84, 48, k, T);
  });
}
// --- two ways to lose a bowman: the harpoon and the raven
{
  const { ctx } = makeCanvas(addCard('special', 'Harpooner and Great Raven', 'they empty the wall one man at a time', 'Above, the raven carries a bowman off and lets go. Below, the harpooner throws, and reels him in.'), 550, 240, 2);
  const LOOP = 8, H = [206, 196], V = [326, 180], W = [326, 92];
  animators.push((T) => {
    const t = T % LOOP; terrainCrop(ctx, 'stonekeep', 100, 215, 550, 240); const list = [], unit = (type, x, y, o) => drawAnyUnit(ctx, type, x, y, { phase: 0, time: T, seed: 2, scale: 1, state: 'idle', ...o });
    [[328, 48], [331, 136], [328, 222]].forEach(([x, y], i) => list.push({ y, draw: () => unit(i % 2 ? 'defender_crossbowman' : 'defender_longbowman', x, y, { state: 'attack', phase: (T / 1.2 + i * 0.3) % 1, facing: -1 }) }));
    [[120, 110], [146, 126], [122, 144], [168, 106], [98, 128]].forEach(([x, y], i) => list.push({ y, draw: () => unit(i % 2 ? 'sunless_reaver' : 'sunless_sworn', x, y, { facing: 1, seed: i }) }));
    // the harpoon: wind up, throw, reel in
    const A = 1.2, FLY = 0.32, PULL = 0.9, q = t - A, u = cl(q / FLY), p = cl((q - FLY - 0.15) / PULL), mx = lerp(V[0], H[0] + 34, sm(p)), my = lerp(V[1], H[1] + 3, sm(p)) - Math.sin(p * Math.PI) * 20;
    list.push({ y: H[1], draw: () => { if (q < 0 || q > 3) unit('sunless_harpooner', ...H, { state: q > -0.8 && q < 0 ? 'attack' : 'idle', phase: q > -0.8 && q < 0 ? lerp(0, 0.54, (q + 0.8) / 0.8) : 0, facing: 1 }); else drawSunlessHarpooner(ctx, ...H, { tx: q < FLY ? lerp(H[0] + 20, V[0], u) : mx, ty: q < FLY ? lerp(H[1] - 26, V[1] - 13, u) - Math.sin(u * Math.PI) * 6 : my - 12, flying: q < FLY + PULL + 0.1, time: T }); } });
    { const f = p >= 1 ? fate(t, A + FLY + 0.15 + PULL, null) : { state: p > 0 ? 'death' : q > FLY ? 'idle' : 'attack', phase: p > 0 ? 0.3 : (T / 1.2) % 1 }; if (f) list.push({ y: p > 0 ? my + 30 : V[1], draw: () => unit('defender_longbowman', mx, my, { ...f, facing: -1 }) }); }
    // the raven: in over the wall, down on him, away, and lets go
    const G = 3.4, r = t - G, grab = r > 0, let_ = 1.5, X = r < 0 ? lerp(-60, W[0], cl((t - 1.2) / 2.2)) : lerp(W[0], -70, cl(r / 3)), Y = r < 0 ? lerp(66, W[1], cl((t - 1.2) / 2.2)) : lerp(W[1], 60, cl(r / 3)), alt = r < 0 ? lerp(66, 36, sm((t - 2.2) / 1.2)) : lerp(36, 74, sm(r / 1.4)), dropX = lerp(W[0], -70, let_ / 3), dropY = lerp(W[1], 60, let_ / 3), fall = r - let_;
    if (!grab) list.push({ y: W[1], draw: () => unit('defender_longbowman', ...W, { state: 'attack', phase: (T / 1.2 + 0.5) % 1, facing: -1 }) });
    if (fall > 0) { const v = cl(fall / 0.45), f = v < 1 ? { state: 'death', phase: 0.35 } : fate(t, G + let_ + 0.45 - 0.5, null); if (f) list.push({ y: dropY, draw: () => unit('defender_longbowman', dropX, dropY - (1 - v * v) * 40, { ...f, facing: -1 }) }); }
    list.sort((a, b) => a.y - b.y).forEach((e) => e.draw());
    if (t > 1.2 && r < 3) drawSunlessRaven(ctx, X, Y, { h: alt, facing: grab ? -1 : 1, time: T, claw: grab ? 0.35 : sm((t - 2.6) / 0.6), pitch: grab ? -0.16 : lerp(0, 0.3, sm((t - 2.2) / 0.8)), glide: !grab && t > 2 ? 0.7 : 0, held: grab && fall < 0 ? () => drawAnyUnit(ctx, 'defender_longbowman', 2, 37, { state: 'idle', phase: 0, facing: 1, time: T * 3, seed: 2, scale: 1 }) : null });
  });
}
// --- engines: every facing, rolling in, at the wall, damaged, destroyed
const SIZE = 1.2;
function put(ctx, kind, x, y, k, o) { ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ({ tower: drawSunlessTower, ram: drawSunlessRam, ladder: drawSunlessLadder, sun: drawBlackSun })[kind](ctx, 0, 0, { seed: 3, ...o }); ctx.restore(); }
for (const [kind, name, idea] of [['sun', 'Black Sun', 'here: dark, burning, rolling, destroyed'], ['tower', 'Stave Tower', 'black planks, a skirt of shingles, burning windows on every side and antlers at the corners'], ['ram', 'Fallen Star Ram', 'poles under pale hides; the log ends in a burning piece of the sky'], ['ladder', 'Spruce Ladder', 'two trunks with the branch stubs still on, bone rungs, harpoon heads for hooks']]) {
  const h = kind === 'tower' ? 225 : kind === 'sun' ? 190 : 170, { ctx } = makeCanvas(addCard('eng', name, idea), 1100, h * 4), at = kind === 'ram' ? 'attack' : 'docked';
  const states = kind === 'sun' ? [['idle', 1], ['lit', 1], ['move', 1], ['destroyed', 0]] : [['approach', 1], [at, 1], [at, 0.25], ['destroyed', 0]];
  animators.push((t) => {
    parchment(ctx, 1100, h * 4);
    ['right', 'down', 'left', 'up'].forEach((dir, r) => states.forEach(([state, hpPct], i) => put(ctx, kind, 140 + i * 270, r * h + (kind === 'tower' ? 92 : kind === 'sun' ? 140 : 95), SIZE * 1.25, { dir, state: state === 'lit' ? 'idle' : state, lit: state === 'lit' ? sm(t % 5) * (1 - sm(t % 5 - 4)) : 0, hpPct, phase: kind === 'ram' ? (t / 1.9) % 1 : 1, raise: 1, time: t, reach: kind === 'ram' ? 23 : 12, faceH: 0, wreckT: t % 5 })));
  });
}
// --- in battle, twice the game size: fewer men than any other army
{
  let s = 41; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, kinds = ['reaver', 'sworn', 'reaver', 'halfbear', 'reaver', 'reaver', 'sworn', 'reaver', 'halfbear', 'reaver'], list = [];
  const extra = [['mammoth', 392, 106, 1, 0, 1], ['queen', 222, 100, 1, 0, 1], ['elk', 206, 64, 1, 1, 2], ['elk', 478, 76, -1, 1, 3], ['raven', 420, 186, -1, 1, 3]].map(([u, x, y, f, walk, i]) => ({ ty: 'sunless_' + u, x, y, f, walk, i, p: i / 5 }));
  for (let r = 0; r < 3; r++) for (let i = 0; i < 15; i++) {
    const x = 26 + i * 36 + (r % 2) * 18 + rnd() * 7, y = 44 + r * 27 + rnd() * 6;
    if (Math.abs(x - 120) < 42 || (Math.abs(x - 285) < 30 && y > 44) || extra.some((e) => Math.abs(x - e.x) < (e.ty.endsWith('mammoth') ? 48 : 28) && Math.abs(y - e.y) < 18)) continue;
    list.push({ ty: 'sunless_' + (r === 0 && i % 2 ? 'harpooner' : kinds[(i * 7 + r * 3) % 10]), x, y, f: x < 285 ? 1 : -1, p: rnd(), walk: r === 1, i });
  }
  ['longbowman', 'shieldbearer', 'crossbowman', 'commander', 'halberdier', 'longbowman', 'shieldbearer', 'mason', 'crossbowman'].forEach((d, i) => list.push({ ty: 'defender_' + d, x: [60, 160, 204, 258, 306, 346, 390, 462, 496][i], y: [150, 147, 160, 150, 146, 163, 152, 172, 150][i], f: i < 4 ? -1 : 1, p: rnd(), i }));
  list.push(...extra); list.sort((a, b) => a.y - b.y);
  const { ctx } = makeCanvas($('battle'), 550, 200, 2);
  animators.push((t) => {
    terrainCrop(ctx, 'stonekeep', 365, 40, 550, 200); let done = false;
    put(ctx, 'tower', 120, 84, SIZE, { dir: 'down', state: 'docked', phase: 1, hpPct: 1, time: t, reach: 15, faceClip: 6 });
    for (const m of list) {
      if (!done && m.y > 84) { done = true; put(ctx, 'ram', 285, 84, SIZE, { dir: 'down', state: 'attack', hpPct: 1, time: t, phase: (t / 1.9) % 1, reach: 23, faceH: 0 }); }
      drawAnyUnit(ctx, m.ty, m.x, m.y, { state: m.walk ? 'walk' : m.ty.endsWith('harpooner') ? 'idle' : 'attack', phase: (t / 1.5 + m.p) % 1, facing: m.f, time: t, seed: m.i, scale: 1 });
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
