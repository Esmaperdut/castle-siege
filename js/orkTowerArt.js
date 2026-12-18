// js/orkTowerArt.js
// The orc siege tower: a chaotic, unstable JUNK TOWER.
// Same height rule as the human Belfry and the woodcut castle: the fighting deck sits on
// the engine's map position, level with the rampart tops; the body hangs below it to the ground.

import { WOODCUT_KIT } from './woodcutArt.js';
import { drawTowerWreckKit } from './siegeTowerArt.js';

const { TAU, A_INK, A_OR, A_GULES, A_AZURE, trace, seg, aFill, aHatch, aXHatch, easeInCubic } = WOODCUT_KIT;

const H = 38;               // body height: taller than the Belfry, and it shows
export const ORK_TOWER_H = H;
const DEPTH = 44, WIDTH = 40;
const ALL = 9999;
const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const C = {
  wood: '#7a5530', woodL: '#9a7044', woodD: '#4e3620', deck: '#866039',
  hide: '#6f6a3a', hideD: '#4f4b28', hide2: '#8a6a48', hide3: '#5a4632',
  iron: '#4a4a4e', ironL: '#6d6d72', rope: '#b39a62', bone: '#e9dfc2', dark: '#22170d',
  skin: '#6f8f3a', skinD: '#4d6a28', rag: '#3a3026',
};

function rng(seed) {
  let s = (Math.imul(seed | 0, 2654435761) >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
function hatchAll(ctx, pts, gap = 1.8, alpha = 0.45) { aHatch(ctx, pts, ALL, gap, alpha); }
/** bilinear point on a quad [TL, TR, BR, BL]: u across, v top→bottom */
function qp(Q, u, v) {
  const tx = Q[0] + (Q[2] - Q[0]) * u, ty = Q[1] + (Q[3] - Q[1]) * u;
  const bx = Q[6] + (Q[4] - Q[6]) * u, by = Q[7] + (Q[5] - Q[7]) * u;
  return [tx + (bx - tx) * v, ty + (by - ty) * v];
}
function beam(ctx, x1, y1, x2, y2, w, color) {
  seg(ctx, x1, y1, x2, y2, w + 1.4, A_INK, 'butt');
  seg(ctx, x1, y1, x2, y2, w, color, 'butt');
}
function flame(ctx, x, y, s, time, i) {
  const f = 0.75 + Math.sin(time * 17 + i * 2.1) * 0.15 + Math.sin(time * 29 + i) * 0.1;
  for (const [k, col] of [[1, '#e0662a'], [0.6, '#f4c04a']]) {
    const h = 9 * s * f * k, w = 3.2 * s * k;
    const pts = [x - w, y, x - w * 0.6, y - h * 0.45, x + Math.sin(time * 9 + i) * 1.2, y - h, x + w * 0.7, y - h * 0.4, x + w, y];
    trace(ctx, pts); ctx.fillStyle = col; ctx.fill();
    if (k === 1) { ctx.strokeStyle = A_INK; ctx.lineWidth = 0.7; ctx.stroke(); }
  }
}
function smoke(ctx, x, y, time, n, rise, seedOff = 0) {
  for (let i = 0; i < n; i++) {
    const k = (time * 0.55 + i / n + seedOff) % 1;
    ctx.beginPath(); ctx.arc(x + k * 6 + Math.sin(k * 6 + i) * 2, y - k * rise, 2.5 + k * 5, 0, TAU);
    ctx.fillStyle = `rgba(58, 50, 42, ${(0.42 * (1 - k)).toFixed(2)})`; ctx.fill();
  }
}
function gobHead(ctx, x, y, r, helm, faceDir = 0) {
  // ears first, then the round head (top-down), a dented pot helmet on some
  aFill(ctx, [x - r * 0.6, y, x - r * 2.1, y - r * 0.5 + faceDir, x - r * 0.4, y - r * 0.6], C.skinD, 0.6);
  aFill(ctx, [x + r * 0.6, y, x + r * 2.1, y - r * 0.5 - faceDir, x + r * 0.4, y - r * 0.6], C.skinD, 0.6);
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = helm ? C.ironL : C.skin; ctx.fill();
  ctx.strokeStyle = A_INK; ctx.lineWidth = 0.8; ctx.stroke();
  if (helm) { ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.2, r * 0.45, 0, TAU); ctx.fillStyle = C.iron; ctx.fill(); }
}
/** a goblin on the ground hauling on a guy rope, leaning away from the tower */
function puller(ctx, gx, gy, ax, ay, strain, time, i) {
  const away = gx < ax ? -1 : 1;
  const hip = [gx + away * 1.2, gy - 4];
  const sh = [hip[0] + away * (2.2 + strain), hip[1] - 4.6 + strain * 0.4];
  const hd = [sh[0] + away * 0.9, sh[1] - 2.6];
  const vx = ax - sh[0], vy = ay - sh[1], vl = Math.hypot(vx, vy) || 1;
  const hand = [sh[0] + (vx / vl) * 3.6, sh[1] + (vy / vl) * 3.6];
  // rope: deck corner → hands → tail on the ground
  ctx.strokeStyle = A_INK; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(hand[0], hand[1]); ctx.quadraticCurveTo(gx, gy - 1, gx + away * 7, gy + 1.5); ctx.stroke();
  ctx.strokeStyle = C.rope; ctx.lineWidth = 0.8; ctx.stroke();
  const kick = Math.sin(time * 7 + i) * 0.8;
  seg(ctx, hip[0], hip[1], gx - away * 2.2 + kick, gy, 1.4, A_INK);
  seg(ctx, hip[0], hip[1], gx + away * 2.4, gy + 0.6, 1.4, A_INK);
  seg(ctx, hip[0], hip[1], sh[0], sh[1], 3.2, A_INK);
  seg(ctx, hip[0], hip[1], sh[0], sh[1], 2.2, C.rag);
  seg(ctx, sh[0], sh[1], hand[0], hand[1], 1.3, C.skinD);
  gobHead(ctx, hd[0], hd[1], 1.9, i % 2 === 1, away);
}
function bigWheel(ctx, x, y, r, rot, squash) {
  ctx.save(); ctx.translate(x, y); ctx.scale(squash, 1);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = C.woodD; ctx.fill();
  ctx.strokeStyle = A_INK; ctx.lineWidth = 1.6 / squash; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r - 1.5, 0, TAU); ctx.strokeStyle = C.ironL; ctx.lineWidth = 1 / squash; ctx.stroke();
  if (squash > 0.5) {
    ctx.strokeStyle = A_INK; ctx.lineWidth = 0.9; ctx.beginPath();
    for (let i = 0; i < 5; i++) { // five spokes, one snapped
      const a = rot + (i / 5) * TAU;
      ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * (i === 2 ? r * 0.45 : r - 1), Math.sin(a) * (i === 2 ? r * 0.45 : r - 1));
    }
    ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(0, 0, 1.7, 0, TAU); ctx.fillStyle = C.ironL; ctx.fill(); ctx.stroke();
  ctx.restore();
}
function logWheel(ctx, x, y, r, rot, squash) {
  ctx.save(); ctx.translate(x, y); ctx.scale(squash, 1); ctx.rotate(rot);
  // a lopsided log slice: not quite round
  const pts = [];
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; const rr = r * (i === 3 ? 0.82 : i === 7 ? 0.9 : 1); pts.push(Math.cos(a) * rr, Math.sin(a) * rr); }
  aFill(ctx, pts, C.woodL, 1.4 / squash);
  ctx.strokeStyle = 'rgba(23, 17, 10, 0.5)'; ctx.lineWidth = 0.6;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, TAU); ctx.moveTo(r * 0.3, 0); ctx.arc(0, 0, r * 0.3, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 1.1, 0, TAU); ctx.fillStyle = A_INK; ctx.fill();
  ctx.restore();
}
/** heater shield nailed on upside-down: looted from the humans */
function lootedShield(ctx, x, y, s, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI + rot);
  const sh = [-4 * s, -4 * s, 4 * s, -4 * s, 4 * s, 0, 0, 5 * s, -4 * s, 0];
  aFill(ctx, sh, A_AZURE, 1);
  aFill(ctx, [-4 * s, -0.6 * s, 0, -3.2 * s, 4 * s, -0.6 * s, 4 * s, 1.2 * s, 0, -1.4 * s, -4 * s, 1.2 * s], A_OR, 0.5);
  ctx.restore();
  // red ork scrawl over it
  seg(ctx, x - 3 * s, y - 2 * s, x + 3 * s, y + 3 * s, 1.1, A_GULES);
  seg(ctx, x + 3 * s, y - 2 * s, x - 2 * s, y + 3 * s, 1.1, A_GULES);
}

