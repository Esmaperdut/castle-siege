// tests/lily-preview.js
// The Lily Kingdom as the game draws it: every unit and engine in every state, and the two flying
// manoeuvres played out (pegasusFlight, griffinLeap): the reference for building them into the game.

import { WOODCUT_KIT } from '../js/woodcutArt.js';
import { drawAnyUnit, bakeAnyCastleBase } from '../js/artStyle.js';
import { CASTLES } from '../js/castles.js';
import { drawSiegeEngine } from '../js/siegeEngineArt.js';

import { INVADERS, LILY_TYPES } from '../js/config.js';
import { drawLilyBlessing, drawLilyFlyer as drawFlyer, beat, poseMix, GLIDE, FLARE, RAISED, FOLDED } from '../js/lilyArt.js';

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
const addCard = (host, name, idea, text = '') => { const c = document.createElement('div'); c.className = 'card'; c.innerHTML = `<h3>${name}<span>${idea}</span></h3>${text ? `<p>${text}</p>` : ''}`; $(host).appendChild(c); return [c]; };
// --- every unit: standing, walking, attacking, falling; then at the size it has in the game
for (const id of LILY_TYPES) {
  const c = INVADERS[id], big = c.hp > 100 && id !== 'lily_knight', H = big ? 215 : 160, z = big ? 1.9 : 2.3;
  const [card] = addCard('units', c.name, c.blurb, `<b>Planned ability:</b> ${c.plan}`), { ctx } = makeCanvas(card, 1100, H);
  const looks = { lily_peasant: 9, lily_bowman: 3 }[id] || 1;
  animators.push((t) => {
    parchment(ctx, 1100, H); const y = H - 30, o = { facing: 1, time: t, seed: 3 };
    const put = (x, state, phase, scale = z, seed = 3) => drawAnyUnit(ctx, id, x, y, { ...o, state, phase, scale, seed });
    put(100, 'idle', 0); put(290, 'walk', (t * 1.4) % 1); put(480, 'attack', (t / 1.3) % 1); put(720, 'death', Math.min(1, (t % 2.4) / 1.1));
    if (looks > 1) for (let i = 0; i < looks; i++) put(830 + (i * 250) / looks, 'idle', 0, 1, i); else ['idle', 'walk', 'attack'].forEach((st, i) => put(850 + i * 85, st, (t * 1.2) % 1, 1));
    ['standing', 'walking', 'attacking', 'falling'].forEach((l, i) => label(ctx, [100, 290, 480, 720][i], H - 8, l, '#6b5a3a', 11)); label(ctx, 940, H - 8, 'in the game', '#6b5a3a', 11);
  });
}
// ---- flight: the wing beat up close, then the whole manoeuvre over the wall
const lerp = (a, b, t) => a + (b - a) * t, cl = (v) => Math.max(0, Math.min(1, v)), sm = (v) => { v = cl(v); return v * v * (3 - 2 * v); }, TAU2 = Math.PI * 2;
for (const [ty, name, idea, rate, z] of [['lily_pegasus', 'Pegasus Knight', 'the wing beat', 7.4, 1], ['lily_griffin', 'Royal Griffin', 'the wing beat: slower and heavier', 5, 0.86]]) {
  const [card] = addCard('fly', name, idea), { ctx } = makeCanvas(card, 1100, 270);
  animators.push((t) => {
    parchment(ctx, 1100, 270);
    drawFlyer(ctx, ty, 170, 252, { h: (z < 1 ? 48 : 70) + Math.sin(t * 1.3) * 4, scale: (z < 1 ? 2 : 2.5), time: t, air: { w: beat(t * rate), pitch: -0.05 } });
    for (let i = 0; i < 5; i++) drawFlyer(ctx, ty, 420 + i * 148, 235, { h: 46, scale: (z < 1 ? 1.4 : 1.6), time: 1, air: { w: beat((i / 5) * TAU2), pitch: -0.05 } });
  });
}
function pegasusFlight(ctx, t, o) { // t from 0; returns true once he fights on the ground
  if (t < 0 || t > 8.6) return; ctx.save(); ctx.globalAlpha = cl((8.6 - t) / 0.5);
  if (t < 4.2) {
    const u = t / 4.2, e = u < 0.7 ? u * 1.12 : 1 - (1 - u) * (1 - u) * 2.4 / 1 + 0, k = Math.min(1, e), x = lerp(o.x0, o.x1, k), y = lerp(o.y0, o.y1, k), down = sm((t - 2.9) / 1.3), h = lerp(58 + Math.sin(t * 2) * 3, 0, down);
    const gl = sm((t - 1.7) / 0.4) * (1 - sm((t - 3) / 0.3)), fl = sm((t - 3.1) / 0.4); let w = poseMix(beat(t * 7.4), GLIDE, gl); w = poseMix(w, poseMix(beat(t * 11, 0.4), FLARE, 0.75), fl);
    drawFlyer(ctx, 'lily_pegasus', x, y, { h, time: t, air: { w, pitch: lerp(lerp(-0.08, 0.1, gl), -0.3, fl) * (1 - sm((t - 4) / 0.2)), reach: sm((t - 3.3) / 0.6), low: gl * 0.5 } });
  } else { const run = sm((t - 4.2) / 0.5), x = lerp(o.x1, o.x2, run); drawFlyer(ctx, 'lily_pegasus', x, o.y1, t < 4.7 ? { state: 'walk', phase: (t * 1.8) % 1, time: t, wings: poseMix(poseMix(beat(4.2 * 11, 0.4), FLARE, 0.75), FOLDED, run) } : t < 7.6 ? { state: 'attack', phase: ((t - 4.7) / 1.3) % 1, time: t } : { state: 'idle', time: t }); }
  ctx.restore();
}
function griffinLeap(ctx, t) {
  if (t < 0 || t > 8) return; ctx.save(); ctx.globalAlpha = cl((8 - t) / 0.5); const A = [205, 104], B = [404, 174];
  if (t < 2) drawFlyer(ctx, 'lily_griffin', lerp(-40, A[0], t / 2), A[1], { state: 'walk', phase: (t * 1.1) % 1, time: t });
  else if (t < 2.45) { const c = Math.sin(cl((t - 2) / 0.45) * Math.PI * 0.75); drawFlyer(ctx, 'lily_griffin', ...A, { state: 'idle', time: t, crouch: c, wings: poseMix(GLIDE, RAISED, sm((t - 2) / 0.4)) }); }
  else if (t < 4) {
    const u = (t - 2.45) / 1.55, w = poseMix(beat((t - 2.45) * 7.2 + 0.3), FLARE, sm((u - 0.62) / 0.2)), h = Math.sin(Math.PI * Math.pow(u, 0.8)) * 56;
    drawFlyer(ctx, 'lily_griffin', lerp(A[0], B[0], u), lerp(A[1], B[1], sm(u)), { h, time: t, air: { w, pitch: lerp(-0.34, 0.16, sm(u / 0.75)) - 0.34 * sm((u - 0.72) / 0.22), reach: sm((u - 0.6) / 0.25) } });
  } else { const q = t - 4, s = Math.max(0, 1 - q / 0.3); drawFlyer(ctx, 'lily_griffin', ...B, q < 0.36 ? { state: 'idle', time: t, crouch: s, wings: poseMix(FOLDED, FLARE, sm(s)) } : { state: q < 3.4 ? 'attack' : 'idle', phase: ((q - 0.36) / 1.5) % 1, time: t }); }
  ctx.restore();
}
function dust(ctx, x, y, q) { // landing: a ring and a few puffs
  if (q < 0 || q > 0.7) return; const k = 1 - Math.pow(1 - q / 0.7, 3); ctx.save(); ctx.globalAlpha = 1 - q / 0.7; ctx.strokeStyle = '#17110a'; ctx.lineWidth = 2.4 * (1 - k) + 0.6; ctx.beginPath(); ctx.ellipse(x, y, 16 + k * 42, 6 + k * 15, 0, 0, TAU2); ctx.stroke();
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU2; ctx.fillStyle = '#efe6cc'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(x + Math.cos(a) * (18 + k * 34), y + Math.sin(a) * (7 + k * 12) - k * 5, 4.6 * (1 - k * 0.6), 0, TAU2); ctx.fill(); ctx.stroke(); } ctx.restore();
}
{
  const [card] = addCard('fly', 'Pegasus Knight', 'over the wall, into the courtyard', 'Beats his wings to gain speed, glides over the rampart with the lance coming down, then flares his wings and lands at a trot. While he is in the air his shadow shows where he is.'), { ctx } = makeCanvas(card, 550, 320, 2);
  const paint = (T) => {
    terrainCrop(ctx, 'stonekeep', 365, 0, 550, 320); ctx.save(); ctx.translate(0, 20); const t = T % 9.4, D = (x, y, f, ph, dieAt, type = 'defender_longbowman') => { const d = t - dieAt; if (d > 1.6) return; drawAnyUnit(ctx, type, x, y, { state: d > 0 ? 'death' : 'attack', phase: d > 0 ? cl(d / 1.1) : (T / 1.1 + ph) % 1, facing: f, time: T, seed: 2, scale: 1 }); };
    D(150, 168, -1, 0.2, 99); D(205, 172, -1, 0.6, 99, 'defender_crossbowman'); D(420, 168, -1, 0.4, 99); D(379, 262, -1, 0.1, 6.65); D(219, 251, -1, 0.7, 7.15);
    const second = () => pegasusFlight(ctx, t - 0.5, { x0: -90, y0: 112, x1: 156, y1: 250, x2: 180 }), first = () => pegasusFlight(ctx, t, { x0: -50, y0: 74, x1: 312, y1: 261, x2: 340 });
    second(); first(); ctx.restore();
  };
  animators.push(paint);
}
{
  const [card] = addCard('fly', 'Royal Griffin', 'the leap onto the rampart', 'Walks with the army, crouches and raises its wings, then leaps. Two great beats carry it up; it comes down claws first and the landing throws your men aside.'), { ctx } = makeCanvas(card, 550, 260, 2);
  const paint = (T) => {
    terrainCrop(ctx, 'stonekeep', 365, 0, 550, 260); ctx.save(); ctx.translate(0, 20); const t = T % 8.8, q = t - 4, push = q < 0 ? 0 : 1 - Math.pow(1 - cl(q / 0.5), 3), hop = q < 0 ? 0 : Math.sin(cl(q / 0.5) * Math.PI) * 13;
    const D = (type, x, y, f, dx, ph) => drawAnyUnit(ctx, type, x + dx * push, y - hop * Math.sign(Math.abs(dx)), { state: q > 0 && q < 0.8 ? 'idle' : 'attack', phase: (T / 1.2 + ph) % 1, facing: f, time: T, seed: 2, scale: 1 });
    for (let i = 0; i < 5; i++) drawAnyUnit(ctx, i % 2 ? 'lily_knight' : 'lily_footman', 34 + i * 32, 62 + (i % 2) * 7, { state: 'idle', phase: 0, facing: 1, time: T, seed: i, scale: 1 });
    D('defender_longbowman', 176, 172, -1, 0, 0.2); D('defender_crossbowman', 372, 170, -1, -32, 0.5);
    if (t < 4) { D('defender_shieldbearer', 428, 176, -1, 26, 0.1); griffinLeap(ctx, t); } else { dust(ctx, 404, 176, q); griffinLeap(ctx, t); D('defender_shieldbearer', 428, 176, -1, 26, 0.1); }
    ctx.restore();
  };
  animators.push(paint);
}
// --- engines: every facing, rolling in, at the wall, damaged, destroyed
const LILY = { faction: 'lily', seed: 3, crew: 0, size: 1.2 };
for (const [kind, name, idea] of [['tower', 'Pavilion Tower', 'striped cloth, a lily shield on every side, four red spires'], ['ram', 'Unicorn Ram', 'a striped tent on wheels, a gold-horned unicorn'], ['ladder', 'Oak Ladder', 'red and cream wrappings, gold hooks']]) {
  const [card] = addCard('eng', name, idea), h = kind === 'tower' ? 225 : 165, { ctx } = makeCanvas(card, 1100, h * 4), at = kind === 'ram' ? 'attack' : 'docked';
  animators.push((t) => {
    parchment(ctx, 1100, h * 4);
    ['right', 'down', 'left', 'up'].forEach((dir, r) => [['approach', 1], [at, 1], [at, 0.25], ['destroyed', 0]].forEach(([state, hpPct], i) => {
      ctx.save(); ctx.translate(140 + i * 270, r * h + (kind === 'tower' ? 92 : 85)); ctx.scale(1.25, 1.25);
      drawSiegeEngine(ctx, kind, 0, 0, { ...LILY, dir, state, hpPct, phase: kind === 'ram' ? (t / 1.8) % 1 : 1, raise: 1, time: t, reach: kind === 'ram' ? 28 : 14, faceH: 0, wreckT: t % 5 }); ctx.restore();
    }));
  });
}
// --- in battle, twice the game size
{
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, kinds = ['peasant', 'footman', 'knight', 'peasant', 'bowman', 'knight', 'footman', 'peasant', 'knight', 'bowman'], list = [];
  const extra = [['griffin', 372, 152, 1, 0, 1], ['tourney', 352, 92, -1, 1, 3], ['tourney', 432, 84, -1, 1, 4], ['maiden', 218, 62, 1, 0, 1], ['pegasus', 210, 118, 1, 1, 2]].map(([u, x, y, f, walk, i]) => ({ ty: 'lily_' + u, x, y, f, walk, i, p: i / 5 }));
  for (let r = 0; r < 4; r++) for (let i = 0; i < 24; i++) {
    const x = 40 + i * 20.5 + (r % 2) * 10 + rnd() * 5, y = 44 + r * 19 + rnd() * 5;
    if ((Math.abs(x - 135) < 36 && y > 20) || (Math.abs(x - 275) < 26 && y > 58) || extra.some((e) => e.y < 100 && Math.abs(x - e.x) < 24 && Math.abs(y - e.y) < 12)) continue;
    list.push({ ty: 'lily_' + (r === 0 && i % 2 ? 'bowman' : kinds[(i * 7 + r * 3) % 10]), x, y, f: x < 275 ? 1 : -1, p: rnd(), walk: r === 1, i });
  }
  ['longbowman', 'shieldbearer', 'crossbowman', 'commander', 'halberdier', 'longbowman', 'shieldbearer', 'mason', 'crossbowman'].forEach((d, i) => list.push({ ty: 'defender_' + d, x: [60, 172, 214, 262, 306, 346, 388, 452, 492][i], y: [150, 147, 160, 150, 146, 163, 147, 165, 150][i], f: i < 4 ? -1 : 1, p: rnd(), i }));
  list.push(...extra); list.sort((a, b) => a.y - b.y);
  const { ctx } = makeCanvas($('battle'), 550, 200, 2);
  animators.push((t) => {
    terrainCrop(ctx, 'stonekeep', 365, 40, 550, 200); const e = { ...LILY, dir: 'down', hpPct: 1, time: t }; let done = false;
    drawSiegeEngine(ctx, 'tower', 135, 86, { ...e, state: 'docked', phase: 1, reach: 22, faceClip: 8 });
    for (const m of list) {
      if (!done && m.y > 84) { done = true; drawSiegeEngine(ctx, 'ram', 275, 84, { ...e, state: 'attack', phase: (t / 1.8) % 1, reach: 28, faceH: 0 }); }
      if (m.ty.startsWith('lily') && m.ty !== 'lily_maiden' && Math.hypot(m.x - 218, m.y - 62) < 34) drawLilyBlessing(ctx, m.x, m.y, t);
      drawAnyUnit(ctx, m.ty, m.x, m.y, { state: m.walk ? 'walk' : 'attack', phase: (t / 1.2 + m.p) % 1, facing: m.f, time: t, seed: m.i, scale: 1 });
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
