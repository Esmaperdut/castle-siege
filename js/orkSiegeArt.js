// js/orkSiegeArt.js
// The orks' siege engines, three beasts built out of wood: Jaw Tower, Boar-Head Ram, Gobbo Ladder.
// Same options, contact points and states as the human ones (js/siegeTowerArt.js, js/siegeLadderRamArt.js):
//   drawOrkTower(ctx, x, y, opts), drawOrkRam(ctx, x, y, opts), drawOrkLadder(ctx, x, y, opts)

import { WOODCUT_KIT, drawWoodcutUnit } from './woodcutArt.js';
import { drawTowerWreckKit } from './siegeTowerArt.js';
import { ENGINE_KIT } from './siegeLadderRamArt.js';
import './goblinArt.js'; // the crews are the real units
import './orkWarriorArt.js';

const { TAU, A_INK, A_OR, A_GULES, trace, seg, aFill, aHatch, aXHatch, easeInCubic, easeOutCubic, inkCurve } = WOODCUT_KIT;
const { view, boxShadow, strikeGeometry, swing, bounceOf, impactOf, wheelSet, logSlice, flame, smoke, dust, beam, strokeRail, rng } = ENGINE_KIT;

const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const C = {
  wood: '#80582f', woodL: '#a67a48', woodD: '#513720', deck: '#8d653b', dark: '#1d130c', bone: '#efe6c8', boneD: '#cdbf98',
  green: '#5e8038', greenL: '#83a64c', greenD: '#3f5727', iron: '#55585e', ironL: '#8d9196', rope: '#c2a469',
  hide: '#7d5735', hide2: '#93693f', hide3: '#694529', tongue: '#a83a34', tongueL: '#cf5f52',
};
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); };
function disc(ctx, x, y, r, fill, lw = 1) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = fill; ctx.fill();
  if (lw) { ctx.strokeStyle = A_INK; ctx.lineWidth = lw; ctx.stroke(); }
}
/** Curved horn or tusk that tapers to a point: base centre, control point, tip, base width. */
function horn(ctx, x0, y0, cx, cy, x1, y1, w, fill = C.bone, lw = 1.3) {
  const a = Math.atan2(cy - y0, cx - x0), nx = -Math.sin(a) * w * 0.5, ny = Math.cos(a) * w * 0.5;
  const b = Math.atan2(y1 - y0, x1 - x0), mx = -Math.sin(b) * w * 0.34, my = Math.cos(b) * w * 0.34;
  ctx.beginPath(); ctx.moveTo(x0 + nx, y0 + ny);
  ctx.quadraticCurveTo(cx + mx, cy + my, x1, y1);
  ctx.quadraticCurveTo(cx - mx, cy - my, x0 - nx, y0 - ny);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = A_INK; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke();
}
function goblin(ctx, x, y, time, i, facing, state = 'idle', type = 'ork_night_goblin', scale = 0.8) {
  drawWoodcutUnit(ctx, type, x, y, { state, phase: (time * 1.1 + i * 0.37) % 1, time: time + i, facing, scale, seed: i });
}

