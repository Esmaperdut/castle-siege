// js/undeadSiegeArt.js
// Undead siege engines — DESIGN PROPOSAL, not wired into the game yet.
//   Bone Ladder      (drawUndeadLadder)  same opts as drawWoodcutLadder
//   Ossuary Ram      (drawUndeadRam)     same opts as drawWoodcutRam
//   Charnel Spire    (drawUndeadTower)   same opts as drawWoodcutSiegeTower
// Same rules as the human/orc engines: tops of things sit at their map position, height shows
// through faces hanging south, light from the north-west (west sides hatched, shadows thrown
// south-east). Palette: bone, black timber, rust and shroud cloth, lit by grave-green.

import { WOODCUT_KIT } from './woodcutArt.js';
import { drawTowerWreckKit } from './siegeTowerArt.js';

const { TAU, A_INK, trace, seg, aFill, aHatch, aXHatch, easeOutCubic, inkCurve } = WOODCUT_KIT;

const ALL = 9999;
const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const U = {
  bone: '#e6dcc0', boneD: '#c4b693', boneS: '#a59776',
  wood: '#4a3d34', woodL: '#62524a', woodD: '#2e251f', deck: '#56473c',
  iron: '#4a4c52', ironL: '#8a8e94', rust: '#7b4a2a', rustL: '#9a6136',
  shroud: '#2f3a35', shroudL: '#46544c', shroudD: '#222a26', void: '#120e0a', sinew: '#5a3a2a',
};
const GLOW = '125, 255, 180';
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// ------------------------------------------------------------------ shared bits
function rng(seed) {
  let s = (Math.imul(seed | 0, 2654435761) >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
function hatchAll(ctx, pts, gap = 1.8, alpha = 0.45) { aHatch(ctx, pts, ALL, gap, alpha); }
function beam(ctx, x1, y1, x2, y2, w, color) {
  seg(ctx, x1, y1, x2, y2, w + 1.5, A_INK, 'round');
  seg(ctx, x1, y1, x2, y2, w, color, 'round');
}
function knob(ctx, x, y, r, col = U.bone) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = col; ctx.fill();
  ctx.strokeStyle = A_INK; ctx.lineWidth = 0.7; ctx.stroke();
}
/** a long bone between two screen points */
function boneSeg(ctx, x1, y1, x2, y2, w, col = U.bone) {
  beam(ctx, x1, y1, x2, y2, w, col);
  const r = w * 0.6 + 0.3;
  knob(ctx, x1, y1, r, col); knob(ctx, x2, y2, r, col);
}
function glow(ctx, x, y, r, a = 1) {
  if (a <= 0.02) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.4);
  g.addColorStop(0, `rgba(${GLOW}, ${(0.55 * a).toFixed(3)})`);
  g.addColorStop(1, `rgba(${GLOW}, 0)`);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 3.4, 0, TAU); ctx.fill();
  ctx.fillStyle = `rgba(226, 255, 236, ${a.toFixed(3)})`; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}
/** a small skull seen from the front: bone dome, two sockets (optionally lit) */
function skullFace(ctx, x, y, r, lit = 0, col = U.bone) {
  aFill(ctx, [x - r, y - r * 0.2, x - r * 0.7, y - r, x + r * 0.7, y - r, x + r, y - r * 0.2, x + r * 0.6, y + r * 0.6,
    x + r * 0.45, y + r, x - r * 0.45, y + r, x - r * 0.6, y + r * 0.6], col, 0.8);
  ctx.fillStyle = U.void;
  ctx.beginPath(); ctx.arc(x - r * 0.4, y - r * 0.1, r * 0.3, 0, TAU); ctx.arc(x + r * 0.4, y - r * 0.1, r * 0.3, 0, TAU); ctx.fill();
  ctx.fillRect(x - r * 0.1, y + r * 0.3, r * 0.2, r * 0.25);
  if (lit > 0) { glow(ctx, x - r * 0.4, y - r * 0.1, r * 0.14, lit); glow(ctx, x + r * 0.4, y - r * 0.1, r * 0.14, lit); }
}
/** grave-fire: the undead burn green */
function greenFlame(ctx, x, y, s, time, i) {
  const f = 0.75 + Math.sin(time * 17 + i * 2.1) * 0.15 + Math.sin(time * 29 + i) * 0.1;
  for (const [k, col] of [[1, '#2f9a63'], [0.6, '#b8ffd8']]) {
    const h = 9 * s * f * k, w = 3.2 * s * k;
    trace(ctx, [x - w, y, x - w * 0.6, y - h * 0.45, x + Math.sin(time * 9 + i) * 1.2, y - h, x + w * 0.7, y - h * 0.4, x + w, y]);
    ctx.fillStyle = col; ctx.fill();
    if (k === 1) { ctx.strokeStyle = A_INK; ctx.lineWidth = 0.7; ctx.stroke(); }
  }
}
function smoke(ctx, x, y, time, n, rise, off = 0, rgb = '58, 64, 60') {
  for (let i = 0; i < n; i++) {
    const k = (time * 0.55 + i / n + off) % 1;
    ctx.beginPath(); ctx.arc(x + k * 6 + Math.sin(k * 6 + i) * 2, y - k * rise, 2.4 + k * 5, 0, TAU);
    ctx.fillStyle = `rgba(${rgb}, ${(0.42 * (1 - k)).toFixed(2)})`; ctx.fill();
  }
}
function mist(ctx, x, y, time, n, spread, alpha = 1) {
  for (let i = 0; i < n; i++) {
    const t = (time * 0.3 + i / n) % 1;
    const a = (i / n) * TAU + time * 0.2;
    ctx.fillStyle = `rgba(170, 220, 196, ${(0.2 * alpha * Math.sin(t * Math.PI)).toFixed(3)})`;
    ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * spread * (0.4 + t * 0.6), y + Math.sin(a) * spread * 0.3 - t * 3, 3 + t * 5, 1.6 + t * 2.4, 0, 0, TAU); ctx.fill();
  }
}
function dust(ctx, x, y, k, spread = 10, color = '160, 150, 120') {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3;
    ctx.beginPath(); ctx.arc(x + Math.cos(a) * k * spread, y + Math.sin(a) * k * spread * 0.5, 1.8 + k * 3, 0, TAU);
    ctx.fillStyle = `rgba(${color}, ${(0.55 * (1 - k)).toFixed(2)})`; ctx.fill();
  }
}
/** wheel with bone spokes and an iron rim */
function boneWheel(ctx, x, y, r, rot, squash) {
  ctx.save(); ctx.translate(x, y); ctx.scale(squash, 1);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = U.woodD; ctx.fill();
  ctx.strokeStyle = A_INK; ctx.lineWidth = 1.5 / squash; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r - 1.4, 0, TAU); ctx.strokeStyle = U.iron; ctx.lineWidth = 1 / squash; ctx.stroke();
  if (squash > 0.5) {
    for (let i = 0; i < 5; i++) {
      const a = rot + (i / 5) * TAU;
      seg(ctx, 0, 0, Math.cos(a) * (r - 1.2), Math.sin(a) * (r - 1.2), 1.6, A_INK);
      seg(ctx, 0, 0, Math.cos(a) * (r - 1.2), Math.sin(a) * (r - 1.2), 0.8, U.bone);
    }
  }
  knob(ctx, 0, 0, 1.6, U.boneD);
  ctx.restore();
}
/** local engine frame → screen: a toward the wall, b across, z up (ground at the map position) */
function view(dir, leanX = 0, lift = 0, aOff = 0) {
  const [dx, dy] = DIRV[dir] || DIRV.up;
  return {
    dx, dy,
    p: (a, b, z) => [(a + aOff) * dx - b * dy + leanX * z, (a + aOff) * dy + b * dx - z - lift],
    n: (na, nb) => [na * dx - nb * dy, na * dy + nb * dx],
  };
}
function poly(v, pts) { const out = []; for (const [a, b, z] of pts) out.push(...v.p(a, b, z)); return out; }
function boxShadow(ctx, v, a0, a1, b0, b1, h, alpha = 0.2) {
  const c = [v.p(a0, b0, 0), v.p(a1, b1, 0)];
  const x0 = Math.min(c[0][0], c[1][0]), x1 = Math.max(c[0][0], c[1][0]);
  const y0 = Math.min(c[0][1], c[1][1]), y1 = Math.max(c[0][1], c[1][1]);
  const ox = h * 0.5, oy = h * 0.22;
  const sh = [x0, y1, x1, y1, x1 + ox, y1 + oy, x1 + ox, y0 + oy, x1, y0, x0 + ox * 0.2, y0];
  trace(ctx, sh); ctx.fillStyle = `rgba(23, 17, 10, ${alpha})`; ctx.fill();
  aXHatch(ctx, sh, ALL, 2.4, 0.26);
}
const lerp2 = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];

