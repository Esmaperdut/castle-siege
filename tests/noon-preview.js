// tests/noon-preview.js
// The Long Noon as the game draws it: every unit and engine in every state, and the Noon Mirror, the Wall Stalker's
// climb and the Stone Dropper's flight at work: the reference for building them into the game.

import { WOODCUT_KIT } from '../js/woodcutArt.js';
import { drawAnyUnit, bakeAnyCastleBase } from '../js/artStyle.js';
import { CASTLES } from '../js/castles.js';
import { drawNoonKite, drawNoonCrawl, stalkerTail, stone } from '../js/noonArt.js';
import { drawNoonTower, drawNoonRam, drawNoonLadder, drawNoonMirror, mirrorEye, sunBeam, sunSpot, flame } from '../js/noonSiegeArt.js';
import { NOON_UNIT_TYPES } from '../js/noonMeta.js';

const { TAU, seg } = WOODCUT_KIT;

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
const NAME = (id) => NOON_UNIT_TYPES[id].name;
/** Which beat of a loop we are in: fighting, or a death that lasts 1.6 s and then nothing (null). */
const fate = (t, dieAt, live) => { const d = t - dieAt; return d < 0 ? live : d > 1.6 ? null : { state: 'death', phase: cl(d / 1.1) }; };
// --- the whole army side by side, a garrison soldier first, for scale
{
  const { ctx } = makeCanvas($('line'), 1120, 245), row = [['defender_shieldbearer', 42], ['noon_basker', 128], ['noon_stalker', 222], ['noon_chameleon', 318], ['noon_frill', 400], ['noon_sprinter', 530], ['noon_kite', 676], ['noon_hammertail', 868], ['noon_king', 1048]];
  animators.push((t) => { parchment(ctx, 1120, 245); for (const [id, x] of row) { drawAnyUnit(ctx, id, x, 209, { state: 'idle', phase: 0, facing: 1, time: t, seed: 3, scale: 1.8 }); label(ctx, x, 235, id.startsWith('noon') ? NAME(id) : 'Shieldbearer', id.startsWith('noon') ? '#2a1f10' : '#7a6a48', 10.5); } });
}
// --- one card per unit: standing, walking, attacking, falling; then at the size it has in the game
const UNITS = [
  ['noon_basker', 'the line soldier', 'Thick skin and a stone axe. He is slow when he is cold: the longer he stands in the sun, or near a fire, the faster he hits.'],
  ['noon_stalker', 'climbs without a ladder', 'It comes up the bare wall on all fours, with two hooked blades of black glass, and it goes for the bowmen. Seize it and you may be left holding the tail. The best of them are given a beast to ride.'],
  ['noon_chameleon', 'the archer you cannot see', 'No two agree on a colour. Until he shoots he is only a bit of field, and by then the dart is in the air. Your towers spot him first.'],
  ['noon_frill', 'the elite', 'Calm until he hits you. Then the frill opens, and the men around him take a step back. The hammer is for the ones who do not.'],
  ['noon_sprinter', 'the cavalry', 'Two legs and no brakes. It is past your first line before they have lowered their spears.'],
  ['noon_kite', 'drops stones on your engines', 'It carries one stone at a time and it is patient. It looks for your catapults first. Only arrows and bolts can reach it.'],
  ['noon_hammertail', 'the big one: fights backwards', 'Arrows bounce off its back. It turns round, lifts the tail, and there is a hole in the wall. The old one asleep on top has never lost a battle, or seen one. One per siege, two in the last wave.'],
];
function unitCard(host, id, idea, text, H, z) {
  const big = id === 'noon_hammertail', wide = id === 'noon_sprinter' || id === 'noon_kite', { ctx } = makeCanvas(addCard(host, NAME(id), idea, text), 1100, H), X = big ? [115, 300, 480, 700, 868] : wide ? [105, 300, 495, 700, 870] : [100, 290, 480, 700, 860];
  animators.push((t) => {
    parchment(ctx, 1100, H); const y = H - 34, put = (x, state, phase, scale = z) => drawAnyUnit(ctx, id, x, y, { facing: 1, time: t, seed: id === 'noon_chameleon' ? Math.round(x / 90) : 3, state, phase, scale });
    put(X[0], 'idle', 0); put(X[1], 'walk', (t * (big ? 0.7 : 1.3)) % 1); put(X[2], 'attack', (t / (big ? 2.2 : 1.5)) % 1); put(X[3], 'death', Math.min(1, (t % 2.8) / 1.3));
    if (big) { put(X[4], 'idle', 0, 1); put(X[4] + 140, 'attack', (t / 2.2) % 1, 1); } else ['idle', 'walk', 'attack'].forEach((st, i) => put(X[4] + i * 82, st, (t * (st === 'walk' ? 1.3 : 0.67)) % 1, 1));
    ['standing', id === 'noon_kite' ? 'flying' : 'walking', 'attacking', 'falling'].forEach((l, i) => label(ctx, X[i], H - 8, l, '#6b5a3a', 11)); label(ctx, 942, H - 8, 'in the game', '#6b5a3a', 11);
  });
}
for (const [id, idea, text] of UNITS) unitCard('units', id, idea, text, { noon_hammertail: 185, noon_kite: 205, noon_sprinter: 165 }[id] || 150, { noon_hammertail: 1.4, noon_kite: 1.7, noon_sprinter: 1.8 }[id] || 2.4);
unitCard('lord', 'noon_king', 'he remembers when the whole world was warm', 'The sail on his back drinks the sun, and every lizard near him fights as if it were midday. He is not angry with you. He is cold, and your walls are warm at night.', 172, 2.4);

