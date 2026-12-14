// js/siegeLadderRamArt.js
// Assault ladders and battering rams (human + orc), used by every art style.
// Same rules as the woodcut castle and the siege towers: tops of walls sit at their map position,
// height shows through faces hanging south, a light from the north-west (west sides hatched,
// shadows thrown to the south-east), and shadows that drift away from anything raised.
// Engines keep the sim's footprints and inputs: dir points at the wall, states
// approach / docked (ladder) / attack (ram) / destroyed, phase 0..1 for the ram's swing.

import { WOODCUT_KIT } from './woodcutArt.js';

const { TAU, A_INK, A_OR, A_GULES, A_AZURE, trace, seg, aFill, aHatch, aXHatch, easeOutCubic, easeInCubic } = WOODCUT_KIT;

const ALL = 9999;
const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const H = {
  wood: '#9a6b3c', woodL: '#c09058', woodD: '#6b4524', hide: '#8a6a48', hideL: '#a58260', hideD: '#6a4d33',
  iron: '#5d646b', ironL: '#9aa2aa', rope: '#c8ae7e',
};
const O = {
  wood: '#7a5530', woodL: '#9a7044', woodD: '#4e3620', hide: '#6f6a3a', hideD: '#4f4b28', hide2: '#8a6a48',
  iron: '#4a4a4e', ironL: '#6d6d72', rust: '#7b4a2a', rope: '#b39a62', bone: '#e9dfc2', boneD: '#c9bc98',
  dark: '#22170d', skin: '#6f8f3a', skinD: '#4d6a28', rag: '#3a3026',
};

// ------------------------------------------------------------------ shared bits
function rng(seed) {
  let s = (Math.imul(seed | 0, 2654435761) >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const clamp01 = (v) => Math.max(0, Math.min(1, v));
function hatchAll(ctx, pts, gap = 1.8, alpha = 0.45) { aHatch(ctx, pts, ALL, gap, alpha); }
function beam(ctx, x1, y1, x2, y2, w, color) {
  seg(ctx, x1, y1, x2, y2, w + 1.5, A_INK, 'round');
  seg(ctx, x1, y1, x2, y2, w, color, 'round');
}
/** local engine frame → screen: a toward the wall, b across, z up (ground at the map position) */
function view(dir, leanX = 0, lift = 0, aOff = 0) {
  const [dx, dy] = DIRV[dir] || DIRV.up;
  return {
    dx, dy,
    p: (a, b, z) => [(a + aOff) * dx - b * dy + leanX * z, (a + aOff) * dy + b * dx - z - lift],
    n: (na, nb) => [na * dx - nb * dy, na * dy + nb * dx], // plan normal of a local direction
  };
}
function poly(v, pts) { const out = []; for (const [a, b, z] of pts) out.push(...v.p(a, b, z)); return out; }
/** long south-east shadow of an axis-aligned plan box of height h */
function boxShadow(ctx, v, a0, a1, b0, b1, h, alpha = 0.2) {
  const c = [v.p(a0, b0, 0), v.p(a1, b1, 0)];
  const x0 = Math.min(c[0][0], c[1][0]), x1 = Math.max(c[0][0], c[1][0]);
  const y0 = Math.min(c[0][1], c[1][1]), y1 = Math.max(c[0][1], c[1][1]);
  const ox = h * 0.5, oy = h * 0.22;
  const sh = [x0, y1, x1, y1, x1 + ox, y1 + oy, x1 + ox, y0 + oy, x1, y0, x0 + ox * 0.2, y0];
  trace(ctx, sh); ctx.fillStyle = `rgba(23, 17, 10, ${alpha})`; ctx.fill();
  aXHatch(ctx, sh, ALL, 2.4, 0.26);
}
function spoked(ctx, x, y, r, rot, squash, rim = H.iron, wood = H.woodD, spokes = 6, broken = -1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(squash, 1);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = wood; ctx.fill();
  ctx.strokeStyle = A_INK; ctx.lineWidth = 1.5 / squash; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r - 1.4, 0, TAU); ctx.strokeStyle = rim; ctx.lineWidth = 1 / squash; ctx.stroke();
  if (squash > 0.5) {
    ctx.strokeStyle = A_INK; ctx.lineWidth = 0.85; ctx.beginPath();
    for (let i = 0; i < spokes; i++) {
      const a = rot + (i / spokes) * TAU, l = i === broken ? r * 0.4 : r - 1;
      ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * l, Math.sin(a) * l);
    }
    ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(0, 0, 1.5, 0, TAU); ctx.fillStyle = H.ironL; ctx.fill(); ctx.strokeStyle = A_INK; ctx.lineWidth = 0.7; ctx.stroke();
  ctx.restore();
}
function logSlice(ctx, x, y, r, rot, squash) {
  ctx.save(); ctx.translate(x, y); ctx.scale(squash, 1); ctx.rotate(rot);
  const pts = [];
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, rr = r * (i === 3 ? 0.82 : i === 7 ? 0.9 : 1); pts.push(Math.cos(a) * rr, Math.sin(a) * rr); }
  aFill(ctx, pts, O.woodL, 1.4 / squash);
  ctx.strokeStyle = 'rgba(23, 17, 10, 0.5)'; ctx.lineWidth = 0.6;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.6, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 1.1, 0, TAU); ctx.fillStyle = A_INK; ctx.fill();
  ctx.restore();
}
function flame(ctx, x, y, s, time, i) {
  const f = 0.75 + Math.sin(time * 17 + i * 2.1) * 0.15 + Math.sin(time * 29 + i) * 0.1;
  for (const [k, col] of [[1, '#e0662a'], [0.6, '#f4c04a']]) {
    const h = 9 * s * f * k, w = 3.2 * s * k;
    trace(ctx, [x - w, y, x - w * 0.6, y - h * 0.45, x + Math.sin(time * 9 + i) * 1.2, y - h, x + w * 0.7, y - h * 0.4, x + w, y]);
    ctx.fillStyle = col; ctx.fill();
    if (k === 1) { ctx.strokeStyle = A_INK; ctx.lineWidth = 0.7; ctx.stroke(); }
  }
}
function smoke(ctx, x, y, time, n, rise, off = 0) {
  for (let i = 0; i < n; i++) {
    const k = (time * 0.55 + i / n + off) % 1;
    ctx.beginPath(); ctx.arc(x + k * 6 + Math.sin(k * 6 + i) * 2, y - k * rise, 2.4 + k * 5, 0, TAU);
    ctx.fillStyle = `rgba(58, 50, 42, ${(0.42 * (1 - k)).toFixed(2)})`; ctx.fill();
  }
}
function dust(ctx, x, y, k, spread = 10, color = '160, 138, 100') {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3;
    ctx.beginPath(); ctx.arc(x + Math.cos(a) * k * spread, y + Math.sin(a) * k * spread * 0.5, 1.8 + k * 3, 0, TAU);
    ctx.fillStyle = `rgba(${color}, ${(0.55 * (1 - k)).toFixed(2)})`; ctx.fill();
  }
}
function heater(ctx, x, y, s, field, charge, flip = false) {
  ctx.save(); ctx.translate(x, y); if (flip) ctx.rotate(Math.PI);
  aFill(ctx, [-3.4 * s, -3.6 * s, 3.4 * s, -3.6 * s, 3.4 * s, 0, 0, 4.4 * s, -3.4 * s, 0], field, 0.9);
  aFill(ctx, [-0.8 * s, -3.6 * s, 0.8 * s, -3.6 * s, 0.8 * s, 3.4 * s, -0.8 * s, 3.4 * s], charge, 0.4);
  ctx.restore();
}
function gobHead(ctx, x, y, r, helm) {
  aFill(ctx, [x - r * 0.6, y, x - r * 2.1, y - r * 0.5, x - r * 0.4, y - r * 0.6], O.skinD, 0.6);
  aFill(ctx, [x + r * 0.6, y, x + r * 2.1, y - r * 0.5, x + r * 0.4, y - r * 0.6], O.skinD, 0.6);
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = helm ? O.ironL : O.skin; ctx.fill();
  ctx.strokeStyle = A_INK; ctx.lineWidth = 0.8; ctx.stroke();
}

// ================================================================== LADDERS
/**
 * drawWoodcutLadder(ctx, x, y, opts)
 *   faction 'human'|'ork', dir (toward the wall), state 'approach' (carried) | 'docked' | 'destroyed',
 *   raise 0..1 (swing-up after docking; in game = min(1, dockT / 0.45)), load 0..3 (climbers on it),
 *   edge: local distance from the ladder's centre to the wall's outer edge (sim: 24 for 'up', 20 otherwise),
 *   hpPct, time, seed
 */