/** bridge falls with accelerating speed, slams, bounces twice */
export function bounceDrop(p) {
  if (p <= 0) return 0;
  if (p < 0.45) return easeInCubic(p / 0.45);
  const k = Math.min(1, (p - 0.45) / 0.55);
  return 1 - Math.abs(Math.sin(k * Math.PI * 2.5)) * 0.14 * (1 - k);
}

/**
 * drawOrkJunkTower(ctx, x, y, opts): same opts as drawWoodcutSiegeTower.
 *   dir, state ('approach'|'docked'|'destroyed'), phase (bridge 0..1), hpPct, time,
 *   reach (deck edge → rampart, px), faceClip (visible body px when a wall stands in front), crew, seed
 */
export function drawOrkJunkTower(ctx, x, y, opts = {}) {
  const { dir = 'up', state = 'approach', phase = 0, hpPct = 1, time = 0, reach = 30, faceClip = Infinity, crew = 5, seed = 1, wreckT = Infinity } = opts;
  ctx.save();
  ctx.translate(x, y);
  if (state === 'destroyed' || hpPct <= 0) { drawTowerWreckKit(ctx, dir, time, seed, JUNK_SKIN, wreckT); ctx.restore(); return; }

  const vertical = dir === 'up' || dir === 'down';
  const fw = vertical ? WIDTH : DEPTH, fh = vertical ? DEPTH : WIDTH;
  const x0 = -fw / 2, x1 = fw / 2, y0 = -fh / 2, y1 = fh / 2;
  const rolling = state === 'approach';
  const R = rng(seed * 7 + 3); // the junk is fixed per tower
  const groundY = y1 + H;
  const p = Math.max(0, Math.min(1, phase));
  const open = state === 'docked' ? bounceDrop(p) : 0;
  // top-heavy wobble: two frequencies while rolling; the bridge slam jolts the whole thing
  const slam = state === 'docked' && p > 0.45 ? Math.sin((p - 0.45) * 34) * Math.exp(-(p - 0.45) * 7) * 3.6 : 0;
  const sway = rolling
    ? Math.sin(time * 2.3 + seed) * 2.8 + Math.sin(time * 6.1 + seed * 2) * 1.2
    : Math.sin(time * 1.7 + seed) * 1 + slam;
  const lean = 2.2 + (hpPct < 0.35 ? 5 : hpPct < 0.65 ? 2 : 0); // the small wheel makes it list to the east
  const bend = (k) => lean * k + sway * k * k;
  const kAt = (sy) => Math.max(0, Math.min(1, (groundY - sy) / H));

  // ---- the stack: four mismatched layers, pinched in the middle, deck overhanging on top
  const layers = [
    { kind: 'chassis', h: 8, w: 1.1 },
    { kind: 'logs', h: 10, w: 0.9 },
    { kind: 'hide', h: 10, w: 0.74 },
    { kind: 'planks', h: 10, w: 0.88 },
  ];
  let yb = groundY;
  for (const L of layers) {
    L.yb = yb; L.yt = yb - L.h; yb = L.yt;
    L.off = (R() - 0.5) * 10; L.tilt = (R() - 0.5) * 4.4; L.jl = (R() - 0.5) * 3.5; L.jr = (R() - 0.5) * 3.5;
    const hw = (fw * L.w) / 2;
    const ct = L.off + bend(kAt(L.yt)), cb = L.off * 0.6 + bend(kAt(L.yb));
    L.Q = [ct - hw + L.jl, L.yt + L.tilt, ct + hw + L.jr, L.yt - L.tilt, cb + hw, L.yb + 1, cb - hw, L.yb + 1];
  }
  const topOff = (R() - 0.5) * 6 + bend(1);
  const ov = 5;
  const dj = () => (R() - 0.5) * 4;
  const D = [x0 - ov + topOff + dj(), y0 - ov + dj(), x1 + ov + topOff + dj(), y0 - ov + dj(), x1 + ov + topOff + dj(), y1 + 2 + dj(), x0 - ov + topOff + dj(), y1 + 2 + dj()];

  const clipH = Math.min(H, faceClip);
  const groundHidden = faceClip < H;
  ctx.save();
  if (faceClip < Infinity) { ctx.beginPath(); ctx.rect(-400, -400, 800, 400 + y1 + clipH); ctx.clip(); }

  if (!groundHidden) {
    // long, ragged shadow to the south-east
    const gy0 = y0 + H, gy1 = y1 + H;
    const sh = [x0, gy1 + 1, x1 + 4, gy1 + 2, x1 + 6 + H * 0.85, gy1 - H * 0.2, x1 + 10 + H * 0.85, gy0 - H * 0.28 + 4, x1 + H * 0.4, gy0 - 2, x1, gy0 + 4];
    trace(ctx, sh); ctx.fillStyle = 'rgba(23, 17, 10, 0.2)'; ctx.fill();
    aXHatch(ctx, sh, ALL, 2.4, 0.28);
  }

  // ---- layers, bottom-up
  for (const L of layers) drawLayer(ctx, L, hpPct, time, R);
  // fires when hurt
  if (hpPct < 0.65) { const q = qp(layers[2].Q, 0.3, 0.75); flame(ctx, q[0], q[1], 0.9, time, 1); }
  if (hpPct < 0.35) { const q = qp(layers[3].Q, 0.75, 0.7); flame(ctx, q[0], q[1], 1.1, time, 2); const q2 = qp(layers[1].Q, 0.6, 0.8); flame(ctx, q2[0], q2[1], 0.8, time, 3); }
  // the deck's underside lip: a thick slab that overhangs the junk below
  const lip = [D[6], D[7], D[4], D[5], D[4] - 1, D[5] + 4, D[6] + 1, D[7] + 4];
  aFill(ctx, lip, C.woodD, 1.3);
  hatchAll(ctx, lip, 1.6, 0.5);

  if (!groundHidden) {
    // shoring pole jammed against the east side, wheels, guy-rope haulers
    const prop = qp(layers[1].Q, 1, 0.15);
    beam(ctx, x1 + 13, groundY + 1, prop[0] - 1, prop[1], 2.2, C.woodL);
    const rollRot = rolling ? time * 2.4 : 0;
    const bob = rolling ? Math.sin(time * 9 + seed) * 0.9 : 0;
    const squash = vertical ? 0.32 : 1;
    bigWheel(ctx, x0 + 6 + bend(0.05), groundY - 5 + bob, 7.4, rollRot, squash);
    logWheel(ctx, x1 - 6 + bend(0.05), groundY - 3 - bob * 0.5, 4.6, rolling ? time * 3.4 : 0.6, squash);
    const strain = 1 + Math.max(0, sway) * 0.5;
    puller(ctx, x0 - 17, groundY + 2, D[0] + 2, D[1] + 3, strain, time, 0);
    puller(ctx, x1 + 24, groundY - 7, D[2] - 2, D[3] + 3, 1 + Math.max(0, -sway) * 0.5, time, 1);
    // a plank shaken loose every couple of seconds
    if (rolling || hpPct < 0.65) fallingJunk(ctx, layers, bend, kAt, fw, groundY, time, seed);
  }
  ctx.restore();

  // ---- deck: crooked planks, uneven stake parapet, crowded goblins, brazier, skull totem
  aFill(ctx, D, C.deck, 2);
  ctx.save();
  trace(ctx, D); ctx.clip();
  ctx.strokeStyle = 'rgba(23, 17, 10, 0.42)'; ctx.lineWidth = 0.8; ctx.beginPath();
  for (let i = 0; i < 9; i++) {
    const py = D[1] - 4 + i * 6 + (R() - 0.5) * 3, tilt = (R() - 0.5) * 0.25;
    ctx.moveTo(D[0] - 6, py); ctx.lineTo(D[2] + 6, py + tilt * fw);
  }
  ctx.stroke();
  // a patched hole in the deck
  aFill(ctx, [topOff - 12, -4, topOff - 4, -6, topOff - 5, 1, topOff - 12, 2], '#2a1d12', 0.8);
  ctx.restore();
  const edges = { up: [D[0], D[1], D[2], D[3]], right: [D[2], D[3], D[4], D[5]], down: [D[6], D[7], D[4], D[5]], left: [D[0], D[1], D[6], D[7]] };
  const stakeSide = (side) => {
    const [ax, ay, bx, by] = edges[side];
    const len = Math.hypot(bx - ax, by - ay);
    const r2 = rng(seed * 11 + side.length * 5 + (side === 'up' ? 1 : 0));
    for (let s = 2; s < len - 1; s += 4.6 + r2() * 2.4) {
      const t = s / len, px = ax + (bx - ax) * t, py = ay + (by - ay) * t;
      const h = 4 + r2() * 6, tilt = (r2() - 0.5) * 0.8 + sway * 0.04;
      const broken = r2() < 0.2;
      const tx = px + Math.sin(tilt) * h, ty = py - Math.cos(tilt) * h;
      if (broken) aFill(ctx, [px - 1.3, py + 1, tx - 1.1, ty + 2, tx + 1.2, ty + 1.2, px + 1.3, py + 1], C.woodD, 0.7);
      else aFill(ctx, [px - 1.4, py + 1, tx, ty, px + 1.4, py + 1], r2() < 0.35 ? C.bone : C.woodL, 0.7);
    }
  };
  const sides = ['up', 'left', 'right', 'down'].filter((s) => s !== dir);
  for (const s of sides) if (s !== 'down') stakeSide(s);
  // crew: crowded, jostling, a couple in pot helmets
  const cr = rng(seed * 5 + 1);
  for (let i = 0; i < Math.min(crew + 1, 7); i++) {
    const cx = topOff + (cr() - 0.5) * (fw - 6) + Math.sin(time * 5 + i * 1.9) * 1.1;
    const cy = (cr() - 0.5) * (fh - 8) + Math.cos(time * 4.3 + i) * 0.8;
    gobHead(ctx, cx, cy, 2.3, i % 3 === 1, Math.sin(time * 3 + i));
  }
  // brazier on a back corner, smoking
  const back = { up: [0, 1], down: [0, -1], left: [1, 0], right: [-1, 0] }[dir];
  const bx = topOff + (back[0] ? back[0] * (fw / 2 - 2) : fw / 2 - 6), by = back[1] ? back[1] * (fh / 2 - 3) : fh / 2 - 6;
  ctx.beginPath(); ctx.ellipse(bx, by, 3.6, 2.4, 0, 0, TAU); ctx.fillStyle = C.iron; ctx.fill(); ctx.strokeStyle = A_INK; ctx.lineWidth = 1; ctx.stroke();
  flame(ctx, bx, by, 0.7, time, 4);
  smoke(ctx, bx, by - 6, time, 3, 26, seed * 0.13);
  // skull totem on the other back corner, whipping further than the deck sways
  const tx0 = topOff + (back[0] ? back[0] * (fw / 2 - 1) : -fw / 2 + 5), ty0 = back[1] ? back[1] * (fh / 2 - 2) : -fh / 2 + 6;
  const whip = sway * 1.6 + lean * 0.8;
  const ttx = tx0 + whip, tty = ty0 - 30;
  beam(ctx, tx0, ty0, ttx, tty, 1.6, C.woodD);
  const rw = Math.sin(time * 6 + seed) * 2;
  aFill(ctx, [ttx + 0.5, tty + 5, ttx + 11 + rw, tty + 4, ttx + 8 + rw, tty + 7, ttx + 12 + rw * 1.3, tty + 10, ttx + 0.5, tty + 11], A_GULES, 0.8);
  for (const [k, r] of [[0, 3.1], [0.22, 2.5]]) {
    const sx = tx0 + (ttx - tx0) * (1 - k), sy = tty + (ty0 - tty) * k;
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.fillStyle = C.bone; ctx.fill(); ctx.strokeStyle = A_INK; ctx.lineWidth = 0.9; ctx.stroke();
    ctx.fillStyle = A_INK; ctx.fillRect(sx - r * 0.55, sy - r * 0.25, r * 0.4, r * 0.4); ctx.fillRect(sx + r * 0.15, sy - r * 0.25, r * 0.4, r * 0.4);
  }
  aFill(ctx, [ttx - 2.6, tty - 1.4, ttx - 6.4, tty - 6.4, ttx - 3.4, tty - 0.2], C.bone, 0.6);
  aFill(ctx, [ttx + 2.6, tty - 1.4, ttx + 6.4, tty - 6.4, ttx + 3.4, tty - 0.2], C.bone, 0.6);
  // south stakes in front of the crew
  if (sides.includes('down')) stakeSide('down');
  // one goblin dangling from the south edge, kicking
  if (!groundHidden || faceClip > 8) {
    const [ax, ay, bx2, by2] = edges.down;
    const hx = ax + (bx2 - ax) * 0.2, hy = ay + (by2 - ay) * 0.2 + 1;
    const swing = Math.sin(time * 3.4 + seed) * 0.35;
    const bodyX = hx + Math.sin(swing) * 6, bodyY = hy + Math.cos(swing) * 6;
    seg(ctx, hx - 1.4, hy, bodyX, bodyY - 2, 1.2, C.skinD);
    seg(ctx, hx + 1.4, hy, bodyX, bodyY - 2, 1.2, C.skinD);
    seg(ctx, bodyX, bodyY - 3, bodyX, bodyY + 2, 3.2, A_INK);
    seg(ctx, bodyX, bodyY - 3, bodyX, bodyY + 2, 2.2, C.rag);
    const kick = Math.sin(time * 11 + seed) * 2;
    seg(ctx, bodyX, bodyY + 2, bodyX - 1.6 + kick, bodyY + 6, 1.3, A_INK);
    seg(ctx, bodyX, bodyY + 2, bodyX + 1.6 - kick, bodyY + 6, 1.3, A_INK);
    gobHead(ctx, bodyX, bodyY - 4.4, 1.9, false, 0);
  }

  // ---- the bridge: two unequal planks lashed together, wobbling upright, then slammed down
  junkBridge(ctx, dir, D, sway, open, reach, time, seed, rolling);
  if (state === 'docked' && p > 0.45 && p < 0.95) dustPuff(ctx, dir, D, reach, (p - 0.45) / 0.5);

  if (hpPct < 0.35) smoke(ctx, topOff + 4, y0 - 2, time, 4, 34, 0.5);
  ctx.restore();
}

