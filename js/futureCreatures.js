// js/futureCreatures.js
// Future assets: finished woodcut painters that belong to no army yet.
// The game never imports this file, so neither creature can appear in a match.
// To use one later: import { registerFutureCreatures } and call it once at startup,
// then give the type a stat block in the faction that adopts it.
//   prop_saurian - Saurian Marsh-Raider (humanoid spear skirmisher)
//   prop_golem   - Rune Golem (heavy, double hammer-fist slam)

import { registerWoodcutUnit, WOODCUT_KIT } from './woodcutArt.js';

const { TAU, A_INK, easeOutCubic, trace, seg, aFill, aHatch, aXHatch, aLimb, spearJab } = WOODCUT_KIT;

/** SAURIAN MARSH-RAIDER - humanoid, triangle language: crest, claws, tail, spear.
 *  Low forward lean, digitigrade legs, a tail that counter-swings the stride. */
function saurian(ctx, k) {
  const { phase, time, seed, isWalk, isAtk } = k;
  const SK = seed % 2 ? '#5d8a56' : '#678f4c', SK_D = '#3f6340', BELLY = '#d9cf92', CREST = '#c2452d';
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const bob = isWalk ? -Math.abs(Math.cos(phase * TAU)) * 1.6 : Math.sin(time * 2.2 + seed) * 0.45;
  const jab = spearJab(isAtk, phase);
  const hy = -10 + bob;
  const sw = Math.sin(time * 3 + seed) * 1.2 + stride * -2.2;

  // tail with dorsal spikes
  const tail = [-1, hy - 3, -9, hy - 2 + sw * 0.3, -17, hy + 2 + sw * 0.8, -25, hy + 6 + sw * 1.3,
    -17, hy + 5 + sw * 0.8, -9, hy + 3, -1, hy + 2];
  aFill(ctx, tail, SK, 1.5);
  aHatch(ctx, tail, -8, 1.5, 0.5);
  for (const [tx, ty] of [[-6, hy - 2.4 + sw * 0.15], [-11, hy - 0.8 + sw * 0.5], [-16, hy + 1.6 + sw * 0.75]]) {
    aFill(ctx, [tx - 1.6, ty + 0.4, tx, ty - 3, tx + 1.4, ty + 0.2], CREST, 0.9);
  }
  // digitigrade legs
  for (const side of [1, -1]) {
    const off = side * stride * 4;
    const lift = Math.max(0, side * stride) * 2;
    const knee = [2.6 + off, hy + 4.5], ankle = [-1.5 + off, -3 - lift], toe = [4 + off, -lift];
    const col = side > 0 ? SK_D : SK;
    aLimb(ctx, 0, hy + 1, knee[0], knee[1], 2.8, col);
    aLimb(ctx, knee[0], knee[1], ankle[0], ankle[1], 2.2, col);
    aFill(ctx, [ankle[0] - 1, ankle[1] - 0.6, toe[0] + 1.6, toe[1], toe[0] - 0.4, toe[1] + 0.2, ankle[0] - 1.6, ankle[1] + 2.6], col, 1.1);
  }
  // turtle-shell buckler on the far arm
  ctx.save();
  ctx.translate(-1.5, hy - 6.5);
  const shell = [];
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6; shell.push(Math.cos(a) * 5.2, Math.sin(a) * 6); }
  aFill(ctx, shell, '#8a7a45', 1.4);
  aFill(ctx, [-1.8, -2, 1.8, -2, 2.6, 1, 0, 3, -2.6, 1], '#b6a35d', 0.7);
  aHatch(ctx, shell, -1.5, 1.3, 0.45);
  ctx.restore();
  // torso leaning forward
  const torso = [-3, hy + 2, -3.6, hy - 6, 0.6, hy - 12.5, 6.6, hy - 11.5, 7.4, hy - 5, 3.4, hy + 2];
  aFill(ctx, torso, SK, 1.6);
  aFill(ctx, [3.2, hy + 1, 6.8, hy - 5, 6.2, hy - 10.6, 4.6, hy - 10.4, 4.6, hy - 5, 1.6, hy + 1], BELLY, 0.8);
  aHatch(ctx, torso, -0.5, 1.4, 0.55);
  // leather baldric
  seg(ctx, -2.6, hy - 9.5, 5.6, hy - 1, 1.6, '#5a3b22', 'butt');
  // head: long snout, crest frill, open jaw on the strike
  const jaw = isAtk && phase > 0.3 && phase < 0.6 ? 2.2 : 0.4;
  ctx.save();
  ctx.translate(5.5, hy - 13);
  const fr = Math.sin(time * 5 + seed) * 0.5;
  for (const [cx, h] of [[-1.6, 6.5], [1.4, 7.6], [4.2, 5.6]]) {
    aFill(ctx, [cx - 1.6, -3.2, cx - 1.4 + fr, -3.2 - h, cx + 1.8, -3.4], CREST, 1);
  }
  aFill(ctx, [-2, 1, 0.4, 1.4 + jaw, 9.5, 1.6 + jaw * 1.2, 11.5, 0.8 + jaw, 4, -0.2], SK_D, 1.2);
  const skull = [-2.4, 1.2, -2.2, -3, 1.6, -4.6, 7.6, -3.2, 12, -1.2, 12.2, 0.8, 4, 0.6];
  aFill(ctx, skull, SK, 1.5);
  aHatch(ctx, skull, 1.5, 1.3, 0.5);
  ctx.fillStyle = '#f2c94c';
  ctx.beginPath(); ctx.arc(3.4, -2, 1.25, 0, TAU); ctx.fill();
  seg(ctx, 3.4, -3, 3.4, -1, 0.7, A_INK, 'butt');
  ctx.fillStyle = '#efe7d2';
  for (const tx of [6.5, 8.4, 10.2]) { ctx.beginPath(); ctx.moveTo(tx, 0.7); ctx.lineTo(tx + 0.7, 2.1); ctx.lineTo(tx + 1.3, 0.7); ctx.fill(); }
  ctx.restore();
  // spear: bone point, feather tuft
  const sx0 = -8 + jab, sy0 = hy - 2, sx1 = 22 + jab, sy1 = hy - 11;
  aLimb(ctx, 4 + jab * 0.5, hy - 9, 7.5 + jab * 0.8, hy - 7.2, 1.8, SK);
  seg(ctx, sx0, sy0, sx1, sy1, 2.6, A_INK);
  seg(ctx, sx0, sy0, sx1, sy1, 1.2, '#6b4a2a');
  ctx.save();
  ctx.translate(sx1, sy1);
  ctx.rotate(Math.atan2(sy1 - sy0, sx1 - sx0));
  aFill(ctx, [0, -2.1, 6.6, 0, 0, 2.1, 1.2, 0], '#e9dfc2', 1);
  aFill(ctx, [-2.4, 0.6, -4.8, 3.8, -2.6, 4.2, -1.2, 1], CREST, 0.6);
  ctx.restore();
}