// =====================================================================================
// 1. JAW TOWER — an ork idol on wheels. The whole body is one painted wooden face; the
//    drawbridge is its maw, toothed all round with a red tongue for a gangway.
// =====================================================================================
const TH = 38; // body height: taller than the Belfry, and it shows
export const ORK_TOWER_H = TH;
/** The drawbridge falls with accelerating speed, slams, bounces twice. */
function bounceDrop(p) {
  if (p <= 0) return 0;
  if (p < 0.45) return easeInCubic(p / 0.45);
  const k = Math.min(1, (p - 0.45) / 0.55);
  return 1 - Math.abs(Math.sin(k * Math.PI * 2.5)) * 0.14 * (1 - k);
}
/** The idol's face, on a panel 40 wide and 38 tall: origin top centre, y down. */
function idolFace(ctx, hpPct, time, slant) {
  const X = (x, y) => [x + slant * (1 - y / TH), y];
  const P = (...a) => { const o = []; for (let i = 0; i < a.length; i += 2) o.push(...X(a[i], a[i + 1])); return o; };
  const panel = P(-21, 0, 21, 0, 19, 31, -19, 31);
  aFill(ctx, panel, C.green, 1.9);
  // the face is planks: a few honest seams, lit on the right
  flat(ctx, P(8, 1, 20, 1, 18, 30, 8, 30), C.greenL);
  for (const x of [-13, -5, 3, 11]) { const [ax, ay] = X(x, 1), [bx, by] = X(x * 0.92, 30); seg(ctx, ax, ay, bx, by, 0.7, 'rgba(23, 17, 10, 0.45)', 'butt'); }
  aHatch(ctx, panel, -8, 1.9, 0.5);
  // war-paint on the cheeks
  for (const s of [-1, 1]) for (const k of [0, 1]) aFill(ctx, P(s * 18.6, 15 + k * 4, s * 12.4, 17 + k * 4, s * 12.6, 18.8 + k * 4, s * 18.4, 17.4 + k * 4), A_GULES, 0.6);
  // burning eyes in deep sockets
  const lit = 0.75 + Math.sin(time * 9) * 0.12 + Math.sin(time * 23) * 0.08;
  for (const s of [-1, 1]) {
    aFill(ctx, P(s * 15.4, 7, s * 3.4, 10.4, s * 4.2, 15, s * 12.8, 14.4), C.dark, 1.2);
    if (s === 1 && hpPct < 0.35) continue;
    ctx.globalAlpha = lit;
    flat(ctx, P(s * 13, 9.4, s * 5, 11.6, s * 5.6, 14, s * 11.8, 13.4), '#ff8a2a');
    flat(ctx, P(s * 10.6, 10.8, s * 6.6, 11.9, s * 7, 13.4, s * 10, 13), '#ffe27a');
    ctx.globalAlpha = 1;
  }
  // one iron brow, one flat snout
  const brow = P(-18.4, 3, -3, 8.4, 0, 7.2, 3, 8.4, 18.4, 3, 18, 7.4, 3.6, 11.8, 0, 10.6, -3.6, 11.8, -18, 7.4);
  aFill(ctx, brow, C.iron, 1.4);
  for (const x of [-14, -8, 8, 14]) { const [rx, ry] = X(x, 11 - Math.abs(x) * 0.42); disc(ctx, rx, ry - 1.2, 0.8, C.ironL, 0); }
  aFill(ctx, P(-3.6, 12.4, 3.6, 12.4, 6, 19, 0, 21, -6, 19), C.green, 1.3);
  for (const s of [-1, 1]) flat(ctx, P(s * 1.2, 16.8, s * 3.8, 16.6, s * 3.2, 18.6, s * 1.4, 18.6), C.dark);
  // mouth and the great plank jaw, wider than the head
  aFill(ctx, P(-17, 21.4, 0, 23, 17, 21.4, 16.4, 28, -16.4, 28), C.dark, 1.2);
  for (const x of [-10.6, -5.4, 0, 5.4, 10.6]) aFill(ctx, P(x - 2, 22.2, x + 2, 22.2, x, 26), C.bone, 0.8);
  const jaw = P(-22.4, 25.4, -12, 27.6, 12, 27.6, 22.4, 25.4, 20.4, 35.4, 11, 38, -11, 38, -20.4, 35.4);
  aFill(ctx, jaw, C.wood, 1.7);
  aHatch(ctx, jaw, -6, 1.8, 0.5);
  { const [ax, ay] = X(-20.6, 32), [bx, by] = X(20.6, 32); seg(ctx, ax, ay, bx, by, 0.8, A_INK, 'butt'); }
  for (const s of [-1, 1]) {
    aFill(ctx, P(s * 10.4, 26.6, s * 14, 26, s * 14, 37.6, s * 10.4, 38), C.iron, 1);
    if (s === 1 && hpPct < 0.35) { const [tx, ty] = X(16.6, 27); aFill(ctx, [tx - 3, ty + 2, tx - 2, ty - 5, tx, ty - 3, tx + 2, ty - 6, tx + 3, ty + 2], C.bone, 1.1); continue; }
    const [ax, ay] = X(s * 16.4, 30), [cx, cy] = X(s * 24.6, 24), [ex, ey] = X(s * 18.6, 8.6);
    horn(ctx, ax, ay, cx, cy, ex, ey, 7.4);
  }
}
function wallLogs(ctx, x0, y0, x1, y1, h, seed, sway) {
  // a palisade of fat sharpened logs along one deck edge
  const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 7.4));
  const R = rng(seed);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, hh = h + (R() - 0.5) * 4, l = sway * 0.12;
    aFill(ctx, [x - 3.1, y + 1.5, x - 3.1 + l, y - hh + 3.4, x + l, y - hh - 1.4, x + 3.1 + l, y - hh + 3.4, x + 3.1, y + 1.5], i % 3 === 1 ? C.woodL : C.wood, 1.2);
    flat(ctx, [x - 1.8 + l, y - hh + 3, x + l, y - hh + 0.4, x + 1.8 + l, y - hh + 3], '#d9b47c');
  }
}
export function drawOrkTower(ctx, x, y, opts = {}) {
  const { dir = 'up', state = 'approach', phase = 0, hpPct = 1, time = 0, reach = 30, faceClip = Infinity, crew = 4, seed = 1, wreckT = Infinity } = opts;
  ctx.save(); ctx.translate(x, y);
  if (state === 'destroyed' || hpPct <= 0) { drawTowerWreckKit(ctx, dir, time, seed, IDOL_SKIN, wreckT); ctx.restore(); return; }
  const vertical = dir === 'up' || dir === 'down';
  const fw = vertical ? 40 : 44, fh = vertical ? 44 : 40;
  const x0 = -fw / 2, x1 = fw / 2, y0 = -fh / 2, y1 = fh / 2, groundY = y1 + TH;
  const rolling = state === 'approach', p = clamp01(phase);
  const open = state === 'docked' ? bounceDrop(p) : 0;
  const slam = state === 'docked' && p > 0.45 ? Math.sin((p - 0.45) * 34) * Math.exp(-(p - 0.45) * 7) * 3 : 0;
  const sway = (rolling ? Math.sin(time * 2.3 + seed) * 2 : Math.sin(time * 1.5 + seed) * 0.5) + slam + (hpPct < 0.35 ? 3 : 0);
  const hidden = faceClip < TH;

  ctx.save();
  if (faceClip < Infinity) { ctx.beginPath(); ctx.rect(-400, -400, 800, 400 + y1 + Math.min(TH, faceClip)); ctx.clip(); }
  if (!hidden) {
    const sh = [x0, groundY + 1, x1 + 4, groundY + 2, x1 + 40, groundY - 8, x1 + 42, y0 + TH - 8, x1 + 14, y0 + TH, x1, y0 + TH + 4];
    trace(ctx, sh); ctx.fillStyle = 'rgba(23, 17, 10, 0.2)'; ctx.fill(); aXHatch(ctx, sh, 9999, 2.4, 0.28);
  }
  const bob = rolling ? Math.abs(Math.sin(time * 6 + seed)) * 0.8 : 0;
  // three fat log wheels, half under the jaw
  if (!hidden) {
    const rot = rolling ? time * 2 * (dir === 'left' ? -1 : 1) : 0.4;
    if (vertical) for (const s of [-1, 1]) logSlice(ctx, s * 16, groundY - 5.6, 8, rot, 0.5);
    else for (const wx of [-15, 0, 15]) logSlice(ctx, wx, groundY - 5.8, 7.8, rot, 1);
  }
  ctx.save();
  ctx.translate(0, y1 - bob - 1.4); ctx.scale(fw / 40, 0.88);
  idolFace(ctx, hpPct, time, sway);
  ctx.restore();
  if (hpPct < 0.65) flame(ctx, -13 + sway, y1 + 6, 1.1, time, 1);
  if (hpPct < 0.35) { flame(ctx, 9 + sway, y1 + 16, 1.4, time, 2); flame(ctx, -4, y1 + 26, 0.9, time, 3); }
  ctx.restore();

  // ---- deck
  ctx.save(); ctx.translate(sway, -bob);
  const D = [x0 - 3, y0 - 2, x1 + 3, y0 - 2, x1 + 4, y1 + 1, x0 - 4, y1 + 1];
  aFill(ctx, D, C.deck, 2);
  for (let i = 1; i < 6; i++) { const py = y0 + (fh / 6) * i; seg(ctx, x0 - 2, py, x1 + 2, py + (i % 2 ? 0.8 : -0.8), 0.8, 'rgba(23, 17, 10, 0.4)', 'butt'); }
  const back = { up: [0, 1], down: [0, -1], left: [1, 0], right: [-1, 0] }[dir];
  aFill(ctx, [back[0] * 9 - 5, back[1] * 9 - 5, back[0] * 9 + 5, back[1] * 9 - 4.4, back[0] * 9 + 4.6, back[1] * 9 + 4.6, back[0] * 9 - 5, back[1] * 9 + 4.4], C.dark, 1.2); // the hole the stair comes up through
  // the banner: one red fang-toothed sheet on the back corner
  const bx = back[0] ? back[0] * (fw / 2 - 3) : x0 + 3, by = back[1] === 1 ? y1 - 6 : y0 + 5;
  const banner = () => {
    ctx.save(); if (back[0] <= 0) { ctx.translate(2 * bx, 0); ctx.scale(-1, 1); }
    const w = Math.sin(time * 4 + seed) * 1.4, tx = bx + sway * 0.8, ty = by - 40;
    beam(ctx, bx, by, tx, ty, 1.8, C.woodD);
    aFill(ctx, [tx + 1, ty + 2, tx + 15 + w, ty + 3.4, tx + 14 + w, ty + 16, tx + 10.6 + w, ty + 13, tx + 7.6 + w * 0.6, ty + 18, tx + 4.4, ty + 14, tx + 1, ty + 17.4], A_GULES, 1.2);
    aFill(ctx, [tx + 3.6, ty + 6, tx + 6.6, ty + 7.8, tx + 4, ty + 9], C.bone, 0); aFill(ctx, [tx + 12, ty + 6.4, tx + 9, ty + 7.8, tx + 11.6, ty + 9.2], C.bone, 0);
    disc(ctx, tx, ty - 1, 3, C.bone, 1); ctx.fillStyle = A_INK; ctx.fillRect(tx - 1.8, ty - 1.6, 1.3, 1.3); ctx.fillRect(tx + 0.5, ty - 1.6, 1.3, 1.3);
    ctx.restore();
  };
  if (dir !== 'up') wallLogs(ctx, x0 - 2, y0, x1 + 2, y0, 9, seed, sway);
  if (dir === 'up') maw(ctx, dir, x0, y0, x1, y1, open, reach, sway, time);
  if (by < 0) banner();
  if (dir !== 'left') wallLogs(ctx, x0 - 1.5, y0 + 5, x0 - 1.5, y1 - 2, 8, seed + 1, sway);
  if (dir !== 'right') wallLogs(ctx, x1 + 1.5, y0 + 5, x1 + 1.5, y1 - 2, 8, seed + 2, sway);
  if (dir === 'left' || dir === 'right') maw(ctx, dir, x0, y0, x1, y1, open, reach, sway, time);
  // the crew, in the flesh
  const face = dir === 'left' ? -1 : 1;
  const spots = [[-11, -4], [9, -1], [-3, 9], [12, 14]];
  const kinds = ['ork_night_goblin', 'ork_boyz', 'ork_night_goblin', 'ork_forest_goblin'];
  spots.slice(0, Math.min(4, Math.max(0, crew))).forEach(([sx, sy], i) => goblin(ctx, sx, sy + Math.sin(time * 6 + i * 2) * 0.8, time, i, i === 3 ? -face : face, 'idle', kinds[i], 0.62));
  if (by >= 0) banner();
  if (dir !== 'down') wallLogs(ctx, x0 - 2, y1 + 1, x1 + 2, y1 + 1, 9, seed + 3, sway);
  // two great horns off the front corners finish the idol's head
  for (const s of [-1, 1]) horn(ctx, s * (fw / 2 - 1), y1 + 2, s * (fw / 2 + 15), y1 + 2, s * (fw / 2 + 11), y1 - 19, 8.4, C.bone, 1.5);
  for (const s of [-1, 1]) aFill(ctx, [s * (fw / 2 - 3), y1 - 3, s * (fw / 2 + 3), y1 - 3, s * (fw / 2 + 3.4), y1 + 7, s * (fw / 2 - 3), y1 + 7], C.iron, 1.2);
  if (dir === 'down') maw(ctx, dir, x0, y0, x1, y1, open, reach, sway, time);
  ctx.restore();
  if (state === 'docked' && p > 0.45 && p < 0.95) { const [dx, dy] = DIRV[dir], L = 22 + reach; dust(ctx, dx * L, dy * L, (p - 0.45) / 0.5, 12); }
  if (hpPct < 0.35) smoke(ctx, 4, y0, time, 4, 34, 0.5);
  ctx.restore();
}
/** The drawbridge: a toothed maw with a tongue down the middle. */
function maw(ctx, dir, x0, y0, x1, y1, open, reach, sway, time) {
  const [dx, dy] = DIRV[dir], ax = -dy, ay = dx;
  const hx = dir === 'left' ? x0 : dir === 'right' ? x1 : 0, hy = dir === 'up' ? y0 : dir === 'down' ? y1 : 0;
  const L = Math.max(18, reach + 6), len = 20 + (L - 20) * open, W = 12.5;
  const ang = 0.4 + (Math.PI / 2 - 0.4) * open, al = Math.sin(ang) * len, up = Math.cos(ang) * len;
  const gape = open < 0.02 ? Math.sin(time * 3) * 0.5 : 0;
  // the far end rests on the rampart: it does not sway with the deck
  const P = (w, s) => [hx + ax * w * (1 + s * 0.06) + dx * al * s - sway * open * s, hy + ay * w * (1 + s * 0.06) + dy * al * s - (up + gape) * s];
  const quad = (w0, w1, s0, s1) => [...P(w0, s0), ...P(w1, s0), ...P(w1, s1), ...P(w0, s1)];
  for (const w of [-W, W]) for (const s of [0.2, 0.42, 0.64, 0.86]) { // side teeth stand up along both lips
    const [bx, by] = P(w, s), o = Math.sign(w);
    aFill(ctx, [...P(w, s - 0.09), bx + ax * o * 5 - 0, by + ay * o * 5 - 3 * open, ...P(w, s + 0.09)], C.bone, 1);
  }
  aFill(ctx, quad(-W, W, 0, 1), C.wood, 1.7);
  for (const w of [-7.6, 7.6]) seg(ctx, ...P(w, 0.02), ...P(w, 0.98), 0.8, 'rgba(23, 17, 10, 0.5)', 'butt');
  const t = [...P(-5.4, 0), ...P(5.4, 0), ...P(5.8, 0.7), ...P(3.4, 0.9), ...P(0, 0.95), ...P(-3.4, 0.9), ...P(-5.8, 0.7)];
  aFill(ctx, t, C.tongue, 1.1);
  flat(ctx, [...P(0.8, 0.05), ...P(4.2, 0.05), ...P(4.4, 0.66), ...P(1, 0.84)], C.tongueL);
  seg(ctx, ...P(0, 0.04), ...P(0, 0.8), 0.9, A_INK);
  aFill(ctx, quad(-W - 0.6, W + 0.6, 0.9, 1.02), C.iron, 1.1);
  for (const w of [-9.4, -3.2, 3.2, 9.4]) { // front fangs
    const [bx, by] = P(w, 1.02);
    aFill(ctx, [bx - ax * 2.4, by - ay * 2.4, bx + dx * 6.4 * Math.sin(ang), by + dy * 6.4 * Math.sin(ang) - 6.4 * Math.cos(ang), bx + ax * 2.4, by + ay * 2.4], C.bone, 1);
  }
}
const IDOL_SKIN = {
  height: TH, wood: C.wood, woodL: C.woodL, woodD: C.woodD, deck: C.deck, interior: C.dark, dust: '160, 138, 100',
  clad(ctx, Q, s, R, time, torn) {
    aFill(ctx, [...Q(0, 0), ...Q(1, 0), ...Q(1, 1), ...Q(0, 1)], C.green, 1.2);
    for (const u of [0.2, 0.4, 0.6, 0.8]) seg(ctx, ...Q(u, 0), ...Q(u, 1), 0.8, 'rgba(23, 17, 10, 0.5)', 'butt');
    aHatch(ctx, [...Q(0, 0), ...Q(1, 0), ...Q(1, 1), ...Q(0, 1)], Q(0.35, 0)[0], 1.9, 0.45);
    if (torn) aFill(ctx, [...Q(0.55, 0.2), ...Q(0.75, 0.3), ...Q(0.7, 0.8), ...Q(0.58, 0.7)], C.dark, 0.9);
    // the broken face still scowls from the wreck
    for (const [a, b] of [[0.12, 0.42], [0.88, 0.58]]) aFill(ctx, [...Q(a, 0.24), ...Q(b, 0.42), ...Q(b, 0.62), ...Q(a, 0.54)], C.dark, 1);
    if (s === 1) for (const u of [0.24, 0.5, 0.76]) aFill(ctx, [...Q(u - 0.07, 0.72), ...Q(u + 0.07, 0.72), ...Q(u, 0.98)], C.bone, 0.8);
    void R; void time;
  },
  deckTop(ctx, Q) { for (const v of [0.2, 0.4, 0.6, 0.8]) seg(ctx, ...Q(0, v), ...Q(1, v), 0.8, 'rgba(23, 17, 10, 0.4)', 'butt'); },
  deckEnd(ctx, Q) {
    aFill(ctx, [...Q(0, 0), ...Q(1, 0), ...Q(1, 0.18), ...Q(0, 0.18)], C.deck, 0.9);
    for (let u = 0.08; u < 0.96; u += 0.17) aFill(ctx, [...Q(u - 0.06, 0.04), ...Q(u, -0.3), ...Q(u + 0.06, 0.04)], C.woodL, 1);
  },
  post(ctx, x0, y0, x1, y1) { beam(ctx, x0, y0, x1, y1, 3, C.woodD); aFill(ctx, [x1 - 2, y1 + 0.5, x1, y1 - 4, x1 + 2, y1 + 0.5], C.woodL, 0.8); },
  wheel(ctx, x, y, r, squash) { logSlice(ctx, x, y, r + 1.4, 0.4, squash); },
  wheelFlat(ctx, x, y) { logSlice(ctx, x, y, 6.4, 1.2, 1); },
  debris(ctx, x, y, ang, i) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    if (i % 3 === 0) horn(ctx, -7, 0, 0, -6, 8, 0, 5); else aFill(ctx, [-6.4, -1.8, 6, -1.6, 7.4, 0, 6, 1.8, -6.4, 1.6], i % 3 === 1 ? C.woodL : C.green, 1);
    ctx.restore();
  },
  bridge(ctx, x, y, ang) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    aFill(ctx, [-9, -11, 9, -12, 9, 12, -9, 11], C.wood, 1.4); aFill(ctx, [-9, -5, 6, -5, 8, 0, 6, 5, -9, 5], C.tongue, 1);
    for (const w of [-9, -3, 3, 9]) aFill(ctx, [9, w - 2.2, 15, w, 9, w + 2.2], C.bone, 0.9);
    ctx.restore();
  },
  flag(ctx, x, y, ang) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); beam(ctx, -14, 0, 6, 0, 1.8, C.woodD);
    aFill(ctx, [-12, 1, 1, 1, 0, 12, -4, 9, -7, 13, -12, 10], A_GULES, 1.1); ctx.restore();
  },
  pole(ctx, x0, y0, x1, y1) { beam(ctx, x0, y0, x1, y1, 1.8, C.woodD); disc(ctx, x1, y1, 3, C.bone, 1); },
  fire: flame,
  smoke(ctx, x, y, time, off) { smoke(ctx, x, y, time, 4, 28, off * 0.1); },
};