function drawLayer(ctx, L, hpPct, time, R) {
  const Q = L.Q;
  if (L.kind === 'chassis') {
    aFill(ctx, Q, C.woodD, 1.6);
    ctx.strokeStyle = 'rgba(23, 17, 10, 0.5)'; ctx.lineWidth = 0.8; ctx.beginPath();
    for (const v of [0.35, 0.7]) { const a = qp(Q, 0, v), b = qp(Q, 1, v); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
    ctx.stroke();
    // iron chain swag and an axle bolt
    const a = qp(Q, 0.2, 0.2), b = qp(Q, 0.65, 0.25);
    ctx.strokeStyle = C.ironL; ctx.lineWidth = 1; ctx.setLineDash([1.4, 1]); ctx.beginPath();
    ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo((a[0] + b[0]) / 2, a[1] + 5, b[0], b[1]); ctx.stroke(); ctx.setLineDash([]);
  } else if (L.kind === 'logs') {
    aFill(ctx, Q, C.dark, 1.4);
    // three horizontal logs, ends sticking out past the frame, rope lashings
    for (let i = 0; i < 3; i++) {
      const v = 0.18 + i * 0.32, j = (R() - 0.5) * 2;
      const a = qp(Q, 0, v), b = qp(Q, 1, v);
      const ext = 2 + R() * 3;
      beam(ctx, a[0] - ext, a[1] + j, b[0] + ext * 0.7, b[1] - j, 2.6, i % 2 ? C.wood : C.woodL);
      ctx.beginPath(); ctx.arc(a[0] - ext, a[1] + j, 1.6, 0, TAU); ctx.fillStyle = '#c49a64'; ctx.fill(); ctx.strokeStyle = A_INK; ctx.lineWidth = 0.6; ctx.stroke();
    }
    for (const u of [0.14, 0.86]) {
      const a = qp(Q, u, 0.05), b = qp(Q, u, 0.95);
      ctx.strokeStyle = C.rope; ctx.lineWidth = 1; ctx.beginPath();
      for (let k = 0; k < 4; k++) { const t0 = k / 4, t1 = (k + 1) / 4; ctx.moveTo(a[0] - 1.6, a[1] + (b[1] - a[1]) * t0); ctx.lineTo(a[0] + 1.6, a[1] + (b[1] - a[1]) * t1); }
      ctx.stroke();
    }
    // eyes in the dark gaps
    const e = qp(Q, 0.55, 0.34 + 0.16);
    if (Math.sin(time * 0.9) > -0.6) { ctx.fillStyle = '#f4c04a'; ctx.fillRect(e[0] - 2, e[1] - 0.6, 1.2, 1.2); ctx.fillRect(e[0] + 0.8, e[1] - 0.6, 1.2, 1.2); }
  } else if (L.kind === 'hide') {
    aFill(ctx, Q, C.hide, 1.4);
    // patchwork: three hides of different colours, stitched
    const cols = [C.hideD, C.hide2, C.hide3];
    const cuts = [0, 0.3 + R() * 0.1, 0.62 + R() * 0.1, 1];
    for (let i = 0; i < 3; i++) {
      if (hpPct < 0.65 && i === 1) continue; // torn away
      const a = qp(Q, cuts[i], 0.05), b = qp(Q, cuts[i + 1], 0.1 + R() * 0.1), c = qp(Q, cuts[i + 1], 0.95), d = qp(Q, cuts[i], 0.9);
      const pts = [a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1]];
      aFill(ctx, pts, cols[i], 0.8);
      hatchAll(ctx, pts, 1.8, 0.3);
    }
    if (hpPct < 0.65) {
      const a = qp(Q, 0.36, 0.15), b = qp(Q, 0.6, 0.2), c = qp(Q, 0.58, 0.9), d = qp(Q, 0.38, 0.85);
      aFill(ctx, [a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1]], C.dark, 0.9);
    }
    const s = qp(Q, 0.5, 0.5);
    if (hpPct >= 0.65) lootedShield(ctx, s[0], s[1], 0.85, 0.25);
    // war paint eye
    const w = qp(Q, 0.82, 0.45);
    ctx.strokeStyle = A_GULES; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.ellipse(w[0], w[1], 3, 1.8, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = A_GULES; ctx.beginPath(); ctx.arc(w[0], w[1], 0.9, 0, TAU); ctx.fill();
  } else {
    aFill(ctx, Q, C.wood, 1.4);
    // crooked planks nailed every which way
    for (let i = 0; i < 5; i++) {
      const v0 = R() * 0.75, u0 = R() * 0.2, u1 = 0.8 + R() * 0.25, dv = (R() - 0.5) * 0.5;
      const a = qp(Q, u0, v0), b = qp(Q, u1, Math.max(0, Math.min(1, v0 + dv)));
      beam(ctx, a[0], a[1], b[0], b[1], 2.4, i % 2 ? C.woodL : C.wood);
      ctx.fillStyle = C.ironL; ctx.fillRect(a[0] + 1, a[1] - 0.6, 1, 1); ctx.fillRect(b[0] - 2, b[1] - 0.6, 1, 1);
    }
    // a peephole with a goblin squinting out
    const e = qp(Q, 0.3, 0.55);
    ctx.beginPath(); ctx.ellipse(e[0], e[1], 2.6, 1.7, 0, 0, TAU); ctx.fillStyle = C.dark; ctx.fill(); ctx.strokeStyle = A_INK; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.fillStyle = '#f4c04a'; ctx.fillRect(e[0] - 1.6, e[1] - 0.5, 1, 1); ctx.fillRect(e[0] + 0.6, e[1] - 0.5, 1, 1);
  }
  // shade the west side, ink the outline again on top of the decoration
  const q0 = qp(Q, 0.28, 0.5);
  aHatch(ctx, Q, q0[0], 2.2, 0.32);
  trace(ctx, Q); ctx.strokeStyle = A_INK; ctx.lineWidth = 1.5; ctx.stroke();
}