/** RUNE GOLEM - magical construct, square language: stacked masonry, glowing runes,
 *  keystone fists. Attack v2 = a full-body hammer-fist: it rears back with both fists
 *  locked overhead, lunges and crouches, and drives the fists into the ground a full stride
 *  ahead (where the enemy stands), with a rune shockwave, flying rubble and ground cracks. */
function runeGolem(ctx, k) {
  const { phase, time, seed, isWalk, isAtk } = k;
  const ST = '#9a958a', ST_D = '#6f6b63', ST_L = '#bdb8ac', MOSS = '#6e8a3a';
  const glow = 0.55 + 0.45 * Math.sin(time * 3 + seed);
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const bob = isWalk ? -Math.abs(Math.cos(phase * TAU)) * 1.4 : Math.sin(time * 1.2 + seed) * 0.35;
  const IMPACT = 0.55;
  // ---- attack keyframes: arm angle (rad, 0 = forward), lunge, crouch, lean
  const REST = 1.35, UP = -2.25, DOWN = 0.72;
  let a = REST + (isWalk ? Math.sin(phase * TAU) * 0.15 : 0), dx = 0, dy = 0, rot = 0, charge = 0;
  if (isAtk) {
    if (phase < 0.4) { // rear back, fists overhead, runes charge
      const t = easeOutCubic(phase / 0.4);
      a = REST + (UP - REST) * t; dx = -2.5 * t; dy = -1 * t; rot = -0.12 * t; charge = t;
    } else if (phase < IMPACT) { // the drop: accelerates into the ground
      const t = (phase - 0.4) / (IMPACT - 0.4), e = t * t * t;
      a = UP + (DOWN - UP) * e; dx = -2.5 + 9.5 * e; dy = -1 + 3.5 * e; rot = -0.12 + 0.34 * e; charge = 1;
    } else if (phase < 0.72) { // hold on impact (weight)
      a = DOWN; dx = 7; dy = 2.5; rot = 0.22; charge = 1 - (phase - IMPACT) / 0.17;
    } else { // heave back up
      const t = easeOutCubic((phase - 0.72) / 0.28);
      a = DOWN + (REST - DOWN) * t; dx = 7 * (1 - t); dy = 2.5 * (1 - t); rot = 0.22 * (1 - t);
    }
  }
  const RUNE_A = Math.min(1, 0.65 + glow * 0.35 + charge * 0.4);
  const RUNE = `rgba(126, 230, 255, ${RUNE_A.toFixed(2)})`;
  const by = -11 + bob;
  const rune = (pts) => {
    ctx.save();
    ctx.shadowColor = 'rgba(126,230,255,0.9)';
    ctx.shadowBlur = 4 * glow + charge * 6;
    ctx.strokeStyle = RUNE;
    ctx.lineWidth = 1 + charge * 0.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 4) { ctx.moveTo(pts[i], pts[i + 1]); ctx.lineTo(pts[i + 2], pts[i + 3]); }
    ctx.stroke();
    ctx.restore();
  };
  const block = (pts, col, hx) => { aFill(ctx, pts, col, 1.6); aXHatch(ctx, pts, hx, 1.8, 0.4); };

  // legs stay planted; the back leg braces during the lunge
  for (const side of [-1, 1]) {
    const brace = isAtk ? dx * (side < 0 ? 0.55 : 1.05) : 0;
    const x = side * 6 - side * stride * 4.5 + brace, lift = Math.max(0, side * -stride) * 2.2;
    block([x - 4, by + 1 + dy, x + 4, by + 1 + dy, x + 4.6, -lift, x - 4.6, -lift], side > 0 ? ST : ST_D, x - 1);
  }

  // upper body: rotates about the hips, lunges and crouches
  ctx.save();
  ctx.translate(dx, dy);
  ctx.translate(0, by);
  ctx.rotate(rot);
  ctx.translate(0, -by);
  const ARM = 19;
  const arm = (sx, sy, ang, col, colF, near) => {
    const fx = sx + Math.cos(ang) * ARM, fy = sy + Math.sin(ang) * ARM;
    aLimb(ctx, sx, sy, fx, fy, near ? 7 : 6.5, col);
    seg(ctx, (sx + fx) / 2 - 2.5 * Math.sin(ang), (sy + fy) / 2 + 2.5 * Math.cos(ang), (sx + fx) / 2 + 2.5 * Math.sin(ang), (sy + fy) / 2 - 2.5 * Math.cos(ang), 0.8, A_INK, 'butt');
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(ang - Math.PI / 2);
    block([-5.5, -2, 5.5, -2, 6, 8, -6, 8], colF, -1.5);
    seg(ctx, -4.5, 2.5, 4.5, 2.5, 0.6, 'rgba(23,17,10,0.6)', 'butt');
    if (near) rune([-2.5, 4.5, 2.5, 4.5, 0, 1.5, 0, 6.5]);
    ctx.restore();
  };
  arm(-7, by - 18, a - 0.08, ST_D, ST_D, false); // far arm a hair behind
  const torso = [-12, by - 23, 12, by - 24, 13.5, by - 4, 9, by + 4, -9, by + 4, -13.5, by - 5];
  block(torso, ST, -4);
  ctx.save(); trace(ctx, torso); ctx.clip();
  ctx.strokeStyle = 'rgba(23,17,10,0.75)'; ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (const [y, off] of [[by - 17, 0], [by - 10, 4], [by - 3, 0]]) {
    ctx.moveTo(-16, y); ctx.lineTo(16, y);
    for (let x = -12 + off; x < 14; x += 8) { ctx.moveTo(x, y); ctx.lineTo(x, y - 7); }
  }
  ctx.stroke(); ctx.restore();
  rune([-3, by - 15, 3, by - 15, 0, by - 19, 0, by - 8, -3, by - 11, 0, by - 8, 3, by - 11, 0, by - 8]);
  aFill(ctx, [-12, by - 23, -6, by - 23.6, -7, by - 21, -10, by - 20.4, -12.6, by - 19], MOSS, 0.9);
  aFill(ctx, [8, by - 23.8, 12, by - 24, 12.4, by - 20, 10, by - 21.4], MOSS, 0.9);
  const head = [-4.5, by - 31, 6, by - 31.5, 6.6, by - 23, -5, by - 23];
  block(head, ST_L, 0);
  ctx.save();
  ctx.shadowColor = 'rgba(126,230,255,1)';
  ctx.shadowBlur = 6 * glow + charge * 6;
  ctx.fillStyle = RUNE;
  ctx.fillRect(0.5, by - 28.2, 5.2, 1.6 + charge * 0.6);
  ctx.restore();
  arm(9, by - 18, a, ST, ST_L, true);
  ctx.restore();

  // ---- impact: cracks, rune shockwave, rubble, dust (in ground space, at the fists)
  if (isAtk && phase >= IMPACT - 0.01) {
    const t = Math.min(1, (phase - IMPACT) / 0.4);
    const ix = 31, iy = 0;
    // ground cracks (stay a while)
    ctx.save();
    ctx.globalAlpha = 1 - Math.max(0, t - 0.6) / 0.4;
    ctx.strokeStyle = A_INK; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
    ctx.beginPath();
    for (const [ang, len] of [[0.2, 13], [2.9, 11], [-0.35, 9], [3.5, 8], [1.6, 5]]) {
      const l = len * Math.min(1, t * 4);
      ctx.moveTo(ix, iy);
      ctx.lineTo(ix + Math.cos(ang) * l * 0.55, iy + Math.sin(ang) * l * 0.18 + 0.6);
      ctx.lineTo(ix + Math.cos(ang) * l, iy + Math.sin(ang) * l * 0.32);
    }
    ctx.stroke();
    ctx.restore();
    // rune shockwave rings
    ctx.save();
    for (const [delay, w] of [[0, 1.8], [0.15, 1.1]]) {
      const u = Math.max(0, Math.min(1, (t - delay) / 0.6));
      if (u <= 0 || u >= 1) continue;
      ctx.globalAlpha = 1 - u;
      ctx.strokeStyle = '#7ee6ff'; ctx.lineWidth = w * (1.4 - u);
      ctx.shadowColor = 'rgba(126,230,255,0.9)'; ctx.shadowBlur = 5;
      ctx.beginPath(); ctx.ellipse(ix, iy, 6 + u * 24, 2 + u * 8, 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
    // flash at the moment of contact
    if (t < 0.12) {
      ctx.save();
      ctx.globalAlpha = 1 - t / 0.12;
      ctx.fillStyle = '#f4ffff';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const an = i * TAU / 8, r = i % 2 ? 4 : 11;
        ctx.lineTo(ix + Math.cos(an) * r, iy - 3 + Math.sin(an) * r * 0.6);
      }
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // rubble chunks thrown in arcs
    for (let i = 0; i < 6; i++) {
      const dir = (i % 2 ? 1 : -1) * (0.5 + (i * 0.37) % 0.6);
      const vx = dir * 14, vy = 18 + (i * 7) % 9;
      const rx = ix + vx * t, ry = iy - (vy * t - 30 * t * t);
      if (ry > iy + 1) continue;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(t * 8 * dir);
      const sz = 1.6 + (i % 3) * 0.6;
      aFill(ctx, [-sz, -sz * 0.7, sz * 0.8, -sz, sz, sz * 0.6, -sz * 0.6, sz], i % 2 ? ST : ST_D, 0.8);
      ctx.restore();
    }
    // dust cloud
    ctx.save();
    ctx.globalAlpha = 0.45 * (1 - t);
    ctx.fillStyle = '#cfc6b0';
    for (const [ox, r] of [[-7, 5], [0, 7], [8, 5.5]]) {
      ctx.beginPath(); ctx.ellipse(ix + ox * (1 + t), iy - 2 - t * 3, r * (0.6 + t), r * 0.5 * (0.6 + t), 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
}


let registered = false;
/** Registers both creatures with the woodcut renderer (idempotent). */
export function registerFutureCreatures() {
  if (registered) return;
  registered = true;
  const meta = (id, name, o) => ({ id, name, faction: 'future', ...o });
  registerWoodcutUnit('prop_saurian', { meta: meta('prop_saurian', 'Saurian Marsh-Raider', { hitPhase: 0.45, baseScale: 1.05, barY: -36, barW: 16 }), paint: saurian, shadow: [10, 4.4], reach: [27, -16], wide: true, variants: 2 });
  registerWoodcutUnit('prop_golem', { meta: meta('prop_golem', 'Rune Golem', { hitPhase: 0.55, baseScale: 1.35, barY: -54, barW: 26 }), paint: runeGolem, shadow: [14, 5.4], reach: [31, -4], heavy: true, wide: true });
}

export const FUTURE_CREATURES = ['prop_saurian', 'prop_golem'];