// ================================================================== BONE LADDER
/**
 * drawUndeadLadder(ctx, x, y, opts) — same contract as drawWoodcutLadder:
 *   dir, state 'approach' | 'docked' | 'destroyed', raise 0..1, load 0..3, hpPct, time, seed
 * Rails of long bones knuckled end to end and bound with sinew, rib rungs, two skeletal hands
 * that grip the parapet, a green light running up the rails (the magic holding it together).
 */
export function drawUndeadLadder(ctx, x, y, opts = {}) {
  const { dir = 'up', state = 'docked', raise = 1, load = 0, hpPct = 1, time = 0, seed = 1 } = opts;
  ctx.save();
  ctx.translate(x, y);
  if (state === 'destroyed' || hpPct <= 0) { ladderWreck(ctx, dir, time, seed); ctx.restore(); return; }
  const v = view(dir);
  const [dx, dy] = DIRV[dir];
  const L = 26, hw = 8.5;
  const carried = state === 'approach';
  const k = carried ? 0 : easeOutCubic(clamp01(raise));
  const N = 14;
  // the bones never sit quite still: a slow creak, a shiver under load
  const wob = (u) => (Math.sin(time * 1.9 + seed) * 0.9 + Math.sin(time * 26 + seed) * load * 0.3) * Math.sin(Math.PI * u);
  const step = carried ? Math.abs(Math.sin(time * 5 + seed)) * 1.2 : 0;
  const lift = (u) => (8 + step - 1.2 * Math.sin(Math.PI * u)) * (1 - k);
  const zOf = (u) => (8 + step) * (1 - k) + 16 * u * k;
  const pt = (u, b) => {
    const a = -L + 2 * L * u;
    const [sx, sy] = v.p(a, b + wob(u), 0);
    return [sx, sy - lift(u)];
  };
  // shadow drifting SE with height
  ctx.save();
  ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(23, 17, 10, 0.32)'; ctx.lineWidth = 3;
  for (const b of [-hw, hw]) {
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const u = i / N, [sx, sy] = v.p(-L + 2 * L * u, b, 0), z = zOf(u);
      ctx[i ? 'lineTo' : 'moveTo'](sx + z * 0.62, sy + z * 0.3);
    }
    ctx.stroke();
  }
  ctx.restore();
  if (!carried && k > 0.95) { const [fx, fy] = pt(0, 0); ctx.beginPath(); ctx.ellipse(fx, fy + 1, 9, 3, 0, 0, TAU); ctx.fillStyle = 'rgba(70, 80, 70, 0.3)'; ctx.fill(); }
  // rungs: ribs (curved), every third one a forearm; missing ones when damaged
  const us = [0.07, 0.18, 0.29, 0.4, 0.51, 0.62, 0.73, 0.84, 0.93];
  us.forEach((u, i) => {
    if ((hpPct < 0.6 && i === 3) || (hpPct < 0.3 && i === 6)) return;
    const [ax, ay] = pt(u, -hw), [bx, by] = pt(u, hw);
    if (i % 3 === 1) boneSeg(ctx, ax, ay, bx, by, 1.5, U.boneD);
    else {
      const mx = (ax + bx) / 2 - dx * 1.6, my = (ay + by) / 2 - 1.6;
      inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(mx, my, bx, by); }, 1.4, U.bone);
    }
  });
  // rails: four long bones each, knuckled end to end, bound with sinew at every joint
  const broken = hpPct < 0.3;
  for (const b of [-hw, hw]) {
    const shade = (b < 0) === (dx > 0 || dy < 0);
    for (let s = 0; s < 4; s++) {
      if (broken && b > 0 && s === 2) continue;
      const [x0, y0] = pt(s / 4 + 0.01, b), [x1, y1] = pt((s + 1) / 4 - 0.01, b);
      boneSeg(ctx, x0, y0, x1, y1, 2.2, shade ? U.boneS : U.bone);
      if (s) { const [jx, jy] = pt(s / 4, b); seg(ctx, jx - 1.6, jy - 1.6, jx + 1.6, jy + 1.6, 1.2, U.sinew); seg(ctx, jx - 1.6, jy + 0.4, jx + 1.6, jy - 0.8, 1, U.sinew); }
    }
  }
  if (broken) { const [x, y] = pt(0.55, hw); greenFlame(ctx, x, y, 0.6, time, 2); }
  // the green running up the rails
  for (const b of [-hw, hw]) {
    const u = ((time * 0.45 + (b > 0 ? 0.5 : 0) + seed * 0.13) % 1);
    const [gx, gy] = pt(u, b);
    glow(ctx, gx, gy, 0.8, 0.5 + 0.5 * Math.sin(u * Math.PI));
  }
  // skeletal hands at the top, clawing over the parapet (open while carried, closing as it docks)
  const grip = carried ? 0.2 : k;
  for (const b of [-hw, hw]) {
    const [x0, y0] = pt(1, b), [x1, y1] = pt(0.92, b);
    const ux = x0 - x1, uy = y0 - y1, ul = Math.hypot(ux, uy) || 1, fx = ux / ul, fy = uy / ul;
    knob(ctx, x0, y0, 1.8, U.boneD);
    for (let f = -1; f <= 1; f++) {
      const sx = x0 - fy * f * 1.4, sy = y0 + fx * f * 1.4;
      const ex = sx + fx * 4, ey = sy + fy * 4;
      const cx = ex + fx * (2.6 - grip * 1.6), cy = ey + fy * (2.6 - grip * 1.6) + grip * 2.6;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.lineTo(cx, cy);
      ctx.strokeStyle = A_INK; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.stroke();
      ctx.strokeStyle = U.bone; ctx.lineWidth = 1; ctx.stroke(); ctx.lineCap = 'butt';
    }
  }
  // a skull lashed to the top rung, eyes lit
  const [sx, sy] = pt(0.97, 0);
  skullFace(ctx, sx, sy - 2.5, 2.6, 0.7 + 0.3 * Math.sin(time * 3 + seed));
  // on docking the bones knit together with a green flash
  if (!carried && raise > 0.7 && raise < 1) {
    const t = (raise - 0.7) / 0.3, [tx, ty] = pt(1, 0);
    dust(ctx, tx, ty, t, 8, '150, 170, 150');
    glow(ctx, tx, ty, 2 + t * 3, 1 - t);
  }
  ctx.restore();
}
function ladderWreck(ctx, dir, time, seed) {
  const [dx, dy] = DIRV[dir] || DIRV.up;
  const px = -dy, py = dx;
  const R = rng(seed * 13 + 2);
  const P = (a, b) => [a * dx + b * px, a * dy + b * py];
  ctx.beginPath(); ctx.ellipse(-dx * 26, -dy * 26 + 3, 30, 14, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.16)'; ctx.fill();
  // the bones came apart: a heap of rails and ribs, the hands, a skull
  for (let i = 0; i < 12; i++) {
    const [cx, cy] = P(-40 + R() * 44, (R() - 0.5) * 24), a = R() * Math.PI, l = 3 + R() * 6;
    if (i % 3) boneSeg(ctx, cx - Math.cos(a) * l, cy - Math.sin(a) * l, cx + Math.cos(a) * l, cy + Math.sin(a) * l, i % 2 ? 2 : 1.4, i % 4 ? U.bone : U.boneD);
    else inkCurve(ctx, () => { ctx.beginPath(); ctx.arc(cx, cy, l, a, a + 1.4); }, 1.2, U.boneD);
  }
  const [sx, sy] = P(-8, 6);
  skullFace(ctx, sx, sy, 2.8, Math.max(0, Math.sin(time * 2 + seed)) * 0.4);
  const [gx, gy] = P(-26, -4);
  smoke(ctx, gx, gy, time, 3, 18, seed * 0.1, '120, 170, 140');
}