function fallingJunk(ctx, layers, bend, kAt, fw, groundY, time, seed) {
  const T = 2.3, t = time / T + seed * 0.37;
  const ci = Math.floor(t), f = t - ci;
  const r = rng(ci * 13 + seed * 3 + 1);
  const L = layers[1 + Math.floor(r() * 3)];
  const side = r() < 0.5 ? -1 : 1;
  const sx = side * ((fw * L.w) / 2 + 1) + L.off + bend(kAt(L.yt)), sy = L.yt + 3;
  const ex = sx + side * (5 + r() * 9), ey = groundY + 1 + r() * 7;
  const spin = (r() - 0.5) * 9, rest = (r() - 0.5) * 2;
  const fallT = 0.22;
  let px, py, rot;
  if (f < fallT) { const k = f / fallT; px = sx + (ex - sx) * k; py = sy + (ey - sy) * k * k; rot = spin * k; }
  else { px = ex; py = ey; rot = rest; }
  const alpha = f < 0.8 ? 1 : (1 - f) / 0.2;
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(px, py); ctx.rotate(rot);
  aFill(ctx, [-4.5, -1.2, 4.5, -1.2, 4.5, 1.2, -4.5, 1.2], C.woodL, 0.8);
  ctx.restore();
  if (f > fallT && f < fallT + 0.12) { // little dust where it landed
    const k = (f - fallT) / 0.12;
    ctx.beginPath(); ctx.arc(ex, ey, 2 + k * 4, 0, TAU); ctx.fillStyle = `rgba(150, 128, 92, ${(0.5 * (1 - k)).toFixed(2)})`; ctx.fill();
  }
}