export function drawWoodcutLadder(ctx, x, y, opts = {}) {
  const { faction = 'human', dir = 'up', state = 'docked', raise = 1, load = 0, hpPct = 1, time = 0, seed = 1 } = opts;
  const ork = faction === 'ork';
  ctx.save();
  ctx.translate(x, y);
  if (state === 'destroyed' || hpPct <= 0) { ladderWreck(ctx, dir, ork, time, seed); ctx.restore(); return; }
  const v = view(dir);
  const [dx, dy] = DIRV[dir];
  const px = -dy, py = dx;
  const L = ork ? 27 : 26;          // half length
  const hw = ork ? 9.5 : 8.5;       // half width between rails
  const carried = state === 'approach';
  const k = carried ? 0 : easeOutCubic(clamp01(raise));
  const R = rng(seed * 17 + 3);
  // geometry samples along the ladder, u: 0 foot → 1 top
  const N = 14;
  // lateral wobble: human ladders tremble under load; orc ladders never stop swaying
  const wob = (u) => {
    let w = Math.sin(time * 24 + seed) * load * 0.35 * Math.sin(Math.PI * u);
    if (ork) w += (Math.sin(time * 2.7 + seed) * 2 + Math.sin(time * 7.3) * 0.7) * Math.pow(u, 1.6) * (carried ? 0.3 : 1) + Math.sin(time * 19) * load * 0.35 * u;
    return w;
  };
  const sag = ork ? 3 + Math.sin(time * 9 + seed) * 1.4 : 0.8;
  const step = carried ? Math.abs(Math.sin(time * 5 + seed)) * 1.2 : 0;
  // lift (screen offset of something held up) and z (true height, for the shadow)
  const lift = (u) => (8 + step - sag * Math.sin(Math.PI * u)) * (1 - k);
  const zOf = (u) => (8 + step - sag * Math.sin(Math.PI * u)) * (1 - k) + 16 * u * k;
  const jit = ork ? Array.from({ length: N + 1 }, () => [(R() - 0.5) * 1.6, (R() - 0.5) * 1.6]) : null;
  const pt = (u, b, i) => {
    const a = -L + 2 * L * u;
    const [sx, sy] = v.p(a, b + wob(u), 0);
    const j = jit && i !== undefined ? jit[i][b < 0 ? 0 : 1] : 0;
    return [sx + px * j, sy + py * j - lift(u)];
  };
  const rail = (b, u0 = 0, u1 = 1, cut = 1) => {
    const out = [];
    for (let i = 0; i <= N; i++) { const u = u0 + (u1 - u0) * (i / N); if (u > cut) break; out.push(pt(u, b, Math.round(u * N))); }
    return out;
  };
  // shadow: the ladder's shadow drifts SE in proportion to height: that gap is the height cue
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(23, 17, 10, 0.32)';
  ctx.lineWidth = 3;
  for (const b of [-hw, hw]) {
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const u = i / N, a = -L + 2 * L * u, z = zOf(u);
      const [sx, sy] = v.p(a, b, 0);
      ctx[i ? 'lineTo' : 'moveTo'](sx + z * 0.62, sy + z * 0.3);
    }
    ctx.stroke();
  }
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 1; i < 8; i++) {
    const u = i / 8, a = -L + 2 * L * u, z = zOf(u);
    const [s0x, s0y] = v.p(a, -hw, 0), [s1x, s1y] = v.p(a, hw, 0);
    ctx.moveTo(s0x + z * 0.62, s0y + z * 0.3); ctx.lineTo(s1x + z * 0.62, s1y + z * 0.3);
  }
  ctx.stroke();
  ctx.restore();
  if (!carried && k > 0.95) {
    // foot dug in: scuffed earth
    const [fx, fy] = pt(0, 0);
    ctx.beginPath(); ctx.ellipse(fx, fy + 1, 9, 3, 0, 0, TAU); ctx.fillStyle = 'rgba(90, 70, 44, 0.35)'; ctx.fill();
  }
  if (!carried && raise < 1 && raise > 0.7) { const [tx, ty] = pt(1, 0); dust(ctx, tx, ty, (raise - 0.7) / 0.3, 8); }

  if (ork) orkLadderBody(ctx, pt, rail, hw, hpPct, time, seed, R, carried);
  else humanLadderBody(ctx, pt, rail, hw, hpPct, time, seed, carried, k, dx, dy);
  ctx.restore();
}

function strokeRail(ctx, pts, w, color) {
  if (pts.length < 2) return;
  for (const [lw, col] of [[w + 1.6, A_INK], [w, color]]) {
    ctx.beginPath(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    pts.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
    ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke();
  }
}

function humanLadderBody(ctx, pt, rail, hw, hpPct, time, seed, carried, k, dx, dy) {
  // rungs first (behind the rails), every one dressed and pegged
  const rungs = 9;
  for (let i = 0; i < rungs; i++) {
    if (hpPct < 0.6 && i === 4) continue;
    if (hpPct < 0.3 && i === 6) continue;
    const u = 0.06 + (i / (rungs - 1)) * 0.88;
    const [ax, ay] = pt(u, -hw), [bx, by] = pt(u, hw);
    beam(ctx, ax, ay, bx, by, 1.8, H.woodL);
  }
  const broken = hpPct < 0.3 ? 0.55 : 1;
  strokeRail(ctx, rail(-hw), 2.6, H.wood);
  strokeRail(ctx, rail(hw, 0, 1, broken), 2.6, H.wood);
  if (broken < 1) { // snapped rail: the upper piece hangs on by the rungs
    const up = rail(hw, 0.62, 1);
    strokeRail(ctx, up, 2.6, H.wood);
    const [sx, sy] = pt(0.55, hw), [tx, ty] = pt(0.62, hw);
    ctx.strokeStyle = A_INK; ctx.lineWidth = 0.9; ctx.beginPath();
    ctx.moveTo(sx, sy); ctx.lineTo(sx + 1.5, sy - 1.5); ctx.moveTo(tx, ty); ctx.lineTo(tx - 1.6, ty + 1.2); ctx.stroke();
  }
  // west rail in shade
  ctx.save(); ctx.globalAlpha = 0.5;
  const shadeRail = rail(dx > 0 || dy < 0 ? -hw : hw);
  strokeRail(ctx, shadeRail, 1, 'rgba(23, 17, 10, 0.5)');
  ctx.restore();
  // rope lashings on alternate rungs
  ctx.strokeStyle = H.rope; ctx.lineWidth = 0.9; ctx.beginPath();
  for (let i = 0; i < 9; i += 2) {
    const u = 0.06 + (i / 8) * 0.88;
    for (const b of [-hw, hw]) { const [x, y] = pt(u, b); ctx.moveTo(x - 1.4, y - 1.2); ctx.lineTo(x + 1.4, y + 1.2); }
  }
  ctx.stroke();
  if (hpPct < 0.6) {
    const [x, y] = pt(0.3, -hw);
    ctx.strokeStyle = A_INK; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 2, y - 2); ctx.lineTo(x + 1, y + 1); ctx.lineTo(x - 1, y + 3); ctx.stroke();
  }
  // iron hooks curling over the parapet, iron-shod feet
  for (const b of [-hw, hw]) {
    const [x0, y0] = pt(1, b), [x1, y1] = pt(0.9, b);
    const fx = x0 - x1, fy = y0 - y1, fl = Math.hypot(fx, fy) || 1;
    const ux = fx / fl, uy = fy / fl;
    ctx.beginPath(); ctx.lineCap = 'round';
    ctx.moveTo(x0, y0); ctx.lineTo(x0 + ux * 5, y0 + uy * 5);
    ctx.quadraticCurveTo(x0 + ux * 8 - uy * 0, y0 + uy * 8, x0 + ux * 6.5 + uy * 2.5 * 0 - (b < 0 ? 0 : 0), y0 + uy * 6.5 + 2.6);
    ctx.strokeStyle = A_INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = H.ironL; ctx.lineWidth = 1.6; ctx.stroke();
    const [fx0, fy0] = pt(0, b);
    ctx.beginPath(); ctx.arc(fx0, fy0, 1.6, 0, TAU); ctx.fillStyle = H.iron; ctx.fill(); ctx.strokeStyle = A_INK; ctx.lineWidth = 0.7; ctx.stroke();
  }
  // a gules pennon tied to the top of one rail: it flutters above the wall
  const [px0, py0] = pt(0.96, -hw);
  const wv = Math.sin(time * 7 + seed) * 1.6;
  ctx.beginPath(); ctx.moveTo(px0, py0); ctx.lineTo(px0, py0 - 7); ctx.strokeStyle = A_INK; ctx.lineWidth = 1.1; ctx.stroke();
  aFill(ctx, [px0, py0 - 7, px0 + 8, py0 - 6 + wv * 0.4, px0 + 5, py0 - 4.4, px0 + 8, py0 - 2.6 + wv, px0, py0 - 3.4], A_GULES, 0.7);
}