// ================================================================== OSSUARY RAM
function swing(p) {
  const back = 9;
  if (p < 0.45) return -back * easeOutCubic(p / 0.45);
  if (p < 0.62) { const t = (p - 0.45) / 0.17; return -back + (back + 3) * t * t; }
  const t = (p - 0.62) / 0.38;
  return 3 * (1 - easeOutCubic(t));
}
function bounceOf(state, p) {
  if (state !== 'attack' || p <= 0.62 || p >= 0.84) return 0;
  return Math.sin(Math.PI * Math.sqrt((p - 0.62) / 0.22));
}
function headAdvance(dir, q, front) {
  const a = q.s + front + q.rec;
  if (dir === 'down') return a - q.z;
  if (dir === 'up') return a + q.z;
  return a;
}
const _maxAdv = new Map();
/** where the log's tip rests so that the head's furthest reach lands on the wall (as js/siegeLadderRamArt.js) */
function strikeGeometry(dir, reach, faceH, front, pose, tipMin, tipMax) {
  let G = _maxAdv.get(dir);
  if (G === undefined) {
    G = -Infinity;
    for (let i = 0; i <= 200; i++) G = Math.max(G, headAdvance(dir, pose(i / 200), front));
    _maxAdv.set(dir, G);
  }
  const target = dir === 'up' ? reach + faceH * 0.5 : reach + 1;
  const want = target - G;
  const tip0 = Math.max(tipMin, Math.min(tipMax, want));
  return { tip0, shift: want - tip0 };
}
const ZLOG = 10;
const ossuaryPose = (p) => ({ s: swing(p), z: ZLOG + Math.abs(swing(p)) * 0.2, rec: -bounceOf('attack', p) * 1.6 });

/**
 * drawUndeadRam(ctx, x, y, opts) — same contract as drawWoodcutRam:
 *   dir, state 'approach' | 'attack' | 'destroyed', phase, reach, faceH, hpPct, time, seed, probe
 * The shed is the ribcage of some huge dead beast on a cart bed, draped in a black shroud;
 * the log swings on chains from its spine and ends in a horned, iron-capped skull.
 */
