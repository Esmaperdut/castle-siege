// tests/tomb-preview.js
// The Patient Dynasty as the game draws it: every unit and engine in every state, a crowd of Mummies, and the Great
// Hourglass, the Grave Beetle's dig and the Soul Bird at work: the reference for building them into the game.

import { WOODCUT_KIT } from '../js/woodcutArt.js';
import { drawAnyUnit, bakeAnyCastleBase } from '../js/artStyle.js';
import { CASTLES } from '../js/castles.js';
import { drawSoulBird, soul } from '../js/tombArt.js';
import { drawTombTower, drawTombRam, drawTombLadder, drawHourglass, burrow, pit } from '../js/tombSiegeArt.js';
import { TOMB_UNIT_TYPES } from '../js/tombMeta.js';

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
const NAME = (id) => TOMB_UNIT_TYPES[id].name;
/** Which beat of a loop we are in: fighting, or a death that lasts 1.6 s and then nothing (null). */
const fate = (t, dieAt, live) => { const d = t - dieAt; return d < 0 ? live : d > 1.6 ? null : { state: 'death', phase: cl(d / 1.1) }; };
const arrow = (ctx, x0, y0, x1, y1, u, arc) => { if (u <= 0 || u >= 1) return; const P = (v) => [lerp(x0, x1, v), lerp(y0, y1, v) - Math.sin(v * Math.PI) * arc], a = P(u), b = P(Math.max(0, u - 0.06)), l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, k = 12 / l; seg(ctx, a[0], a[1], a[0] - (a[0] - b[0]) * k, a[1] - (a[1] - b[1]) * k, 1.6, '#17110a'); };
// --- the whole army side by side, a garrison soldier first, for scale
{
  const { ctx } = makeCanvas($('line'), 1120, 245), row = [['defender_shieldbearer', 42], ['tomb_lidbearer', 134], ['tomb_mummy', 208], ['tomb_bowman', 282], ['tomb_beetle', 370], ['tomb_embalmer', 460], ['tomb_chariot', 576], ['tomb_soulbird', 740], ['tomb_colossus', 888], ['tomb_queen', 1054]];
  animators.push((t) => { parchment(ctx, 1120, 245); for (const [id, x] of row) { drawAnyUnit(ctx, id, x, 209, { state: 'idle', phase: 0, facing: 1, time: t, seed: 3, scale: 1.8 }); label(ctx, x, 235, id.startsWith('tomb') ? NAME(id) : 'Shieldbearer', id.startsWith('tomb') ? '#2a1f10' : '#7a6a48', 10.5); } });
}
// --- one card per unit: standing, walking, attacking, falling; then at the size it has in the game
const UNITS = [
  ['tomb_lidbearer', 'the line soldier', 'He was buried with everything he would need, and he has brought the lid of his coffin. It is a very good shield. The man behind it is only bones and comes apart easily.'],
  ['tomb_mummy', 'the crowd', 'Cooks, clerks and servants, all buried with their king, and nobody counted them. They are slow and weak and they come in hundreds. Whoever they get hold of cannot walk away. They burn very well.'],
  ['tomb_bowman', 'takes his time', 'He shoots slowly, and his arrow turns in the air: it goes round the shield and finds the man behind it.'],
  ['tomb_beetle', 'digs under the wall', 'It goes into the ground in front of your wall and comes up behind it. Watch for the moving earth and have somebody waiting.'],
  ['tomb_embalmer', 'puts them back together', 'He walks among the fallen with a hook and a jar. Whoever he bends over stands up again. Shoot him first.'],
  ['tomb_chariot', 'the cavalry', 'It was the fastest thing in the world when it was built. It drives through a line of men and out on the other side, then it needs a lot of room to turn.'],
  ['tomb_soulbird', 'steals the dead', 'It has the face of somebody you knew. When one of your men dies on the wall it takes his soul across the field, and one of theirs gets up. Only arrows and bolts can reach it.'],
  ['tomb_colossus', 'the big one: he was sitting down', 'He sat at the door of the tomb for four thousand years, until somebody knocked. His club is an obelisk. Arrows chip him; bombs and catapults break him. One per siege, two in the last wave.'],
];
function unitCard(host, id, idea, text, H, z) {
  const big = id === 'tomb_colossus', wide = id === 'tomb_chariot' || id === 'tomb_soulbird', card = addCard(host, NAME(id), idea, text), { ctx } = makeCanvas(card, 1100, H), X = big ? [90, 260, 430, 640, 830] : wide ? [115, 310, 505, 735, 880] : [100, 290, 480, 700, 860];
  if (id === 'tomb_mummy') { // and what they are for: a crowd, at the size of the game
    const crowd = makeCanvas(card, 1100, 150).ctx, all = Array.from({ length: 84 }, (_, i) => ({ x: (i * 13.7 * 3 + ((i * 7919) % 17)) % 1160, y: 44 + (i % 6) * 18 + ((i * 31) % 9), i })).sort((a, b) => a.y - b.y);
    animators.push((t) => { parchment(crowd, 1100, 150); for (const { x, y, i } of all) drawAnyUnit(crowd, id, ((x + t * 11) % 1160) - 30, y, { facing: 1, time: t, seed: i, state: 'walk', phase: (t * 0.8 + i * 0.37) % 1, scale: 1 }); });
  }
  animators.push((t) => {
    parchment(ctx, 1100, H); const y = H - 34, put = (x, state, phase, scale = z) => drawAnyUnit(ctx, id, x, y, { facing: 1, time: t, seed: id === 'tomb_mummy' ? Math.round(x / 95) : 3, state, phase, scale });
    put(X[0], 'idle', 0); put(X[1], 'walk', (t * (big ? 0.7 : 1.3)) % 1); put(X[2], 'attack', (t / (big ? 2.2 : 1.5)) % 1); put(X[3], 'death', Math.min(1, (t % 2.8) / 1.3));
    if (id === 'tomb_chariot') { put(X[4], 'walk', (t * 1.3) % 1, 1); put(X[4] + 130, 'attack', (t * 0.67) % 1, 1); } else ['idle', 'walk', 'attack'].forEach((st, i) => put(X[4] + i * (big ? 96 : 82), st, (t * (st === 'walk' ? 1.3 : 0.67)) % 1, 1));
    ['standing', id === 'tomb_soulbird' ? 'flying' : 'walking', 'attacking', 'falling'].forEach((l, i) => label(ctx, X[i], H - 8, l, '#6b5a3a', 11)); label(ctx, 942, H - 8, 'in the game', '#6b5a3a', 11);
  });
}
for (const [id, idea, text] of UNITS) unitCard('units', id, idea, text, { tomb_colossus: 205, tomb_soulbird: 205, tomb_chariot: 165 }[id] || 150, { tomb_colossus: 1.5, tomb_soulbird: 1.7, tomb_chariot: 1.8 }[id] || 2.4);
unitCard('lord', 'tomb_queen', 'has ruled for four thousand years, thirty-one of them alive', 'Her tax men have been to your castle before; it was a different castle then. She does not hurry and she does not shout. While she stands, her soldiers fall more slowly and get up sooner.', 185, 2.4);

