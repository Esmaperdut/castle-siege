// js/siegeLadderRamArt.js
// Assault ladders and battering rams (human; the orks' and undead's live in orkSiegeArt.js and undeadSiegeArt.js).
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
  aFill(ctx, pts, '#a67a48', 1.4 / squash);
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
// ================================================================== LADDERS
/**
 * drawWoodcutLadder(ctx, x, y, opts)
 *   dir (toward the wall), state 'approach' (carried) | 'docked' | 'destroyed',
 *   raise 0..1 (swing-up after docking; in game = min(1, dockT / 0.45)),
 *   edge: local distance from the ladder's centre to the wall's outer edge (sim: 24 for 'up', 20 otherwise),
 *   hpPct, time, seed
 */
export function drawWoodcutLadder(ctx, x, y, opts = {}) {
  const { dir = 'up', state = 'docked', raise = 1, hpPct = 1, time = 0, seed = 1 } = opts;
  ctx.save();
  ctx.translate(x, y);
  if (state === 'destroyed' || hpPct <= 0) { ladderWreck(ctx, dir, time, seed); ctx.restore(); return; }
  const v = view(dir);
  const [dx, dy] = DIRV[dir];
  const L = 26;          // half length
  const hw = 8.5;       // half width between rails
  const carried = state === 'approach';
  const k = carried ? 0 : easeOutCubic(clamp01(raise));
  // geometry samples along the ladder, u: 0 foot → 1 top
  const N = 14;
  const sag = 0.8;
  const step = carried ? Math.abs(Math.sin(time * 5 + seed)) * 1.2 : 0;
  // lift (screen offset of something held up) and z (true height, for the shadow)
  const lift = (u) => (8 + step - sag * Math.sin(Math.PI * u)) * (1 - k);
  const zOf = (u) => (8 + step - sag * Math.sin(Math.PI * u)) * (1 - k) + 16 * u * k;
  const pt = (u, b) => {
    const a = -L + 2 * L * u;
    const [sx, sy] = v.p(a, b, 0);
    return [sx, sy - lift(u)];
  };
  const rail = (b, u0 = 0, u1 = 1, cut = 1) => {
    const out = [];
    for (let i = 0; i <= N; i++) { const u = u0 + (u1 - u0) * (i / N); if (u > cut) break; out.push(pt(u, b)); }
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

  humanLadderBody(ctx, pt, rail, hw, hpPct, time, seed, carried, k, dx, dy);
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

function ladderWreck(ctx, dir, time, seed) {
  // the ladder was shoved off the wall and fell back onto the ground, broken in two
  const [dx, dy] = DIRV[dir] || DIRV.up;
  const px = -dy, py = dx;
  const R = rng(seed * 13 + 2);
  const P = (a, b) => [a * dx + b * px, a * dy + b * py];
  ctx.beginPath(); ctx.ellipse(-dx * 26, -dy * 26 + 3, 30, 14, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.16)'; ctx.fill();
  const piece = (a0, a1, off, rot) => {
    const c = Math.cos(rot), s = Math.sin(rot);
    const T = (a, b) => { const aa = a * c - b * s, bb = a * s + b * c; return P(aa + off[0], bb + off[1]); };
    for (let a = a0 + 3; a < a1 - 1; a += 6.5) { const [x0, y0] = T(a, -8), [x1, y1] = T(a, 8); beam(ctx, x0, y0, x1, y1, 1.6, H.woodL); }
    for (const b of [-8.5, 8.5]) { const [x0, y0] = T(a0, b), [x1, y1] = T(a1, b); beam(ctx, x0, y0, x1, y1, 2.4, H.wood); }
    const [ex, ey] = T(a1, 0);
    aFill(ctx, [ex - 2, ey - 2, ex + 3, ey - 1, ex, ey + 1, ex + 3, ey + 2.6, ex - 2, ey + 2], H.woodL, 0.6);
  };
  piece(-26, 2, [-34, 0], 0.12);
  piece(-24, 0, [-4, 4], -0.35);
  for (let i = 0; i < 4; i++) {
    const [x, y] = P(-30 + R() * 40, (R() - 0.5) * 28);
    ctx.save(); ctx.translate(x, y); ctx.rotate(R() * Math.PI);
    aFill(ctx, [-4, -0.9, 4, -0.9, 4, 0.9, -4, 0.9], H.woodL, 0.6); ctx.restore();
  }
  const [hx, hy] = P(4, -10);
  ctx.beginPath(); ctx.arc(hx, hy, 3, 0.2, Math.PI * 1.5); ctx.strokeStyle = A_INK; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.strokeStyle = H.ironL; ctx.lineWidth = 1.3; ctx.stroke();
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
 *   dir (toward the gate), state 'approach' | 'attack' | 'destroyed', phase 0..1 (attack cycle),
 *   reach: plan distance from the ram's centre to the wall's contact line (south faces: the foot of the
 *          stone face; other sides: the wall's outer edge), faceH: height of the visible stone face at
 *          the contact (default WALL face on 'up', 0 elsewhere), hpPct, time, seed,
 *   probe: optional object; receives { front: [x, y], z } = the head's striking point on screen
 */
export function drawWoodcutRam(ctx, x, y, opts = {}) {
  ctx.save();
  ctx.translate(x, y);
  tortoise(ctx, opts);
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

/** Shared ladder and ram geometry, for engine painters that live in other files. */
export const ENGINE_KIT = { view, poly, boxShadow, strikeGeometry, swing, bounceOf, impactOf, wheelSet, logSlice, flame, smoke, dust, beam, strokeRail, rng };

export const LADDER_RAM_NOTES = [
  'Ladders now stand up. The foot rests on the ground and the top hooks over the rampart edge. The ladder\'s shadow drifts south-east as the ladder climbs, so the gap between them shows the height. On south walls the ladder runs up over the stone face.',
  'Carried ladders ride at shoulder height above their own shadow. On docking they swing up and clack against the wall with a puff of dust (in game: raise = dockT / 0.45). Human ladders tremble under climbers.',
  'Human ladder: dressed rails, pegged rungs with rope lashings, iron hooks over the parapet, iron feet and a gules pennon fluttering above the wall. Rungs break below 60% HP and a rail snaps below 30%. When destroyed it falls back off the wall and lies on the ground in two pieces.',
  'Human ram, the "Tortoise": a hipped roof of overlapping wet hides with iron straps and a ridge beam, a low timber wall with hanging gules and azure shields, an open back showing the ram\'s butt on its chains, and an iron ram\'s head on the log. The roof slopes down at the front so the head stays visible against north walls.',
  'Its strike swings on a pendulum: the log rises as it pulls back, slams at the game\'s hit moment with sparks and dust, and the whole shed recoils. Damage burns a hole in the roof, then sets it alight. When destroyed the roof collapses onto the log, a wheel lies off to one side, and it burns.',
];