function orkLadderBody(ctx, pt, rail, hw, hpPct, time, seed, R, carried) {
  // uneven rungs: planks, bones and one spear shaft, all at odd angles; a couple missing
  const us = [0.07, 0.17, 0.25, 0.38, 0.47, 0.58, 0.66, 0.79, 0.9];
  us.forEach((u, i) => {
    if (i === 5 || (hpPct < 0.6 && i === 2) || (hpPct < 0.3 && i === 7)) return;
    const t0 = (R() - 0.5) * 0.08, t1 = (R() - 0.5) * 0.08;
    const [ax, ay] = pt(u + t0, -hw - 1), [bx, by] = pt(u + t1, hw + 1.5);
    const kind = i % 4 === 1 ? 'bone' : i === 6 ? 'spear' : 'plank';
    if (kind === 'bone') {
      beam(ctx, ax, ay, bx, by, 1.6, O.bone);
      for (const [x, y] of [[ax, ay], [bx, by]]) { ctx.beginPath(); ctx.arc(x, y, 1.6, 0, TAU); ctx.fillStyle = O.bone; ctx.fill(); ctx.strokeStyle = A_INK; ctx.lineWidth = 0.6; ctx.stroke(); }
    } else if (kind === 'spear') {
      beam(ctx, ax - (bx - ax) * 0.2, ay - (by - ay) * 0.2, bx + (bx - ax) * 0.25, by + (by - ay) * 0.25, 1.2, O.woodD);
      const tx = bx + (bx - ax) * 0.25, ty = by + (by - ay) * 0.25;
      const ux = (bx - ax), uy = (by - ay), ul = Math.hypot(ux, uy) || 1;
      aFill(ctx, [tx - uy / ul * 1.6, ty + ux / ul * 1.6, tx + ux / ul * 4, ty + uy / ul * 4, tx + uy / ul * 1.6, ty - ux / ul * 1.6], O.ironL, 0.6);
    } else beam(ctx, ax, ay, bx, by, 2, i % 2 ? O.woodL : O.wood);
  });
  // rails: one crooked branch the whole way, the other two pieces spliced with rope
  strokeRail(ctx, rail(-hw), 2.8, O.wood);
  strokeRail(ctx, rail(hw, 0, 0.56), 2.4, O.woodL);
  strokeRail(ctx, rail(hw + 1.6, 0.44, 1), 2.2, O.woodD);
  ctx.strokeStyle = O.rope; ctx.lineWidth = 1; ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const u = 0.46 + i * 0.022;
    const [x0, y0] = pt(u, hw - 1.5), [x1, y1] = pt(u + 0.015, hw + 3);
    ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
  }
  ctx.stroke();
  // branch stubs on the crooked rail
  for (const u of [0.3, 0.72]) { const [x, y] = pt(u, -hw); beam(ctx, x, y, x - 2.5, y - 2.6, 1, O.wood); }
  // top: a bent iron grapnel and a skull lashed on
  const [tx, ty] = pt(1, 0), [t2x, t2y] = pt(0.92, 0);
  const ux = tx - t2x, uy = ty - t2y, ul = Math.hypot(ux, uy) || 1;
  const fx = ux / ul, fy = uy / ul;
  const [lx, ly] = pt(1, -hw), [rx, ry] = pt(1, hw + 1.6);
  beam(ctx, lx, ly, rx, ry, 1.6, O.woodD);
  for (const s of [-1, 0, 1]) {
    const bx = tx - fy * s * 5, by = ty + fx * s * 5;
    ctx.beginPath(); ctx.lineCap = 'round';
    ctx.moveTo(bx, by); ctx.lineTo(bx + fx * 5, by + fy * 5); ctx.lineTo(bx + fx * 6 - fy * s * 2.5, by + fy * 6 + fx * s * 2.5 + 2);
    ctx.strokeStyle = A_INK; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.strokeStyle = O.rust; ctx.lineWidth = 1.3; ctx.stroke();
  }
  const [sx, sy] = pt(0.86, -hw - 2.5);
  ctx.beginPath(); ctx.arc(sx, sy, 2.6, 0, TAU); ctx.fillStyle = O.bone; ctx.fill(); ctx.strokeStyle = A_INK; ctx.lineWidth = 0.8; ctx.stroke();
  ctx.fillStyle = A_INK; ctx.fillRect(sx - 1.5, sy - 0.6, 1.1, 1.1); ctx.fillRect(sx + 0.4, sy - 0.6, 1.1, 1.1);
  // a rag tied on, and the foot of the short rail propped on a rock
  const wv = Math.sin(time * 6 + seed) * 1.5;
  const [qx, qy] = pt(0.97, hw + 1.6);
  aFill(ctx, [qx, qy, qx + 6, qy + 1 + wv, qx + 4, qy + 3, qx + 7, qy + 5 + wv, qx, qy + 3.4], A_GULES, 0.6);
  if (!carried) { const [fx0, fy0] = pt(0, hw); aFill(ctx, [fx0 - 3, fy0 + 2, fx0 - 2, fy0 - 1.4, fx0 + 2, fy0 - 2, fx0 + 3.6, fy0 + 1.6], '#9b9384', 0.8); }
  // a rung shaken loose now and then
  if (!carried) {
    const T = 3.1, t = time / T + seed * 0.3, ci = Math.floor(t), f = t - ci;
    if (f < 0.3) {
      const r2 = rng(ci * 7 + seed);
      const u = 0.3 + r2() * 0.5;
      const [x0, y0] = pt(u, hw);
      const kk = f / 0.3;
      ctx.save(); ctx.globalAlpha = 1 - kk * 0.6; ctx.translate(x0 + kk * 8, y0 + kk * kk * 22); ctx.rotate(kk * 6);
      aFill(ctx, [-4, -1, 4, -1, 4, 1, -4, 1], O.woodL, 0.7);
      ctx.restore();
    }
  }
  if (hpPct < 0.35) { const [x, y] = pt(0.4, 0); flame(ctx, x, y, 0.7, time, 3); }
}

function ladderWreck(ctx, dir, ork, time, seed) {
  // the ladder was shoved off the wall and fell back onto the ground, broken in two
  const [dx, dy] = DIRV[dir] || DIRV.up;
  const px = -dy, py = dx;
  const R = rng(seed * 13 + 2);
  const P = (a, b) => [a * dx + b * px, a * dy + b * py];
  ctx.beginPath(); ctx.ellipse(-dx * 26, -dy * 26 + 3, 30, 14, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.16)'; ctx.fill();
  const piece = (a0, a1, off, rot) => {
    const c = Math.cos(rot), s = Math.sin(rot);
    const T = (a, b) => { const aa = a * c - b * s, bb = a * s + b * c; return P(aa + off[0], bb + off[1]); };
    for (let a = a0 + 3; a < a1 - 1; a += 6.5) { const [x0, y0] = T(a, -8), [x1, y1] = T(a, 8); beam(ctx, x0, y0, x1, y1, 1.6, ork && (a | 0) % 3 === 0 ? O.bone : (ork ? O.woodL : H.woodL)); }
    for (const b of [-8.5, 8.5]) { const [x0, y0] = T(a0, b), [x1, y1] = T(a1, b); beam(ctx, x0, y0, x1, y1, 2.4, ork ? O.wood : H.wood); }
    const [ex, ey] = T(a1, 0);
    aFill(ctx, [ex - 2, ey - 2, ex + 3, ey - 1, ex, ey + 1, ex + 3, ey + 2.6, ex - 2, ey + 2], ork ? O.woodL : H.woodL, 0.6);
  };
  piece(-26, 2, [-34, 0], 0.12);
  piece(-24, 0, [-4, 4], -0.35);
  for (let i = 0; i < 4; i++) {
    const [x, y] = P(-30 + R() * 40, (R() - 0.5) * 28);
    ctx.save(); ctx.translate(x, y); ctx.rotate(R() * Math.PI);
    aFill(ctx, [-4, -0.9, 4, -0.9, 4, 0.9, -4, 0.9], ork ? O.woodL : H.woodL, 0.6); ctx.restore();
  }
  const [hx, hy] = P(4, -10);
  ctx.beginPath(); ctx.arc(hx, hy, 3, 0.2, Math.PI * 1.5); ctx.strokeStyle = A_INK; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.strokeStyle = ork ? O.rust : H.ironL; ctx.lineWidth = 1.3; ctx.stroke();
  if (ork) { const [sx, sy] = P(-50, 9); ctx.beginPath(); ctx.arc(sx, sy, 2.6, 0, TAU); ctx.fillStyle = O.bone; ctx.fill(); ctx.strokeStyle = A_INK; ctx.lineWidth = 0.8; ctx.stroke(); }
}

