// tests/grove-preview.js
// The Walking Wood as the game draws it: every unit and engine in every state, and the Mother Root, the thorn
// hedge and the owl's flight at work: the reference for building them into the game.

import { WOODCUT_KIT } from '../js/woodcutArt.js';
import { drawAnyUnit, bakeAnyCastleBase } from '../js/artStyle.js';
import { CASTLES } from '../js/castles.js';
import { drawGroveOwl, hedge } from '../js/groveArt.js';
import { drawGroveTower, drawGroveRam, drawGroveLadder, drawMotherRoot, rootRidge, rootRamp, rootMouth } from '../js/groveSiegeArt.js';
import { GROVE_UNIT_TYPES } from '../js/groveMeta.js';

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
const NAME = (id) => GROVE_UNIT_TYPES[id].name;
/** Which beat of a loop we are in: fighting, or a death that lasts 1.6 s and then nothing (null). */
const fate = (t, dieAt, live) => { const d = t - dieAt; return d < 0 ? live : d > 1.6 ? null : { state: 'death', phase: cl(d / 1.1) }; };
// --- the whole army side by side, a garrison soldier first, for scale
{
  const { ctx } = makeCanvas($('line'), 1120, 245), row = [['defender_shieldbearer', 45], ['grove_guard', 130], ['grove_archer', 225], ['grove_twigling', 315], ['grove_gardener', 405], ['grove_fox', 540], ['grove_owl', 700], ['grove_birch', 880], ['grove_lady', 1045]];
  animators.push((t) => { parchment(ctx, 1120, 245); for (const [id, x] of row) { drawAnyUnit(ctx, id, x, 209, { state: 'idle', phase: 0, facing: 1, time: t, seed: 3, scale: 1.8 }); label(ctx, x, 235, id.startsWith('gro') ? NAME(id) : 'Shieldbearer', id.startsWith('gro') ? '#2a1f10' : '#7a6a48', 10.5); } });
}
// --- one card per unit: standing, walking, attacking, falling; then at the size it has in the game
const UNITS = [
  ['grove_guard', 'the line soldier', 'A long birch spear, and a leaf as big as a door for a shield. The spear hits first, but the leaf is only a leaf: it stops arrows, not axes.'],
  ['grove_archer', 'the best archer in the game', 'His bow is taller than he is. He starts shooting from farther away than your own bowmen can reach, so you must go out and get him.'],
  ['grove_twigling', 'the swarm', 'A knot of roots that woke up angry. Cheap, quick and brittle: they come out of the trees in dozens, and fire scares them.'],
  ['grove_gardener', 'grows cover', 'She digs, plants, and a thorn hedge grows while you watch. Your arrows do not go through it, and the archers behind it are safe. Send men out to cut it down.'],
  ['grove_fox', 'the cavalry', 'A fox as big as a horse. It does not charge your shields, it goes round them and comes out among the bowmen.'],
  ['grove_owl', 'shoots from above', 'You do not hear it coming. It glides over the wall while the archer on its back picks your men one by one. Only arrows and bolts can reach it.'],
  ['grove_birch', 'the big one: it stood here first', 'You built the castle where it used to grow. Its arms break walls. Hurt it enough and it comes down like any tree, on whoever stands behind it. One per siege, two in the last wave.'],
];
function unitCard(host, id, idea, text, H, z) {
  const big = id === 'grove_birch', wide = id === 'grove_fox' || id === 'grove_owl', { ctx } = makeCanvas(addCard(host, NAME(id), idea, text), 1100, H), X = big ? [90, 270, 450, 720, 850, 90] : wide ? [105, 300, 495, 700, 870, 90] : [100, 290, 480, 700, 860, 90];
  animators.push((t) => {
    parchment(ctx, 1100, H); const y = H - 34, put = (x, state, phase, scale = z) => drawAnyUnit(ctx, id, x, y, { facing: 1, time: t, seed: 3, state, phase, scale });
    put(X[0], 'idle', 0); put(X[1], 'walk', (t * (big ? 0.7 : 1.3)) % 1); put(X[2], 'attack', (t / (big ? 2.2 : 1.5)) % 1); put(X[3], 'death', Math.min(1, (t % 2.8) / 1.3));
    ['idle', 'walk', 'attack'].forEach((st, i) => put(X[4] + i * 82, st, (t * (st === 'walk' ? 1.3 : 0.67)) % 1, 1));
    ['standing', id === 'grove_owl' ? 'flying' : 'walking', 'attacking', 'falling'].forEach((l, i) => label(ctx, X[i], H - 8, l, '#6b5a3a', 11)); label(ctx, 942, H - 8, 'in the game', '#6b5a3a', 11);
  });
}
for (const [id, idea, text] of UNITS) unitCard('units', id, idea, text, { grove_birch: 215, grove_owl: 200, grove_fox: 165 }[id] || 150, { grove_birch: 1.5, grove_owl: 1.7, grove_fox: 1.8 }[id] || 2.4);
unitCard('lord', 'grove_lady', 'she knows every tree you cut down', 'She counts them by name while she fights. A wreath of berries, a cloak of golden leaves, and a bow with a blade at each end. Where one of her elves falls near her, a sapling comes up, and the army hides behind it.', 165, 2.4);

