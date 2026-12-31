// js/woodcutArt.js
// "Ironwood Woodcut" art style (A) for all 16 units: the Ork Horde (7) and the human
// defenders (6) and invaders (3). Manuscript-marginalia look: faceted shapes, heavy ink,
// hatch shading on the back half, heraldic accents (defenders azure + or, invaders gules +
// sable, orks earthy with gules / or / azure / vert). Painters share the contract of
// js/orkArt.js and js/unitArt.js (feet at the origin, facing +X), so render.js can swap
// styles per frame. drawWoodcutUnit(..., { fx: true }) adds the improved-animation layer.

import { ORK_UNIT_TYPES } from './orkArt.js';
import { UNIT_TYPES } from './unitArt.js';
import { isHost, artOf } from './garrisons.js';

const TAU = Math.PI * 2;
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInCubic = (t) => t * t * t;

function spearJab(isAtk, phase) {
  if (!isAtk) return 0;
  if (phase < 0.28) return -3.5 * (phase / 0.28);
  if (phase < 0.48) return -3.5 + 11 * easeOutCubic((phase - 0.28) / 0.2);
  return 7.5 * (1 - (phase - 0.48) / 0.52);
}
function bowDraw(isAtk, phase) {
  return isAtk ? (phase < 0.62 ? phase / 0.62 : Math.max(0, 1 - (phase - 0.62) * 4)) : 0;
}
/** Generic attack swing curve (same pacing as js/orkArt.js). */
function swingCurve(phase, hit, from = 0.25, back = -1.35, through = 0.95) {
  const wind = hit * 0.62;
  if (phase < wind) return { a: from + (back - from) * easeOutCubic(phase / wind), slash: 0 };
  if (phase < hit + 0.08) {
    const t = (phase - wind) / (hit + 0.08 - wind);
    return { a: back + (through - back) * easeInCubic(Math.min(1, t * 1.15)), slash: 0.8 * t };
  }
  const t = (phase - hit - 0.08) / (1 - hit - 0.08);
  return { a: through + (from - through) * easeOutCubic(t), slash: 0.7 * (1 - t) * (t < 0.4 ? 1 : 0) };
}
function trace(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
}
function seg(ctx, x1, y1, x2, y2, w, color, cap = 'round') {
  ctx.lineCap = cap;
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.lineCap = 'butt';
}


// =====================================================================================
// STYLE A — "Ironwood Woodcut": manuscript-marginalia goblins. Angular faceted shapes,
// heavy ink, a limited earthy palette with heraldic accent tinctures (or / gules / azure),
// and hatch-line shading instead of colour shading. Matches the parchment + gold-serif HUD.
// =====================================================================================
const A_INK = '#17110a';

function aFill(ctx, pts, fill, lw = 1.6) {
  trace(ctx, pts);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineJoin = 'miter';
  ctx.strokeStyle = A_INK;
  ctx.lineWidth = lw;
  ctx.stroke();
  ctx.lineJoin = 'round';
}
/** Keep the part of a polygon left of x = maxX (Sutherland-Hodgman, one edge). */
const _clipOut = [];
function clipLeft(pts, maxX) {
  const out = (_clipOut.length = 0, _clipOut);
  const n = pts.length / 2;
  for (let i = 0; i < n; i++) {
    const ax = pts[i * 2], ay = pts[i * 2 + 1];
    const j = (i + 1) % n;
    const bx = pts[j * 2], by = pts[j * 2 + 1];
    const aIn = ax <= maxX, bIn = bx <= maxX;
    if (aIn) out.push(ax, ay);
    if (aIn !== bIn) out.push(maxX, ay + (by - ay) * ((maxX - ax) / (bx - ax)));
  }
  return out;
}
// Hatching: the diagonal lines are clipped to the shape analytically (scanline style) and
// stroked as one path, so there is no clip region, no save/restore and no pattern fill.
const hatchPts = [];
function hatchPath(ctx, q, d, gap) {
  let cMin = Infinity, cMax = -Infinity;
  const n = q.length / 2;
  for (let i = 0; i < n; i++) {
    const c = q[i * 2] + d * q[i * 2 + 1];
    if (c < cMin) cMin = c;
    if (c > cMax) cMax = c;
  }
  ctx.beginPath();
  for (let c = Math.ceil(cMin / gap) * gap; c < cMax; c += gap) {
    hatchPts.length = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const ax = q[i * 2], ay = q[i * 2 + 1], bx = q[j * 2], by = q[j * 2 + 1];
      const fa = ax + d * ay - c, fb = bx + d * by - c;
      if ((fa < 0) !== (fb < 0)) {
        const t = fa / (fa - fb);
        hatchPts.push(ay + (by - ay) * t);
      }
    }
    if (hatchPts.length < 2) continue;
    hatchPts.sort((p1, p2) => p1 - p2);
    for (let k = 0; k + 1 < hatchPts.length; k += 2) {
      const y0 = hatchPts[k], y1 = hatchPts[k + 1];
      ctx.moveTo(c - d * y0, y0);
      ctx.lineTo(c - d * y1, y1);
    }
  }
}
/** Diagonal hatch inside the polygon, only left of maxX (the shadow side). */
function aHatch(ctx, pts, maxX = 0, gap = 1.6, alpha = 0.6) {
  const q = clipLeft(pts, maxX);
  if (q.length < 6) return;
  hatchPath(ctx, q, 1, gap);
  ctx.strokeStyle = `rgba(23, 17, 10, ${alpha})`;
  ctx.lineWidth = 0.55;
  ctx.stroke();
}
function aLimb(ctx, x1, y1, x2, y2, w, color) {
  seg(ctx, x1, y1, x2, y2, w + 2, A_INK, 'square');
  seg(ctx, x1, y1, x2, y2, w, color, 'square');
}
// ------------------------------------------------------------------ A: orks
const A_OR = '#c9a227';
const A_GULES = '#9e2b1d';
const A_AZURE = '#2c4b80';