// =====================================================================================
// 2. BOAR-HEAD RAM — a whole wild boar, forty feet of it: stitched-hide back, a mane of
//    stakes, log wheels for trotters, and an iron head that butts the wall.
// =====================================================================================
const RH = { a0: -25, a1: 9, b: 13.5, z0: 5, zh: 16 };
const ramPose = (p) => { const s = swing(p, true), b = bounceOf('attack', p); return { s, z: 13 + Math.abs(s) * 0.2, lift: b * b * 3.2, rec: -b * 2.4, lean: 0 }; };
export function drawOrkRam(ctx, x, y, o = {}) {
  const { dir = 'up', state = 'approach', phase = 0, hpPct = 1, time = 0, reach = 20, seed = 1 } = o;
  ctx.save(); ctx.translate(x, y);
  if (state === 'destroyed' || hpPct <= 0) { ramWreck(ctx, dir, time, seed); ctx.restore(); return; }
  const p = clamp01(phase), rolling = state === 'approach', attacking = state === 'attack';
  const faceH = o.faceH ?? (dir === 'up' ? 16 : 0);
  const imp = impactOf(state, p), bnc = bounceOf(state, p);
  const s = attacking ? swing(p, true) : Math.sin(time * 2.6 + seed) * 1.2;
  const zT = 13 + Math.abs(s) * 0.2, FRONT = 1.5;
  const st = strikeGeometry('boar', dir, reach, faceH, FRONT, ramPose, 25, 37);
  const lift = (rolling ? Math.abs(Math.sin(time * 9 + seed)) * 0.8 : 0) + bnc * bnc * 3.2;
  const v = view(dir, 0, lift, st.shift - bnc * 2.4);
  const [dx, dy] = DIRV[dir], tip = st.tip0 + s, horiz = dy === 0;
  if (o.probe) { const f = v.p(tip + FRONT, 0, zT); o.probe.front = [f[0] + x, f[1] + y]; o.probe.z = zT; }
  boxShadow(ctx, v, RH.a0, Math.max(RH.a1, tip), -15, 15, 20, 0.2);

  const wheels = wheelSet(v, [{ a: -17, b: -14.5 }, { a: 3, b: -14.5 }, { a: -17, b: 14.5 }, { a: 3, b: 14.5 }]);
  const drawWheels = (list) => list.forEach((w) => { const [cx, cy] = v.p(w.a, w.b, 6.6); logSlice(ctx, cx, cy, 7, rolling ? time * 2.2 * (dx || 1) : 0.4, horiz ? 1 : 0.42); });
  drawWheels(wheels.back);

  const { a0, a1, b: B, z0, zh } = RH;
  const visible = horiz ? Math.atan2(zh, -B) : Math.PI; // past the crest a side-on hull hides its far flank
  const arch = (a, k = 1) => { const out = []; for (let i = 0; i <= 8; i++) { const th = (visible * i) / 8; out.push(v.p(a, (horiz ? dx : 1) * B * Math.cos(th) * k, z0 + zh * Math.sin(th) * k)); } return out; };
  const N = 5, st2 = Array.from({ length: N + 1 }, (_, i) => a0 + ((a1 - a0) * i) / N);
  const head = () => {
    const q0 = v.p(a1 - 4, 0, zT), q1 = v.p(tip - 12, 0, zT);
    beam(ctx, q0[0], q0[1], q1[0], q1[1], 8, C.woodD);
    if (horiz) seg(ctx, q0[0], q0[1] - 2, q1[0], q1[1] - 2, 1.6, C.wood, 'butt');
    for (const t of [0.35, 0.6]) { const mx = q0[0] + (q1[0] - q0[0]) * t, my = q0[1] + (q1[1] - q0[1]) * t; seg(ctx, mx - dy * 4.6, my + dx * 4.6, mx + dy * 4.6, my - dx * 4.6, 1.8, C.rope, 'butt'); }
    const [hx, hy] = v.p(tip, 0, zT);
    ctx.save(); ctx.translate(hx, hy);
    if (horiz) { ctx.scale(dx, 1); boarProfile(ctx, imp, time); } else if (dir === 'down') boarFront(ctx, imp); else boarTop(ctx);
    ctx.restore();
  };
  const bristle = (a) => {
    const [x0, y0] = v.p(a - 3, 0, z0 + zh - 1), [x1, y1] = v.p(a + 3, 0, z0 + zh - 1), [tx, ty] = v.p(a - 4, 0, z0 + zh + 11);
    if (horiz) aFill(ctx, [x0, y0, tx, ty, x1, y1], '#2b2622', 1.2);
    else for (const w of [-4, 0, 4]) aFill(ctx, [x0 + w - 2, y0 + 1, tx + w * 1.7, ty + Math.abs(w) * 0.6, x0 + w + 2, y0 + 1], '#2b2622', 1.1);
  };
  if (dir === 'up') head();
  // hull, painted from the far end to the near one
  const order = [...Array(N).keys()]; if (dir === 'down') { /* a grows toward the viewer */ } else if (dir === 'up') order.reverse();
  for (const i of order) {
    const A = arch(st2[i]), Z = arch(st2[i + 1]);
    const band = [...A.flat(), ...Z.reverse().flat()];
    aFill(ctx, band, [C.hide, C.hide2, C.hide3, C.hide2, C.hide][i], 1.5);
    const xs = band.filter((_, j) => j % 2 === 0), mn = Math.min(...xs), mx = Math.max(...xs);
    aHatch(ctx, band, horiz ? mn + (mx - mn) * 0.55 : mn + (mx - mn) * 0.34, 1.9, 0.45);
    // stitches across the seam
    if (i > 0) for (const j of horiz ? [1, 3, 5] : [1, 3, 5, 7]) { const [sx, sy] = A[j]; const g = horiz ? [2.2, 0] : [0, 2.2]; seg(ctx, sx - g[0], sy - g[1], sx + g[0], sy + g[1], 1, C.rope); }
    if (hpPct < 0.6 && i === 2) { const [cx, cy] = A[horiz ? 4 : 2]; aFill(ctx, [cx - 3, cy - 4, cx + 5, cy - 3, cx + 4, cy + 5, cx - 4, cy + 3], C.dark, 1); }
    bristle((st2[i] + st2[i + 1]) / 2);
  }
  // the near end of the barrel: a rump with a tail going north, a dark throat going south
  if (!horiz) {
    const end = arch(dir === 'up' ? a0 : a1).flat();
    aFill(ctx, end, dir === 'up' ? C.hide2 : C.dark, 1.7);
    if (dir === 'up') {
      aHatch(ctx, end, -3, 1.8, 0.5);
      const [cx, cy] = v.p(a0, 0, 13);
      seg(ctx, cx, cy - 6, cx, cy + 7, 1, A_INK);
      inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(cx, cy - 4); ctx.quadraticCurveTo(cx + 9, cy - 9 + Math.sin(time * 5) * 1.5, cx + 7, cy - 2); ctx.quadraticCurveTo(cx + 3, cy + 2, cx + 9, cy + 4); }, 1.6, '#d09a7a');
    }
    const [q0x, q0y] = v.p(dir === 'up' ? a0 : a1, -B - 1, 5), [q1x, q1y] = v.p(dir === 'up' ? a0 : a1, B + 1, 5);
    beam(ctx, q0x, q0y, q1x, q1y, 3.4, C.wood);
  } else {
    const [q0x, q0y] = v.p(a0 - 2, dx * B, 5), [q1x, q1y] = v.p(a1 + 2, dx * B, 5);
    beam(ctx, q0x, q0y, q1x, q1y, 3.6, C.wood);
    // war-paint swipe on the flank
    for (const k of [0, 1, 2]) { const [ax, ay] = v.p(-12 + k * 5, dx * B, 9), [bx, by] = v.p(-9 + k * 5, dx * B * 0.7, 17); seg(ctx, ax, ay, bx, by, 2.2, A_GULES); }
    const [cx, cy] = v.p(a0, 0, 15);
    inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(cx, cy); ctx.quadraticCurveTo(cx - dx * 9, cy - 5 + Math.sin(time * 5) * 1.5, cx - dx * 6, cy + 2); ctx.quadraticCurveTo(cx - dx * 4, cy + 6, cx - dx * 10, cy + 6); }, 1.6, '#d09a7a');
  }
  drawWheels(wheels.front);
  if (dir !== 'up') head();
  // the rider, whooping
  const [rx, ry] = v.p(dir === 'up' ? -19 : -10, 0, z0 + zh - 1 + imp * 5);
  goblin(ctx, rx, ry, time, 2, dx || 1, 'attack', 'ork_night_goblin', 0.76);

  if (imp > 0) { const [hx, hy] = v.p(tip + 3, 0, zT); dust(ctx, hx, hy, 1 - imp, 17, '200, 186, 150'); }
  if (hpPct < 0.6) { const [fx, fy] = v.p(-14, 5, 17); flame(ctx, fx, fy, 1, time, 1); }
  if (hpPct < 0.35) { const [fx, fy] = v.p(-1, -5, 17); flame(ctx, fx, fy, 1.2, time, 2); smoke(ctx, fx, fy - 8, time, 4, 30); }
  ctx.restore();
}
// Boar heads: origin at the snout's striking point.
function boarProfile(ctx, imp, time) {
  aFill(ctx, [-17, -8, -21, -17, -13, -12], C.iron, 1.3);
  const h = [-19, -9, -11, -12, -6, -7.4, 0, -5, 1.5, -1, 1, 4.4, -5, 6.4, -9, 10.4, -18, 9, -21, 0];
  aFill(ctx, h, C.iron, 1.8);
  flat(ctx, [-16, -8.4, -11, -10.4, -6, -6, -0.6, -3.8, -1.6, -1.6, -9, -4], C.ironL);
  aHatch(ctx, h, -12, 1.6, 0.5);
  aFill(ctx, [-3, -5.8, 1.6, -5, 2.4, -1, 1.6, 4.6, -2.4, 5], C.ironL, 1.3); // snout plate
  disc(ctx, 0.4, -1.4, 1, A_INK, 0); disc(ctx, 0.2, 2, 1, A_INK, 0);
  seg(ctx, -11, 5.6, -3, 4, 1.4, A_INK);
  aFill(ctx, [-13.4, -5.6, -7.4, -4.4, -8.4, -1.8, -12.4, -2.4], A_INK, 1); flat(ctx, [-12, -4.6, -8.6, -3.8, -9.4, -2.6, -11.6, -3], '#ff5a26');
  horn(ctx, -6, 5, 4, 7, 3.4, -9, 5.4); horn(ctx, -10.4, 6, -5, 9, -4.6, 0, 3.6);
  for (const [x, y] of [[-17, 4], [-15.6, 7.2], [-18, 0.6]]) disc(ctx, x, y, 0.8, C.bone, 0);
  aFill(ctx, [-21, -9, -18.4, -9.4, -17.8, 9.4, -20.6, 9], C.woodD, 1.1);
  void imp; void time;
}
function boarFront(ctx, imp) {
  for (const s of [-1, 1]) aFill(ctx, [s * 6, -15, s * 14, -21, s * 11.4, -11], C.iron, 1.4);
  const h = [-10.4, -13, -6, -17, 6, -17, 10.4, -13, 11, -5, 7, 2, -7, 2, -11, -5];
  aFill(ctx, h, C.iron, 1.8);
  flat(ctx, [0, -16, 5.4, -16, 9, -12.4, 5, -9, 0, -9], C.ironL); aHatch(ctx, h, -3, 1.6, 0.5);
  for (const s of [-1, 1]) { aFill(ctx, [s * 9, -11.4, s * 3, -9.4, s * 3.6, -7, s * 8.4, -7.8], A_INK, 1); flat(ctx, [s * 7.8, -10.2, s * 4.2, -8.9, s * 4.8, -7.8, s * 7.4, -8.4], '#ff5a26'); }
  for (const s of [-1, 1]) horn(ctx, s * 6.4, 1, s * 16, 3, s * 13, -12, 5.6);
  aFill(ctx, [-5.6, -6.4, 5.6, -6.4, 6.8, -1, 5, 3.6, -5, 3.6, -6.8, -1], C.ironL, 1.5);
  for (const s of [-1, 1]) aFill(ctx, [s * 1.2, -3.4, s * 4, -3.6, s * 3.6, 0.4, s * 1.4, 0.4], A_INK, 0);
  void imp;
}
function boarTop(ctx) {
  for (const s of [-1, 1]) { horn(ctx, s * 5, 6, s * 14, 3, s * 10, -7, 5); aFill(ctx, [s * 7, 14, s * 15, 18, s * 8.6, 20], C.iron, 1.3); }
  const h = [-5, 0, 5, 0, 6.4, 7, 9.6, 13, 8, 21, -8, 21, -9.6, 13, -6.4, 7];
  aFill(ctx, h, C.iron, 1.8);
  flat(ctx, [0.4, 1, 4.2, 1, 5.4, 7.4, 8, 13, 6.8, 20, 0.4, 20], C.ironL); aHatch(ctx, h, -2, 1.6, 0.5);
  aFill(ctx, [-5.6, -1, 5.6, -1, 5.6, 3.6, -5.6, 3.6], C.ironL, 1.3);
  for (const s of [-1, 1]) aFill(ctx, [s * 7, 10, s * 3.4, 12.6, s * 4.4, 15, s * 8, 13], '#ff5a26', 1.2);
  seg(ctx, 0, 5, 0, 20, 1.1, A_INK);
}
function ramWreck(ctx, dir, time, seed) {
  const [dx, dy] = DIRV[dir] || DIRV.up, R = rng(seed * 41 + 7);
  ctx.beginPath(); ctx.ellipse(-dx * 6, -dy * 6 + 3, 40, 22, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.24)'; ctx.fill();
  for (let i = 0; i < 6; i++) {
    const cx = -dx * 8 + (R() - 0.5) * 54, cy = -dy * 8 + (R() - 0.5) * 30, a = R() * Math.PI, l = 9 + R() * 8;
    beam(ctx, cx - Math.cos(a) * l, cy - Math.sin(a) * l, cx + Math.cos(a) * l, cy + Math.sin(a) * l, 2.6, i % 2 ? C.wood : C.woodD);
  }
  const bx = -dx * 12, by = -dy * 12;
  const hide = [bx - 22, by + 8, bx - 19, by - 5, bx - 8, by - 11, bx + 5, by - 8, bx + 17, by - 10, bx + 23, by + 1, bx + 15, by + 10, bx - 6, by + 12];
  aFill(ctx, hide, C.hide, 1.7); aFill(ctx, [bx - 6, by - 10.4, bx + 5, by - 8, bx + 8, by + 10, bx - 5, by + 11.6], C.hide2, 1.1); aHatch(ctx, hide, bx, 1.8, 0.5);
  for (const k of [-14, -5, 4, 13]) aFill(ctx, [bx + k - 3, by - 7, bx + k - 6, by - 17, bx + k + 3, by - 8], '#2b2622', 1.1);
  const tx = dx * 20 + dy * 4, ty = dy * 18 + 6;
  beam(ctx, bx, by + 4, tx, ty, 7, C.woodD);
  ctx.save(); ctx.translate(tx + (dx || 1) * 14, ty + 2); ctx.scale(dx || 1, 1); ctx.rotate(0.3); boarProfile(ctx, 0, time); ctx.restore();
  logSlice(ctx, -28, 14, 7, 1, 1); logSlice(ctx, 27, -12, 7, 0.3, 0.6);
  flame(ctx, bx - 6, by - 2, 1.3, time, 5); flame(ctx, bx + 9, by, 0.9, time, 6);
  smoke(ctx, bx, by - 10, time, 4, 30, seed * 0.1);
}