function junkBridge(ctx, dir, D, sway, open, reach, time, seed, rolling) {
  const [dx, dy] = DIRV[dir];
  const minX = Math.min(D[0], D[6]), maxX = Math.max(D[2], D[4]);
  const minY = Math.min(D[1], D[3]), maxY = Math.max(D[5], D[7]);
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  const px = -dy, py = dx; // across the bridge
  // hinge: middle of the deck edge facing the wall
  const hx = dir === 'left' ? minX : dir === 'right' ? maxX : cx;
  const hy = dir === 'up' ? minY : dir === 'down' ? maxY : cy;
  const L = Math.max(18, reach + 6);
  const Lup = Math.min(L, 22);
  const ang = open * Math.PI * 0.5;
  const along = Math.sin(ang), up = Math.cos(ang);
  // upright it wobbles side to side on its ropes; flat it lands a little askew
  const skew = Math.sin(time * 4.7 + seed) * (rolling ? 4 : 1.5) * (1 - open) + 2.2 * open;
  const planks = [[-11, -1.2, 1], [1.2, 10, 0.86]];
  // rope from the deck back to the long plank's tip, sagging when slack
  const tipFor = (b0, b1, k) => {
    const len = (Lup + (L - Lup) * open) * k;
    // once down, the tip rests on the rampart while the deck keeps swaying above it
    const ox = dx * len * along + px * skew * k - sway * open * k;
    const oy = dy * len * along - len * up + py * skew * k;
    return [hx + px * b0 + ox, hy + py * b0 + oy, hx + px * b1 + ox, hy + py * b1 + oy];
  };
  for (const [b0, b1, k] of planks) {
    const [t0x, t0y, t1x, t1y] = tipFor(b0, b1, k);
    const pts = [hx + px * b0, hy + py * b0, hx + px * b1, hy + py * b1, t1x, t1y, t0x, t0y];
    aFill(ctx, pts, open > 0.5 ? (k === 1 ? C.woodL : C.wood) : C.wood, 1.4);
    if (open < 0.5) hatchAll(ctx, pts, 2, 0.35);
    ctx.strokeStyle = 'rgba(23, 17, 10, 0.4)'; ctx.lineWidth = 0.7; ctx.beginPath();
    for (let s = 0.2; s < 1; s += 0.2) {
      ctx.moveTo(pts[0] + (t0x - pts[0]) * s, pts[1] + (t0y - pts[1]) * s);
      ctx.lineTo(pts[2] + (t1x - pts[2]) * s, pts[3] + (t1y - pts[3]) * s);
    }
    ctx.stroke();
  }
  // crossbars lashing the two planks together
  for (const s of [0.3, 0.68]) {
    const [a0x, a0y] = tipFor(-11, -1.2, s);
    const [, , b1x, b1y] = tipFor(1.2, 10, s);
    beam(ctx, a0x, a0y, b1x, b1y, 1.6, C.woodD);
  }
  // teeth/spikes on the long plank's tip
  const [t0x, t0y, t1x, t1y] = tipFor(-11, -1.2, 1);
  for (let i = 0; i < 3; i++) {
    const s = (i + 0.5) / 3;
    const bx = t0x + (t1x - t0x) * s, by = t0y + (t1y - t0y) * s;
    const ex = dx * 3.6 * (0.3 + along * 0.7), ey = dy * 3.6 * (0.3 + along * 0.7) - 3.6 * up;
    aFill(ctx, [bx - px * 1.4, by - py * 1.4, bx + ex, by + ey, bx + px * 1.4, by + py * 1.4], C.bone, 0.6);
  }
  // haul rope from the deck to the tip
  const rx = hx - dx * 10, ry = hy - dy * 10 - 8;
  const mx = (t0x + t1x) / 2, my = (t0y + t1y) / 2;
  ctx.strokeStyle = A_INK; ctx.lineWidth = 1.3; ctx.beginPath();
  ctx.moveTo(rx, ry); ctx.quadraticCurveTo((rx + mx) / 2 + px * 3, (ry + my) / 2 + 6 * open, mx, my); ctx.stroke();
  ctx.strokeStyle = C.rope; ctx.lineWidth = 0.7; ctx.stroke();
}

