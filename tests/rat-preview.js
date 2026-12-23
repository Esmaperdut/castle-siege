// tests/rat-preview.js
// The Undercity as the game draws it: every unit and engine in every state, and the Great Ladle and a
// glider at work: the reference for building them into the game.

import { WOODCUT_KIT } from '../js/woodcutArt.js';
import { drawAnyUnit, bakeAnyCastleBase } from '../js/artStyle.js';
import { CASTLES } from '../js/castles.js';
import { drawRatGlider, blob } from '../js/ratArt.js';
import { drawRatTower, drawRatRam, drawRatLadder, drawRatLadle, ladleRelease, sporeBarrel, THROW_AT } from '../js/ratSiegeArt.js';
import { RAT_UNIT_TYPES } from '../js/ratMeta.js';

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
const NAME = (id) => RAT_UNIT_TYPES[id].name;
// --- the whole army side by side, a garrison soldier first, for scale
{
  const { ctx } = makeCanvas($('line'), 1120, 200), row = [['defender_shieldbearer', 52], ['rat_gutter', 145], ['rat_guard', 240], ['rat_slinger', 345], ['rat_climber', 445], ['rat_bellows', 550], ['rat_gnawer', 665], ['rat_glider', 785], ['rat_tangle', 905], ['rat_piper', 1025]];
  animators.push((t) => { parchment(ctx, 1120, 200); for (const [id, x] of row) { drawAnyUnit(ctx, id, x, 162, { state: 'idle', phase: 0, facing: 1, time: t, seed: 3, scale: 2 }); label(ctx, x, 190, id.startsWith('rat') ? NAME(id) : 'Shieldbearer', id.startsWith('rat') ? '#2a1f10' : '#7a6a48', 10.5); } });
}
// --- one card per unit: standing, walking, attacking, falling; then at the size it has in the game
const UNITS = [
  ['rat_gutter', 'the swarm', 'The cheapest and fastest soldier in the game, with a kitchen knife. They come in packs of ten or more; alone they are nothing, and when half a pack is dead the rest run.'],
  ['rat_guard', 'the line soldier', 'A cooking pot for a helmet, a drain cover for a shield, a fence rail for a spear. The spear reaches further than a sword, so he hits first.'],
  ['rat_slinger', 'the archer', 'Slings glowcaps. They hurt little, but they burst: everyone next to the target gets a dose too.'],
  ['rat_climber', 'climbs bare walls', 'Needs no ladder and no tower: he goes straight up the stone, on the stretch of wall where you have the fewest men. A dinner knife and fork do the rest.'],
  ['rat_bellows', 'the gas', 'A fireplace bellows full of mushrooms. Each squeeze blows a yellow cloud that shields do not stop. Kill him and the bellows bursts among his friends.'],
  ['rat_gnawer', 'eats gates', 'A big rat with a hunter\'s trap for a jaw. It ignores your men and chews through gates and wooden doors.'],
  ['rat_glider', 'lands behind you', 'A patched bedsheet and a lot of courage. Thrown over the wall by the Great Ladle, he drops his glowcap and lands in the courtyard.'],
  ['rat_tangle', 'the big one: a hill of rats tied together by their tails', 'It rolls over men and barricades alike. The more you hurt it, the more rats break loose and fight on their own, and when it falls the last ones run in every direction. One per siege, two in the last wave.'],
];
function unitCard(host, id, idea, text, H, z) {
  const { ctx } = makeCanvas(addCard(host, NAME(id), idea, text), 1100, H);
  animators.push((t) => {
    parchment(ctx, 1100, H); const y = H - 34, put = (x, state, phase, scale = z) => drawAnyUnit(ctx, id, x, y, { facing: 1, time: t, seed: 3, state, phase, scale });
    put(110, 'idle', 0); put(310, 'walk', (t * 1.5) % 1); put(520, 'attack', (t / 1.4) % 1); put(740, 'death', Math.min(1, (t % 2.6) / 1.2));
    ['idle', 'walk', 'attack'].forEach((st, i) => put(885 + i * 78, st, (t * (st === 'walk' ? 1.5 : 0.71)) % 1, 1));
    ['standing', id === 'rat_glider' ? 'flying' : 'walking', 'attacking', 'falling'].forEach((l, i) => label(ctx, [110, 310, 520, 740][i], H - 8, l, '#6b5a3a', 11)); label(ctx, 963, H - 8, 'in the game', '#6b5a3a', 11);
  });
}
for (const [id, idea, text] of UNITS) { const big = id === 'rat_tangle' || id === 'rat_glider'; unitCard('units', id, idea, text, big ? 190 : 140, big ? 2 : 2.6); }
unitCard('lord', 'rat_piper', 'he plays, and they come', 'Tall, thin, in a dead mayor\'s coat, with a crown of forks and a long brass pipe. While he plays, every rat near him runs faster and never flees. Interrupt him and the packs start to break.', 180, 2.3);