// --- the Mother Root climbs Stonekeep's north wall
{
  const { ctx } = makeCanvas(addCard('special', 'Mother Root', 'its root goes under the field and comes up over your wall', 'The old tree stops out of bowshot and puts its root in the ground. You see the earth break, closer and closer, and then the root climbs the wall and becomes a road for everyone. Cut the root on the wall, or burn the tree and all of it withers.'), 550, 262, 2);
  const LOOP = 11, E = [62, 82], K = 1, M = rootMouth('right'), G0 = [E[0] + M[0] * K, E[1] + M[1] * K + 3], G1 = [186, 150], ROOT = 0.8, RUN = 1.5, UP = 3.6;
  animators.push((T) => {
    const t = T % LOOP, wither = sm((t - 10.2) / 0.7), run = cl((t - RUN) / (UP - RUN)), up = cl((t - UP) / 1.1) * (1 - wither); terrainCrop(ctx, 'stonekeep', 365, 0, 550, 262);
    if (wither < 1) { ctx.save(); ctx.globalAlpha = 1 - wither; rootRidge(ctx, G0[0], G0[1], G1[0], G1[1], run, T); ctx.restore(); }
    const list = [{ y: E[1] + 22, draw: () => put(ctx, 'root', E[0], E[1], K, { dir: 'right', rooted: sm((t - ROOT) / 0.7) * (1 - wither), time: T }) }, { y: 131, draw: () => rootRamp(ctx, 186, 134, 'down', 58, up, T) }];
    [[120, 196, 99], [160, 192, 8.2], [206, 200, 7.4], [262, 194, 99], [298, 190, 99], [352, 196, 99], [400, 190, 99]].forEach(([x, y, die], i) => { const near = i === 1 || i === 2, f = fate(t, die, { state: near && t > UP + 1 ? 'idle' : 'attack', phase: (T / 1.2 + i * 0.3) % 1 }); if (f) list.push({ y, draw: () => drawAnyUnit(ctx, i % 2 ? 'defender_crossbowman' : 'defender_longbowman', x, y, { ...f, facing: i > 1 && i !== 3 ? -1 : 1, time: T, seed: i, scale: 1 }) }); });
    [['guard', 226, 96, 0, 1], ['twigling', 246, 84, 0.45, -1], ['guard', 262, 98, 1.0, 1], ['twigling', 214, 80, 1.5, -1], ['archer', 292, 82, 99, 0], ['guard', 314, 98, 99, 0], ['archer', 338, 84, 99, 0], ['twigling', 278, 102, 99, 0]].forEach(([ty, x, y, wait, side], i) => { const go = UP + 1.1 + wait, a = cl((t - go) / 1), b = cl((t - go - 1) / 1.5), c = cl((t - go - 2.5) / 0.4), X = lerp(lerp(x, 186, sm(a)), 186 + side * (i < 2 ? 13 : 26), c), Y = lerp(lerp(y, 132, a), 192 + (i % 2) * 6, b); list.push({ y: b > 0 ? Y + 2 : Y, draw: () => drawAnyUnit(ctx, 'grove_' + ty, X, Y, { state: a > 0 && c < 1 ? 'walk' : c >= 1 && t < 9.6 && ty !== 'archer' ? 'attack' : 'idle', phase: (T * (c >= 1 ? 0.8 : 1.5) + i * 0.3) % 1, facing: c > 0 ? side : a > 0 ? -1 : 1, time: T, seed: i, scale: 1 }) }); });
    list.sort((p, q) => p.y - q.y).forEach((e) => e.draw());
  });
}
// --- the hedge, and the owl over it
{
  const { ctx } = makeCanvas(addCard('special', 'Gardener and Owl Rider', 'one hides the archers, the other needs no hiding', 'Your arrows stick in the hedge. Theirs come over the top.'), 550, 262, 2);
  const LOOP = 9, HX = [300, 352], HY = 118, PLANT = [1.6, 3.2], arrow = (x0, y0, x1, y1, u, arc) => { if (u <= 0 || u >= 1) return; const P = (v) => [lerp(x0, x1, v), lerp(y0, y1, v) - Math.sin(v * Math.PI) * arc], a = P(u), b = P(Math.max(0, u - 0.06)), l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, k = 12 / l; ctx.strokeStyle = '#17110a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(a[0] - (a[0] - b[0]) * k, a[1] - (a[1] - b[1]) * k); ctx.stroke(); };
  animators.push((T) => {
    const t = T % LOOP; terrainCrop(ctx, 'stonekeep', 365, 0, 550, 262); const list = [], over = [], fade = 1 - sm((t - 8.4) / 0.6);
    HX.forEach((x, i) => list.push({ y: HY, draw: () => { ctx.save(); ctx.globalAlpha = fade; const k = cl((t - PLANT[i]) / 1.3); hedge(ctx, x, HY, 50, k, T); if (t > 4.6) [[-14, -12], [3, -9], [15, -15]].forEach(([a, b], n) => { if (t > 4.7 + n * 0.8 + i * 0.4) { ctx.strokeStyle = '#17110a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x + a, HY + b); ctx.lineTo(x + a - 1, HY + b + 9); ctx.stroke(); } }); ctx.restore(); } }));
    { const at0 = t < 2.4, gx = at0 ? 282 : lerp(282, 336, cl((t - 2.4) / 0.5)), rest = t > 4.2, gy = rest ? lerp(HY + 3, 84, cl((t - 4.2) / 0.8)) : HY + 3, digging = (t > 0.9 && t < 2.3) || (t > 2.9 && t < 4.2); list.push({ y: gy + 1, draw: () => drawAnyUnit(ctx, 'grove_gardener', rest ? lerp(336, 400, cl((t - 4.2) / 0.8)) : gx, gy, { state: digging ? 'attack' : (t > 2.4 && t < 2.9) || (rest && t < 5) ? 'walk' : 'idle', phase: digging ? cl((t - (at0 ? 0.9 : 2.9)) / 1.4) : (T * 1.5) % 1, facing: 1, time: T, seed: 1, scale: 1 }) }); }
    const foes = [[270, 194, 6.2], [316, 192, 7.0], [352, 198, 5.5], [398, 192, 7.7], [128, 196, 3.6], [180, 192, 4.7]];
    foes.forEach(([x, y, die], i) => { const f = fate(t, die, { state: 'attack', phase: (T / 1.3 + i * 0.3) % 1 }); if (f) list.push({ y, draw: () => drawAnyUnit(ctx, i % 2 ? 'defender_crossbowman' : 'defender_longbowman', x, y, { ...f, facing: i % 2 ? -1 : 1, time: T, seed: i, scale: 1 }) }); });
    [[284, 96, 2], [310, 92, 0], [338, 96, 1], [364, 92, 3]].forEach(([x, y, target], i) => { const hit = foes[target][2], u = (t - hit + 0.7) / 0.7, p = t > 4 ? cl((t - hit + 2) / 1.3 * 0.6) : 0; list.push({ y, draw: () => drawAnyUnit(ctx, 'grove_archer', x, y, { state: p > 0 && t < hit + 0.2 ? 'attack' : 'idle', phase: t < hit - 0.7 ? Math.min(0.59, p) : cl(0.6 + (t - hit + 0.7) * 0.44), facing: 1, time: T, seed: i, scale: 1 }) }); over.push(() => arrow(x + 8, y - 20, foes[target][0], foes[target][1] - 14, u, 46)); });
    if (t > 4.4) for (let n = 0; n < 6; n++) { const s = 4.4 + n * 0.55, x = [286, 355, 303, 338, 315, 367][n], [fx, fy] = foes[[0, 3, 1, 2, 1, 3][n]]; over.push(() => arrow(fx, fy - 18, x, HY - 6, (t - s) / 0.45, 8)); }
    list.sort((a, b) => a.y - b.y).forEach((e) => e.draw()); over.forEach((f) => f());
    const OX = lerp(-70, 330, cl((t - 0.8) / 5)), away = cl((t - 5.8) / 2.4), X = OX + away * 320, Y = 212 - away * 30, sh = [3.6, 4.7].map((h) => (t - h + 0.35) / 0.35), aim = t < 3.25 ? sm((t - 2.4) / 0.6) : t > 3.5 && t < 4.35 ? sm((t - 3.6) / 0.6) : 0;
    sh.forEach((u, i) => arrow(X + 8, Y - 64, foes[4 + i][0], foes[4 + i][1] - 14, u, 0)); drawGroveOwl(ctx, X, Y, { h: 58, time: T, aim, glide: 0.75, shot: sh.map((u) => (u > 0 && u < 0.6 ? u : 0)).reduce((a, b) => a + b, 0) });
  });
}
// --- engines: every facing, rolling in, at the wall, damaged, destroyed
const SIZE = 1.2;
function put(ctx, kind, x, y, k, o) { ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ({ tower: drawGroveTower, ram: drawGroveRam, ladder: drawGroveLadder, root: drawMotherRoot })[kind](ctx, 0, 0, { seed: 3, ...o }); ctx.restore(); }
for (const [kind, name, idea] of [['root', 'Mother Root', 'here: waiting, rooted, rolling, destroyed'], ['tower', 'Hollow Oak', 'a hollow stump that walks on its roots; its rings are the deck'], ['ram', 'Acorn Ram', 'four giant leaves for a roof; the log ends in an acorn as big as a barrel'], ['ladder', 'Sapling Ladder', 'two young trees, still in leaf; their shoots curl round the stone']]) {
  const h = kind === 'tower' ? 225 : kind === 'root' ? 190 : 170, { ctx } = makeCanvas(addCard('eng', name, idea), 1100, h * 4), at = kind === 'ram' ? 'attack' : 'docked';
  const states = kind === 'root' ? [['idle', 1], ['wind', 1], ['move', 1], ['destroyed', 0]] : [['approach', 1], [at, 1], [at, 0.25], ['destroyed', 0]];
  animators.push((t) => {
    parchment(ctx, 1100, h * 4);
    ['right', 'down', 'left', 'up'].forEach((dir, r) => states.forEach(([state, hpPct], i) => put(ctx, kind, 140 + i * 270, r * h + (kind === 'tower' ? 92 : kind === 'root' ? 112 : 95), SIZE * 1.25, { dir, state: state === 'wind' ? 'idle' : state, rooted: state === 'wind' ? sm((t % 6) / 1.2) * (1 - sm((t % 6 - 5) / 0.8)) : 0, hpPct, phase: kind === 'ram' ? (t / 1.9) % 1 : 1, raise: 1, time: t, reach: kind === 'ram' ? 23 : 12, faceH: 0, wreckT: t % 5 })));
  });
}
// --- in battle, twice the game size
{
  let s = 37; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, kinds = ['guard', 'twigling', 'guard', 'twigling', 'guard', 'gardener', 'twigling', 'guard', 'twigling', 'guard'], list = [];
  const extra = [['birch', 392, 112, 1, 0, 1], ['lady', 216, 98, 1, 0, 1], ['fox', 200, 62, 1, 1, 2], ['fox', 488, 74, -1, 1, 3]].map(([u, x, y, f, walk, i]) => ({ ty: 'grove_' + u, x, y, f, walk, i, p: i / 5 }));
  for (let r = 0; r < 3; r++) for (let i = 0; i < 18; i++) {
    const x = 22 + i * 30 + (r % 2) * 15 + rnd() * 6, y = 42 + r * 27 + rnd() * 6;
    if (Math.abs(x - 120) < 42 || (Math.abs(x - 285) < 30 && y > 44) || extra.some((e) => Math.abs(x - e.x) < (e.ty.endsWith('birch') ? 40 : 30) && Math.abs(y - e.y) < 18)) continue;
    list.push({ ty: 'grove_' + (r === 0 && i % 2 ? 'archer' : kinds[(i * 7 + r * 3) % 10]), x, y, f: x < 285 ? 1 : -1, p: rnd(), walk: r === 1, i });
  }
  ['longbowman', 'shieldbearer', 'crossbowman', 'commander', 'halberdier', 'longbowman', 'shieldbearer', 'mason', 'crossbowman'].forEach((d, i) => list.push({ ty: 'defender_' + d, x: [60, 160, 204, 258, 306, 346, 390, 462, 496][i], y: [150, 147, 160, 150, 146, 163, 152, 172, 150][i], f: i < 4 ? -1 : 1, p: rnd(), i }));
  list.push(...extra); list.sort((a, b) => a.y - b.y);
  const { ctx } = makeCanvas($('battle'), 550, 200, 2);
  animators.push((t) => {
    terrainCrop(ctx, 'stonekeep', 365, 40, 550, 200); let done = false;
    put(ctx, 'tower', 120, 84, SIZE, { dir: 'down', state: 'docked', phase: 1, hpPct: 1, time: t, reach: 15, faceClip: 6 });
    for (const m of list) {
      if (!done && m.y > 84) { done = true; put(ctx, 'ram', 285, 84, SIZE, { dir: 'down', state: 'attack', hpPct: 1, time: t, phase: (t / 1.9) % 1, reach: 23, faceH: 0 }); }
      drawAnyUnit(ctx, m.ty, m.x, m.y, { state: m.walk ? 'walk' : m.ty.endsWith('archer') || m.ty.endsWith('gardener') ? 'idle' : 'attack', phase: (t / (m.ty.endsWith('birch') ? 2.2 : 1.5) + m.p) % 1, facing: m.f, time: t, seed: m.i, scale: 1 });
    }
    const b = (t / 2.2) % 1; drawGroveOwl(ctx, 412, 196, { h: 50, facing: -1, time: t, aim: b < 0.55 ? sm((b - 0.1) / 0.34) : 0, shot: b >= 0.55 && b < 0.75 ? (b - 0.55) / 0.2 : 0, glide: 0.5 });
  });
}

function frame(now) {
  const t = (now - T0) / 1000;
  for (const a of animators) a(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__PROPOSALS_READY__ = true;