// --- the Noon Mirror sweeps Stonekeep's north wall
{
  const { ctx } = makeCanvas(addCard('special', 'Noon Mirror', 'it throws the sun at your wall', 'A slow spot of light crawls along the rampart, and what stands in it burns. Move your men out of its way, or put a Shieldbearer there: a polished shield throws the light back. Break the mirror and it is over.'), 550, 262, 2);
  const LOOP = 10, C = [286, 104], [ex, ey] = mirrorEye(), ON = 1.6, T0 = 2.2, T1 = 8, X0 = 124, X1 = 440, at = (x) => T0 + ((x - X0) / (X1 - X0)) * (T1 - T0);
  animators.push((T) => {
    const t = T % LOOP, lit = sm((t - 1) / 0.5) * (1 - sm((t - 8.4) / 0.4)), k = sm((t - ON) / 0.4) * (1 - sm((t - 8.1) / 0.3)), sx = lerp(X0, X1, cl((t - T0) / (T1 - T0))); terrainCrop(ctx, 'stonekeep', 365, 0, 550, 262); sunSpot(ctx, sx, 197, k, T);
    const list = [{ y: C[1], draw: () => drawNoonMirror(ctx, C[0], C[1], { dir: 'down', lit, tilt: (C[0] - sx) / 900, time: T, seed: 1 }) }];
    [[132, 197], [176, 193], [218, 199], [264, 194], [308, 198], [356, 195], [402, 198], [446, 194]].forEach(([x, y], i) => { const shield = i === 5, d = shield ? 99 : at(x), f = fate(t, d, { state: shield ? 'idle' : 'attack', phase: (T / 1.3 + i * 0.3) % 1 }); if (!f) return; list.push({ y, draw: () => { drawAnyUnit(ctx, shield ? 'defender_shieldbearer' : i % 2 ? 'defender_crossbowman' : 'defender_longbowman', x, y, { ...f, facing: i % 3 ? -1 : 1, time: T, seed: i, scale: 1 }); const b = t - d; if (b > -0.25 && b < 1.4) { flame(ctx, x - 3, y - 10 + cl(b) * 8, 0.9, T); flame(ctx, x + 5, y - 5 + cl(b) * 4, 0.7, T + 0.4); } if (shield && Math.abs(sx - x) < 17) for (let n = 0; n < 5; n++) { const a = -2.4 + n * 0.42 + Math.sin(T * 9) * 0.05; seg(ctx, x + Math.cos(a) * 17, y - 12 + Math.sin(a) * 17, x + Math.cos(a) * 28, y - 12 + Math.sin(a) * 28, 2, '#ffe08a'); } } }); });
    [['basker', 160, 86], ['frill', 200, 78], ['stalker', 226, 98], ['stalker', 246, 90], ['basker', 336, 88], ['chameleon', 372, 98], ['basker', 408, 84], ['stalker', 324, 104]].forEach(([ty, x, y], i) => list.push({ y, draw: () => drawAnyUnit(ctx, 'noon_' + ty, x, y, { state: 'idle', phase: 0, facing: x < 286 ? 1 : -1, time: T, seed: i, scale: 1 }) }));
    list.sort((p, q) => p.y - q.y).forEach((e) => e.draw()); sunBeam(ctx, C[0] + ex, C[1] + ey, sx, 195, k, T);
  });
}
// --- stalkers on the bare wall, stones from the sky
{
  const { ctx } = makeCanvas(addCard('special', 'Wall Stalker and Stone Dropper', 'one needs no ladder, the other needs no wall', 'The Stalkers come over the parapet where nobody has put a ladder. Meanwhile something is flying over your bowmen.'), 550, 262, 2);
  const LOOP = 9.5, G = [[126, 92, 0.4, 0], [172, 84, 0.9, 1], [222, 96, 1.5, 0]];
  animators.push((T) => {
    const t = T % LOOP; terrainCrop(ctx, 'stonekeep', 365, 0, 550, 262); const list = [];
    // run to the foot of the wall, up and over it on all fours, then fight; two of them lose a tail on the way
    G.forEach(([x, y, go, cut], i) => { const run = (146 - y) / 44, t1 = go + run, up = cl((t - t1) / 1.5), t2 = t1 + 1.5, hit = t2 + 0.7, back = hit + 1.3, Y = lerp(146, 184 + (i % 2) * 8, up);
      if (t < t1) { const a = cl((t - go) / run); list.push({ y: lerp(y, 146, a), draw: () => drawAnyUnit(ctx, 'noon_stalker', x, lerp(y, 146, a), { state: a > 0 ? 'walk' : 'idle', phase: (T * 1.9 + i * 0.3) % 1, facing: 1, time: T, seed: i, scale: 1 }) }); }
      else if (up < 1) list.push({ y: Y, draw: () => drawNoonCrawl(ctx, x, Y, { time: T + i }) });
      else if (!cut || t < hit) list.push({ y: Y + 2, draw: () => drawAnyUnit(ctx, 'noon_stalker', x + cl((t - t2) / 0.4) * 9, Y + 2, { state: t - t2 < 0.4 ? 'walk' : t < 8.6 ? 'attack' : 'idle', phase: (T * 1.2 + i * 0.3) % 1, facing: 1, time: T, seed: i, scale: 1 }) });
      else { const e = t - hit, lie = e < 0.7, q = cl((e - 0.7) / 1.6), X = x + 9 + q * 26, y2 = Y + 2 + Math.sin(q * 3) * 6; list.push({ y: Y - 1, draw: () => { if (e < 4) stalkerTail(ctx, x + 2, Y + 3, T); } }); list.push({ y: y2, draw: () => drawNoonCrawl(ctx, X, y2 - 3, { angle: lie ? 0.5 : 0.2, tail: false, still: lie || q >= 1, time: T }) }); } });
    [[164, 200, 5.2], [212, 196, 6.2], [256, 196, 99], [300, 192, 99]].forEach(([x, y, die], i) => { const f = fate(t, die, { state: t > 3 && i < 2 ? 'attack' : 'idle', phase: (T / 1.1 + i * 0.4) % 1 }); if (f) list.push({ y, draw: () => drawAnyUnit(ctx, i % 2 ? 'defender_halberdier' : 'defender_shieldbearer', x, y, { ...f, facing: -1, time: T, seed: i, scale: 1 }) }); });
    // the fliers: each lets go a little before its man, the stone keeps their speed
    const F = [[0.6, 360, 196, 60, 0], [2.0, 420, 192, 66, 1]].map(([s, tx, ty, H, n]) => { const v = 92, X = -70 + (t - s) * v, fall = 0.62, rel = s + (tx - fall * v + 70) / v; return { X, tx, ty, H, n, rel, hit: rel + fall, u: (t - rel) / fall }; });
    [[360, 196, F[0].hit], [420, 192, F[1].hit], [462, 198, 99]].forEach(([x, y, die], i) => { const f = fate(t, die, { state: 'attack', phase: (T / 1.3 + i * 0.35) % 1 }); if (f) list.push({ y, draw: () => drawAnyUnit(ctx, i % 2 ? 'defender_crossbowman' : 'defender_longbowman', x, y, { ...f, facing: -1, time: T, seed: i, scale: 1 }) }); });
    [['basker', 330, 86], ['basker', 368, 92], ['chameleon', 350, 76], ['frill', 408, 84], ['chameleon', 440, 92]].forEach(([ty, x, y], i) => list.push({ y, draw: () => drawAnyUnit(ctx, 'noon_' + ty, x, y, { state: 'idle', phase: 0, facing: -1, time: T, seed: i, scale: 1 }) }));
    list.sort((p, q) => p.y - q.y).forEach((e) => e.draw());
    for (const f of F) { if (f.u > 0 && f.u < 1) stone(ctx, f.tx - (1 - f.u) * 57, f.ty - 8 - (f.H - 24) * (1 - f.u * f.u), 6); const c = t - f.hit; if (c > 0 && c < 0.45) for (const e of [-1.1, -0.5, 0.5, 1.1]) stone(ctx, f.tx + e * c * 46, f.ty - 6 - Math.sin((c / 0.45) * Math.PI) * 11, 2.6); if (f.X < 640) drawNoonKite(ctx, f.X, f.ty + 6, { h: f.H, time: T + f.n, glide: 0.35, carry: f.u < 0 }); }
  });
}
// --- engines: every facing, rolling in, at the wall, damaged, destroyed
const SIZE = 1.2;
function put(ctx, kind, x, y, k, o) { ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ({ tower: drawNoonTower, ram: drawNoonRam, ladder: drawNoonLadder, mirror: drawNoonMirror })[kind](ctx, 0, 0, { seed: 3, ...o }); ctx.restore(); }
for (const [kind, name, idea] of [['mirror', 'Noon Mirror', 'here: waiting, burning, rolling, destroyed'], ['tower', 'Sun Stair', 'a small temple rolled along on logs, with fires at its corners'], ['ram', 'Tortoise Ram', 'the shell of a tortoise as big as a cart; its head is now a stone one, on a log'], ['ladder', 'Reed Ladder', 'bundles of reeds; its hooks are stone lizard feet']]) {
  const h = kind === 'tower' ? 225 : kind === 'mirror' ? 190 : 170, { ctx } = makeCanvas(addCard('eng', name, idea), 1100, h * 4), at = kind === 'ram' ? 'attack' : 'docked';
  const states = kind === 'mirror' ? [['idle', 1], ['wind', 1], ['move', 1], ['destroyed', 0]] : [['approach', 1], [at, 1], [at, 0.25], ['destroyed', 0]];
  animators.push((t) => {
    parchment(ctx, 1100, h * 4);
    ['right', 'down', 'left', 'up'].forEach((dir, r) => states.forEach(([state, hpPct], i) => put(ctx, kind, 140 + i * 270, r * h + (kind === 'tower' ? 92 : kind === 'mirror' ? 112 : 95), SIZE * 1.25, { dir, state: state === 'wind' ? 'idle' : state, lit: state === 'wind' ? sm(Math.sin(t * 1.4) * 2 + 0.7) : 0, tilt: state === 'wind' ? Math.sin(t * 0.7) * 0.2 : 0, hpPct, phase: kind === 'ram' ? (t / 1.9) % 1 : 1, raise: 1, time: t, reach: kind === 'ram' ? 23 : 12, faceH: 0, wreckT: t % 5 })));
  });
}
// --- in battle, twice the game size
{
  let s = 37; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, kinds = ['basker', 'stalker', 'basker', 'frill', 'basker', 'basker', 'stalker', 'basker', 'frill', 'stalker'], list = [];
  const extra = [['hammertail', 408, 106, 1, 0, 1], ['king', 216, 98, 1, 0, 1], ['sprinter', 200, 62, 1, 1, 2], ['sprinter', 488, 66, -1, 1, 3]].map(([u, x, y, f, walk, i]) => ({ ty: 'noon_' + u, x, y, f, walk, i, p: i / 5 }));
  for (let r = 0; r < 3; r++) for (let i = 0; i < 18; i++) {
    const x = 22 + i * 30 + (r % 2) * 15 + rnd() * 6, y = 42 + r * 27 + rnd() * 6;
    if (Math.abs(x - 120) < 42 || (Math.abs(x - 285) < 30 && y > 44) || extra.some((e) => Math.abs(x - e.x) < (e.ty.endsWith('hammertail') ? 40 : 30) && Math.abs(y - e.y) < 18)) continue;
    list.push({ ty: 'noon_' + (r === 0 && i % 2 ? 'chameleon' : kinds[(i * 7 + r * 3) % 10]), x, y, f: x < 285 ? 1 : -1, p: rnd(), walk: r === 1, i });
  }
  ['longbowman', 'shieldbearer', 'crossbowman', 'commander', 'halberdier', 'longbowman', 'shieldbearer', 'mason', 'crossbowman'].forEach((d, i) => list.push({ ty: 'defender_' + d, x: [60, 160, 204, 258, 306, 346, 390, 462, 496][i], y: [150, 147, 160, 150, 146, 163, 152, 172, 150][i], f: i < 4 ? -1 : 1, p: rnd(), i }));
  list.push(...extra); list.sort((a, b) => a.y - b.y);
  const { ctx } = makeCanvas($('battle'), 550, 200, 2);
  animators.push((t) => {
    terrainCrop(ctx, 'stonekeep', 365, 40, 550, 200); let done = false;
    put(ctx, 'tower', 120, 84, SIZE, { dir: 'down', state: 'docked', phase: 1, hpPct: 1, time: t, reach: 15, faceClip: 6 });
    for (const m of list) {
      if (!done && m.y > 84) { done = true; put(ctx, 'ram', 285, 84, SIZE, { dir: 'down', state: 'attack', hpPct: 1, time: t, phase: (t / 1.9) % 1, reach: 23, faceH: 0 }); }
      drawAnyUnit(ctx, m.ty, m.x, m.y, { state: m.walk ? 'walk' : m.ty.endsWith('chameleon') ? 'idle' : 'attack', phase: (t / (m.ty.endsWith('hammertail') ? 2.2 : 1.5) + m.p) % 1, facing: m.f, time: t, seed: m.i, scale: 1 });
    }
    drawNoonKite(ctx, 418, 196, { h: 66, facing: -1, time: t, glide: 0.45 });
  });
}

function frame(now) {
  const t = (now - T0) / 1000;
  for (const a of animators) a(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__PROPOSALS_READY__ = true;