function dustPuff(ctx, dir, D, reach, k) {
  const [dx, dy] = DIRV[dir];
  const minX = Math.min(D[0], D[6]), maxX = Math.max(D[2], D[4]);
  const minY = Math.min(D[1], D[3]), maxY = Math.max(D[5], D[7]);
  const hx = dir === 'left' ? minX : dir === 'right' ? maxX : (minX + maxX) / 2;
  const hy = dir === 'up' ? minY : dir === 'down' ? maxY : (minY + maxY) / 2;
  const L = Math.max(18, reach + 6);
  const tx = hx + dx * L, ty = hy + dy * L;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    ctx.beginPath(); ctx.arc(tx + Math.cos(a) * k * 10, ty + Math.sin(a) * k * 5, 2 + k * 3, 0, TAU);
    ctx.fillStyle = `rgba(160, 138, 100, ${(0.55 * (1 - k)).toFixed(2)})`; ctx.fill();
  }
}

/**
 * The Junk Tower's materials for the shared tower wreck (js/siegeTowerArt.js): it goes over
 * like the Belfry and the Spire, but it is built from junk. Mismatched patched hides with
 * stitches, a red war-paint fang, the looted human shield nailed on upside-down, stake posts,
 * the big spoked wheel and the log-slice wheel, a skull totem for a flag. And goblins: one
 * pinned under the top chunk kicking its legs, one fleeing with its backside on fire.
 */