// ================================================================== RAMS
/** ram swing along its axis for the attack phase (hit at 0.62, like the game) */
function swing(p, ork) {
  const back = ork ? 10 : 8;
  if (p < 0.45) return -back * easeOutCubic(p / 0.45);
  if (p < 0.62) { const t = (p - 0.45) / 0.17; return -back + (back + 3) * t * t; }
  const t = (p - 0.62) / 0.38;
  return ork ? 3 * (1 - t) * Math.cos(t * Math.PI * 3) : 3 * (1 - easeOutCubic(t));
}

/**
 * drawWoodcutRam(ctx, x, y, opts)
 *   faction, dir (toward the gate), state 'approach' | 'attack' | 'destroyed', phase 0..1 (attack cycle),
 *   reach: plan distance from the ram's centre to the wall's contact line (south faces: the foot of the
 *          stone face; other sides: the wall's outer edge), faceH: height of the visible stone face at
 *          the contact (default WALL face on 'up', 0 elsewhere), hpPct, time, seed,
 *   probe: optional object; receives { front: [x, y], z } = the head's striking point on screen
 */
export function drawWoodcutRam(ctx, x, y, opts = {}) {
  const { faction = 'human' } = opts;
  ctx.save();
  ctx.translate(x, y);
  if (faction === 'ork') orkBasher(ctx, opts); else tortoise(ctx, opts);
  ctx.restore();
  if (opts.probe && opts.probe.front) { opts.probe.front[0] += x; opts.probe.front[1] += y; }
}

/** the rig's bounce after a blow: 0 at the hit itself (so the head's furthest reach IS the hit), up fast, then settling */
function bounceOf(state, p) {
  if (state !== 'attack' || p <= 0.62 || p >= 0.84) return 0;
  return Math.sin(Math.PI * Math.sqrt((p - 0.62) / 0.22));
}

/**
 * How far toward the wall the head's striking point shows ON SCREEN, relative to the log's rest tip:
 * the head rides z above the ground, which lifts it on screen (away from a north wall, up a south face).
 */
function headAdvance(dir, q, front) {
  const a = q.s + front + q.rec;
  if (dir === 'down') return a - q.z - q.lift;
  if (dir === 'up') return a + q.z + q.lift;
  return a + q.lean * q.z * DIRV[dir][0];
}
const _maxAdv = new Map();
/**
 * Where the log's tip rests (tip0) so that the head's furthest reach over the whole swing lands on the
 * wall on screen: on the outer edge line (north, east, west) or half-way up the stone face (south).
 * The rig slides along its axis (shift) when the log would be too short or too long.
 *   pose(p) -> { s, z, lift, rec, lean } is the painter's own attack animation.
 */
function strikeGeometry(key, dir, reach, faceH, front, pose, tipMin, tipMax) {
  const k = `${key}|${dir}`;
  let G = _maxAdv.get(k);
  if (G === undefined) {
    G = -Infinity;
    for (let i = 0; i <= 200; i++) G = Math.max(G, headAdvance(dir, pose(i / 200), front));
    _maxAdv.set(k, G);
  }
  const target = dir === 'up' ? reach + faceH * 0.5 : reach + 1;
  const want = target - G;
  const tip0 = Math.max(tipMin, Math.min(tipMax, want));
  return { tip0, shift: want - tip0 };
}
const tortoisePose = (p) => { const s = swing(p, false); return { s, z: 8 + Math.abs(s) * 0.2, lift: 0, rec: -bounceOf('attack', p) * 1.6, lean: 0 }; };
const basherPose = (lean) => (p) => {
  const s = swing(p, true), b = bounceOf('attack', p);
  return { s, z: 17 + Math.abs(s) * 0.3, lift: b * b * 3.2, rec: -b * 2.4, lean };
};

function impactOf(state, p) { return state === 'attack' && p >= 0.62 && p < 0.82 ? 1 - (p - 0.62) / 0.2 : 0; }

/** wheels placed in the local frame, split into those behind and in front of the body */
function wheelSet(v, list) {
  const back = [], front = [];
  for (const w of list) { const [sx, sy] = v.p(w.a, w.b, 0); (v.n(0, Math.sign(w.b))[1] < -0.5 ? back : front).push({ ...w, sx, sy }); }
  return { back, front };
}

/** south-facing face of the local box, if any: returns {kind, pts} */
function southFace(v, a0, a1, b0, b1, z, z0 = 0) {
  const cand = [
    { kind: 'front', n: v.n(1, 0), e: [[a1, b0], [a1, b1]] },
    { kind: 'back', n: v.n(-1, 0), e: [[a0, b0], [a0, b1]] },
    { kind: 'side', n: v.n(0, 1), e: [[a0, b1], [a1, b1]] },
    { kind: 'side', n: v.n(0, -1), e: [[a0, b0], [a1, b0]] },
  ];
  const f = cand.find((c) => c.n[1] > 0.5);
  const [[pa, pb], [qa, qb]] = f.e;
  const pts = poly(v, [[pa, pb, z], [qa, qb, z], [qa, qb, z0], [pa, pb, z0]]);
  // left-to-right in screen
  if (pts[0] > pts[2]) { [pts[0], pts[1], pts[2], pts[3]] = [pts[2], pts[3], pts[0], pts[1]]; [pts[4], pts[5], pts[6], pts[7]] = [pts[6], pts[7], pts[4], pts[5]]; }
  return { kind: f.kind, pts };
}
const lerp2 = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];