// --- the Great Hourglass in front of Stonekeep's north wall
{
  const { ctx } = makeCanvas(addCard('special', 'Great Hourglass', 'when the sand has run out, the fallen stand up again', 'You can see how long you have. Every man you bring down stays down only until the glass turns over. Go out and break it before that, or save your oil and your bombs for the second time.'), 550, 262, 2);
  const LOOP = 11.5, C = [302, 100], TURN = 6.2, M = [[150, 78, 1.7], [184, 92, 2.6], [218, 80, 3.4], [250, 96, 4.4], [364, 94, 2.2], [388, 80, 3.0], [420, 94, 3.8], [452, 82, 4.9]], SHOT = 0.55;
  const D = [[132, 197], [186, 193], [226, 199], [264, 194], [318, 198], [366, 194], [408, 199], [448, 194]];
  animators.push((T) => {
    const t = T % LOOP, run = t < TURN ? cl(t / 6) : 1 - 0, turn = sm((t - TURN) / 0.9), run2 = t > TURN + 0.9 ? cl((t - TURN - 0.9) / 6) : 0, lit = sm((t - TURN - 0.4) / 0.4) * (1 - sm((t - TURN - 2) / 0.6)), out = 1 - sm((t - 11) / 0.5); terrainCrop(ctx, 'stonekeep', 365, 0, 550, 262);
    const list = [{ y: C[1], draw: () => { ctx.save(); ctx.translate(...C); ctx.scale(1.25, 1.25); drawHourglass(ctx, 0, 0, turn < 1 ? { dir: 'down', run, turn, lit, time: T, seed: 1 } : { dir: 'down', run: run2, lit, time: T, seed: 1 }); ctx.restore(); } }], over = [];
    D.forEach(([x, y], i) => list.push({ y, draw: () => drawAnyUnit(ctx, i % 2 ? 'defender_crossbowman' : 'defender_longbowman', x, y, { state: t < 5 || t > 9 ? 'attack' : 'idle', phase: (T / 1.2 + i * 0.3) % 1, facing: i > 3 ? -1 : 1, time: T, seed: i, scale: 1 }) }));
    // they walk in, are shot, lie there, and get up when the glass has turned
    M.forEach(([x, y0, die], i) => { const up = TURN + 0.8 + i * 0.09, y = y0 + Math.min(t, die) * 6, id = i % 2 ? 'tomb_mummy' : i === 4 ? 'tomb_bowman' : 'tomb_lidbearer', lie = t >= die && t < up + 0.9, ph = t < up ? cl((t - die) / 1.1) * 0.72 : 0.72 * (1 - cl((t - up) / 0.9)), go = Math.max(0, t - up - 0.9), Y = y + go * 7; list.push({ y: Y, draw: () => { ctx.save(); ctx.globalAlpha = out; drawAnyUnit(ctx, id, x, Y, { state: lie ? 'death' : 'walk', phase: lie ? ph : (T * 1.2 + i * 0.3) % 1, facing: x < 300 ? 1 : -1, time: T, seed: i, scale: 1 }); if (lie && t > TURN + 0.6) for (let n = 0; n < 4; n++) { const a = n * 1.6 + T * 2, q = cl((t - TURN - 0.6) / 0.8); seg(ctx, x + Math.cos(a) * 15, Y - 4 - q * 10 + Math.sin(a) * 5, x + Math.cos(a) * 15, Y - 9 - q * 12 + Math.sin(a) * 5, 1.8, '#b9a3e6'); } ctx.restore(); } }); const [dx, dy] = D[(i * 3 + 1) % 8]; over.push(() => arrow(ctx, dx, dy - 20, x, y - 12, (t - die + SHOT) / SHOT, 16)); });
    list.sort((p, q) => p.y - q.y).forEach((e) => e.draw()); over.forEach((f) => f());
  });
}
// --- the beetle under the wall, the bird over it
{
  const { ctx } = makeCanvas(addCard('special', 'Grave Beetle and Soul Bird', 'one goes under your wall, the other over it', 'The beetle comes up in your courtyard. The bird waits for somebody to die, takes his soul to the other side of the field, and one of theirs stands up.'), 550, 262, 2);
  const LOOP = 10, A = [176, 100], B = [214, 247], VX = 340, G = [430, 98];
  animators.push((T) => {
    const t = T % LOOP, list = [], over = [], end = 1 - sm((t - 9.5) / 0.5); terrainCrop(ctx, 'stonekeep', 365, 0, 550, 262); ctx.save(); ctx.globalAlpha = end;
    const inn = cl((t - 1) / 0.7), k = cl((t - 1.6) / 2.6), outk = cl((t - 4.3) / 0.6), at = (y) => lerp(A[0], B[0], (y - A[1]) / (B[1] - A[1])); pit(ctx, A[0], A[1], cl(inn * 2)); burrow(ctx, A[0], A[1] + 6, at(150), 150, cl(k / 0.35), T); burrow(ctx, at(240), 239, B[0], B[1], cl((k - 0.9) / 0.1), T); pit(ctx, B[0], B[1], sm(outk * 1.6)); ctx.restore();
    const dig = (x, y, q, face) => { ctx.save(); ctx.beginPath(); ctx.rect(x - 60, y - 60, 120, 61); ctx.clip(); drawAnyUnit(ctx, 'tomb_beetle', x, y + q * 26, { state: 'walk', phase: (T * 2) % 1, facing: face, time: T, seed: 2, scale: 1 }); ctx.restore(); for (let i = 0; i < 5; i++) { const u = (T * 2.2 + i / 5) % 1; seg(ctx, x + (i - 2) * 6 + (i - 2) * u * 8, y - 2 - Math.sin(u * Math.PI) * 12, x + (i - 2) * 6 + (i - 2) * u * 8 + 2, y - 2 - Math.sin(u * Math.PI) * 12 + 1, 3, '#ab884b'); } };
    if (t < 1) list.push({ y: A[1], draw: () => drawAnyUnit(ctx, 'tomb_beetle', lerp(A[0] - 44, A[0], t), A[1], { state: 'walk', phase: (T * 1.4) % 1, facing: 1, time: T, seed: 2, scale: 1 }) }); else if (inn < 1) list.push({ y: A[1], draw: () => dig(A[0], A[1], inn, 1) });
    if (t > 4.3) list.push({ y: B[1] + 1, draw: () => (outk < 1 ? dig(B[0], B[1], 1 - outk, 1) : (ctx.globalAlpha = end, drawAnyUnit(ctx, 'tomb_beetle', B[0] + cl((t - 4.9) / 0.5) * 14, B[1] + 2, { state: t < 5.4 ? 'walk' : t < 7.4 ? 'attack' : 'idle', phase: (T * 0.9) % 1, facing: 1, time: T, seed: 2, scale: 1 }), ctx.globalAlpha = 1)) });
    { const f = fate(t, 6.8, { state: t > 5 ? 'attack' : 'idle', phase: (T / 1.2) % 1 }); if (f) list.push({ y: B[1] + 3, draw: () => drawAnyUnit(ctx, 'defender_halberdier', B[0] + 50, B[1] + 4, { ...f, facing: -1, time: T, seed: 4, scale: 1 }) }); }
    [[132, 197, 99], [196, 193, 99], [286, 196, 99], [VX, 197, 2.6], [392, 193, 99], [446, 198, 99]].forEach(([x, y, die], i) => { const f = fate(t, die, { state: 'attack', phase: (T / 1.3 + i * 0.3) % 1 }); if (f) list.push({ y, draw: () => drawAnyUnit(ctx, i % 2 ? 'defender_longbowman' : 'defender_crossbowman', x, y, { ...f, facing: i % 2 ? -1 : 1, time: T, seed: i, scale: 1 }) }); });
    [['bowman', 330, 92], ['lidbearer', 352, 80], ['embalmer', 384, 90], ['lidbearer', 300, 84]].forEach(([ty, x, y], i) => list.push({ y, draw: () => drawAnyUnit(ctx, 'tomb_' + ty, x, y, { state: ty === 'bowman' && t > 1.3 && t < 2.8 ? 'attack' : 'idle', phase: ty === 'bowman' ? cl((t - 1.3) / 1.5) : 0, facing: 1, time: T, seed: i, scale: 1 }) }));
    over.push(() => arrow(ctx, 340, 74, VX, 184, (t - 2.1) / 0.5, 0));
    // the bird: along the wall, down to the dead man, across the field to one of its own
    const P = [[0, -70, 150, 62], [3.6, VX - 8, 197, 30], [5.6, G[0] - 4, G[1] + 2, 52], [8.4, 640, 60, 70]], n = t < 3.6 ? 0 : t < 5.6 ? 1 : 2, u = cl((t - P[n][0]) / (P[n + 1][0] - P[n][0])), e = n === 0 ? u : sm(u), X = lerp(P[n][1], P[n + 1][1], e), Y = lerp(P[n][2], P[n + 1][2], e), H = lerp(P[n][3], P[n + 1][3], n === 0 ? u * u * u : sm(u)), has = t > 3.6 && t < 5.6, claw = cl(1 - Math.abs(t - 3.5) / 0.7);
    if (t > 3 && t < 3.6) over.push(() => soul(ctx, VX, 184 - (t - 3) * 14, sm((t - 3) / 0.3), T)); if (has) over.push(() => soul(ctx, X + 4, Y - H + 24, 1, T)); if (t > 5.6 && t < 6.3) over.push(() => soul(ctx, G[0], lerp(G[1] - 28, G[1] - 6, (t - 5.6) / 0.7), 1 - sm((t - 6) / 0.3), T));
    { const q = cl((t - 6.1) / 1.1); list.push({ y: G[1], draw: () => { ctx.globalAlpha = end; drawAnyUnit(ctx, 'tomb_lidbearer', G[0], G[1], { state: q < 1 ? 'death' : 'idle', phase: q < 1 ? 0.72 * (1 - q) : 0, facing: -1, time: T, seed: 5, scale: 1 }); ctx.globalAlpha = 1; } }); }
    list.sort((p, q) => p.y - q.y).forEach((q) => q.draw()); if (X < 630) over.push(() => drawSoulBird(ctx, X, Y, { h: H, time: T, glide: n === 0 ? 0.6 : 0.2, claws: Math.max(claw, has ? 0.6 : 0), facing: 1 })); over.forEach((f) => f());
  });
}
// --- engines: every facing, rolling in, at the wall, damaged, destroyed
const SIZE = 1.2;
function put(ctx, kind, x, y, k, o) { ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ({ tower: drawTombTower, ram: drawTombRam, ladder: drawTombLadder, glass: drawHourglass })[kind](ctx, 0, 0, { seed: 3, ...o }); ctx.restore(); }
for (const [kind, name, idea] of [['glass', 'Great Hourglass', 'here: running, turning over, rolling, destroyed'], ['tower', 'Golden Shrine', 'a gilded shrine on a sledge, a jar at each corner and a row of cobras for a parapet'], ['ram', 'Coffin Ram', 'a king\'s coffin on wheels; he knocks at the gate with his own face'], ['ladder', 'Cobra Ladder', 'two painted staves; the snakes on their ends bite the wall and do not let go']]) {
  const h = kind === 'tower' ? 225 : kind === 'glass' ? 190 : 170, { ctx } = makeCanvas(addCard('eng', name, idea), 1100, h * 4), at = kind === 'ram' ? 'attack' : 'docked';
  const states = kind === 'glass' ? [['idle', 1], ['wind', 1], ['move', 1], ['destroyed', 0]] : [['approach', 1], [at, 1], [at, 0.25], ['destroyed', 0]];
  animators.push((t) => {
    parchment(ctx, 1100, h * 4);
    ['right', 'down', 'left', 'up'].forEach((dir, r) => states.forEach(([state, hpPct], i) => put(ctx, kind, 140 + i * 270, r * h + (kind === 'tower' ? 92 : kind === 'glass' ? 112 : 95), SIZE * 1.25, { dir, state: state === 'wind' ? 'idle' : state, run: state === 'wind' ? cl((t % 6) / 4) : 0.35, turn: state === 'wind' ? sm((t % 6 - 4.3) / 1.2) : 0, lit: state === 'wind' ? sm((t % 6 - 4.6) / 0.5) * (1 - sm((t % 6 - 5.7) / 0.3)) : 0, hpPct, phase: kind === 'ram' ? (t / 1.9) % 1 : 1, raise: 1, time: t, reach: kind === 'ram' ? 23 : 12, faceH: 0, wreckT: t % 5 })));
  });
}
// --- in battle, twice the game size
{
  let s = 37; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, kinds = ['mummy', 'lidbearer', 'mummy', 'mummy', 'beetle', 'mummy', 'embalmer', 'mummy', 'lidbearer', 'mummy'], list = [];
  const extra = [['colossus', 404, 110, 1, 0, 1], ['queen', 216, 100, 1, 0, 1], ['chariot', 196, 66, 1, 1, 2], ['chariot', 492, 70, -1, 1, 3]].map(([u, x, y, f, walk, i]) => ({ ty: 'tomb_' + u, x, y, f, walk, i, p: i / 5 }));
  for (let r = 0; r < 3; r++) for (let i = 0; i < 18; i++) {
    const x = 22 + i * 30 + (r % 2) * 15 + rnd() * 6, y = 42 + r * 27 + rnd() * 6;
    if (Math.abs(x - 120) < 42 || (Math.abs(x - 285) < 30 && y > 44) || extra.some((e) => Math.abs(x - e.x) < (e.ty.endsWith('colossus') ? 40 : 30) && Math.abs(y - e.y) < 18)) continue;
    list.push({ ty: 'tomb_' + (r === 0 && i % 2 ? 'bowman' : kinds[(i * 7 + r * 3) % 10]), x, y, f: x < 285 ? 1 : -1, p: rnd(), walk: r === 1, i });
  }
  ['longbowman', 'shieldbearer', 'crossbowman', 'commander', 'halberdier', 'longbowman', 'shieldbearer', 'mason', 'crossbowman'].forEach((d, i) => list.push({ ty: 'defender_' + d, x: [60, 160, 204, 258, 306, 346, 390, 462, 496][i], y: [150, 147, 160, 150, 146, 163, 152, 172, 150][i], f: i < 4 ? -1 : 1, p: rnd(), i }));
  list.push(...extra); list.sort((a, b) => a.y - b.y);
  const { ctx } = makeCanvas($('battle'), 550, 200, 2);
  animators.push((t) => {
    terrainCrop(ctx, 'stonekeep', 365, 40, 550, 200); let done = false;
    put(ctx, 'tower', 120, 84, SIZE, { dir: 'down', state: 'docked', phase: 1, hpPct: 1, time: t, reach: 15, faceClip: 6 });
    for (const m of list) {
      if (!done && m.y > 84) { done = true; put(ctx, 'ram', 285, 84, SIZE, { dir: 'down', state: 'attack', hpPct: 1, time: t, phase: (t / 1.9) % 1, reach: 23, faceH: 0 }); }
      drawAnyUnit(ctx, m.ty, m.x, m.y, { state: m.walk ? 'walk' : m.ty.endsWith('bowman') || m.ty.endsWith('embalmer') ? 'idle' : 'attack', phase: (t / (m.ty.endsWith('colossus') ? 2.2 : 1.5) + m.p) % 1, facing: m.f, time: t, seed: m.i, scale: 1 });
    }
    drawSoulBird(ctx, 422, 196, { h: 62, facing: -1, time: t, glide: 0.45 });
  });
}

function frame(now) {
  const t = (now - T0) / 1000;
  for (const a of animators) a(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__PROPOSALS_READY__ = true;