// --- the Great Ladle at work on Stonekeep: a barrel for the men on the wall, then a glider for the men behind it
{
  const { ctx } = makeCanvas(addCard('special', 'Great Ladle', 'a soup ladle as long as a cart, thrown like a catapult', 'It throws two things. A barrel of glowcaps leaves a yellow cloud on the wall: nobody can stand there until it clears, so a whole stretch is left empty for the climbers. And it throws gliders, who land in your courtyard.'), 550, 240, 2);
  const LOOP = 9, SHOT = 3, FLY = 0.95, HIT = [326, 92], L1 = { x: 96, y: 92, at: 0.4 }, L2 = { x: 62, y: 192, at: 4.2 }, let1 = L1.at + SHOT * THROW_AT, let2 = L2.at + SHOT * THROW_AT, boom = let1 + FLY;
  const men = [[330, 46, 0, 0], [324, 80, 0.4, -40], [332, 104, 0.7, 34], [326, 168, 0.2, 0], [331, 212, 0.5, 0]];
  const cloud = (t) => { // lingers on the rampart, then thins out
    const q = t - boom; if (q < 0 || q > 5) return; const z = (1 - Math.pow(1 - cl(q / 0.5), 3)) * cl((5 - q) / 1.2);
    for (const [w, c] of [[1.1, '#17110a'], [0, '#d9a520'], [-2, '#ffdf3d']]) for (let i = 0; i < 11; i++) { const a = i * 2.4, d = Math.sqrt(i / 11) * 27, r = (7 + (i % 3) * 2.2 + Math.sin(t * 2 + i) * 0.9) * z + w * z; if (r > 0.3) blob(ctx, HIT[0] + Math.cos(a) * d * 0.72, HIT[1] - 6 + Math.sin(a) * d, r, c); }
  };
  animators.push((T) => {
    const t = T % LOOP; terrainCrop(ctx, 'stonekeep', 100, 215, 550, 240);
    const flee = sm((t - boom - 0.1) / 0.9) * (1 - sm((t - boom - 4.6) / 1)), moving = (t > boom + 0.1 && t < boom + 1) || (t > boom + 4.6 && t < boom + 5.6), list = [];
    men.forEach(([x, y, p, dy], i) => { const go = dy && moving, back = t > boom + 3; list.push({ y: y + dy * flee, draw: () => drawAnyUnit(ctx, i % 2 ? 'defender_crossbowman' : 'defender_longbowman', x, y + dy * flee, { state: go ? 'walk' : 'attack', phase: go ? (T * 2) % 1 : (T / 1.2 + p) % 1, facing: go && !back ? 1 : -1, time: T, seed: i, scale: 1 }) }); });
    for (const g of [L1, L2]) { const p = (t - g.at) / SHOT, on = p >= 0 && p <= 1; list.push({ y: g.y, draw: () => { drawRatLadle(ctx, g.x, g.y, { dir: 'right', state: on ? 'fire' : 'idle', phase: cl(p), time: T, load: g === L1 ? 'barrel' : 'none' }); if (g === L2 && t < let2) drawAnyUnit(ctx, 'rat_gutter', g.x - 27, g.y - 17, { state: 'idle', phase: 0, facing: 1, time: T, seed: 1, scale: 0.9 }); } }, { y: g.y + 17, draw: () => drawAnyUnit(ctx, 'rat_gutter', g.x - 8, g.y + 17, { state: 'idle', phase: 0, facing: 1, time: T + 1, seed: 2, scale: 1 }) }); }
    [[168, 122], [190, 138], [160, 150], [204, 116], [184, 160]].forEach(([x, y], i) => list.push({ y, draw: () => drawAnyUnit(ctx, i % 2 ? 'rat_guard' : 'rat_gutter', x, y, { state: 'idle', phase: 0, facing: 1, time: T + i, seed: i, scale: 1 }) }));
    list.sort((a, b) => a.y - b.y).forEach((e) => e.draw());
    const [rx, ry] = ladleRelease('right');
    if (t > let1 && t < boom) { const u = (t - let1) / FLY, x = lerp(L1.x + rx, HIT[0], u), y = lerp(L1.y + ry, HIT[1], u) - Math.sin(u * Math.PI) * 34; ctx.fillStyle = 'rgba(23,17,10,0.3)'; ctx.beginPath(); ctx.ellipse(x, lerp(L1.y, HIT[1] + 4, u), 6, 2.4, 0, 0, TAU); ctx.fill(); sporeBarrel(ctx, x, y, 0.95, u * 9); }
    cloud(t);
    const q = t - let2, G = [470, 206]; // the glider: flung curled up, the sheet snaps open, he glides over and lands
    if (q > 0 && q < 3.1) { const u = q / 3.1, x = lerp(L2.x + rx, G[0], 1 - Math.pow(1 - u, 1.25)), y = lerp(L2.y, G[1], sm(u)), h = lerp(-ry - 18, 0, sm((u - 0.55) / 0.45)) + Math.sin(cl(u / 0.8) * Math.PI) * 36, snap = sm((q - 0.25) / 0.25), land = sm((u - 0.8) / 0.2);
      if (snap < 0.15) { ctx.save(); ctx.translate(x, y - h - 14); ctx.rotate(q * 14); drawAnyUnit(ctx, 'rat_gutter', 0, 9, { state: 'idle', phase: 0, facing: 1, time: T, seed: 1, scale: 0.9 }); ctx.restore(); } else drawRatGlider(ctx, x, y, { h, time: T, scale: 0.98 * (0.6 + 0.4 * snap), pitch: lerp(-0.3, 0.12, sm(u * 1.6)) - land * 0.3, flap: 1 - snap + land, land, pod: false }); }
    if (q >= 3.1) drawAnyUnit(ctx, 'rat_guard', G[0] + 2, G[1], { state: 'attack', phase: (T / 1.3) % 1, facing: 1, time: T, seed: 1, scale: 1 });
  });
}
// --- engines: every facing, rolling in, at the wall, damaged, destroyed
const SIZE = 1.2, engine = { tower: drawRatTower, ram: drawRatRam, ladder: drawRatLadder, ladle: drawRatLadle };
function put(ctx, kind, x, y, k, o) { ctx.save(); ctx.translate(x, y); ctx.scale(k, k); engine[kind](ctx, 0, 0, { seed: 3, ...o }); ctx.restore(); }
for (const [kind, name, idea] of [['ladle', 'Great Ladle', 'here: waiting, throwing, winding back down, destroyed'], ['tower', 'Crooked House', 'a stolen town house: windows lit, washing out, and the front door for a bridge'], ['ram', 'Rowboat Ram', 'an upturned boat on wheels; the log ends in a rat\'s head with iron teeth'], ['ladder', 'Drainpipe Ladder', 'bent pipes tied together with rags, dinner forks for hooks']]) {
  const h = kind === 'tower' ? 225 : 170, { ctx } = makeCanvas(addCard('eng', name, idea), 1100, h * 4), at = kind === 'ram' ? 'attack' : 'docked';
  const states = kind === 'ladle' ? [['idle', 1], ['fire', 1], ['fire2', 1], ['destroyed', 0]] : [['approach', 1], [at, 1], [at, 0.25], ['destroyed', 0]];
  animators.push((t) => {
    parchment(ctx, 1100, h * 4);
    ['right', 'down', 'left', 'up'].forEach((dir, r) => states.forEach(([state, hpPct], i) => put(ctx, kind, 140 + i * 270, r * h + (kind === 'tower' ? 92 : kind === 'ladle' ? 112 : 95), SIZE * 1.25, { dir, state: state === 'fire2' ? 'fire' : state, hpPct, phase: state === 'fire' ? (t / 3) % 1 : state === 'fire2' ? 0.62 : kind === 'ram' ? (t / 1.6) % 1 : 1, raise: 1, time: t, reach: kind === 'ram' ? 23 : 12, faceH: 0, wreckT: t % 5 })));
  });
}
// --- in battle, twice the game size
{
  let s = 29; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, kinds = ['gutter', 'guard', 'gutter', 'gutter', 'climber', 'gutter', 'guard', 'gutter', 'bellows', 'gutter'], list = [];
  const extra = [['tangle', 376, 112, 1, 0, 1], ['piper', 226, 62, 1, 2, 1], ['gnawer', 218, 106, 1, 1, 2], ['gnawer', 336, 84, -1, 1, 3], ['glider', 436, 186, -1, 1, 3]].map(([u, x, y, f, walk, i]) => ({ ty: 'rat_' + u, x, y, f, walk, i, p: i / 5 }));
  for (let r = 0; r < 4; r++) for (let i = 0; i < 20; i++) {
    const x = 22 + i * 27 + (r % 2) * 13 + rnd() * 5, y = 36 + r * 21 + rnd() * 5;
    if (Math.abs(x - 120) < 40 || (Math.abs(x - 285) < 28 && y > 50) || extra.some((e) => Math.abs(x - e.x) < 27 && Math.abs(y - e.y) < 14)) continue;
    list.push({ ty: 'rat_' + (r === 0 && i % 2 ? 'slinger' : kinds[(i * 7 + r * 3) % 10]), x, y, f: x < 285 ? 1 : -1, p: rnd(), walk: r === 1, i });
  }
  ['longbowman', 'shieldbearer', 'crossbowman', 'commander', 'halberdier', 'longbowman', 'shieldbearer', 'mason', 'crossbowman'].forEach((d, i) => list.push({ ty: 'defender_' + d, x: [60, 160, 204, 258, 306, 346, 398, 470, 496][i], y: [150, 147, 160, 150, 146, 163, 150, 172, 150][i], f: i < 4 ? -1 : 1, p: rnd(), i }));
  list.push(...extra); list.sort((a, b) => a.y - b.y);
  const { ctx } = makeCanvas($('battle'), 550, 200, 2);
  animators.push((t) => {
    terrainCrop(ctx, 'stonekeep', 365, 40, 550, 200); let done = false;
    put(ctx, 'tower', 120, 84, SIZE, { dir: 'down', state: 'docked', phase: 1, hpPct: 1, time: t, reach: 15, faceClip: 6 });
    for (const m of list) {
      if (!done && m.y > 84) { done = true; put(ctx, 'ram', 285, 84, SIZE, { dir: 'down', state: 'attack', hpPct: 1, time: t, phase: (t / 1.6) % 1, reach: 23, faceH: 0 }); }
      drawAnyUnit(ctx, m.ty, m.x, m.y, { state: m.walk === 2 ? 'idle' : m.walk ? 'walk' : 'attack', phase: (t / 1.2 + m.p) % 1, facing: m.f, time: t, seed: m.i, scale: 1 });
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