function tortoise(ctx, o) {
  const { dir = 'up', state = 'approach', phase = 0, hpPct = 1, time = 0, reach = 20, seed = 1 } = o;
  const faceH = o.faceH ?? (dir === 'up' ? 16 : 0);
  const destroyed = state === 'destroyed' || hpPct <= 0;
  // low enough that the ram's head still shows past the roof when it points north
  const A0 = -26, A1 = 8, B = 15;
  const ZE = destroyed ? 3 : 8, ZR = destroyed ? 6 : 16;
  const RA0 = -16, RA1 = -2;
  const p = clamp01(phase);
  const imp = destroyed ? 0 : impactOf(state, p);
  const rolling = state === 'approach';
  const s = destroyed ? 0 : state === 'attack' ? swing(p, false) : Math.sin(time * 3 + seed) * 1.2;
  const zLog = destroyed ? 2 : 8 + Math.abs(s) * 0.2;
  const HEAD_FRONT = 1.6;
  const strike = destroyed ? { tip0: Math.max(A1 + 6, reach - 3), shift: 0 }
    : strikeGeometry('tortoise', dir, reach, faceH, HEAD_FRONT, tortoisePose, A1 + 6, 30);
  const rec = destroyed ? 0 : -bounceOf(state, p) * 1.6;
  const v = view(dir, destroyed ? 0.12 : 0, rolling ? Math.abs(Math.sin(time * 6 + seed)) * 0.6 : 0, strike.shift + rec);
  const [dx, dy] = DIRV[dir];
  const tip = strike.tip0 + s;
  if (o.probe && !destroyed) o.probe.front = v.p(tip + HEAD_FRONT, 0, zLog), o.probe.z = zLog;

  if (destroyed) { ctx.beginPath(); ctx.ellipse(-dx * 4, -dy * 4 + 3, 32, 20, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.24)'; ctx.fill(); }
  else boxShadow(ctx, v, A0, A1, -B - 3, B + 3, ZR);

  const wheels = wheelSet(v, destroyed
    ? [{ a: -18, b: -17 }, { a: 2, b: 17 }]
    : [{ a: -18, b: -17 }, { a: 2, b: -17 }, { a: -18, b: 17 }, { a: 2, b: 17 }]);
  const squash = dy !== 0 ? 0.32 : 1;
  const rot = rolling ? time * 2.3 : 0;
  const drawWheels = (list) => { for (const w of list) { const [cx, cy] = v.p(w.a, w.b, 5.5); spoked(ctx, cx, cy, 5.6, rot, squash); } };
  drawWheels(wheels.back);

  const drawLog = () => {
    const [l0x, l0y] = v.p(destroyed ? -30 : A1 - 3, destroyed ? 6 : 0, zLog);
    const [l1x, l1y] = v.p(tip - 5, destroyed ? -4 : 0, zLog);
    beam(ctx, l0x, l0y, l1x, l1y, 5, '#6a4526');
    ctx.strokeStyle = 'rgba(23, 17, 10, 0.4)'; ctx.lineWidth = 0.6; ctx.beginPath();
    for (const t of [0.3, 0.7]) { const [mx, my] = lerp2([l0x, l0y], [l1x, l1y], t); ctx.moveTo(mx - dy * 2.5, my + dx * 2.5); ctx.lineTo(mx + dy * 2.5, my - dx * 2.5); }
    ctx.stroke();
    ramHead(ctx, v.p(tip, destroyed ? -4 : 0, zLog), dx, dy, false, time);
  };
  // behind the shed when it points north (the head is farther away than the roof)
  if (dir === 'up' && !destroyed) drawLog();

  // the south face under the eaves
  if (!destroyed) {
    const f = southFace(v, A0, A1, -B, B, ZE);
    aFill(ctx, f.pts, H.wood, 1.4);
    const q = f.pts; // TL, TR, BR, BL
    ctx.strokeStyle = 'rgba(23, 17, 10, 0.35)'; ctx.lineWidth = 0.7; ctx.beginPath();
    for (let t = 0.12; t < 1; t += 0.12) { const a = lerp2([q[0], q[1]], [q[2], q[3]], t), b = lerp2([q[6], q[7]], [q[4], q[5]], t); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
    ctx.stroke();
    const mid = lerp2([q[0], q[1]], [q[2], q[3]], 0.5);
    if (f.kind === 'back') {
      // open back: the dark inside, the butt of the ram log on its chains
      const w = (q[2] - q[0]) * 0.32;
      aFill(ctx, [mid[0] - w, mid[1] + 1, mid[0] + w, mid[1] + 1, mid[0] + w, q[5], mid[0] - w, q[7]], '#24180e', 1);
      ctx.beginPath(); ctx.arc(mid[0], mid[1] + 4 - s * 0.15, 2.8, 0, TAU); ctx.fillStyle = '#8a5f36'; ctx.fill(); ctx.strokeStyle = A_INK; ctx.lineWidth = 0.8; ctx.stroke();
      ctx.strokeStyle = H.ironL; ctx.lineWidth = 0.8; ctx.setLineDash([1, 1]); ctx.beginPath(); ctx.moveTo(mid[0], mid[1] + 1); ctx.lineTo(mid[0], mid[1] + 2); ctx.stroke(); ctx.setLineDash([]);
    } else if (f.kind === 'front') {
      const w = 4.5;
      aFill(ctx, [mid[0] - w, mid[1] + 1.5, mid[0] + w, mid[1] + 1.5, mid[0] + w, q[5] - 1, mid[0] - w, q[7] - 1], '#24180e', 1);
    } else {
      // long side: a skirt of wet hides and three hanging shields
      for (let i = 0; i < 3; i++) {
        const t = 0.22 + i * 0.28;
        const [hx, hy] = lerp2([q[0], q[1]], [q[2], q[3]], t);
        heater(ctx, hx, hy + 4.2, 1, i % 2 ? A_AZURE : A_GULES, A_OR);
      }
    }
    aHatch(ctx, q, q[0] + (q[2] - q[0]) * 0.3, 2.2, 0.32);
    // wet hide skirt, ragged lower edge
    ctx.strokeStyle = A_INK; ctx.lineWidth = 0.8; ctx.beginPath();
    for (let t = 0; t <= 1.001; t += 0.1) { const [x, y] = lerp2([q[6], q[7]], [q[4], q[5]], t); ctx[t ? 'lineTo' : 'moveTo'](x, y - 1 - (Math.round(t * 10) % 2) * 1.2); }
    ctx.stroke();
  }

  // hipped roof of wet hides: draw planes away from the viewer first
  const e00 = [A0, -B, ZE], e10 = [A1, -B, ZE], e11 = [A1, B, ZE], e01 = [A0, B, ZE];
  const r0 = [RA0 + (destroyed ? -4 : 0), destroyed ? 3 : 0, ZR], r1 = [RA1, destroyed ? -2 : 0, ZR];
  const planes = [
    { n: v.n(0, -1), pts: [e00, e10, r1, r0], eave: [e00, e10], top: [r0, r1] },
    { n: v.n(0, 1), pts: [e01, e11, r1, r0], eave: [e01, e11], top: [r0, r1] },
    { n: v.n(-1, 0), pts: [e00, e01, r0], eave: [e00, e01], top: [r0, r0] },
    { n: v.n(1, 0), pts: [e10, e11, r1], eave: [e10, e11], top: [r1, r1] },
  ].sort((a, b) => a.n[1] - b.n[1]);
  planes.forEach((pl, i) => {
    const pts = poly(v, pl.pts);
    const col = pl.n[1] < -0.5 ? H.hideL : pl.n[0] < -0.5 ? H.hideD : H.hide;
    aFill(ctx, pts, col, 1.5);
    // overlapping hide rows, scalloped
    const E0 = v.p(...pl.eave[0]), E1 = v.p(...pl.eave[1]), T0 = v.p(...pl.top[0]), T1 = v.p(...pl.top[1]);
    ctx.strokeStyle = 'rgba(23, 17, 10, 0.45)'; ctx.lineWidth = 0.7;
    for (const t of [0.22, 0.45, 0.68]) {
      if (hpPct < 0.6 && i === planes.length - 1 && t === 0.45) continue;
      const a = lerp2(E0, T0, t), b = lerp2(E1, T1, t);
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = Math.max(2, Math.round(len / 5));
      ctx.beginPath();
      for (let k = 0; k < n; k++) {
        const c0 = lerp2(a, b, k / n), c1 = lerp2(a, b, (k + 1) / n);
        ctx.moveTo(c0[0], c0[1]); ctx.quadraticCurveTo((c0[0] + c1[0]) / 2, (c0[1] + c1[1]) / 2 + 1.6, c1[0], c1[1]);
      }
      ctx.stroke();
    }
    // iron straps from eave to ridge on the long planes
    if (pl.pts.length === 4 && !destroyed) {
      ctx.strokeStyle = H.iron; ctx.lineWidth = 1.3; ctx.beginPath();
      for (const t of [0.15, 0.85]) { const a = lerp2(E0, E1, t), b = lerp2(T0, T1, t); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
      ctx.stroke();
    }
    if (pl.n[0] < -0.5 || (pl.n[1] > 0.5 && pl.pts.length === 4)) aHatch(ctx, pts, pl.n[0] < -0.5 ? ALL : Math.min(pts[0], pts[2]) + 6, 2, 0.32);
    // burnt hole in the nearest plane
    if (hpPct < 0.6 && i === planes.length - 1) {
      const c = lerp2(lerp2(E0, E1, 0.55), lerp2(T0, T1, 0.55), 0.4);
      aFill(ctx, [c[0] - 4, c[1] - 1, c[0] - 1, c[1] - 3, c[0] + 4, c[1] - 1.6, c[0] + 3, c[1] + 2, c[0] - 2, c[1] + 2.4], '#2a1d12', 0.8);
      ctx.strokeStyle = H.woodD; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(c[0] - 3, c[1]); ctx.lineTo(c[0] + 3, c[1] - 0.4); ctx.stroke();
    }
  });
  // ridge beam
  const [ra, rb] = [v.p(...r0), v.p(...r1)];
  beam(ctx, ra[0], ra[1], rb[0], rb[1], 2.2, H.woodD);

  drawWheels(wheels.front);
  if (dir !== 'up' || destroyed) drawLog();

  if (imp > 0) {
    const [hx, hy] = v.p(tip + 3, 0, zLog);
    dust(ctx, hx, hy, 1 - imp, 12, '200, 186, 150');
    ctx.strokeStyle = `rgba(255, 220, 140, ${imp.toFixed(2)})`; ctx.lineWidth = 1.2; ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; ctx.moveTo(hx + Math.cos(a) * 3, hy + Math.sin(a) * 3); ctx.lineTo(hx + Math.cos(a) * (5 + (1 - imp) * 6), hy + Math.sin(a) * (5 + (1 - imp) * 6)); }
    ctx.stroke();
  }
  if (!destroyed && hpPct < 0.4) { const [fx, fy] = v.p(-6, 4, ZR - 4); flame(ctx, fx, fy, 0.9, time, 1); smoke(ctx, fx, fy - 8, time, 3, 26); }
  if (destroyed) {
    const [fx, fy] = v.p(-8, 0, 6); flame(ctx, fx, fy, 1, time, 2); flame(ctx, fx + 10, fy + 3, 0.7, time, 3);
    smoke(ctx, fx, fy - 8, time, 4, 30, seed * 0.1);
    ctx.save(); ctx.translate(...v.p(-30, -22, 0)); ctx.scale(1, 0.5); spoked(ctx, 0, 0, 5.6, 0.3, 1); ctx.restore();
  }
}

/** iron ram's head (human) at screen point T, facing (dx, dy) */
function ramHead(ctx, T, dx, dy, ork, time) {
  const [tx, ty] = T;
  const sx = -dy, sy = dx;
  const P = (u, w) => [tx + dx * u + sx * w, ty + dy * u + sy * w];
  const pts = [P(-8, -4.6), P(-2, -4.2), P(1.2, -2), P(1.6, 0), P(1.2, 2), P(-2, 4.2), P(-8, 4.6)].flat();
  aFill(ctx, pts, H.ironL, 1.2);
  hatchAll(ctx, [P(-8, 0), P(-2, 0), P(-2, 4.2), P(-8, 4.6)].flat(), 1.6, 0.35);
  for (const s of [-1, 1]) {
    const [cx, cy] = P(-5.2, s * 5.4);
    ctx.beginPath(); ctx.arc(cx, cy, 2.6, 0, TAU * 0.8); ctx.strokeStyle = A_INK; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.strokeStyle = H.iron; ctx.lineWidth = 1.4; ctx.stroke();
  }
  const [bx, by] = P(-9, 0);
  ctx.strokeStyle = H.iron; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(bx - sx * 3.4, by - sy * 3.4); ctx.lineTo(bx + sx * 3.4, by + sy * 3.4); ctx.stroke();
}

// ------------------------------------------------------------------ orc basher
function orkBasher(ctx, o) {
  const { dir = 'up', state = 'approach', phase = 0, hpPct = 1, time = 0, reach = 20, seed = 1 } = o;
  const destroyed = state === 'destroyed' || hpPct <= 0;
  if (destroyed) { basherWreck(ctx, dir, reach, time, seed); return; }
  const R = rng(seed * 23 + 9);
  const p = clamp01(phase);
  const imp = impactOf(state, p);
  const rolling = state === 'approach';
  const attacking = state === 'attack';
  // never still: rattles and lists while rolling, the whole rig jumps on every strike
  const faceH = o.faceH ?? (dir === 'up' ? 16 : 0);
  const rattle = rolling ? Math.sin(time * 11 + seed) * 0.6 : 0;
  const bnc = bounceOf(state, p);
  const lift = Math.abs(rattle) + bnc * bnc * 3.2;
  const leanBase = 0.05 + (hpPct < 0.35 ? 0.08 : 0);
  const lean = leanBase + (rolling ? Math.sin(time * 2.6 + seed) * 0.04 : 0) + bnc * Math.sin(time * 40) * 0.02;
  const s = attacking ? swing(p, true) : Math.sin(time * 3.4 + seed) * 2.2;
  const zT = 17 + Math.abs(s) * 0.3;           // the trunk rides on top of everything, so every side shows it
  const HEAD_FRONT = 2.4;
  const strike = strikeGeometry(`basher${leanBase}`, dir, reach, faceH, HEAD_FRONT, basherPose(leanBase), 12, 32);
  const v = view(dir, lean, lift, strike.shift - bnc * 2.4);
  const [dx, dy] = DIRV[dir];
  const tip = strike.tip0 + s;
  if (o.probe) o.probe.front = v.p(tip + HEAD_FRONT, 0, zT), o.probe.z = zT;
  const BA0 = -24, BA1 = 8, BB = 12, Z0 = 4, Z1 = 9;

  boxShadow(ctx, v, BA0 - 4, Math.max(BA1, tip), -16, 16, 20, 0.2);
  const squash = dy !== 0 ? 0.32 : 1;
  const rot = rolling ? time * 2.4 : 0;
  const wheels = wheelSet(v, [{ a: -16, b: -15, big: true }, { a: 2, b: -15, big: false }, { a: -16, b: 15, big: false }, { a: 2, b: 15, big: true }]);
  const drawWheels = (list) => {
    for (const w of list) {
      const r = w.big ? 7 : 4.8;
      const wob = rolling && !w.big ? Math.sin(time * 13 + w.a) * 0.6 : 0;
      const [cx, cy] = v.p(w.a, w.b, r + wob);
      if (w.big) spoked(ctx, cx, cy, r, rot, squash, O.ironL, O.woodD, 5, 2); else logSlice(ctx, cx, cy, r, rot * 1.5, squash);
    }
  };
  drawWheels(wheels.back);

  // ---- the cart bed: a thick, uneven slab of planks with spikes hammered into its face
  const f = southFace(v, BA0, BA1, -BB, BB, Z1, Z0);
  const q = f.pts;
  aFill(ctx, q, O.woodD, 1.4);
  ctx.strokeStyle = 'rgba(23, 17, 10, 0.4)'; ctx.lineWidth = 0.6; ctx.beginPath();
  const m0 = lerp2([q[0], q[1]], [q[6], q[7]], 0.5), m1 = lerp2([q[2], q[3]], [q[4], q[5]], 0.5);
  ctx.moveTo(m0[0], m0[1]); ctx.lineTo(m1[0], m1[1]); ctx.stroke();
  for (let t = 0.12; t < 0.95; t += 0.22) {
    const [sx, sy] = lerp2([q[6], q[7]], [q[4], q[5]], t);
    aFill(ctx, [sx - 1.2, sy - 2, sx + 1.2, sy - 2, sx, sy + 3.4], O.bone, 0.5);
  }
  aHatch(ctx, q, q[0] + (q[2] - q[0]) * 0.3, 2, 0.35);
  const top = poly(v, [[BA0, -BB, Z1], [BA1, -BB, Z1], [BA1, BB, Z1], [BA0, BB, Z1]]);
  aFill(ctx, top, O.wood, 1.4);
  ctx.strokeStyle = 'rgba(23, 17, 10, 0.4)'; ctx.lineWidth = 0.7; ctx.beginPath();
  for (let a = BA0 + 4; a < BA1; a += 4 + R() * 2) {
    const over = (R() - 0.3) * 4;
    const [x0, y0] = v.p(a, -BB - Math.max(0, over), Z1), [x1, y1] = v.p(a + (R() - 0.5) * 2, BB + Math.max(0, -over), Z1);
    ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
  }
  ctx.stroke();
  // a pot of something foul and a sack of rocks lashed on the back of the bed
  const [px, py] = v.p(-20, 6, Z1 + 3);
  ctx.beginPath(); ctx.ellipse(px, py + 2, 3.4, 3, 0, 0, TAU); ctx.fillStyle = O.iron; ctx.fill(); ctx.strokeStyle = A_INK; ctx.lineWidth = 0.9; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(px, py - 0.4, 3.2, 1.4, 0, 0, TAU); ctx.fillStyle = '#5f6b2a'; ctx.fill(); ctx.stroke();

  // ---- everything above the bed, painted back to front
  const items = [];
  const trestles = [-17, 3].map((a, i) => {
    const j = () => (R() - 0.5) * 2.6;
    const h = zT + 6 + j();
    return { a, legs: [[[a - 3 + j(), -BB + 1, Z1], [a + 1 + j(), 5 + j(), h]], [[a + 3 + j(), BB - 1, Z1], [a - 1 + j(), -5 + j(), h]]], h, i };
  });
  for (const t of trestles) {
    items.push({
      key: v.n(t.a, 0)[1] - 0.01,
      draw: () => {
        for (const [f0, f1] of t.legs) { const [x0, y0] = v.p(...f0), [x1, y1] = v.p(...f1); beam(ctx, x0, y0, x1, y1, 2.1, t.i ? O.woodL : O.wood); }
        const c = v.p(t.a, 0, zT + 1.5);
        ctx.strokeStyle = O.rope; ctx.lineWidth = 1.1; ctx.beginPath();
        ctx.moveTo(c[0] - 2.4, c[1] - 2); ctx.lineTo(c[0] + 2.4, c[1] + 1.4); ctx.moveTo(c[0] + 2.4, c[1] - 2); ctx.lineTo(c[0] - 2.4, c[1] + 1.4); ctx.stroke();
      },
    });
  }
  // looted shields and hides lashed up along both sides of the bed: a crude mantlet for the pushers
  for (const sb of [-1, 1]) {
    items.push({
      key: v.n(0, sb)[1] * BB,
      draw: () => {
        const b = sb * (BB + 0.5);
        const panels = [[-22, -14, O.hide], [-14, -6, 'shield'], [-6, 2, O.hide2], [2, 7, 'shield2']];
        for (const [a0, a1, kind] of panels) {
          const zt = Z1 + 6 + (R() - 0.5) * 2.4;
          const pts = poly(v, [[a0, b, zt], [a1, b, zt - (R() - 0.5) * 2], [a1, b, Z1 - 1], [a0, b, Z1 - 1]]);
          const flat = Math.abs(pts[0] - pts[2]) < 3; // seen edge-on
          if (flat) { beam(ctx, pts[0], pts[1], pts[6], pts[7], 1.8, kind.startsWith('shield') ? A_AZURE : O.hideD); continue; }
          if (kind === 'shield' || kind === 'shield2') {
            const c = lerp2([pts[0], pts[1]], [pts[4], pts[5]], 0.5);
            if (hpPct < 0.6 && kind === 'shield2') continue;
            heater(ctx, c[0], c[1], 1, kind === 'shield' ? A_AZURE : A_GULES, A_OR, true);
            seg(ctx, c[0] - 2.4, c[1] - 2.4, c[0] + 2.4, c[1] + 2.6, 0.9, kind === 'shield' ? A_GULES : O.bone);
          } else {
            aFill(ctx, pts, kind, 0.9);
            hatchAll(ctx, pts, 1.7, 0.35);
          }
        }
      },
    });
  }
  // the trunk, the hide thrown over it, the slings, the rider, the skull
  items.push({
    key: 0.5,
    draw: () => {
      const back = v.p(-28, 0, zT + 0.6), front = v.p(tip - 7, 0, zT);
      beam(ctx, back[0], back[1], front[0], front[1], 6.6, '#5e3c1f');
      ctx.strokeStyle = 'rgba(23, 17, 10, 0.45)'; ctx.lineWidth = 0.7; ctx.beginPath();
      for (let t = 0.08; t < 0.95; t += 0.1) { const [mx, my] = lerp2(back, front, t); ctx.moveTo(mx - dy * 2.8, my + dx * 2.8 - 0.6); ctx.lineTo(mx + dy * 2.2, my - dx * 2.2 + 0.6); }
      ctx.stroke();
      // the sawn butt end
      ctx.beginPath(); ctx.arc(back[0], back[1], 3.2, 0, TAU); ctx.fillStyle = '#c49a64'; ctx.fill(); ctx.strokeStyle = A_INK; ctx.lineWidth = 0.9; ctx.stroke();
      ctx.beginPath(); ctx.arc(back[0], back[1], 1.6, 0, TAU); ctx.strokeStyle = 'rgba(23, 17, 10, 0.5)'; ctx.lineWidth = 0.5; ctx.stroke();
      for (const t of [0.22, 0.55]) { const [mx, my] = lerp2(back, front, t); beam(ctx, mx, my, mx - dy * 4.5 + dx * 2, my + dx * 4.5 - 3.5 + dy * 2, 1.4, O.woodL); }
      // slings from each trestle top down to the trunk
      for (const t of trestles) {
        const topP = v.p(t.a, 0, t.h), bot = v.p(t.a + s * 0.6, 0, zT + 2.5);
        ctx.strokeStyle = A_INK; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(topP[0], topP[1]); ctx.lineTo(bot[0], bot[1]); ctx.stroke();
        ctx.strokeStyle = O.rope; ctx.lineWidth = 0.8; ctx.stroke();
      }
      // a hide flung over the middle of the trunk, hanging down both sides
      const hide = poly(v, [[-14, -6, zT - 4], [-4, -7, zT - 5], [-3, 0, zT + 3.2], [-4, 7, zT - 5], [-14, 6, zT - 4], [-15, 0, zT + 3.2]]);
      aFill(ctx, hide, hpPct < 0.6 ? O.hideD : O.hide, 1);
      hatchAll(ctx, hide, 1.8, 0.3);
      skullHead(ctx, v.p(tip, 0, zT), dx, dy, time, attacking ? p : (time * 0.8) % 1);
      // the rider, astride the trunk between the trestles, club up, bounced by every swing
      const [rx, ry] = v.p(-7 + s, 0, zT + 3 + imp * 4);
      seg(ctx, rx, ry, rx - dy * 3.4, ry + dx * 3.4 + 2.4, 1.4, A_INK);
      seg(ctx, rx, ry, rx + dy * 3.4, ry - dx * 3.4 + 2.4, 1.4, A_INK);
      seg(ctx, rx, ry - 1, rx, ry - 5, 3.4, A_INK); seg(ctx, rx, ry - 1, rx, ry - 5, 2.3, O.rag);
      const club = Math.sin(time * 8 + seed) * 0.6 + (attacking ? -1 + p * 2 : 0);
      beam(ctx, rx + 1.5, ry - 4, rx + 1.5 + Math.sin(club) * 6, ry - 4 - Math.cos(club) * 6, 1.4, O.woodD);
      gobHead(ctx, rx, ry - 6.5, 1.9, false);
    },
  });
  // a tall rag-and-skull pole at the back corner: reads the height from any side
  items.push({
    key: v.n(BA0, -BB)[1],
    draw: () => {
      const [bx, by] = v.p(BA0 + 2, -BB + 2, Z1);
      const whip = Math.sin(time * 3 + seed) * 1.6 + (rolling ? Math.sin(time * 9) * 0.8 : 0) + imp * 3;
      const tx = bx + whip + 3, ty = by - 26;
      beam(ctx, bx, by, tx, ty, 1.4, O.woodD);
      const w = Math.sin(time * 6 + seed) * 2;
      aFill(ctx, [tx + 0.5, ty + 4, tx + 10 + w, ty + 3, tx + 7 + w, ty + 6, tx + 11 + w * 1.3, ty + 9, tx + 0.5, ty + 10], A_GULES, 0.8);
      ctx.beginPath(); ctx.arc(tx, ty, 2.7, 0, TAU); ctx.fillStyle = O.bone; ctx.fill(); ctx.strokeStyle = A_INK; ctx.lineWidth = 0.9; ctx.stroke();
      ctx.fillStyle = A_INK; ctx.fillRect(tx - 1.5, ty - 0.6, 1.1, 1.1); ctx.fillRect(tx + 0.4, ty - 0.6, 1.1, 1.1);
    },
  });
  items.sort((a, b) => a.key - b.key).forEach((it) => it.draw());
  drawWheels(wheels.front);

  // bits fall off while it works
  if (rolling || attacking) {
    const T = 2.1, t = time / T + seed * 0.21, ci = Math.floor(t), fr = t - ci;
    if (fr < 0.35) {
      const r2 = rng(ci * 5 + seed);
      const [x0, y0] = v.p(-18 + r2() * 20, (r2() < 0.5 ? -1 : 1) * 13, 13);
      const k = fr / 0.35;
      ctx.save(); ctx.globalAlpha = 1 - k * 0.5; ctx.translate(x0 + k * 6, y0 + k * k * 14); ctx.rotate(k * 5);
      aFill(ctx, [-4, -1.1, 4, -1.1, 4, 1.1, -4, 1.1], r2() < 0.5 ? O.woodL : O.hide, 0.6);
      ctx.restore();
    }
  }
  if (imp > 0) {
    const [hx, hy] = v.p(tip + 4, 0, zT);
    dust(ctx, hx, hy, 1 - imp, 16, '200, 186, 150');
    ctx.fillStyle = O.bone;
    for (let i = 0; i < 4; i++) { const a = i * 1.7 + 0.4, r = (1 - imp) * 12; ctx.fillRect(hx + Math.cos(a) * r, hy + Math.sin(a) * r - (1 - imp) * 6, 1.4, 1.4); }
  }
  if (hpPct < 0.6) { const [fx, fy] = v.p(-10, 4, zT + 2); flame(ctx, fx, fy, 0.8, time, 1); }
  if (hpPct < 0.35) { const [fx, fy] = v.p(-2, -10, Z1 + 4); flame(ctx, fx, fy, 1, time, 2); smoke(ctx, fx, fy - 8, time, 4, 30); }
}

/** a huge horned skull lashed to the trunk, plated with scrap, jaw clacking */
function skullHead(ctx, T, dx, dy, time, clack) {
  const [tx, ty] = T;
  const sx = -dy, sy = dx;
  const P = (u, w) => [tx + dx * u + sx * w, ty + dy * u + sy * w];
  // horns sweep back
  for (const s of [-1, 1]) {
    const [b0x, b0y] = P(-6, s * 4), [b1x, b1y] = P(-11, s * 9.5), [b2x, b2y] = P(-7, s * 12.5);
    ctx.beginPath(); ctx.moveTo(b0x, b0y); ctx.quadraticCurveTo(b1x, b1y, b2x, b2y);
    ctx.strokeStyle = A_INK; ctx.lineWidth = 4.2; ctx.lineCap = 'round'; ctx.stroke();
    ctx.strokeStyle = O.bone; ctx.lineWidth = 2.6; ctx.stroke();
  }
  const jaw = Math.max(0, Math.sin(clack * TAU * 2)) * 1.6;
  const lower = [P(-4, -3.6), P(2.6 + jaw, -3), P(3.4 + jaw, 0), P(2.6 + jaw, 3), P(-4, 3.6)].flat();
  aFill(ctx, lower, O.boneD, 1);
  const skull = [P(-9, -5.2), P(-3, -6), P(1.6, -4.4), P(2.4, 0), P(1.6, 4.4), P(-3, 6), P(-9, 5.2)].flat();
  aFill(ctx, skull, O.bone, 1.3);
  hatchAll(ctx, [P(-9, 0), P(2.4, 0), P(1.6, 4.4), P(-3, 6), P(-9, 5.2)].flat(), 1.7, 0.3);
  // scrap plate riveted on the brow, eye sockets, tusks
  aFill(ctx, [P(-1.4, -4.6), P(1.8, -3.2), P(1.8, 3.2), P(-1.4, 4.6)].flat(), O.rust, 0.9);
  ctx.fillStyle = O.ironL; for (const w of [-3, 0, 3]) { const [rx, ry] = P(0.2, w); ctx.fillRect(rx - 0.5, ry - 0.5, 1, 1); }
  for (const s of [-1, 1]) {
    const [ex, ey] = P(-3.6, s * 2.6);
    ctx.beginPath(); ctx.arc(ex, ey, 1.4, 0, TAU); ctx.fillStyle = A_INK; ctx.fill();
    const [k0x, k0y] = P(2.4 + jaw, s * 2.4), [k1x, k1y] = P(5 + jaw, s * 3.4);
    aFill(ctx, [k0x - sx * 0.8, k0y - sy * 0.8, k1x, k1y, k0x + sx * 0.8, k0y + sy * 0.8], O.bone, 0.6);
  }
  // rope lashing to the trunk
  const [lx, ly] = P(-9.5, 0);
  ctx.strokeStyle = O.rope; ctx.lineWidth = 1.2; ctx.beginPath();
  for (const w of [-3, 0, 3]) { ctx.moveTo(lx - dx * 0.5 + sx * w, ly - dy * 0.5 + sy * w - 1); ctx.lineTo(lx + dx * 1 + sx * w, ly + dy * 1 + sy * w + 1); }
  ctx.stroke();
}

function basherWreck(ctx, dir, reach, time, seed) {
  const [dx, dy] = DIRV[dir] || DIRV.up;
  const R = rng(seed * 41 + 7);
  ctx.beginPath(); ctx.ellipse(-dx * 6, -dy * 6 + 3, 40, 22, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.22)'; ctx.fill();
  // poles every which way
  for (let i = 0; i < 7; i++) {
    const cx = -dx * 8 + (R() - 0.5) * 56, cy = -dy * 8 + (R() - 0.5) * 30, a = R() * Math.PI, l = 12 + R() * 12;
    beam(ctx, cx - Math.cos(a) * l, cy - Math.sin(a) * l, cx + Math.cos(a) * l, cy + Math.sin(a) * l, 2, i % 2 ? O.wood : O.woodD);
  }
  // hides in a heap, a shield
  for (let i = 0; i < 2; i++) {
    const cx = (R() - 0.5) * 30, cy = (R() - 0.5) * 16;
    const pts = [cx - 9, cy - 4, cx + 6, cy - 6, cx + 10, cy + 3, cx - 6, cy + 6];
    aFill(ctx, pts, i ? O.hide2 : O.hide, 1); hatchAll(ctx, pts, 1.7, 0.4);
  }
  heater(ctx, -dy * 22 + 4, dx * 22 + 6, 0.9, A_AZURE, A_OR, true);
  // the trunk on the ground, skull still on it, a wheel off
  const t0 = [-dx * 26 + dy * 3, -dy * 26 - dx * 3], t1 = [dx * 14 - dy * 4, dy * 14 + dx * 4];
  beam(ctx, t0[0], t0[1], t1[0], t1[1], 6, '#5e3c1f');
  skullHead(ctx, [t1[0] + dx * 6, t1[1] + dy * 6], dx, dy, 0, 0.6);
  spoked(ctx, dy * 26 + 8, -dx * 26 + 4, 7, 0.4, 0.5, O.ironL, O.woodD, 5, 2);
  logSlice(ctx, -dy * 30 - dx * 30, dx * 30 - dy * 20, 4.6, 1, 1);
  flame(ctx, -4, 0, 1, time, 5); flame(ctx, 10, -6, 0.7, time, 6); flame(ctx, -16, 4, 0.6, time, 7);
  smoke(ctx, -2, -8, time, 4, 30, seed * 0.1);
}

export const LADDER_RAM_NOTES = [
  'Ladders now stand up. The foot rests on the ground and the top hooks over the rampart edge. The ladder\'s shadow drifts south-east as the ladder climbs, so the gap between them shows the height. On south walls the ladder runs up over the stone face.',
  'Carried ladders ride at shoulder height above their own shadow. On docking they swing up and clack against the wall with a puff of dust (in game: raise = dockT / 0.45). Human ladders tremble under climbers.',
  'Human ladder: dressed rails, pegged rungs with rope lashings, iron hooks over the parapet, iron feet and a gules pennon fluttering above the wall. Rungs break below 60% HP and a rail snaps below 30%. When destroyed it falls back off the wall and lies on the ground in two pieces.',
  'Orc ladder: one rail is a crooked branch, the other is two poles spliced with rope. The rungs are planks, bones and a spear shaft, set at odd angles with gaps. A bent grapnel and a skull sit on top and the short leg is propped on a rock. It sways constantly, sags and bounces while carried, and drops rungs.',
  'Human ram, the "Tortoise": a hipped roof of overlapping wet hides with iron straps and a ridge beam, a low timber wall with hanging gules and azure shields, an open back showing the ram\'s butt on its chains, and an iron ram\'s head on the log. The roof slopes down at the front so the head stays visible against north walls.',
  'Its strike swings on a pendulum: the log rises as it pulls back, slams at the game\'s hit moment with sparks and dust, and the whole shed recoils. Damage burns a hole in the roof, then sets it alight. When destroyed the roof collapses onto the log, a wheel lies off to one side, and it burns.',
  'Orc ram, the "Skull-Basher": a raw tree trunk riding high on two crooked crossed-pole trestles, slung in rope cradles on a spiked cart bed, so the trunk and its huge horned skull read from every side. A hide is flung over the trunk; looted shields and hides are lashed along the bed as a crude cover for the pushers; mismatched wheels; a rag-and-skull pole whips at the back.',
  'The orc ram never sits still. It rattles and lists as it rolls, and on every strike the trunk overshoots and wobbles back while the whole frame jumps. A goblin rides the trunk swinging a club, and bits fall off as it works. When destroyed it comes apart into scattered poles, burning hides and the skull.',
];