export function drawUndeadRam(ctx, x, y, o = {}) {
  ctx.save();
  ctx.translate(x, y);
  ossuaryRam(ctx, o);
  ctx.restore();
  if (o.probe && o.probe.front) { o.probe.front[0] += x; o.probe.front[1] += y; }
}
function ossuaryRam(ctx, o) {
  const { dir = 'up', state = 'approach', phase = 0, hpPct = 1, time = 0, reach = 20, seed = 1 } = o;
  const faceH = o.faceH ?? (dir === 'up' ? 16 : 0);
  if (state === 'destroyed' || hpPct <= 0) { ramWreck(ctx, dir, time, seed); return; }
  const A0 = -26, A1 = 8, B = 15, ZB = 5, ZR = 21;
  const zrOf = (a) => (a < -12 ? ZR : ZR - (a + 12) * 0.5);
  const p = clamp01(phase);
  const rolling = state === 'approach';
  const s = state === 'attack' ? swing(p) : Math.sin(time * 3 + seed) * 1.2;
  const zLog = ZLOG + Math.abs(s) * 0.2;
  const FRONT = 2.4;
  const strike = strikeGeometry(dir, reach, faceH, FRONT, ossuaryPose, A1 + 6, 30);
  const rec = -bounceOf(state, p) * 1.6;
  const v = view(dir, 0, rolling ? Math.abs(Math.sin(time * 6 + seed)) * 0.6 : 0, strike.shift + rec);
  const [dx, dy] = DIRV[dir];
  const tip = strike.tip0 + s;
  if (o.probe) { o.probe.front = v.p(tip + FRONT, 0, zLog); o.probe.z = zLog; }
  const imp = state === 'attack' && p >= 0.62 && p < 0.82 ? 1 - (p - 0.62) / 0.2 : 0;

  boxShadow(ctx, v, A0, A1, -B - 3, B + 3, ZR);
  if (rolling) { const [mx, my] = v.p((A0 + A1) / 2, 0, 0); mist(ctx, mx, my, time, 6, 26, 0.9); }
  // wheels behind / in front of the body
  const wheels = [{ a: -18, b: -17 }, { a: 2, b: -17 }, { a: -18, b: 17 }, { a: 2, b: 17 }];
  const squash = dy !== 0 ? 0.32 : 1, rot = rolling ? time * 2.3 : 0;
  const back = [], front = [];
  for (const w of wheels) (v.n(0, Math.sign(w.b))[1] < -0.5 ? back : front).push(w);
  const drawWheels = (list) => { for (const w of list) { const [cx, cy] = v.p(w.a, w.b, 5.5); boneWheel(ctx, cx, cy, 5.6, rot, squash); } };
  drawWheels(back);
  // the cart bed
  const bed = (z0, z1) => {
    const faces = [
      { n: v.n(1, 0), e: [[A1, -B], [A1, B]] }, { n: v.n(-1, 0), e: [[A0, -B], [A0, B]] },
      { n: v.n(0, 1), e: [[A0, B], [A1, B]] }, { n: v.n(0, -1), e: [[A0, -B], [A1, -B]] },
    ];
    const f = faces.find((c) => c.n[1] > 0.5);
    const top = poly(v, [[A0, -B, z1], [A1, -B, z1], [A1, B, z1], [A0, B, z1]]);
    aFill(ctx, top, U.woodD, 1.2);
    if (f) {
      const [[pa, pb], [qa, qb]] = f.e;
      const pts = poly(v, [[pa, pb, z1], [qa, qb, z1], [qa, qb, z0], [pa, pb, z0]]);
      aFill(ctx, pts, U.wood, 1.3);
      hatchAll(ctx, pts, 2, 0.3);
    }
  };
  bed(1.5, ZB);
  // the log, slung under the spine on chains, ending in the horned skull. It lives INSIDE the
  // ribcage: drawn first (so ribs and shroud cover it), then again only where it can be seen:
  // through the open end facing the viewer (clipped to that arch) and where it sticks out in front.
  const drawLog = (fromA = null) => {
    const a0 = fromA === null ? A0 + 4 + s : Math.max(A0 + 4 + s, fromA);
    const [l0x, l0y] = v.p(a0, 0, zLog), [l1x, l1y] = v.p(tip - 6, 0, zLog);
    if (fromA === null) {
      const [cx0, cy0] = v.p(-14, 0, zrOf(-14) - 1), [cx1, cy1] = v.p(0, 0, zrOf(0) - 1);
      const [f0x, f0y] = v.p(A0 + 4 + s, 0, zLog);
      ctx.strokeStyle = U.ironL; ctx.lineWidth = 0.9; ctx.setLineDash([1.2, 1]);
      ctx.beginPath(); ctx.moveTo(cx0, cy0); ctx.lineTo(...lerp2([f0x, f0y], [l1x, l1y], 0.3)); ctx.moveTo(cx1, cy1); ctx.lineTo(...lerp2([f0x, f0y], [l1x, l1y], 0.65)); ctx.stroke();
      ctx.setLineDash([]);
    }
    if (a0 < tip - 6) beam(ctx, l0x, l0y, l1x, l1y, 5, '#3e3128');
    ctx.strokeStyle = U.rust; ctx.lineWidth = 1.4; ctx.beginPath();
    for (const t of [0.2, 0.55, 0.85]) {
      const aAt = A0 + 4 + s + (tip - 6 - (A0 + 4 + s)) * t;
      if (aAt < a0) continue;
      const [mx, my] = v.p(aAt, 0, zLog);
      ctx.moveTo(mx - dy * 2.8, my + dx * 2.8 - 0.4); ctx.lineTo(mx + dy * 2.8, my - dx * 2.8 - 0.4);
    }
    ctx.stroke();
    hornedSkull(ctx, v.p(tip, 0, zLog), dx, dy, time, imp);
  };
  drawLog();
  // ribs and shroud: each rib is an arch over the bed; cloth hangs between neighbouring ribs
  // a beast's ribcage: tallest over the middle, tapering toward the neck (so the ram's head shows
  // past it against north walls), every rib swept back from the spine to the belly
  const ribsA = [-23, -15.5, -8, -0.5, 6];
  const arch = (a, th) => [a - 4 * (1 - Math.cos(th)), B * Math.sin(th) * (a > 0 ? 0.9 : 1), ZB + (zrOf(a) - ZB) * Math.cos(th)];
  const halves = [-1, 1].map((sb) => ({ sb, n: v.n(0, sb) })).sort((h1, h2) => h1.n[1] - h2.n[1]);
  const torn = hpPct < 0.6;
  // the open end facing the viewer shows the dark inside (and the pushers)
  const endA = v.n(-1, 0)[1] > 0.5 ? ribsA[0] : v.n(1, 0)[1] > 0.5 ? ribsA[ribsA.length - 1] : null;
  for (const h of halves) {
    for (let i = 0; i + 1 < ribsA.length; i++) {
      if (torn && ((h.sb > 0 && i === 1) || (h.sb < 0 && i === 3))) continue;
      const pts = [];
      for (let j = 0; j <= 6; j++) { const th = h.sb * (Math.PI / 2) * (1 - j / 6); pts.push(...v.p(...arch(ribsA[i], th))); }
      for (let j = 6; j >= 0; j--) { const th = h.sb * (Math.PI / 2) * (1 - j / 6); const [aa, bb, zz] = arch(ribsA[i + 1], th); pts.push(...v.p(aa, bb, zz + (j === 0 ? (i % 2 ? 1.6 : 0.4) : 0))); }
      const light = h.n[1] < -0.3 ? U.shroudL : h.n[0] < -0.5 ? U.shroudD : U.shroud;
      aFill(ctx, pts, light, 1.1);
      if (h.n[0] < -0.5 || h.n[1] > 0.3) hatchAll(ctx, pts, 2, 0.3);
    }
    // this half of every rib, over its cloth
    for (const a of ribsA) {
      if (torn && h.sb > 0 && a === ribsA[2]) continue;
      ctx.beginPath();
      for (let j = 0; j <= 8; j++) { const [sx, sy] = v.p(...arch(a, h.sb * (Math.PI / 2) * (1 - j / 8))); ctx[j ? 'lineTo' : 'moveTo'](sx, sy); }
      ctx.lineCap = 'round'; ctx.strokeStyle = A_INK; ctx.lineWidth = 3.6; ctx.stroke();
      ctx.strokeStyle = h.n[0] < -0.5 ? U.boneS : U.bone; ctx.lineWidth = 2; ctx.stroke(); ctx.lineCap = 'butt';
      const [ex, ey] = v.p(...arch(a, h.sb * Math.PI / 2));
      knob(ctx, ex, ey, 1.4, U.boneD);
    }
  }
  if (endA !== null) {
    const pts = [];
    for (let j = 0; j <= 12; j++) pts.push(...v.p(...arch(endA, -Math.PI / 2 + Math.PI * (j / 12))));
    aFill(ctx, pts, '#17120e', 1);
    // the log seen through the opening
    ctx.save(); trace(ctx, pts); ctx.clip(); drawLog(endA - 8); ctx.restore();
    // two skeleton pushers inside the open back, heads bobbing with the push
    if (endA < 0) for (const b of [-6, 6]) {
      const [hx, hy] = v.p(endA + (endA < 0 ? 3 : -3), b, 9 + Math.abs(Math.sin(time * 6 + b)) * 0.8);
      skullFace(ctx, hx, hy, 2.3, 0.6);
    }
    ctx.beginPath();
    for (let j = 0; j <= 12; j++) { const [sx, sy] = v.p(...arch(endA, -Math.PI / 2 + Math.PI * (j / 12))); ctx[j ? 'lineTo' : 'moveTo'](sx, sy); }
    ctx.strokeStyle = A_INK; ctx.lineWidth = 3.6; ctx.stroke(); ctx.strokeStyle = U.bone; ctx.lineWidth = 2; ctx.stroke();
  }
  // the spine along the ridge, vertebrae with little spurs, a tail of them drooping off the back
  for (let a = A0 - 6; a <= A1 + 1; a += 3) {
    const z = a < A0 ? ZR - (A0 - a) * 0.9 : zrOf(a);
    const [sx, sy] = v.p(a, 0, z);
    knob(ctx, sx, sy, 1.9, U.boneD);
    const [tx, ty] = v.p(a, 0, z + 2.6);
    seg(ctx, sx, sy, tx, ty, 1.8, A_INK); seg(ctx, sx, sy, tx, ty, 0.8, U.bone);
  }
  // grave-lanterns at the front corners
  for (const b of [-B, B]) {
    const sw = Math.sin(time * 2.6 + b) * 1.2;
    const [ax, ay] = v.p(ribsA[ribsA.length - 1], b * 0.95, ZB + 7);
    const lx = ax + sw, ly = ay + 5;
    seg(ctx, ax, ay, lx, ly - 1.6, 0.7, U.iron);
    aFill(ctx, [lx - 1.6, ly - 1.8, lx + 1.6, ly - 1.8, lx + 1.3, ly + 2, lx - 1.3, ly + 2], 'rgba(40, 60, 50, 0.9)', 0.9);
    glow(ctx, lx, ly, 0.9, 0.8 + Math.sin(time * 4 + b) * 0.2);
  }
  drawWheels(front);
  // the part of the log (and the skull) that sticks out past the front rib, toward the wall
  if (dir !== 'up') drawLog(A1);
  if (imp > 0) {
    const [hx, hy] = v.p(tip + 3, 0, zLog);
    dust(ctx, hx, hy, 1 - imp, 12, '200, 190, 160');
    ctx.strokeStyle = `rgba(${GLOW}, ${imp.toFixed(2)})`; ctx.lineWidth = 1.2; ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; ctx.moveTo(hx + Math.cos(a) * 3, hy + Math.sin(a) * 3); ctx.lineTo(hx + Math.cos(a) * (5 + (1 - imp) * 6), hy + Math.sin(a) * (5 + (1 - imp) * 6)); }
    ctx.stroke();
  }
  if (hpPct < 0.4) { const [fx, fy] = v.p(-6, 4, ZR - 3); greenFlame(ctx, fx, fy, 0.9, time, 1); smoke(ctx, fx, fy - 8, time, 3, 26); }
}
/** the ram's head: a great horned skull capped in iron, facing (dx, dy) at screen point T */
function hornedSkull(ctx, T, dx, dy, time, imp) {
  const [tx, ty] = T;
  const sx = -dy, sy = dx;
  const P = (u, w) => [tx + dx * u + sx * w, ty + dy * u + sy * w];
  // horns curling back from the sides
  for (const s of [-1, 1]) {
    const [h0x, h0y] = P(-6, s * 4.2), [h1x, h1y] = P(-13, s * 8.5), [h2x, h2y] = P(-9, s * 11.5), [h3x, h3y] = P(-5.5, s * 9);
    inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(h0x, h0y); ctx.bezierCurveTo(h1x, h1y, h2x, h2y, h3x, h3y); }, 2.2, U.boneD);
  }
  const pts = [P(-9, -4.6), P(-3, -5), P(1.6, -2.6), P(2.4, 0), P(1.6, 2.6), P(-3, 5), P(-9, 4.6)].flat();
  aFill(ctx, pts, U.bone, 1.3);
  hatchAll(ctx, [P(-9, 0), P(-3, 0), P(-3, 5), P(-9, 4.6)].flat(), 1.6, 0.35);
  // iron cap over the brow, rivets
  const cap = [P(-9.4, -4.8), P(-4.4, -5.2), P(-3.6, 0), P(-4.4, 5.2), P(-9.4, 4.8)].flat();
  aFill(ctx, cap, U.iron, 1.1);
  for (const w of [-3, 0, 3]) { const [rx, ry] = P(-6.4, w); ctx.fillStyle = U.ironL; ctx.fillRect(rx - 0.5, ry - 0.5, 1, 1); }
  // eye sockets, lit; flaring on the hit
  for (const s of [-1, 1]) { const [ex, ey] = P(-1.6, s * 2.4); ctx.beginPath(); ctx.arc(ex, ey, 1.2, 0, TAU); ctx.fillStyle = U.void; ctx.fill(); glow(ctx, ex, ey, 0.5, 0.7 + imp * 0.3 + Math.sin(time * 4) * 0.1); }
}
function ramWreck(ctx, dir, time, seed) {
  const [dx, dy] = DIRV[dir] || DIRV.up;
  const R = rng(seed * 41 + 7);
  ctx.beginPath(); ctx.ellipse(-dx * 6, -dy * 6 + 3, 40, 22, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.22)'; ctx.fill();
  // the ribcage caved in: ribs splayed flat, shroud in heaps, the spine snapped
  for (let i = 0; i < 2; i++) {
    const cx = (R() - 0.5) * 30, cy = (R() - 0.5) * 14;
    const pts = [cx - 10, cy - 4, cx + 7, cy - 6, cx + 11, cy + 3, cx - 7, cy + 6];
    aFill(ctx, pts, i ? U.shroudL : U.shroud, 1); hatchAll(ctx, pts, 1.7, 0.4);
  }
  for (let i = 0; i < 8; i++) {
    const cx = -dx * 6 + (R() - 0.5) * 48, cy = -dy * 6 + (R() - 0.5) * 26, a = R() * TAU;
    inkCurve(ctx, () => { ctx.beginPath(); ctx.arc(cx, cy, 6 + R() * 5, a, a + 1.6); }, 1.8, i % 3 ? U.bone : U.boneS);
  }
  beam(ctx, -dx * 26 + dy * 3, -dy * 26 - dx * 3, dx * 14 - dy * 4, dy * 14 + dx * 4, 5, '#3e3128');
  hornedSkull(ctx, [dx * 20 - dy * 4, dy * 20 + dx * 4], dx, dy, time, 0);
  boneWheel(ctx, dy * 26 + 8, -dx * 26 + 4, 5.6, 0.4, 0.5);
  greenFlame(ctx, -4, 0, 1, time, 5); greenFlame(ctx, 10, -6, 0.7, time, 6);
  smoke(ctx, -2, -8, time, 4, 30, seed * 0.1);
}