const JUNK_SKIN = {
  height: H, wood: C.wood, woodL: C.woodL, woodD: C.woodD, deck: C.deck, interior: C.dark, dust: '160, 138, 100',
  clad(ctx, Q, s, R, time, torn) {
    ctx.strokeStyle = 'rgba(23, 17, 10, 0.35)'; ctx.lineWidth = 0.7; ctx.beginPath();
    for (let u = 0.1; u < 1; u += 0.13) { ctx.moveTo(...Q(u, 0)); ctx.lineTo(...Q(u + 0.03, 1)); } // crooked planks
    ctx.stroke();
    const cols = [C.hide, C.hide2, C.hideD, C.hide3];
    for (let p = 0; p < 4; p++) {
      if (torn && (p + s) % 3 === 2) continue;
      const u0 = 0.05 + p * 0.23, u1 = u0 + 0.2 + ((p + s) % 2) * 0.03;
      const v0 = 0.1 + ((p * 3 + s) % 3) * 0.04, v1 = 0.86 - ((p + s * 2) % 3) * 0.05;
      const pts = [...Q(u0, v0), ...Q(u1, v0 + 0.03), ...Q(u1, v1), ...Q((u0 + u1) / 2, v1 + 0.05), ...Q(u0, v1)];
      aFill(ctx, pts, cols[(p + s) % 4], 0.9);
      hatchAll(ctx, pts, 1.7, 0.35);
      ctx.strokeStyle = '#d8c79a'; ctx.lineWidth = 0.5; ctx.beginPath(); // stitches
      for (let v = v0 + 0.1; v < v1 - 0.05; v += 0.14) { const [x, y] = Q((u0 + u1) / 2, v); ctx.moveTo(x - 0.9, y); ctx.lineTo(x + 0.9, y + 0.8); }
      ctx.stroke();
    }
    if (s === 1) {
      ctx.strokeStyle = A_GULES; ctx.lineWidth = 1.4; ctx.beginPath(); // the war-paint fang zigzag
      for (let i = 0; i <= 8; i++) { const [x, y] = Q(i / 8, i % 2 ? 0.62 : 0.38); ctx[i ? 'lineTo' : 'moveTo'](x, y); }
      ctx.stroke();
    }
    if (s === 2 || (s === 0 && !torn)) { const [x, y] = Q(0.7, 0.5); lootedShield(ctx, x, y, 0.7, 0.3); }
    for (const v of [0.04, 0.96]) beam(ctx, ...Q(0, v), ...Q(1, v), 1.4, C.woodD);
    void R; void time;
  },
  deckTop(ctx, Q) {
    ctx.strokeStyle = 'rgba(23, 17, 10, 0.35)'; ctx.lineWidth = 0.7; ctx.beginPath();
    for (let v = 0.1; v < 1; v += 0.13) { ctx.moveTo(...Q(0, v)); ctx.lineTo(...Q(1, v + 0.04)); }
    ctx.stroke();
  },
  deckEnd(ctx, Q) {
    aFill(ctx, [...Q(0, 0), ...Q(1, 0), ...Q(1, 0.18), ...Q(0, 0.18)], C.deck, 0.9);
    // the ragged stake parapet, splayed out
    for (let u = 0.06; u < 0.96; u += 0.12) {
      const [x0, y0] = Q(u, 0.04), [x1, y1] = Q(u + 0.04, -0.2 - ((u * 50 | 0) % 3) * 0.05);
      beam(ctx, x0, y0, x1, y1, 1.3, (u * 100 | 0) % 24 < 12 ? C.woodL : C.bone);
    }
  },
  post(ctx, x0, y0, x1, y1) {
    beam(ctx, x0, y0, x1, y1, 2.8, C.woodD);
    aFill(ctx, [x1 - 1.6, y1 + 0.5, x1 - 0.2, y1 - 3.6, x1 + 1.6, y1 + 0.5], C.woodL, 0.6); // sharpened stake
    seg(ctx, x0 - 1.5, y0 - 4, x0 + 1.5, y0 - 3, 0.9, C.rope, 'butt'); // rope lashing
  },
  wheel(ctx, x, y, r, squash) { bigWheel(ctx, x, y, r + 1.2, 0.4, squash); },
  wheelFlat(ctx, x, y) { logWheel(ctx, x, y, 4.6, 1.2, 1); },
  debris(ctx, x, y, ang, i) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    if (i % 3 === 2) { const h = [-5, -3.5, 4, -4, 5.5, 3, -3.5, 4]; aFill(ctx, h, i % 2 ? C.hideD : C.hide2, 0.8); }
    else if (i % 3 === 1) { beam(ctx, -6, 0, 6, 0, 2.4, C.woodD); ctx.beginPath(); ctx.arc(6, 0, 1.3, 0, TAU); ctx.fillStyle = '#c49a64'; ctx.fill(); }
    else aFill(ctx, [-6, -1.4, 6, -1.2, 5, 1.4, -6, 1.2], C.woodL, 0.8);
    ctx.restore();
  },
  bridge(ctx, x, y, ang) {
    // the two unequal lashed planks
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    aFill(ctx, [-6, -11, 0, -11, 0, 10, -6, 9], C.woodL, 1.1);
    aFill(ctx, [0.6, -9, 6, -10, 6.5, 11, 0.6, 11], C.wood, 1.1);
    seg(ctx, -6, -3, 6.5, -4, 1, C.rope, 'butt'); seg(ctx, -6, 5, 6.5, 4, 1, C.rope, 'butt');
    ctx.restore();
  },
  flag(ctx, x, y, ang) {
    // the skull totem, snapped off
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    beam(ctx, -12, 0, 3, 0, 1.6, C.woodD);
    ctx.restore();
    const tx = x + Math.cos(ang) * 6, ty = y + Math.sin(ang) * 6;
    ctx.beginPath(); ctx.arc(tx, ty, 3, 0, TAU); ctx.fillStyle = C.bone; ctx.fill(); ctx.strokeStyle = A_INK; ctx.lineWidth = 0.9; ctx.stroke();
    ctx.fillStyle = A_INK; ctx.fillRect(tx - 1.6, ty - 0.8, 1.1, 1.1); ctx.fillRect(tx + 0.5, ty - 0.8, 1.1, 1.1);
    seg(ctx, tx - 4, ty + 3, tx - 7, ty + 6, 1, A_GULES, 'butt');
  },
  pole(ctx, x0, y0, x1, y1) {
    beam(ctx, x0, y0, x1, y1, 1.4, C.woodD);
    ctx.beginPath(); ctx.arc(x1, y1, 2.8, 0, TAU); ctx.fillStyle = C.bone; ctx.fill(); ctx.strokeStyle = A_INK; ctx.lineWidth = 0.9; ctx.stroke();
  },
  fire: flame,
  smoke(ctx, x, y, time, off) { smoke(ctx, x, y, time, 4, 28, off * 0.1); },
  afterSettled(ctx, P, chunks, time, k, HF) {
    if (k < 1) return;
    // a goblin pinned under the top chunk, legs kicking
    const ch = chunks[1];
    const [gx, gy] = P(ch.a + ch.L * 0.5, ch.lat + ch.W / 2 + 0.5, 0);
    for (const [i, off] of [[0, -1.2], [1, 1.2]]) {
      const kick = Math.sin(time * 14 + i * 2) * 1.6;
      seg(ctx, gx + off, gy, gx + off * 1.6 + kick, gy + 4.5, 2.2, A_INK);
      seg(ctx, gx + off, gy, gx + off * 1.6 + kick, gy + 4.5, 1.1, C.skinD);
    }
    // another runs off with its backside on fire, looping away and back
    const run = (time * 0.6) % 1, [sx, sy] = P(HF + 30 + run * 30, -24 - Math.sin(run * TAU) * 6, 0);
    const bob = Math.abs(Math.sin(time * 18)) * 1.4;
    seg(ctx, sx - 1, sy, sx - 2 + Math.sin(time * 18) * 1.6, sy + 3.5, 1.3, A_INK);
    seg(ctx, sx + 1, sy, sx + 2 - Math.sin(time * 18) * 1.6, sy + 3.5, 1.3, A_INK);
    seg(ctx, sx, sy - bob, sx, sy - 4 - bob, 3, A_INK); seg(ctx, sx, sy - bob, sx, sy - 4 - bob, 2, C.rag);
    gobHead(ctx, sx + 0.6, sy - 6 - bob, 1.9, false, 0);
    flame(ctx, sx - 1.2, sy - 1 - bob, 0.35, time, 9);
  },
};