// =====================================================================================
// 3. GOBBO LADDER — bone and branch with a bite. Two tusks clamp over the parapet, big
//    knuckle-ended bones for rungs, and a leering goblin mask nailed under the hooks.
// =====================================================================================
export function drawOrkLadder(ctx, x, y, opts = {}) {
  const { dir = 'up', state = 'docked', raise = 1, hpPct = 1, time = 0, seed = 1 } = opts;
  ctx.save(); ctx.translate(x, y);
  if (state === 'destroyed' || hpPct <= 0) { ladderWreck(ctx, dir, time, seed); ctx.restore(); return; }
  const v = view(dir), [dx, dy] = DIRV[dir], px = -dy, py = dx;
  const L = 27, hw = 9.5, N = 12, carried = state === 'approach';
  const k = carried ? 0 : easeOutCubic(clamp01(raise));
  const R = rng(seed * 17 + 3), kink = [0, 0, 1].map(() => (R() - 0.5) * 2.4);
  const step = carried ? Math.abs(Math.sin(time * 5 + seed)) * 1.4 : 0;
  const sag = 2.2 + (carried ? Math.sin(time * 9 + seed) * 1 : 0);
  const hold = (u) => (8 + step - sag * Math.sin(Math.PI * u)) * (1 - k);
  const bow = (u, b) => Math.sin(u * Math.PI * 2 + (b < 0 ? 0 : 1.6)) * (0.9 + Math.abs(kink[0]) * 0.4);
  const pt = (u, b) => { const w = b * (1.14 - u * 0.2) + bow(u, b), [sx, sy] = v.p(-L + 2 * L * u, w, 0); return [sx, sy - hold(u)]; };
  // shadow drifts away as the ladder climbs
  ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(23, 17, 10, 0.32)'; ctx.lineWidth = 3.2;
  for (const b of [-hw, hw]) {
    ctx.beginPath();
    for (let i = 0; i <= N; i++) { const u = i / N, z = hold(u) + 16 * u * k, [sx, sy] = v.p(-L + 2 * L * u, b, 0); ctx[i ? 'lineTo' : 'moveTo'](sx + z * 0.62, sy + z * 0.3); }
    ctx.stroke();
  }
  ctx.restore();
  if (!carried && raise < 1 && raise > 0.7) { const [tx, ty] = pt(1, 0); dust(ctx, tx, ty, (raise - 0.7) / 0.3, 9); }

  const rail = (b, u0 = 0, u1 = 1) => Array.from({ length: N + 1 }, (_, i) => pt(u0 + (u1 - u0) * (i / N), b));
  strokeRail(ctx, rail(-hw), 3.6, C.woodD); strokeRail(ctx, rail(hw), 3.6, C.woodD);
  for (const b of [-hw, hw]) { // sunlit edge
    ctx.beginPath(); rail(b, 0.02, 0.98).forEach(([a, c], i) => ctx[i ? 'lineTo' : 'moveTo'](a + 0.6, c - 0.6)); ctx.strokeStyle = C.woodL; ctx.lineWidth = 1.3; ctx.stroke();
  }
  const us = [0.07, 0.19, 0.31, 0.43, 0.55, 0.67, 0.79, 0.91];
  us.forEach((u, i) => {
    if ((hpPct < 0.6 && i === 3) || (hpPct < 0.3 && i === 5)) return;
    const t = ((i * 7) % 5 - 2) * 0.008;
    const [ax, ay] = pt(u - t, -hw - 1.8), [bx, by] = pt(u + t, hw + 1.8);
    if (i % 2) {
      beam(ctx, ax, ay, bx, by, 2.2, C.bone);
      for (const [qx, qy] of [[ax, ay], [bx, by]]) for (const o of [-1.3, 1.3]) disc(ctx, qx + dx * o, qy + dy * o, 1.5, C.bone, 0.9);
      seg(ctx, ax, ay, bx, by, 1.8, C.bone);
    } else {
      beam(ctx, ax, ay, bx, by, 2.8, i % 4 ? C.wood : C.woodL);
      for (const b of [-hw, hw]) { const [qx, qy] = pt(u, b); seg(ctx, qx - 1.8, qy - 1.6, qx + 1.8, qy + 1.6, 1.2, C.rope); }
    }
  });
  // the bite: two tusks over the parapet
  const [cx, cy] = pt(1, 0), [c2x, c2y] = pt(0.9, 0), l = Math.hypot(cx - c2x, cy - c2y) || 1, fx = (cx - c2x) / l, fy = (cy - c2y) / l;
  for (const b of [-hw, hw]) {
    const [qx, qy] = pt(0.95, b), o = Math.sign(b);
    horn(ctx, qx, qy, qx + fx * 10 + px * o * 6, qy + fy * 10 + py * o * 6, qx + fx * 14 - px * o * 3, qy + fy * 14 - py * o * 3 + 1.5, 6, C.bone, 1.3);
    seg(ctx, qx - px * 3 + fx, qy - py * 3 + fy, qx + px * 3 + fx, qy + py * 3 + fy, 2.4, A_INK); seg(ctx, qx - px * 3 + fx, qy - py * 3 + fy, qx + px * 3 + fx, qy + py * 3 + fy, 1.3, A_GULES);
  }
  const [mx, my] = pt(0.84, 0); gobMask(ctx, mx, my + 1, 1);
  const w = Math.sin(time * 6 + seed) * 1.6, [rx, ry] = pt(0.97, hw + 2);
  aFill(ctx, [rx, ry, rx + 8, ry + 1 + w, rx + 5.6, ry + 3.4, rx + 9, ry + 6 + w, rx, ry + 4.4], A_GULES, 0.9);
  if (hpPct < 0.35) { const [qx, qy] = pt(0.4, 0); flame(ctx, qx, qy, 0.9, time, 3); }
  ctx.restore();
}
/** A plank mask: long ears, slit eyes, a row of teeth. */
function gobMask(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  aFill(ctx, [-4, -2, -11, -5.4, -4.6, 1.6], C.green, 1); aFill(ctx, [4, -2, 11, -5.4, 4.6, 1.6], C.greenL, 1);
  aFill(ctx, [-5.4, -4.4, 5.4, -4.4, 5.6, 1, 2.6, 5, -2.6, 5, -5.6, 1], C.green, 1.2);
  flat(ctx, [0.6, -3.8, 4.8, -3.8, 5, 0.8, 2.4, 4.2, 0.6, 4.2], C.greenL);
  flat(ctx, [-4.4, -2.6, -0.8, -1.2, -1, 0.2, -3.8, -0.6], '#ffd23c'); flat(ctx, [4.4, -2.6, 0.8, -1.2, 1, 0.2, 3.8, -0.6], '#ffd23c');
  aFill(ctx, [-3.6, 1.6, 3.6, 1.6, 2.2, 4, -2.2, 4], C.dark, 0.6);
  for (const q of [-2.2, 0, 2.2]) flat(ctx, [q - 1, 1.7, q + 1, 1.7, q, 3.6], C.bone);
  ctx.restore();
}
function ladderWreck(ctx, dir, time, seed) {
  const [dx, dy] = DIRV[dir] || DIRV.up, px = -dy, py = dx, R = rng(seed * 13 + 2);
  const P = (a, b) => [a * dx + b * px, a * dy + b * py];
  ctx.beginPath(); ctx.ellipse(-dx * 26, -dy * 26 + 3, 30, 14, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.16)'; ctx.fill();
  const piece = (a0, a1, ox, oy, rot, top) => {
    const c = Math.cos(rot), s = Math.sin(rot), T = (a, b) => P(a * c - b * s + ox, a * s + b * c + oy);
    for (const b of [-9, 9]) { const p0 = T(a0, b), p1 = T(a1, b); beam(ctx, ...p0, ...p1, 3.2, C.woodD); seg(ctx, ...p0, ...p1, 1.1, C.woodL); }
    let i = 0;
    for (let a = a0 + 3; a < a1 - 1; a += 6.5, i++) { const p0 = T(a, -11), p1 = T(a, 11); beam(ctx, ...p0, ...p1, 2.2, i % 2 ? C.bone : C.wood); if (i % 2) { disc(ctx, ...p0, 1.9, C.bone, 0.9); disc(ctx, ...p1, 1.9, C.bone, 0.9); } }
    if (top) { for (const o of [-1, 1]) { const q = T(a1, o * 9), m = T(a1 + 9, o * 15), e = T(a1 + 13, o * 6); horn(ctx, ...q, ...m, ...e, 6); } const m = T(a1 - 5, 0); gobMask(ctx, m[0], m[1], 1); }
  };
  piece(-26, 2, -34, 0, 0.12, false); piece(-24, 0, -4, 4, -0.35, true);
  for (let i = 0; i < 4; i++) { const [x, y] = P(-30 + R() * 40, (R() - 0.5) * 30); ctx.save(); ctx.translate(x, y); ctx.rotate(R() * Math.PI); aFill(ctx, [-4.6, -1.2, 4, -1, 5, 0.4, 4, 1.4, -4.6, 1.2], C.woodL, 0.9); ctx.restore(); }
  void time;
}