// ================================================================== CHARNEL SPIRE (tower)
export const UNDEAD_TOWER_H = 30;
const DEPTH = 44, WIDTH = 40;
function rect(x, y, w, h) { return [x, y, x + w, y, x + w, y + h, x, y + h]; }

/**
 * drawUndeadTower(ctx, x, y, opts) — same contract as drawWoodcutSiegeTower:
 *   dir, state 'approach' | 'docked' | 'destroyed', phase (bridge 0..1), hpPct, time, reach, faceClip, crew, seed
 * A black-timber tower clad like an ossuary: rows of skulls, crossed long bones, bone corner
 * posts, rib spikes for a parapet, a cage-lantern of green fire on a tall pole, and a coffin
 * lid for a drawbridge.
 */
export function drawUndeadTower(ctx, x, y, opts = {}) {
  const { dir = 'up', state = 'approach', phase = 0, hpPct = 1, time = 0, reach = 30, faceClip = Infinity, crew = 3, seed = 1, wreckT = Infinity } = opts;
  ctx.save();
  ctx.translate(x, y);
  if (state === 'destroyed' || hpPct <= 0) { drawTowerWreckKit(ctx, dir, time, seed, SPIRE_SKIN, wreckT); ctx.restore(); return; }
  const TH = UNDEAD_TOWER_H;
  const [dx, dy] = DIRV[dir] || DIRV.up;
  const vertical = dir === 'up' || dir === 'down';
  const fw = vertical ? WIDTH : DEPTH, fh = vertical ? DEPTH : WIDTH;
  const x0 = -fw / 2, y0 = -fh / 2, x1 = fw / 2, y1 = fh / 2;
  const rolling = state === 'approach';
  const H = Math.min(TH, faceClip);
  const sway = (rolling ? Math.sin(time * 3.1 + seed) * 1.3 : 0) + (hpPct < 0.35 ? 2.2 : 0);
  const groundHidden = faceClip < TH;
  const gy0 = y0 + TH, gy1 = y1 + TH;
  if (!groundHidden) {
    const sh = [x0 + 2, gy1, x1 + 2, gy1, x1 + 2 + TH * 0.75, gy1 - TH * 0.25, x1 + 2 + TH * 0.75, gy0 - TH * 0.25 + 6, x1, gy0 + 4];
    trace(ctx, sh); ctx.fillStyle = 'rgba(23, 17, 10, 0.2)'; ctx.fill();
    aXHatch(ctx, sh, ALL, 2.4, 0.28);
    if (rolling) mist(ctx, 0, gy1 - 2, time, 7, fw * 0.6, 1);
    const squash = vertical ? 0.32 : 1;
    for (const wx of [x0 + 7, x1 - 7]) boneWheel(ctx, wx, y1 + TH - 3, 6.2, rolling ? time * 2.2 : 0, squash);
  }
  // the south face, hanging from the deck to the ground
  const fy0 = y1, fy1 = y1 + H;
  const taper = 3 * (H / TH);
  const face = [x0 + sway, fy0, x1 + sway, fy0, x1 + taper, fy1, x0 - taper, fy1];
  aFill(ctx, face, U.wood, 1.8);
  const lerpX = (t, yy) => {
    const k = (yy - fy0) / Math.max(1, fy1 - fy0);
    const l = x0 + sway * (1 - k) - taper * k, r = x1 + sway * (1 - k) + taper * k;
    return l + (r - l) * t;
  };
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)'; ctx.lineWidth = 0.7; ctx.beginPath();
  for (let t = 0.12; t < 1; t += 0.125) { ctx.moveTo(lerpX(t, fy0), fy0); ctx.lineTo(lerpX(t, fy1), fy1); }
  ctx.stroke();
  const backOpen = dir === 'up';
  const storeys = 3;
  for (let s = 1; s < storeys; s++) {
    const sy = fy0 + (TH * s) / storeys;
    if (sy >= fy1 - 1) break;
    // storey beam: a long bone laid across
    beam(ctx, lerpX(0.02, sy), sy, lerpX(0.98, sy), sy, 2.2, U.boneD);
  }
  if (backOpen) {
    const ix0 = lerpX(0.18, fy0), ix1 = lerpX(0.82, fy0);
    aFill(ctx, [ix0, fy0 + 2, ix1, fy0 + 2, lerpX(0.82, fy1 - 3), fy1 - 3, lerpX(0.18, fy1 - 3), fy1 - 3], '#15110d', 1.2);
    const lx = (ix0 + ix1) / 2;
    seg(ctx, lx - 4, fy0 + 2, lx - 4.5, fy1 - 3, 1.2, U.boneD, 'butt');
    seg(ctx, lx + 4, fy0 + 2, lx + 4.5, fy1 - 3, 1.2, U.boneD, 'butt');
    ctx.strokeStyle = U.boneD; ctx.lineWidth = 0.9; ctx.beginPath();
    for (let ry = fy0 + 5; ry < fy1 - 3; ry += 3.6) { ctx.moveTo(lx - 4.3, ry); ctx.lineTo(lx + 4.3, ry); }
    ctx.stroke();
    if (crew > 0) {
      const cy = fy0 + 6 + ((time * 9) % Math.max(4, H - 10));
      skullFace(ctx, lx, cy, 2.3, 0.6);
    }
  } else {
    // ossuary cladding: a row of skulls per storey, crossed bones between, a lit slit in the middle
    for (let s = 0; s < storeys; s++) {
      const sy0 = fy0 + (TH * s) / storeys + 1.8;
      const sy1 = Math.min(fy1, fy0 + (TH * (s + 1)) / storeys - 1.8);
      if (sy1 - sy0 < 3) break;
      const my = (sy0 + sy1) / 2;
      const n = 6;
      for (let i = 0; i < n; i++) {
        const t = 0.08 + (i / (n - 1)) * 0.84;
        if (Math.abs(t - 0.5) < 0.1) continue;
        if (hpPct < 0.65 && (i + s + seed) % 3 === 0) continue; // knocked off
        const cx = lerpX(t, my);
        if ((i + s) % 2) {
          beam(ctx, cx - 2.6, my - 2.6, cx + 2.6, my + 2.6, 1, U.boneD);
          beam(ctx, cx - 2.6, my + 2.6, cx + 2.6, my - 2.6, 1, U.bone);
        } else skullFace(ctx, cx, my, 2.6, (i + s + seed) % 4 === 0 ? 0.6 + Math.sin(time * 3 + i) * 0.2 : 0, s % 2 ? U.boneD : U.bone);
      }
      const mx = lerpX(0.5, my);
      aFill(ctx, rect(mx - 1.1, sy0 + 1, 2.2, Math.max(2, sy1 - sy0 - 2)), '#0c0a08', 0.6);
      glow(ctx, mx, my, 0.7, 0.55 + Math.sin(time * 2.5 + s) * 0.2);
    }
  }
  // bone corner posts
  for (const t of [0, 1]) {
    const px0 = lerpX(t, fy0) + (t ? -1.4 : 1.4), px1 = lerpX(t, fy1) + (t ? -1.4 : 1.4);
    beam(ctx, px0, fy0, px1, fy1, 2.6, t ? U.bone : U.boneS);
    knob(ctx, px1, fy1 - 1, 2.2, t ? U.bone : U.boneS);
  }
  hatchAll(ctx, [face[0], face[1], lerpX(0.3, fy0), fy0, lerpX(0.3, fy1), fy1, face[6], face[7]], 2.2, 0.35);
  trace(ctx, face); ctx.strokeStyle = A_INK; ctx.lineWidth = 1.8; ctx.stroke();

  // the deck, level with the rampart tops
  ctx.save();
  ctx.translate(sway, 0);
  aFill(ctx, rect(x0, y0, fw, fh), U.deck, 2);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)'; ctx.lineWidth = 0.8; ctx.beginPath();
  if (vertical) for (let py = y0 + 5; py < y1; py += 5) { ctx.moveTo(x0, py); ctx.lineTo(x1, py); }
  else for (let px = x0 + 5; px < x1; px += 5) { ctx.moveTo(px, y0); ctx.lineTo(px, y1); }
  ctx.stroke();
  aFill(ctx, rect(-dx * 9 - 4, -dy * 9 - 4, 8, 8), U.woodD, 1);
  // rib-spike parapet on the three sides away from the wall
  const sides = { up: ['down', 'left', 'right'], down: ['up', 'left', 'right'], left: ['right', 'up', 'down'], right: ['left', 'up', 'down'] }[dir];
  for (const sd of sides) {
    const horiz = sd === 'up' || sd === 'down';
    const len = horiz ? fw : fh;
    const out = sd === 'up' ? [0, -1] : sd === 'down' ? [0, 1] : sd === 'left' ? [-1, 0] : [1, 0];
    for (let a = 4; a < len - 3; a += 6.5) {
      const bx = horiz ? x0 + a : (sd === 'left' ? x0 + 1 : x1 - 1);
      const by = horiz ? (sd === 'up' ? y0 + 1 : y1 - 1) : y0 + a;
      inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + out[0] * 1.5, by - 5, bx + out[0] * 3.4, by + out[1] * 3.4 - 6.6); }, 1.3, (a | 0) % 13 < 6.5 ? U.bone : U.boneD);
    }
  }
  // crew: skull helms peeking over
  for (let i = 0; i < Math.min(crew, 4); i++) {
    const t = (i + 1) / 5;
    const cx = vertical ? x0 + fw * t : -dx * 6 + (i % 2 ? 4 : -4);
    const cy = vertical ? -dy * 6 + (i % 2 ? 3 : -3) : y0 + fh * t;
    skullFace(ctx, cx, cy + Math.sin(time * 4 + i * 1.7) * 0.4, 2.5, 0.7, i % 2 ? U.bone : U.boneD);
  }
  // the pole with a cage-lantern of green fire and a black banner
  const pxp = -dx * (fw / 2 - 5) + (vertical ? x0 + 6 : 0), pyp = -dy * (fh / 2 - 5) + (vertical ? 0 : y0 + 6);
  const top = pyp - 28;
  beam(ctx, pxp, pyp, pxp, top, 1.3, U.woodD);
  const w1 = Math.sin(time * 5 + seed) * 1.6, w2 = Math.sin(time * 5 + seed - 1) * 2.2;
  const flag = [pxp, top + 3, pxp + 9, top + 3.6 + w1 * 0.4, pxp + 13, top + 2 + w2, pxp + 11, top + 7 + w1 * 0.3, pxp + 13.6, top + 12 + w2, pxp + 6, top + 10.4, pxp, top + 11];
  aFill(ctx, flag, '#1d1d22', 0.9);
  skullFace(ctx, pxp + 6, top + 7 + w1 * 0.3, 2, 0, U.boneD);
  const la = Math.sin(time * 2.4 + seed) * 0.25;
  const lx = pxp - 1 + Math.sin(la) * 4, ly = top + Math.cos(la) * 4;
  seg(ctx, pxp, top, lx, ly - 2, 0.7, U.iron);
  greenFlame(ctx, lx, ly + 2, 0.45, time, 3);
  ctx.strokeStyle = A_INK; ctx.lineWidth = 0.8; ctx.strokeRect(lx - 2.2, ly - 2.2, 4.4, 4.8);
  ctx.beginPath(); ctx.moveTo(lx, ly - 2.2); ctx.lineTo(lx, ly + 2.6); ctx.stroke();
  glow(ctx, lx, ly + 0.6, 1, 0.6);
  ctx.restore();

  // the coffin-lid drawbridge
  const open = state === 'docked' ? easeOutCubic(clamp01(phase)) : 0;
  coffinBridge(ctx, dir, sway, x0, y0, x1, y1, open, reach, time);
  if (hpPct < 0.65) {
    ctx.strokeStyle = A_INK; ctx.lineWidth = 1.3; ctx.beginPath();
    ctx.moveTo(x0 + 8, fy0 + 3); ctx.lineTo(x0 + 13, fy0 + 10); ctx.lineTo(x0 + 10, fy0 + 17);
    ctx.moveTo(x1 - 9 + sway, y0 + 6); ctx.lineTo(x1 - 15 + sway, y0 + 13);
    ctx.stroke();
  }
  if (hpPct < 0.35) {
    greenFlame(ctx, x1 - 10 + sway, y0 + 8, 0.9, time, 1);
    smoke(ctx, x1 - 8 + sway, y0 - 2, time, 3, 26);
  }
  ctx.restore();
}
function coffinBridge(ctx, dir, sway, x0, y0, x1, y1, open, reach, time) {
  const [dx, dy] = DIRV[dir];
  const L = Math.max(18, reach + 4), Lup = 18;
  const ang = open * Math.PI * 0.5;
  const along = Math.sin(ang), up = Math.cos(ang);
  const len = Lup + (L - Lup) * open;
  let hx, hy;
  if (dir === 'up') { hx = 0; hy = y0; } else if (dir === 'down') { hx = 0; hy = y1; } else if (dir === 'left') { hx = x0; hy = 0; } else { hx = x1; hy = 0; }
  hx += sway;
  const sx = -dy, sy = dx; // across the bridge
  const tx = dx * along, ty = dy * along - up; // along the bridge (per unit length), on screen
  const P = (u, w) => [hx + tx * len * u + sx * w, hy + ty * len * u + sy * w];
  // coffin outline: narrow at the hinge (foot), widest a third of the way, narrow at the head
  const shape = [[0, -8], [0.3, -12], [1, -7], [1, 7], [0.3, 12], [0, 8]];
  const pts = shape.flatMap(([u, w]) => P(u, w));
  if (open > 0.05) {
    ctx.strokeStyle = 'rgba(40, 40, 46, 0.9)'; ctx.lineWidth = 1.1; ctx.setLineDash([1.6, 1.4]);
    ctx.beginPath();
    for (const w of [-8, 8]) { const [ax, ay] = P(0, w), [bx, by] = P(1, w * 0.85); ctx.moveTo(ax - dx * 6, ay - dy * 6 - 10); ctx.lineTo(bx, by); }
    ctx.stroke(); ctx.setLineDash([]);
  }
  aFill(ctx, pts, open > 0.5 ? U.woodL : U.wood, 1.6);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)'; ctx.lineWidth = 0.8; ctx.beginPath();
  for (const w of [-4, 0, 4]) { const [ax, ay] = P(0.02, w), [bx, by] = P(0.98, w * 0.8); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); }
  ctx.stroke();
  if (open < 0.5) hatchAll(ctx, pts, 2, 0.35);
  // an iron cross on the lid, studs, bone handles
  const [c0x, c0y] = P(0.18, 0), [c1x, c1y] = P(0.85, 0), [c2x, c2y] = P(0.38, -7), [c3x, c3y] = P(0.38, 7);
  beam(ctx, c0x, c0y, c1x, c1y, 1.6, U.rust);
  beam(ctx, c2x, c2y, c3x, c3y, 1.6, U.rust);
  ctx.fillStyle = U.ironL;
  for (const [u, w] of [[0.1, -7], [0.1, 7], [0.6, -9.6], [0.6, 9.6], [0.92, -6], [0.92, 6]]) { const [qx, qy] = P(u, w); ctx.fillRect(qx - 0.6, qy - 0.6, 1.2, 1.2); }
  for (const w of [-10.5, 10.5]) { const [ax, ay] = P(0.45, w); knob(ctx, ax, ay, 1.2, U.bone); }
  void time;
}
/** The Charnel Spire's materials for the shared tower wreck (js/siegeTowerArt.js). */
const SPIRE_SKIN = {
  wood: U.wood, woodL: U.woodL, woodD: U.woodD, deck: U.deck, interior: '#15110d', dust: '150, 152, 138',
  clad(ctx, Q, s, R, time, torn) {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)'; ctx.lineWidth = 0.7; ctx.beginPath();
    for (let u = 0.125; u < 1; u += 0.125) { ctx.moveTo(...Q(u, 0)); ctx.lineTo(...Q(u, 1)); }
    ctx.stroke();
    for (const v of [0.06, 0.94]) beam(ctx, ...Q(0.02, v), ...Q(0.98, v), 1.8, U.boneD);
    const [ax, ay] = Q(0, 0.5), [bx, by] = Q(1, 0.5);
    const r = Math.max(1.6, Math.min(2.8, Math.hypot(bx - ax, by - ay) / 15));
    for (let i = 0; i < 6; i++) {
      const u = 0.1 + (i / 5) * 0.8;
      if (Math.abs(u - 0.5) < 0.1) continue;
      if (torn && (i + s) % 3 === 0) continue; // knocked off
      const [cx, cy] = Q(u, 0.5);
      if ((i + s) % 2) { beam(ctx, cx - r, cy - r, cx + r, cy + r, 0.9, U.boneD); beam(ctx, cx - r, cy + r, cx + r, cy - r, 0.9, U.bone); }
      else skullFace(ctx, cx, cy, r, 0, s % 2 ? U.boneD : U.bone);
    }
    aFill(ctx, [...Q(0.47, 0.3), ...Q(0.53, 0.3), ...Q(0.53, 0.7), ...Q(0.47, 0.7)], '#0c0a08', 0.6);
    const [mx, my] = Q(0.5, 0.5);
    glow(ctx, mx, my, 0.6, 0.35 + Math.sin(time * 2.5 + s) * 0.15);
    void R;
  },
  deckTop(ctx, Q) {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)'; ctx.lineWidth = 0.7; ctx.beginPath();
    for (let v = 0.12; v < 1; v += 0.12) { ctx.moveTo(...Q(0, v)); ctx.lineTo(...Q(1, v)); }
    ctx.stroke();
  },
  deckEnd(ctx, Q) {
    aFill(ctx, [...Q(0, 0), ...Q(1, 0), ...Q(1, 0.18), ...Q(0, 0.18)], U.deck, 0.9);
    // the rib-spike parapet, splayed
    for (let u = 0.08; u < 0.95; u += 0.14) {
      const [x0, y0] = Q(u, 0.02), [x1, y1] = Q(u + 0.05, -0.16);
      inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2 + 1.5, (y0 + y1) / 2 - 1.5, x1, y1); }, 1.2, (u * 100 | 0) % 28 < 14 ? U.bone : U.boneD);
    }
  },
  post(ctx, x0, y0, x1, y1) {
    beam(ctx, x0, y0, x1, y1, 2.6, U.boneS);
    knob(ctx, x1, y1, 1.6, U.boneD); // the snapped end of a long bone
    seg(ctx, x1 - 1, y1 - 0.2, x1 + 0.6, y1 - 2.2, 0.9, U.bone, 'round');
  },
  wheel(ctx, x, y, r, squash) { boneWheel(ctx, x, y, r, 0, squash); },
  wheelFlat(ctx, x, y) {
    ctx.beginPath(); ctx.ellipse(x, y, 6.5, 3.2, 0.2, 0, TAU);
    ctx.fillStyle = U.woodD; ctx.fill(); ctx.strokeStyle = A_INK; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.strokeStyle = U.boneD; ctx.lineWidth = 0.8; ctx.beginPath();
    for (let i = 0; i < 3; i++) { const a = i * 1.05 + 0.3; ctx.moveTo(x - Math.cos(a) * 5.4, y - Math.sin(a) * 2.6); ctx.lineTo(x + Math.cos(a) * 5.4, y + Math.sin(a) * 2.6); }
    ctx.stroke();
  },
  debris(ctx, x, y, ang, i) {
    if (i % 4 === 0) { skullFace(ctx, x, y, 2.6, 0, U.bone); return; }
    const L = 4 + (i % 3) * 2;
    if (i % 2) boneSeg(ctx, x - Math.cos(ang) * L, y - Math.sin(ang) * L, x + Math.cos(ang) * L, y + Math.sin(ang) * L, 1.5, U.bone);
    else { ctx.save(); ctx.translate(x, y); ctx.rotate(ang); aFill(ctx, rect(-L, -1.3, L * 2, 2.6), U.woodL, 0.8); ctx.restore(); }
  },
  bridge(ctx, x, y, ang) {
    // the coffin-lid drawbridge, thrown clear
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    const lid = [-5, -11, 5, -11, 7, -5, 4.5, 11, -4.5, 11, -7, -5];
    aFill(ctx, lid, U.wood, 1.3);
    hatchAll(ctx, lid, 2, 0.3);
    seg(ctx, 0, -8, 0, 7, 1.8, U.iron, 'butt'); seg(ctx, -3.5, -3.5, 3.5, -3.5, 1.8, U.iron, 'butt');
    ctx.fillStyle = U.ironL;
    for (const [sx, sy] of [[-4, -9], [4, -9], [-3.6, 9], [3.6, 9]]) ctx.fillRect(sx - 0.5, sy - 0.5, 1, 1);
    ctx.restore();
  },
  flag(ctx, x, y, ang) {
    // the black skull banner on its broken pole
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    seg(ctx, -12, 0, 4, 0, 2.6, A_INK, 'butt'); seg(ctx, -12, 0, 4, 0, 1.4, U.boneD, 'butt');
    const b = [4, -1, 14, -2, 12, 2.5, 15, 7, 4, 6];
    aFill(ctx, b, U.shroudD, 0.9);
    ctx.restore();
    skullFace(ctx, x + Math.cos(ang) * 9 - Math.sin(ang) * 2.5, y + Math.sin(ang) * 9 + Math.cos(ang) * 2.5, 1.8, 0, U.boneD);
  },
  pole(ctx, x0, y0, x1, y1, time) {
    beam(ctx, x0, y0, x1, y1, 1.4, U.boneD);
    // the cage-lantern of green fire swinging off the top
    const sw = Math.sin(time * 4) * 1.5, lx = x1 + sw, ly = y1 + 4;
    seg(ctx, x1, y1, lx, ly - 2, 0.7, U.iron);
    aFill(ctx, [lx - 2, ly - 2.2, lx + 2, ly - 2.2, lx + 1.6, ly + 2.4, lx - 1.6, ly + 2.4], 'rgba(40, 60, 50, 0.9)', 0.9);
    glow(ctx, lx, ly, 1, 0.9);
  },
  fire: greenFlame,
  smoke(ctx, x, y, time, off) { smoke(ctx, x, y, time, 4, 26, off * 0.1); },
};