/** Engraved slash: two thin parallel ink arcs instead of a soft glow. */
function aSlash(ctx, r, a0, a1, alpha) {
  if (alpha <= 0.05) return;
  ctx.strokeStyle = `rgba(23, 17, 10, ${(alpha * 0.8).toFixed(2)})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, r, a0, a1);
  ctx.moveTo(Math.cos(a0) * (r - 2.6), Math.sin(a0) * (r - 2.6));
  ctx.arc(0, 0, r - 2.6, a0, a1 - 0.25);
  ctx.stroke();
}
function aFeet(ctx, stride, spread, w, color, lift) {
  for (const side of [-1, 1]) {
    const x = side * spread - side * stride * spread * 0.95;
    const y = -Math.max(0, side * -stride) * lift;
    aFill(ctx, [x - w * 0.7, y, x + w, y, x + w * 0.7, y - w * 0.7, x - w * 0.6, y - w * 0.75], color, 1.3);
  }
}

/** Second hatch direction, for cross-hatching the darkest side of big masses. */
function aXHatch(ctx, pts, maxX = 0, gap = 1.8, alpha = 0.45) {
  const q = clipLeft(pts, maxX);
  if (q.length < 6) return;
  hatchPath(ctx, q, -1, gap);
  ctx.strokeStyle = `rgba(23, 17, 10, ${alpha})`;
  ctx.lineWidth = 0.5;
  ctx.stroke();
}
/** Ink-outlined curved stroke (horns, staffs, bows). */
function inkCurve(ctx, build, w, color) {
  ctx.lineCap = 'round';
  build(); ctx.strokeStyle = A_INK; ctx.lineWidth = w + 2; ctx.stroke();
  build(); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke();
  ctx.lineCap = 'butt';
}

// =====================================================================================
// HUMANS: defenders (azure + or) and invaders (gules + sable)
// =====================================================================================
const SKIN = '#dcae86';
const STEEL = '#a9b0b6', STEEL_D = '#6e747b', STEEL_L = '#ccd2d7';
const AZ = '#33558c', AZ_L = '#5577b0';
const GU_D = '#6d2520';
const SABLE = '#2a2a30';
const LEATHER = '#6b4a2a';

function hBoots(ctx, stride, color = '#4a3525') {
  for (const fx of [-4.5 + stride * 4.2, 4.5 - stride * 4.2]) {
    const fy = -Math.abs(stride) * 1.4;
    aFill(ctx, [fx - 3.2, fy, fx + 4.2, fy, fx + 3.4, fy - 2.2, fx + 0.6, fy - 2.8, fx - 2.8, fy - 3.4], color, 1.3);
  }
}

function hTorso(ctx, y, w, h, main, trim, o = {}) {
  const t = y - h, hw = w / 2;
  const pts = [-hw - 0.8, t + 1.8, -hw + 1.4, t, hw - 1.4, t, hw + 0.8, t + 1.8, hw - 0.2, y, -hw + 0.2, y];
  aFill(ctx, pts, main, 1.6);
  if (o.mail || o.quilt) {
    ctx.save();
    trace(ctx, pts);
    ctx.clip();
    ctx.strokeStyle = o.mail ? 'rgba(23,17,10,0.45)' : 'rgba(23,17,10,0.35)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    if (o.mail) {
      for (let ry = t + 1, row = 0; ry <= y; ry += 1.4, row++) {
        for (let rx = -hw - 1 + (row % 2) * 0.8; rx <= hw + 1; rx += 1.6) {
          ctx.moveTo(rx + 0.8, ry);
          ctx.arc(rx, ry, 0.8, 0, Math.PI);
        }
      }
    } else {
      for (let d = -w - h; d < w + h; d += 3) {
        ctx.moveTo(-hw + d, t); ctx.lineTo(-hw + d + h, y);
        ctx.moveTo(-hw + d, y); ctx.lineTo(-hw + d + h, t);
      }
    }
    ctx.stroke();
    ctx.restore();
  }
  aHatch(ctx, pts, -hw * 0.35, 1.5, 0.55);
  if (trim) aFill(ctx, [-hw + 0.3, y - 3, hw - 0.3, y - 3, hw - 0.2, y, -hw + 0.2, y], trim, 1);
  const by = y - h * 0.38;
  aFill(ctx, [-hw + 0.3, by, hw - 0.3, by, hw - 0.3, by + 2.4, -hw + 0.3, by + 2.4], o.belt || '#4a321e', 1);
  aFill(ctx, [-1.4, by - 0.3, 1.4, by - 0.3, 1.4, by + 2.7, -1.4, by + 2.7], A_OR, 0.8);
}

/** Faceted human head in profile + one of the helmet styles of js/unitArt.js. */
function hHead(ctx, y, style, o = {}) {
  ctx.save();
  ctx.translate(0, y);
  const fl = o.flutter || 0;
  if (style === 'hood') {
    aFill(ctx, [-5.4, -4.6, -12.6, -1.4 + fl, -11.4, 0.6 + fl, -6.4, -1.0], o.hoodColor, 1.2);
  }
  if (style === 'knight') {
    const plume = [-1.4, -7.2, -6, -12.6, -11.8, -10.4, -8.4, -7.6, -12.2, -5.2 + fl * 0.4, -6.4, -4.6, -1.6, -4.8];
    aFill(ctx, plume, A_GULES, 1.2);
    aHatch(ctx, plume, -5, 1.3, 0.5);
  }
  const face = [-5.6, -2.4, -3.6, -5.8, 1.8, -6.2, 5.2, -3.8, 6.1, 0, 7.4, 1.8, 5.9, 2.5, 5.5, 4.4, 2.8, 6, -2.4, 5.8, -5.8, 2.6];
  aFill(ctx, face, SKIN, 1.5);
  aHatch(ctx, face, -1.8, 1.4, 0.5);
  aFill(ctx, [-1.6, -1.6, 0.2, -1.2, 0.4, 1.8, -1.4, 2.2], SKIN, 0.9);
  seg(ctx, 3.0, -0.6, 4.6, -0.4, 0.9, A_INK, 'butt');
  seg(ctx, 3.4, 3.8, 5.2, 3.6, 0.7, A_INK, 'butt');

  if (style === 'nasal') {
    const cap = [-6.6, -1.4, -5, -5.8, 0.4, -9.4, 4.8, -6.2, 6.8, -1.6];
    aFill(ctx, cap, '#8e959c', 1.5);
    aHatch(ctx, cap, -1, 1.3, 0.55);
    aFill(ctx, [-6.8, -2.6, 6.9, -2.8, 6.8, -1.0, -6.6, -0.8], STEEL_L, 1);
    aFill(ctx, [5.6, -2.4, 7.0, -2.6, 7.2, 2.8, 5.8, 3.0], STEEL_L, 1);
  } else if (style === 'knight') {
    const helm = [-6.8, -4.6, -3, -7.8, 3.6, -7.8, 6.8, -5.2, 7.2, 4, 4.8, 6.6, -4.8, 6.6, -7, 2.4];
    aFill(ctx, helm, STEEL_D, 1.6);
    aHatch(ctx, helm, -1.4, 1.4, 0.7);
    aFill(ctx, [0.4, -1.8, 7.1, -2.0, 7.1, -0.2, 0.4, 0], '#141518', 0.6);
    ctx.fillStyle = A_INK;
    for (const [bx, by] of [[4.4, 2.2], [5.8, 2.2], [4.4, 3.8], [5.8, 3.8]]) ctx.fillRect(bx, by, 0.7, 0.7);
  } else if (style === 'hood') {
    const cowl = [-7.2, 5.4, -7.4, -1.6, -5, -6.8, 0.6, -8.2, 5.2, -6.4, 7, -2.8, 4.6, -3.2, 2.6, -1.6, 1.8, 2.4, 2.6, 6.2, -1.2, 7.4];
    aFill(ctx, cowl, o.hoodColor, 1.5);
    aHatch(ctx, cowl, -1, 1.4, 0.55);
  }
  ctx.restore();
}

function hSword(ctx, x, y, angle, len, slash) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  aSlash(ctx, len + 2, -0.75, 0.35, slash);
  aFill(ctx, [0, -1.7, len - 3, -1.4, len + 1.2, 0, len - 3, 1.4, 0, 1.7], STEEL_L, 1.2);
  seg(ctx, 1.4, 0, len - 3.4, 0, 0.5, A_INK, 'butt');
  aFill(ctx, [-5.6, -1.2, -1.6, -1.2, -1.6, 1.2, -5.6, 1.2], '#5a3b22', 0.9);
  aFill(ctx, [-7.6, 0, -6.2, -1.5, -5, 0, -6.2, 1.5], A_OR, 0.8);
  aFill(ctx, [-1.6, -4.2, 1.0, -4.2, 1.0, 4.2, -1.6, 4.2], A_OR, 1);
  ctx.restore();
}

function hRoundShield(ctx, x, y, r, field) {
  ctx.save();
  ctx.translate(x, y);
  const rim = [], inner = [];
  for (let i = 0; i < 8; i++) {
    const an = i * Math.PI / 4 + Math.PI / 8;
    rim.push(Math.cos(an) * r * 0.85, Math.sin(an) * r);
    inner.push(Math.cos(an) * r * 0.66, Math.sin(an) * r * 0.8);
  }
  aFill(ctx, rim, '#8e949a', 1.5);
  aFill(ctx, inner, field, 0.8);
  ctx.save();
  trace(ctx, inner);
  ctx.clip();
  ctx.fillStyle = '#e9dfc2';
  trace(ctx, [-r, -r * 0.2, r, r * 0.6, r, r * 0.95, -r, r * 0.15]);
  ctx.fill();
  ctx.restore();
  aHatch(ctx, rim, -r * 0.2, 1.4, 0.45);
  aFill(ctx, [-r * 0.26, 0, 0, -r * 0.3, r * 0.26, 0, 0, r * 0.3], STEEL_L, 1);
  ctx.restore();
}

function hBow(ctx, x, y, drawAmt, bh, twang = 0) {
  ctx.save();
  ctx.translate(x, y);
  const flex = drawAmt * 2.5, pullX = -3.5 - drawAmt * 6.5 + twang;
  seg(ctx, 2 - flex, -bh / 2, pullX, 0, 0.8, '#efe7d2');
  seg(ctx, pullX, 0, 2 - flex, bh / 2, 0.8, '#efe7d2');
  inkCurve(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(2 - flex, -bh / 2);
    ctx.quadraticCurveTo(8 - flex * 0.5, 0, 2 - flex, bh / 2);
  }, 1.6, '#7a5228');
  if (drawAmt > 0.12) {
    seg(ctx, pullX, 0, pullX + 15, 0, 1.2, A_INK, 'butt');
    aFill(ctx, [pullX + 14, -2, pullX + 18.5, 0, pullX + 14, 2], STEEL_L, 0.7);
    aFill(ctx, [pullX - 0.6, -1.6, pullX + 2.4, -0.4, pullX + 2.4, 0.4, pullX - 0.6, 1.6], '#e9dfc2', 0.5);
  }
  ctx.restore();
}

function hQuiver(ctx, y) {
  ctx.save();
  ctx.translate(-5.5, y - 10);
  ctx.rotate(-0.42);
  for (const fx of [-1.4, 0.2, 1.6]) {
    seg(ctx, fx, -5, fx, -8, 0.6, '#5a3a1c');
    aFill(ctx, [fx - 0.9, -7, fx + 0.9, -7, fx + 0.7, -9.4, fx - 0.7, -9.4], '#e9dfc2', 0.5);
  }
  const q = [-2.5, -5, 2.5, -5, 2.2, 4, -2.2, 4];
  aFill(ctx, q, LEATHER, 1.2);
  aHatch(ctx, q, 0.4, 1.3, 0.5);
  ctx.restore();
}

/** Human painter: local space, feet at (0,0), facing +X. The wrapper handles shadow/death/scale. */
// A shooter's bow points the way its arrow leaves. So while it shoots it is painted in three pictures,
// its body, the weapon with both arms, and its head, and only the middle one is turned, about the
// shoulders. (Turned as a whole, each angle would need its own pictures of every pose.)
/** px above the feet of the shoulders a shooter's weapon turns about, by type. */
const AIMS = { invader_archer: -11 };
export const canAim = (type) => AIMS[artOf(type)] !== undefined;
/**
 * Paints a shooter: `body`, `weapon` (with the arm that holds it), `head`, and `arm`, the hand on the
 * string (`over: true`: the weapon is held before the face, and the head is part of the body). k.layer: the one picture asked for (0 body, 1 weapon and both arms, 2 head); none: all of it.
 */
export function shooter(k, body, weapon, head = () => {}, arm = () => {}) {
  if (k.layer === undefined) { body(); weapon(); head(); arm(); } else if (k.layer === 0) body(); else if (k.layer === 1) { weapon(); arm(); } else head();
}

function paintHuman(ctx, type, k) {
  const { state, phase, time, seed, fx } = k;
  const isWalk = state === 'walk', isAtk = state === 'attack';
  const idleBob = state === 'idle' ? Math.sin(phase * TAU) * 0.9 : 0;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const walkBob = isWalk ? Math.abs(Math.cos(phase * TAU)) * -1.8 : 0;
  const lungeX = isAtk ? Math.sin(phase * Math.PI) * 3.5 : 0;
  const bodyY = -4 + idleBob + walkBob;
  // fx: the head rides the bob a beat late (secondary motion); cloth flutters harder on the march
  const headLag = fx && isWalk ? (Math.abs(Math.cos(phase * TAU - 0.7)) - Math.abs(Math.cos(phase * TAU))) * -1.1 : 0;
  const flut = Math.sin(time * 6 + phase * 6) * 1.4 * (fx && isWalk ? 1.8 : 1);
  ctx.translate(lungeX, 0);
  if (!k.layer) hBoots(ctx, state === 'death' ? 0.2 : stride);

  let swing = 0.25, slash = 0;
  if (isAtk) {
    if (phase < 0.35) swing = 0.25 - (phase / 0.35) * 1.55;
    else if (phase < 0.62) {
      const t = (phase - 0.35) / 0.27;
      swing = -1.3 + easeOutCubic(t) * 2.2;
      slash = 0.72 * (1 - t);
    } else swing = 0.9 - ((phase - 0.62) / 0.38) * 0.65;
  }
  if (fx && state === 'idle') swing += Math.sin(time * 1.5 + seed) * 0.08;
  const bowAmt = isAtk ? (phase < 0.65 ? phase / 0.65 : Math.max(0, 1 - (phase - 0.65) * 4)) : 0;
  // fx: the bowstring keeps twanging for a moment after the loose
  const twang = fx && isAtk && phase > 0.65 && phase < 0.9 ? Math.sin((phase - 0.65) * 140) * (1 - (phase - 0.65) / 0.25) * 1.6 : 0;

  switch (type) {
    case 'invader_raider': {
      hTorso(ctx, bodyY, 12.5, 11.5, A_GULES, GU_D);
      hSword(ctx, -3, bodyY - 5, swing + 0.2, 13.5, slash);
      hRoundShield(ctx, 6.5, bodyY - 6, 7.4, A_GULES);
      hHead(ctx, headLag + bodyY - 14.5, 'nasal');
      break;
    }
    case 'invader_knight': {
      hTorso(ctx, bodyY, 14.5, 13, STEEL_D, A_GULES, { mail: true });
      aFill(ctx, [-3, bodyY - 11, 3, bodyY - 11, 3, bodyY - 1, -3, bodyY - 1], A_GULES, 1);
      ctx.save();
      ctx.translate(-3, bodyY - 6);
      ctx.rotate(isAtk ? swing + 0.1 : 0.35);
      aSlash(ctx, 17, -0.7, 0.45, slash);
      aLimb(ctx, -5, 0, 14, 0, 1.4, '#5a3a1e');
      const axe = [9, -1, 15, -6.8, 17.2, 0, 15, 6.8, 9, 1];
      aFill(ctx, axe, STEEL_L, 1.2);
      aHatch(ctx, axe, 13.4, 1.2, 0.45);
      ctx.restore();
      // kite shield: gules with a sable bend, or rim
      const kite = [3, bodyY - 12, 11, bodyY - 10, 10, bodyY - 1, 6.5, bodyY + 2, 3, bodyY - 2];
      aFill(ctx, kite, A_GULES, 1.6);
      ctx.save();
      trace(ctx, kite);
      ctx.clip();
      ctx.fillStyle = SABLE;
      trace(ctx, [2, bodyY - 9, 4, bodyY - 12, 12, bodyY - 1, 10, bodyY + 2]);
      ctx.fill();
      ctx.restore();
      trace(ctx, kite);
      ctx.strokeStyle = A_OR;
      ctx.lineWidth = 0.8;
      ctx.stroke();
      aHatch(ctx, kite, 5, 1.4, 0.45);
      hHead(ctx, headLag + bodyY - 15.5, 'knight', { flutter: flut });
      break;
    }
    case 'invader_archer': {
      shooter(k, () => { hQuiver(ctx, bodyY); hTorso(ctx, bodyY, 11.5, 11.5, '#9d2d25', GU_D); },
        () => hBow(ctx, k.layer === undefined ? 5.5 : 8.5, bodyY - 7, bowAmt, 17, twang), // (clear of the hood, to turn)
        () => hHead(ctx, headLag + bodyY - 14.5, 'hood', { hoodColor: A_GULES, flutter: flut }));
      break;
    }
  }
}

// =====================================================================================
// Public API: one wrapper for all 16 units (orks + humans), with the optional
// improved-animation layer ("fx"): squash & stretch, lean, anticipation, impact hold,
// impact bursts, heavy footfall dust, hit recoil, frenzy tremble and a staged death.
// =====================================================================================
const ORK_PAINTERS = {
  // filled by registerWoodcutUnit (goblinArt.js, orkWarriorArt.js, trollGiantArt.js, undeadArt.js, lilyArt.js, dwarfArt.js, ratArt.js, sunlessArt.js, drownedArt.js, groveArt.js, noonArt.js, pitArt.js, lanternArt.js, tombArt.js)
};
const ORK_SHADOW = {};
const RANGED = new Set(['invader_archer']);
const HEAVY = new Set();
const TOPPLE_FWD = new Set();
/** Where a melee blow lands, in unit-local space (feet origin, facing +X). */
const REACH = {
  invader_raider: [15, -10], invader_knight: [17, -10],
};

function hitStop(phase, hit) {
  const hold = 0.08;
  if (phase < hit) return phase;
  if (phase < hit + hold) return hit + (phase - hit) * 0.2;
  return hit + hold * 0.2 + (phase - hit - hold) * ((1 - hit - hold * 0.2) / (1 - hit - hold));
}

function fxPose(type, state, phase, time, seed, hit, flash, buffed, isOrk) {
  let sx = 1, sy = 1, rot = 0, dx = 0, dy = 0;
  const heavy = HEAVY.has(type);
  if (state === 'walk') {
    const c = -Math.cos(phase * TAU * 2); // +1 at each footfall
    const amp = heavy ? 0.055 : 0.035;
    sy = 1 - amp * c;
    sx = 1 + amp * 0.7 * c;
    rot = (heavy ? 0.025 : 0.045) + Math.sin(phase * TAU) * (heavy ? 0.035 : 0.02);
  } else if (state === 'idle') {
    const b = Math.sin(time * 2.2 + seed);
    sy = 1 + 0.018 * b;
    sx = 1 - 0.01 * b;
    rot = Math.sin(time * 0.7 + seed * 1.7) * 0.025;
  } else if (state === 'attack') {
    const wind = hit * 0.7;
    let v;
    if (phase < wind) v = -easeOutCubic(phase / wind);
    else if (phase < hit + 0.06) v = -1 + 2 * easeOutCubic((phase - wind) / (hit + 0.06 - wind));
    else {
      const t = (phase - hit - 0.06) / (1 - hit - 0.06);
      v = Math.cos(t * Math.PI * 2.5) * Math.exp(-t * 4);
    }
    const m = RANGED.has(type) ? 0.35 : heavy ? 1.2 : 1;
    sy = 1 + 0.06 * v * m;
    sx = 1 - 0.045 * v * m;
    rot = 0.1 * v * m;
    dx = 1.8 * v * m;
  }
  if (flash > 0.05) {
    const f = Math.min(1, flash);
    rot -= 0.16 * f;
    dx -= 1.8 * f;
  }
  if (buffed && isOrk) {
    const bp = Math.sin(time * 8 + seed);
    sx *= 1 - 0.014 * bp;
    sy *= 1 + 0.022 * bp;
  }
  return { sx, sy, rot, dx, dy };
}

/** Woodcut dust cloud: three faceted puffs, inked, fading as they spread. */
function dustPuff(ctx, x, y, t, size = 1) {
  if (t <= 0 || t >= 1) return;
  const a = (1 - t) * 0.6;
  const r = (2 + t * 6) * size;
  ctx.lineWidth = 0.6;
  for (const [ox, oy, rr] of [[-0.9, -0.2, 0.8], [0, -0.55, 1], [0.95, -0.15, 0.75]]) {
    const cx = x + ox * r, cy = y + oy * r, R = rr * r * 0.6;
    const pts = [];
    for (let i = 0; i < 6; i++) {
      const an = i * TAU / 6 + 0.3;
      pts.push(cx + Math.cos(an) * R, cy + Math.sin(an) * R * 0.7);
    }
    trace(ctx, pts);
    ctx.fillStyle = `rgba(214, 200, 166, ${a.toFixed(2)})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(23, 17, 10, ${(a * 0.7).toFixed(2)})`;
    ctx.stroke();
  }
}

function impactStar(ctx, type, phase, hit) {
  const t = (phase - hit) / 0.12;
  if (t < 0 || t > 1) return;
  const [rx, ry] = REACH[type];
  const R = (HEAVY.has(type) ? 6.5 : 4.2) * (0.6 + t * 0.8);
  const a = 1 - t;
  ctx.save();
  ctx.translate(rx, ry);
  ctx.strokeStyle = `rgba(23, 17, 10, ${(a * 0.9).toFixed(2)})`;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const an = i * TAU / 8 + 0.2;
    const r1 = R * 0.45, r2 = R * (i % 2 ? 0.8 : 1.25);
    ctx.moveTo(Math.cos(an) * r1, Math.sin(an) * r1);
    ctx.lineTo(Math.cos(an) * r2, Math.sin(an) * r2);
  }
  ctx.stroke();
  trace(ctx, [0, -R * 0.4, R * 0.25, 0, 0, R * 0.4, -R * 0.25, 0]);
  ctx.fillStyle = `rgba(255, 244, 214, ${a.toFixed(2)})`;
  ctx.fill();
  ctx.restore();
}

function shadowAt(ctx, rx, ry, a) {
  ctx.fillStyle = `rgba(24, 18, 12, ${a})`;
  ctx.beginPath();
  ctx.ellipse(0, 1, rx, ry, 0, 0, TAU);
  ctx.fill();
}

/** Staged death: hit recoil -> knees buckle & topple (gravity) -> bounce -> lie still, with dust. */
function deathFx(ctx, type, p, sx, sy) {
  const dir = TOPPLE_FWD.has(type) ? 1 : -1;
  const big = HEAVY.has(type) ? 1.6 : 1;
  const FLAT = Math.PI * 0.48;
  let rot, dx, dy = 0, sq = 1;
  if (p < 0.16) {
    const t = p / 0.16, e = easeOutCubic(t);
    rot = dir * 0.28 * e; dx = dir * 2.6 * e; sq = 1 + 0.06 * Math.sin(t * Math.PI);
  } else if (p < 0.6) {
    const t = (p - 0.16) / 0.44;
    rot = dir * (0.28 + (FLAT + 0.1 - 0.28) * easeInCubic(t));
    dx = dir * (2.6 + 3 * t); dy = -2 * t; sq = 1 - 0.12 * Math.sin(t * Math.PI);
  } else if (p < 0.8) {
    const t = (p - 0.6) / 0.2, b = Math.sin(t * Math.PI) * (1 - t * 0.4);
    rot = dir * (FLAT + 0.1 - 0.16 * b - 0.1 * t); dx = dir * 5.6; dy = -2 - 1.8 * b;
  } else {
    rot = dir * FLAT; dx = dir * 5.6; dy = -2;
  }
  const spread = Math.min(1, p / 0.6);
  shadowAt(ctx, sx + spread * 6, sy + spread * 1.6, 0.24);
  if (p > 0.55 && p < 0.98) dustPuff(ctx, dir * 10 * big, 0, (p - 0.55) / 0.43, big);
  ctx.translate(dx, dy);
  ctx.rotate(rot);
  ctx.scale(1 + (1 - sq) * 0.6, sq);
}

const WIDE_SPRITES = new Set([
  'ork_wolf_rider', 'ork_shaman',
  'ork_black', 'ork_savage', 'ork_boyz', 'ork_troll', 'ork_giant',
]);
const _spriteCache = new Map();

/** A cached sprite's box around the feet; a fallen body lies along the ground, so it is wider. */
function spriteBox(type, dead = false) {
  const own = EXTRA[type] && EXTRA[type].box;
  if (own) return own;
  const wide = WIDE_SPRITES.has(type);
  const ay = wide ? 74 : 60;
  if (dead) return { w: 2 * ay + 24, h: wide ? 96 : 76, ax: ay + 12, ay };
  return { w: wide ? 104 : 80, h: wide ? 96 : 76, ax: wide ? 48 : 38, ay };
}

const _halfW = new Map();
/** How far a unit's art reaches left or right of its feet, in world px (for clipping it). */
export function unitArtHalfWidth(who, dead = false) {
  const type = artOf(who);
  const key = dead ? type + '|d' : type;
  let r = _halfW.get(key);
  if (r === undefined) {
    const meta = ORK_UNIT_TYPES[type] || (EXTRA[type] && EXTRA[type].meta) || UNIT_TYPES[type];
    const b = spriteBox(type, dead);
    r = meta ? Math.max(b.ax, b.w - b.ax) * meta.baseScale * 1.05 + 4 : 130;
    _halfW.set(key, r);
  }
  return r;
}
let _flashStamp = null;

function getFlashStamp() {
  if (_flashStamp) return _flashStamp;
  const cv = document.createElement('canvas');
  cv.width = 80;
  cv.height = 80;
  const sctx = cv.getContext('2d');
  const g = sctx.createRadialGradient(40, 40, 2, 40, 40, 40);
  g.addColorStop(0, 'rgba(255, 248, 226, 1)');
  g.addColorStop(1, 'rgba(255, 248, 226, 0)');
  sctx.fillStyle = g;
  sctx.beginPath();
  sctx.arc(40, 40, 40, 0, TAU);
  sctx.fill();
  _flashStamp = cv;
  return _flashStamp;
}

function drawFlashOverlay(ctx, flash) {
  if (flash <= 0.05) return;
  const a = Math.min(1, flash);
  const prevA = ctx.globalAlpha;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = prevA * 0.5 * a;
  ctx.drawImage(getFlashStamp(), -20, -34, 40, 40);
  ctx.globalAlpha = prevA;
  ctx.globalCompositeOperation = 'source-over';
}

function spriteSeedVariant(type, seed) {
  if (type === 'ork_boyz') return ((seed % 3) + 3) % 3;
  if (type === 'ork_night_goblin') return ((seed % 6) + 6) % 6;
  if (type === 'ork_cave_goblin' || type === 'ork_wolf_rider') return ((seed % 2) + 2) % 2;
  const n = EXTRA[type] && EXTRA[type].variants;
  if (n > 1) return ((seed % n) + n) % n;
  return 0;
}

/**
 * The cloth of one who fights for the player: every red his army wears (belts, crests, shields), and
 * the green of the Undead and the dwarfs, the violet of the Dynasty, the moss of the Walking Wood, becomes the garrison's blue, so that the two sides can be told
 * apart when an army fights itself.
 */
export function wearBlue(cx, canvas, type) { // (brighter reds are eyes and gums)
  const green = /^(undead|dwarf)_/.test(artOf(type)), violet = /^tomb_/.test(artOf(type)) ? 1.35 : /^drowned_/.test(artOf(type)) ? 1.5 : 0; // (the pale violet of a dragon's breath stays)
  const moss = /^grove_/.test(artOf(type));
  const img = cx.getImageData(0, 0, canvas.width, canvas.height), p = img.data;
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i], g = p[i + 1], b = p[i + 2];
    if (moss) { if (p[i + 3] >= 40 && g > 34 && g > r * 1.06 && g > b * 1.35) { p[i] = g * 0.42; p[i + 1] = g * 0.7; p[i + 2] = Math.min(255, g * 1.14); } continue; } // (a fox stays red)
    if (green && p[i + 3] >= 40 && g < 150 && g > 30 && g > r * 1.42 && g > b) { p[i] = r * 0.9; p[i + 1] = g * 0.8; p[i + 2] = Math.min(255, g * 1.42); continue; }
    if (violet && p[i + 3] >= 40 && b > g * violet && r > g * 1.08) { p[i] = g * 0.66; p[i + 1] = g * 1.04; p[i + 2] = b * 0.87; continue; }
    if (p[i + 3] < 40 || r < 70 || r > 205 || r < g * 2 || r < b * 2) continue;
    p[i] = g + (r - g) * 0.1;
    p[i + 1] = g + (r - g) * 0.34;
    p[i + 2] = Math.min(255, b + (r - b) * 0.95);
  }
  cx.putImageData(img, 0, 0);
}

const LEADERS = new Set(['defender_commander', 'defender_warboss', 'defender_lateking', 'defender_keywarden', 'defender_ladymarshal', 'defender_unsealed', 'defender_queen', 'defender_keeper']);
// a fall is drawn in this many frames (death is cached like every other pose)
const DEATH_FRAMES = 16;

function getCachedWoodcutFrame(type, state, phase, time, seed, s, impactAt, ork, layer, ours = false) {
  const v = spriteSeedVariant(type, seed);
  let q, qPhase, qTime;
  if (state === 'death') {
    q = Math.min(DEATH_FRAMES - 1, Math.floor(Math.max(0, Math.min(1, phase)) * DEATH_FRAMES));
    qPhase = (q + 0.5) / DEATH_FRAMES;
    qTime = 0;
  } else if (state === 'walk') {
    q = Math.floor((((phase % 1) + 1) % 1) * 16) % 16;
    qPhase = q / 16;
    qTime = Math.sin(qPhase * TAU) * 0.25;
  } else if (state === 'attack') {
    const clampedP = Math.max(0, Math.min(0.999, phase));
    q = Math.min(15, Math.floor(clampedP * 16));
    qPhase = (q + 0.5) / 16;
    qTime = Math.sin(qPhase * Math.PI) * 0.35;
  } else {
    const ph = ((((time * 0.5 + seed * 0.37) % 1) + 1) % 1);
    q = Math.floor(ph * 12) % 12;
    qPhase = 0;
    qTime = Math.sin((q / 12) * TAU) * 0.35 + 0.35;
  }
  const key = `${ours ? 'our ' : ''}${type}|${state}|${v}|${q}|${layer ?? 's'}`;
  let entry = _spriteCache.get(key);
  if (entry) return entry;

  if (_spriteCache.size >= 1600) {
    _spriteCache.delete(_spriteCache.keys().next().value);
  }
  const box = spriteBox(type, state === 'death');
  const { w, h, ax, ay } = box;
  const res = s > 1.6 ? 3 : (s > 1.1 ? 2.5 : 2);

  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * res);
  canvas.height = Math.ceil(h * res);
  const octx = canvas.getContext('2d');
  octx.save();
  octx.scale(res, res);
  octx.translate(ax, ay);

  // the unit's ground shadow is part of its sprite (one image per unit, not an image and a shape)
  const extra = EXTRA[type];
  const [shx, shy] = ork ? (ORK_SHADOW[type] || [8, 4]) : [8.5, 4.2];
  if (state === 'death') {
    if (extra && extra.customDeath) shadowAt(octx, shx, shy, 0.24);
    else deathFx(octx, type, qPhase, shx, shy);
    const k = { state, phase: qPhase, time: qTime, seed: v, fx: true, isWalk: false, isAtk: false };
    if (ork) ORK_PAINTERS[type](octx, k);
    else paintHuman(octx, type, k);
    octx.restore();
    if (ours) wearBlue(octx, canvas, type);
    entry = { canvas, w, h, ax, ay };
    _spriteCache.set(key, entry);
    return entry;
  }
  if (!layer) shadowAt(octx, shx, shy, 0.3);

  if (state === 'walk' && HEAVY.has(type)) {
    const f = ((qPhase - 0.25) * 2 + 2) % 1;
    if (f < 0.35) dustPuff(octx, (qPhase < 0.25 || qPhase >= 0.75 ? -1 : 1) * 4.5, 0, f / 0.35, type === 'ork_giant' ? 0.8 : 0.55);
  }
  const pose = fxPose(type, state, qPhase, qTime, v, impactAt, 0, false, !!ork);
  octx.translate(pose.dx, pose.dy);
  octx.rotate(pose.rot);
  octx.scale(pose.sx, pose.sy);
  const p = (state === 'attack' && REACH[type]) ? hitStop(qPhase, impactAt) : qPhase;
  const k = { state, phase: p, time: qTime, seed: v, fx: true, isWalk: state === 'walk', isAtk: state === 'attack', layer };
  if (ork) ORK_PAINTERS[type](octx, k);
  else paintHuman(octx, type, k);
  if (state === 'attack' && REACH[type]) impactStar(octx, type, qPhase, impactAt);
  octx.restore();
  if (ours) wearBlue(octx, canvas, type);

  entry = { canvas, w, h, ax, ay };
  _spriteCache.set(key, entry);
  return entry;
}

/**
 * drawWoodcutUnit(ctx, type, x, y, { state, phase, facing, time, buffed, flash, scale, seed, fx })
 * Same contract as js/orkArt.js drawOrkUnit and js/unitArt.js drawUnit. `fx` turns on the
 * improved-animation layer. `aim`: a shooter's weapon is turned this far (radians, up is negative).
 */
export function drawWoodcutUnit(ctx, who, x, y, opts = {}) {
  const ours = isHost(who), type = artOf(who); // (one in the player's service: the same soldier in the castle's blue)
  const extra = EXTRA[type];
  const ork = ORK_UNIT_TYPES[type] || (extra && extra.meta);
  const meta = ork || UNIT_TYPES[type];
  if (!meta) return;
  const {
    state = 'idle', phase = 0, facing = 1, time = 0,
    buffed = false, flash = 0, scale = 1, seed = 0, fx = true,
  } = opts;
  const horde = !ours && meta.faction !== 'defender'; // (registered painters: attackers and the garrison)
  const s = meta.baseScale * scale;
  ctx.save();
  ctx.translate(x, y);
  if (buffed && state !== 'death') {
    if (ork && horde) {
      const glow = 0.4 + 0.3 * Math.sin(time * 11 + seed);
      ctx.strokeStyle = `rgba(232, 62, 38, ${glow.toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 1, 10 * s, 5.2 * s, 0, 0, TAU);
    } else {
      const glow = 0.45 + 0.25 * Math.sin(time * 6);
      ctx.strokeStyle = `rgba(252, 218, 102, ${glow.toFixed(2)})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 1, 11 * s, 6 * s, 0, 0, TAU);
    }
    ctx.stroke();
  }
  ctx.scale(facing * s, s);
  const [shx, shy] = ork ? (ORK_SHADOW[type] || [8, 4]) : [8.5, 4.2];
  // ork swings (swingCurve) land a beat after hitPhase; human swings land on it
  const impactAt = Math.min(0.9, meta.hitPhase + (ork ? 0.07 : 0));

  if (fx && scale === 1 && !LEADERS.has(type)) { // (a flag waves too freely to be cached)
    const dead = state === 'death';
    if (buffed && ork && horde && !dead) {
      const bp = Math.sin(time * 8 + seed);
      ctx.scale(1 - 0.014 * bp, 1 + 0.022 * bp);
    }
    if (flash > 0.05) {
      const f = Math.min(1, flash);
      ctx.translate(-1.8 * f, 0);
      ctx.rotate(-0.16 * f);
    }
    if (state === 'attack' && opts.aim !== undefined && canAim(type)) {
      for (const layer of extra && extra.over ? [0, 1] : [0, 1, 2]) {
        const e = getCachedWoodcutFrame(type, state, phase, time, seed, s, impactAt, ork, layer, ours);
        if (layer === 1) { ctx.save(); ctx.translate(0, AIMS[type]); ctx.rotate(opts.aim); ctx.translate(0, -AIMS[type]); }
        ctx.drawImage(e.canvas, -e.ax, -e.ay, e.w, e.h);
        if (layer === 1) ctx.restore();
      }
      drawFlashOverlay(ctx, flash);
      ctx.restore();
      return;
    }
    const entry = getCachedWoodcutFrame(type, state, phase, time, seed, s, impactAt, ork, undefined, ours);
    if (dead && phase > 0.85) ctx.globalAlpha = Math.max(0.25, 1 - (Math.min(1, phase) - 0.85) * 4);
    ctx.drawImage(entry.canvas, -entry.ax, -entry.ay, entry.w, entry.h);
    drawFlashOverlay(ctx, flash);
    ctx.restore();
    return;
  }

  let p = phase;
  if (state === 'death') {
    p = Math.max(0, Math.min(1, phase));
    if (extra && extra.customDeath) {
      // the painter animates its own fall (e.g. a quadruped dropping onto its side)
      shadowAt(ctx, shx, shy, 0.24);
    } else if (fx) {
      deathFx(ctx, type, p, shx, shy);
    } else {
      const heavy = TOPPLE_FWD.has(type);
      const fall = heavy ? easeInCubic(Math.min(1, p * 1.25)) : easeOutCubic(p);
      const dir = heavy ? 1 : -1;
      shadowAt(ctx, shx + fall * 6, shy + fall * 1.6, 0.24);
      ctx.translate(fall * 5 * dir, -fall * 2);
      ctx.rotate(dir * fall * Math.PI * 0.48);
    }
    ctx.globalAlpha = p > 0.85 ? Math.max(0.25, 1 - (p - 0.85) * 4) : 1;
  } else {
    shadowAt(ctx, shx, shy, 0.3);
    if (fx) {
      if (state === 'walk' && HEAVY.has(type)) {
        const f = ((phase - 0.25) * 2 + 2) % 1;
        if (f < 0.35) dustPuff(ctx, (phase < 0.25 || phase >= 0.75 ? -1 : 1) * 4.5, 0, f / 0.35, type === 'ork_giant' ? 0.8 : 0.55);
      }
      const q = fxPose(type, state, phase, time, seed, impactAt, flash, buffed, !!ork && horde);
      ctx.translate(q.dx, q.dy);
      ctx.rotate(q.rot);
      ctx.scale(q.sx, q.sy);
      if (state === 'attack' && REACH[type]) p = hitStop(phase, impactAt);
    }
  }
  const k = { state, phase: p, time, seed, fx, isWalk: state === 'walk', isAtk: state === 'attack' };
  if (ork) ORK_PAINTERS[type](ctx, k);
  else paintHuman(ctx, type, k);
  if (fx && state === 'attack' && REACH[type]) impactStar(ctx, type, phase, impactAt);

  drawFlashOverlay(ctx, flash);
  ctx.restore();
}

/** Round HUD / codex portrait, framed the same way as the classic portraits. */
// per-unit portrait framing for tall or long silhouettes (shrink s, shift dx/dy in portrait sizes)
const PORTRAIT_FRAME = {
  undead_skeleton: { s: 0.74, dx: 0.06, dy: 0.02 },
  undead_swordsman: { s: 0.76, dx: -0.02, dy: 0.02 },
  undead_archer: { s: 0.76, dx: 0.06, dy: 0.02 },
  defender_shieldbearer: { s: 0.76, dx: 0.02, dy: 0.02 },
  defender_longbowman: { s: 0.76, dx: 0.04, dy: 0.02 },
  defender_crossbowman: { s: 0.78, dx: 0.04, dy: 0.02 },
  defender_halberdier: { s: 0.7, dx: 0.02, dy: 0.04 },
  defender_mason: { s: 0.8, dx: 0.02, dy: 0.02 },
  defender_commander: { s: 0.66, dx: 0.02, dy: 0.04 },
  defender_warboss: { s: 0.66, dx: 0.06, dy: 0.04 },
  defender_lateking: { s: 0.62, dx: 0, dy: 0.08 },
  defender_unsealed: { s: 0.6, dx: 0, dy: 0.06 },
  defender_queen: { s: 0.62, dx: 0, dy: 0.18 },
  defender_keeper: { s: 0.62, dx: -0.02, dy: 0.12 },
  drowned_wright: { s: 0.74, dx: 0.04, dy: 0.1 },
  drowned_wyrm: { s: 0.42, dx: 0.34, dy: 0.02 },
  tomb_mason: { s: 0.8, dx: 0, dy: 0.1 },
  defender_keywarden: { s: 0.66, dx: 0.02, dy: -0.04 },
  defender_ladymarshal: { s: 0.68, dx: 0.02, dy: 0.05 },
  undead_gravedigger: { s: 0.72, dx: 0, dy: 0.08 },
  dwarf_mason: { s: 0.9, dx: -0.06, dy: 0 },
  lily_mason: { s: 0.78, dx: -0.02, dy: 0.04 },
  ork_night_goblin: { s: 0.86, dx: 0, dy: 0.02 },
  ork_forest_goblin: { s: 0.74, dx: 0.02, dy: 0.04 },
  ork_cave_goblin: { s: 0.76, dx: 0, dy: 0.06 },
  ork_wolf_rider: { s: 0.62, dx: 0.06, dy: 0.02 },
  ork_boyz: { s: 0.76, dx: 0.02, dy: 0.02 },
  ork_savage: { s: 0.76, dx: 0, dy: 0.02 },
  ork_black: { s: 0.74, dx: -0.02, dy: 0.04 },
  ork_shaman: { s: 0.74, dx: 0, dy: 0.06 },
  ork_mason: { s: 0.7, dx: 0, dy: 0.03 },
  ork_troll: { s: 0.6, dx: 0, dy: 0.06 },
  ork_giant: { s: 0.42, dx: 0.02, dy: 0.08 },
  undead_zombie: { s: 0.86, dx: 0.04, dy: 0.02 },
  undead_rider: { s: 0.54, dx: 0.04, dy: 0.06 },
  undead_wraith: { s: 0.68, dx: 0.06, dy: 0.04 },
  undead_hulk: { s: 0.62, dx: 0.02, dy: 0.06 },
  undead_mourner: { s: 0.84, dx: 0.06, dy: 0.02 },
  undead_lord: { s: 0.34, dx: 0, dy: 0.06 },
  undead_widow: { s: 0.56, dx: 0.02, dy: 0.06 },
  lily_peasant: { s: 0.76, dx: 0.02, dy: 0.02 },
  lily_footman: { s: 0.8, dx: 0, dy: 0.02 },
  lily_bowman: { s: 0.76, dx: 0.04, dy: 0.02 },
  lily_knight: { s: 0.72, dx: 0, dy: 0.04 },
  lily_maiden: { s: 0.72, dx: 0.02, dy: 0.04 },
  lily_tourney: { s: 0.52, dx: 0.02, dy: 0.06 },
  lily_pegasus: { s: 0.5, dx: 0.04, dy: 0.06 },
  lily_griffin: { s: 0.46, dx: 0.14, dy: 0.04 },
  lily_valmont: { s: 0.46, dx: 0, dy: 0.2 },
  lily_jehanne: { s: 0.62, dx: 0.1, dy: 0.14 },
  lily_perrin: { s: 0.46, dx: 0.08, dy: 0.16 },
  dwarf_warrior: { s: 0.92, dx: 0.02, dy: 0 },
  dwarf_gunner: { s: 0.92, dx: 0.02, dy: 0 },
  dwarf_hammer: { s: 0.84, dx: 0.02, dy: 0 },
  dwarf_berserker: { s: 0.8, dx: 0.02, dy: 0.02 },
  dwarf_miner: { s: 0.86, dx: 0, dy: 0.02 },
  dwarf_crew: { s: 0.94, dx: 0.02, dy: 0 },
  dwarf_copter: { s: 0.56, dx: -0.02, dy: 0.12 },
  dwarf_ancestor: { s: 0.52, dx: 0, dy: 0.06 },
  dwarf_king: { s: 0.5, dx: 0, dy: 0.06 },
  rat_gutter: { s: 0.86, dx: 0.04, dy: 0.02 },
  rat_guard: { s: 0.78, dx: 0.02, dy: 0.02 },
  rat_slinger: { s: 0.82, dx: 0.04, dy: 0.02 },
  rat_climber: { s: 0.82, dx: 0.06, dy: 0.02 },
  rat_bellows: { s: 0.74, dx: -0.02, dy: 0.04 },
  rat_gnawer: { s: 0.66, dx: 0.06, dy: -0.04 },
  rat_glider: { s: 0.52, dx: 0.02, dy: 0.12 },
  rat_tangle: { s: 0.54, dx: 0.02, dy: 0.04 },
  rat_piper: { s: 0.66, dx: 0, dy: 0.06 },
  sunless_reaver: { s: 0.78, dx: 0, dy: 0.04 },
  sunless_harpooner: { s: 0.78, dx: 0, dy: 0.04 },
  sunless_sworn: { s: 0.66, dx: 0, dy: 0.14 },
  sunless_halfbear: { s: 0.72, dx: 0, dy: 0.04 },
  sunless_elk: { s: 0.56, dx: 0.12, dy: 0.24 },
  sunless_raven: { s: 0.6, dx: 0.02, dy: 0.42 },
  sunless_mammoth: { s: 0.44, dx: 0.22, dy: 0.26 },
  sunless_queen: { s: 0.56, dx: 0, dy: 0.06 },
  drowned_blade: { s: 0.7, dx: 0, dy: 0.12 },
  drowned_spiner: { s: 0.74, dx: 0, dy: 0.12 },
  drowned_dancer: { s: 0.76, dx: 0.02, dy: 0.12 },
  drowned_headsman: { s: 0.68, dx: 0, dy: 0.12 },
  drowned_drake: { s: 0.52, dx: 0.1, dy: 0.08 },
  drowned_dragon: { s: 0.44, dx: 0.1, dy: 0.32 },
  drowned_sisters: { s: 0.36, dx: 0.44, dy: 0.5 },
  drowned_nerion: { s: 0.44, dx: 0.1, dy: 0.36 },
  drowned_prince: { s: 0.62, dx: 0, dy: 0.18 },
  drowned_corvane: { s: 0.62, dx: 0, dy: 0.18 },
  drowned_velka: { s: 0.62, dx: 0, dy: 0.18 },
  grove_guard: { s: 0.76, dx: 0, dy: 0.06 },
  grove_archer: { s: 0.8, dx: 0, dy: 0.06 },
  grove_twigling: { s: 0.84, dx: 0, dy: 0 },
  grove_gardener: { s: 0.78, dx: 0, dy: 0.06 },
  grove_fox: { s: 0.54, dx: 0.1, dy: 0.1 },
  grove_owl: { s: 0.56, dx: 0.16, dy: 0.48 },
  grove_perch: { s: 0.72, dx: 0, dy: 0.1 },
  grove_birch: { s: 0.46, dx: 0.02, dy: 0.44 },
  grove_lady: { s: 0.7, dx: 0, dy: 0.08 },
  grove_sapling: { s: 0.62, dx: 0, dy: 0.32 },
  grove_hern: { s: 0.6, dx: -0.02, dy: 0.2 },
  grove_stag: { s: 0.42, dx: -0.06, dy: 0.3 },
  grove_hern_up: { s: 0.4, dx: 0, dy: 0.34 },
  grove_yew: { s: 0.46, dx: -0.04, dy: 0.4 },
  noon_basker: { s: 0.76, dx: 0, dy: 0.06 },
  noon_stalker: { s: 0.74, dx: 0.1, dy: 0.08 },
  noon_chameleon: { s: 0.84, dx: 0, dy: 0.04 },
  noon_frill: { s: 0.7, dx: 0, dy: 0.08 },
  noon_sprinter: { s: 0.52, dx: 0.02, dy: 0.36 },
  noon_kite: { s: 0.54, dx: 0, dy: 0.68 },
  noon_hammertail: { s: 0.44, dx: 0.24, dy: 0.12 },
  noon_king: { s: 0.62, dx: 0.06, dy: 0.1 },
  pit_imp: { s: 0.86, dx: 0.02, dy: 0.06 },
  pit_guard: { s: 0.68, dx: 0.04, dy: 0.1 },
  pit_thrower: { s: 0.72, dx: -0.04, dy: 0.1 },
  pit_hound: { s: 0.62, dx: 0.12, dy: 0.06 },
  pit_gaoler: { s: 0.7, dx: 0, dy: 0.08 },
  pit_nightmare: { s: 0.48, dx: 0.06, dy: 0.1 },
  pit_fury: { s: 0.62, dx: 0, dy: 0.62 },
  pit_lord: { s: 0.36, dx: 0.02, dy: 0.12 },
  pit_duke: { s: 0.62, dx: 0, dy: 0.16 },
  pit_mason: { s: 0.76, dx: 0.1, dy: 0.08 },
  lantern_spear: { s: 0.8, dx: -0.02, dy: 0.1 },
  lantern_blade: { s: 0.68, dx: 0, dy: 0.1 },
  lantern_bow: { s: 0.7, dx: 0.04, dy: 0.1 },
  lantern_shadow: { s: 0.82, dx: 0.02, dy: 0.06 },
  lantern_monk: { s: 0.72, dx: -0.06, dy: 0.06 },
  lantern_rider: { s: 0.46, dx: 0.04, dy: 0.1 },
  lantern_crane: { s: 0.54, dx: 0.04, dy: 0.66 },
  lantern_dragon: { s: 0.42, dx: 0.62, dy: 0.2 },
  lantern_general: { s: 0.62, dx: 0, dy: 0.14 },
  lantern_joiner: { s: 0.76, dx: 0, dy: 0.12 },
  tomb_lidbearer: { s: 0.76, dx: 0.02, dy: 0.08 },
  tomb_mummy: { s: 0.84, dx: 0.04, dy: 0.08 },
  tomb_bowman: { s: 0.8, dx: 0.02, dy: 0.08 },
  tomb_beetle: { s: 0.76, dx: 0.06, dy: -0.06 },
  tomb_embalmer: { s: 0.7, dx: 0.02, dy: 0.1 },
  tomb_chariot: { s: 0.54, dx: -0.16, dy: 0.2 },
  tomb_soulbird: { s: 0.56, dx: 0.1, dy: 0.66 },
  tomb_colossus: { s: 0.46, dx: 0.02, dy: 0.66 },
  tomb_queen: { s: 0.62, dx: 0.02, dy: 0.12 },
  tomb_keeper: { s: 0.62, dx: 0, dy: 0.16 },
  tomb_architect: { s: 0.62, dx: 0, dy: 0.06 },
};
export function drawWoodcutPortrait(ctx, who, cx, cy, size = 34) {
  const type = artOf(who);
  const ork = ORK_UNIT_TYPES[type] || (EXTRA[type] && EXTRA[type].meta);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.5, 0, TAU);
  ctx.clip();
  if (ork) {
    const tw = PORTRAIT_FRAME[type] || { s: 1, dx: 0, dy: 0 };
    const fit = (1.12 / ork.baseScale) * tw.s;
    drawWoodcutUnit(ctx, type, cx - size * (0.04 + tw.dx), cy + size * (0.36 + tw.dy) + (ork.baseScale > 1.4 ? size * 0.06 : 0), {
      state: 'idle', phase: 0, facing: 1, time: 0.6, scale: (size / 32) * fit, seed: 3, fx: true,
    });
  } else {
    drawWoodcutUnit(ctx, type, cx, cy + size * 0.36, { state: 'idle', phase: 0, facing: 1, time: 0, scale: size / 32, fx: true });
  }
  ctx.restore();
}

export const WOODCUT_ORK_PAINTERS = ORK_PAINTERS;

// ------------------------------------------------------------------ extension point
// Lets new unit designs plug into the same wrapper (shadow, fx layer, hit-stop, death).
const EXTRA = {};
/**
 * registerWoodcutUnit(type, { meta, paint, shadow, reach, heavy, ranged, customDeath, wide, box, variants })
 * wide: use the larger cached-sprite box (long weapons, mounts, big bodies);
 * box: its own cached-sprite box { w, h, ax, ay } (feet at ax, ay), for bodies wider than that;
 * variants: how many looks the painter draws (k.seed is 0..variants-1 in the cached path).
 * meta follows ORK_UNIT_TYPES ({ name, hitPhase, baseScale, barY, barW }); paint(ctx, k) uses
 * the painter contract (feet at the origin, facing +X).
 */
export function registerWoodcutUnit(type, def) {
  EXTRA[type] = def;
  ORK_PAINTERS[type] = def.paint;
  if (def.shadow) ORK_SHADOW[type] = def.shadow;
  if (def.reach) REACH[type] = def.reach;
  if (def.heavy) HEAVY.add(type);
  if (def.ranged) RANGED.add(type);
  if (def.aim) AIMS[type] = def.aim;
  if (def.wide) WIDE_SPRITES.add(type);
  if (def.toppleFwd) TOPPLE_FWD.add(type);
}
/** The woodcut drawing kit, for painters that live outside this file. */
export const WOODCUT_KIT = {
  TAU, A_INK, A_OR, A_GULES, A_AZURE, easeOutCubic, easeInCubic,
  trace, seg, aFill, aHatch, aXHatch, aLimb, aFeet, aSlash,
  swingCurve, spearJab, bowDraw, inkCurve,
  // human kit (used by design-proposal pages and future human painters)
  hBoots, hTorso, hHead, hSword, hRoundShield, hBow, hQuiver,
  SKIN, STEEL, STEEL_D, STEEL_L, AZ, AZ_L, GU_D, SABLE, LEATHER,
};