export const UNDEAD_SIEGE_NOTES = {
  ladder: [
    'Bone Ladder: the rails are long bones knuckled end to end and bound with sinew at every joint; the rungs are ribs, with every third one a forearm. A skull with lit eyes is lashed to the top rung.',
    'Two skeletal hands at the top claw at the air while it is carried, then close over the parapet as it docks; the bones knit together with a green flash and a puff of dust.',
    'A green light runs up each rail all the time (the magic holding it together); it creaks slowly and shivers under climbers. Same footprint, height, shadow and swing-up as the human/orc ladders.',
    'Damage: ribs drop out below 60% HP, a rail section is gone below 30% and the break burns with grave-fire. Destroyed: it falls apart into a heap of bones with a skull in it.',
  ],
  ram: [
    'REVISED: the log now hangs INSIDE the ribcage from every side. The ribs and shroud cover it; you see it only through the open end facing you and where the horned head sticks out toward the wall. The north view is unchanged.',
    'Ossuary Ram: the ribcage of some huge dead beast mounted on a black cart bed. Five rib arches over a vertebra spine (which droops off the back like a tail), black shroud cloth hanging between the ribs, wheels with bone spokes.',
    'The log swings on chains from the spine and ends in a great horned skull capped in iron, whose eye sockets flare green on each blow. The strike uses the same pendulum and the same wall-contact rule as the Tortoise, so it lands exactly on the wall.',
    'Seen from behind (attacking a south wall), the open end shows two skeleton pushers inside. Grave-lanterns swing at the front corners and mist trails under it while it rolls.',
    'Damage: the shroud tears open and a rib snaps below 60% HP, it burns green below 40%. Destroyed: the ribcage caves in, ribs splay flat, the skull lies on the log, green fire.',
  ],
  tower: [
    'Charnel Spire: the same height rule and storeys as the Belfry (deck level with the rampart, a 30px face hanging to the ground), but in black timber clad like an ossuary: a row of skulls on every storey (some with lit eyes), crossed long bones between them, a green-lit arrow slit in the middle.',
    'Bone corner posts, a long bone laid across each storey line, and a parapet of curved rib spikes. The tall pole carries a black skull banner and a swinging iron cage-lantern of green fire. The crew are skulls peeking over the edge.',
    'The drawbridge is a coffin lid with an iron cross, studs and bone handles: it stands up while rolling, then swings down onto the rampart.',
    'Seen from behind, the open back shows a bone ladder and a skeleton climbing it. Mist rolls around the wheels while it moves. Damage knocks skulls off (65%), then it leans and burns green (35%).',
    'REVISED wreck (same as the Belfry\'s, in bone and black timber): it collapses. The tower shudders, the upper storeys tip over away from the wall with the lantern pole, and smash flat into two broken chunks still clad in skulls and crossed bones, with a dust burst and flying bones. The coffin-lid bridge and the skull banner are thrown past them. The bottom storey stays standing as a charred stump with snapped bone posts, one wheel knocked off, and it all burns green.',
  ],
};
