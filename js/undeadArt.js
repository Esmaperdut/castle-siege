// js/undeadArt.js
// The Undead Host, simple and bold: bare white skeletons (spear, sword, bow), Plague Zombie,
// Shroud Reaper, Dread Rider and Charnel Hulk. Few, large shapes; one accent, a cold green.
// Painter contract as in js/woodcutArt.js. The skeletons, the reaper and the rider animate
// their own death (customDeath, k.state 'death'); the others use the shared fall.

import { registerWoodcutUnit, WOODCUT_KIT } from './woodcutArt.js';
import { UNDEAD_UNIT_TYPES } from './undeadMeta.js';
import { mix, disc, gait, blow, arm, pole, along } from './leanKit.js';

const { TAU, A_INK, easeOutCubic, easeInCubic, seg, aFill, aHatch, aLimb, aSlash, inkCurve } = WOODCUT_KIT;
const BONE = '#f4efde', BONE_D = '#cfc9b4';
const VOID = '#17130f', GLOW = '#7dffb4', RUST = '#a5562c', IRON = '#a3a8ad', WOOD = '#5d4229';
const SABLE = '#30313b', SABLE_D = '#1f2027', TEAL = '#2f6b62', CREAM = '#e9dfc2';
const look = (seed) => ((seed % 3) + 3) % 3;
/** Thrust: draw back, drive forward on the hit, recover. */
function jab(phase, hit) {
  const w = hit * 0.6;
  if (phase < w) return -4 * easeOutCubic(phase / w);
  if (phase < hit + 0.05) return mix(-4, 8, easeInCubic((phase - w) / (hit + 0.05 - w)));
  return mix(8, 0, easeOutCubic((phase - hit - 0.05) / (0.95 - hit)));
}

// ------------------------------------------------------------------ the bare skeleton
function boneLegs(ctx, k, c) {
  const { stride } = gait(k);
  for (const s of [-1, 1]) {
    const fx = s * 2.4 + s * stride * 5, up = k.isWalk ? Math.max(0, Math.cos(k.phase * TAU) * s) * 2.6 : 0;
    aLimb(ctx, s * 1.3, -12, (s * 1.3 + fx) / 2 + 1.2, -6.8 - up * 0.6, 1.9, c); aLimb(ctx, (s * 1.3 + fx) / 2 + 1.2, -6.8 - up * 0.6, fx, -1.4 - up, 2, c);
    aFill(ctx, [fx - 1.6, -2 - up, fx + 1.4, -2 - up, fx + 4, -0.6 - up, fx + 4, 0.4 - up, fx - 1.6, 0.4 - up], c, 1.1);
  }
}
/** Ribs are one bright block with three dark gaps: still a ribcage at game size. */
function ribs(ctx, c) {
  aLimb(ctx, -0.6, -12, -0.2, -8, 1.7, c);
  aFill(ctx, [-3, -9.4, 3, -9.4, 2.2, -7, -2.2, -7], c, 1.1);
  aFill(ctx, [-4.2, -17.4, -2.8, -18.8, 3, -18.8, 4.6, -17, 4, -12.4, 0.6, -11.6, -2.8, -12.4], c, 1.4);
  for (const y of [-16.6, -14.8, -13.1]) seg(ctx, -1.2, y, 4.2, y + 0.2, 0.95, VOID, 'butt');
}
function skull(ctx, x, y, s, c, o = {}) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(o.rot || 0); ctx.scale(s, s);
  const g = o.gape || 0;
  aFill(ctx, [0.2, 3, 5, 3, 4.6, 6.6 + g, 1.6, 6.6 + g], c, 1.2);
  aFill(ctx, [-6.2, -1.4, -5.4, -5, -2.8, -7.4, 1.2, -7.9, 4.6, -6, 5.8, -2.8, 5.3, 0.2, 6.2, 2.2, 5.4, 3.7, 0.6, 3.7, -1.2, 2.2, -4.6, 1.7], c, 1.5);
  disc(ctx, 2.5, -1.7, 2.1, VOID, 0.5); if (!o.dark) { ctx.fillStyle = GLOW; ctx.fillRect(1.9, -2.5, 1.8, 1.8); }
  aFill(ctx, [4.7, 0.2, 5.6, 1.9, 4.2, 1.8], VOID, 0);
  for (const tx of [2, 3.6]) seg(ctx, tx, 2.7, tx, 4.8 + g * 0.3, 0.75, VOID, 'butt');
  if (o.crack) { ctx.strokeStyle = VOID; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-1.6, -7); ctx.lineTo(-0.4, -4.6); ctx.lineTo(-2.2, -3); ctx.stroke(); }
  ctx.restore();
}
const headOf = (ctx, k, c, v, x = 0.8) => skull(ctx, x, -23.4, 0.8, c, { crack: v === 1, rot: k.isWalk ? Math.sin(k.phase * TAU * 2) * 0.05 : Math.sin(k.time * 1.7 + k.seed) * 0.05, gape: k.isAtk ? 1.4 * Math.sin(k.phase * Math.PI) : 0 });

/** The binding fails: each piece [pivot x, y, shift x, y, turn, delay, draw] drops on its own. */
function crumble(ctx, p, pieces) {
  for (const [px, py, sx, sy, turn, delay, draw] of pieces) {
    const t = Math.max(0, Math.min(1, (p - delay) / 0.42)), hop = t >= 1 ? Math.abs(Math.sin(Math.min(1, (p - delay - 0.42) / 0.16) * Math.PI)) * 1.8 : 0;
    ctx.save(); ctx.translate(px + sx * easeOutCubic(t), py + sy * t * t - hop); ctx.rotate(turn * easeOutCubic(t)); ctx.translate(-px, -py); draw(); ctx.restore();
  }
}
/** Falling skeleton: legs fold, ribs tip over backwards, his gear clatters, the skull rolls off last. */
function fallApart(ctx, k, v, gear) {
  const up = (f) => () => { ctx.save(); ctx.translate(0, -3.4); f(); ctx.restore(); };
  crumble(ctx, k.phase, [
    [0, -6, -6, 3.6, -1.45, 0, () => boneLegs(ctx, k, BONE)],
    ...gear(up),
    [0, -17, 2, 12.4, -1.2, 0.08, up(() => ribs(ctx, BONE))],
    [0.8, -27, 9, 21.6, 2.4, 0.2, up(() => skull(ctx, 0.8, -23.4, 0.8, BONE, { crack: v === 1, dark: k.phase > 0.75 }))],
  ]);
}

// SPEARMAN: a rusty spear taller than himself and a plain round shield.
function spearman(ctx, k) {
  const { isAtk, phase, seed } = k, v = look(seed), c = BONE, { bob, stride, lag } = gait(k);
  const shaft = () => { aLimb(ctx, -15.4, 0, 17, 0, 1.3, WOOD); aFill(ctx, [16, -2.2, 18.6, -2.4, 25.6, 0, 18.6, 2.4, 16, 2.2], RUST, 1.3); };
  const shield = (x, y) => { disc(ctx, x, y, 5.2, [RUST, '#4a4238', TEAL][v], 1.6); disc(ctx, x, y, 1.7, CREAM, 1); };
  if (k.state === 'death') {
    fallApart(ctx, k, v, (up) => [[10.4, -16.8, 0, 16.4, 1.5, 0.02, up(() => { ctx.save(); ctx.translate(10.4, -13.4); ctx.rotate(-1.5); shaft(); ctx.restore(); })], [1.4, -14.8, -10, 11, -2, 0.12, up(() => shield(1.4, -11.4))]]);
    return;
  }
  boneLegs(ctx, k, c); ctx.save(); ctx.translate(0, bob - 3.4);
  const lower = isAtk ? Math.min(1, phase / 0.16, (1 - phase) / 0.16) : 0, th = isAtk ? jab(phase, 0.41) : 0;
  const hx = mix(10.4 + stride * 0.6, 3, lower) + th, hy = mix(-13.4, -14.6, lower), a = mix(-1.5 + stride * 0.04, -0.02, lower);
  aLimb(ctx, 3.2, -16.8, (hx + 3.2) / 2 + 0.6, (hy - 16.8) / 2 + 1.6, 1.9, c); aLimb(ctx, (hx + 3.2) / 2 + 0.6, (hy - 16.8) / 2 + 1.6, hx, hy, 1.9, c);
  if (isAtk) { ribs(ctx, c); headOf(ctx, k, c, v); }
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(a); shaft(); ctx.restore();
  disc(ctx, hx, hy, 1.5, c);
  if (!isAtk) { ribs(ctx, c); headOf(ctx, k, c, v); }
  const sx = 1.4 + lower * 3 - stride * 0.8, sy = -11.4 + lag * 0.3 + lower * 1.6;
  aLimb(ctx, -3.6, -17, -5, -13, 1.9, c); aLimb(ctx, -5, -13, sx, sy, 1.9, c);
  shield(sx, sy);
  ctx.restore();
}
// SWORDSMAN: marches with the blade low and raises it to fight; a tall black shield with a bone skull on it.
function swordsman(ctx, k) {
  const { isAtk, phase, seed } = k, v = look(seed), c = BONE, { bob, stride, lag } = gait(k);
  const sword = () => { aFill(ctx, [1, -2, 13, -2.2, 17, 0.4, 13, 2, 9.6, 2, 8.6, 0.9, 7.4, 2, 1, 2], IRON, 1.3); aFill(ctx, [-0.2, -4, 1.6, -4, 1.6, 4, -0.2, 4], RUST, 1); };
  const shield = () => {
    aFill(ctx, [-4.8, -17.4, 4.8, -17.4, 4.8, -8.4, 0, -3, -4.8, -8.4], [SABLE, '#6d2a22', TEAL][v], 1.7);
    aFill(ctx, [-2.7, -14.6, 2.7, -14.6, 2.7, -10.8, 1.5, -10.2, 1.5, -8.4, -1.5, -8.4, -1.5, -10.2, -2.7, -10.8], CREAM, 0.7);
    ctx.fillStyle = VOID; ctx.fillRect(-1.9, -13, 1.4, 1.6); ctx.fillRect(0.5, -13, 1.4, 1.6);
  };
  if (k.state === 'death') {
    fallApart(ctx, k, v, (up) => [[-6, -12, -4, 11, 0.9, 0.02, () => { ctx.save(); ctx.translate(-6, -12); ctx.rotate(2.4); sword(); ctx.restore(); }], [6.6, -14, 6, 9.4, 1.5, 0.1, up(() => { ctx.save(); ctx.translate(6.6, -0.6); shield(); ctx.restore(); })]]);
    return;
  }
  boneLegs(ctx, k, c); ctx.save(); ctx.translate(0, bob - 3.4);
  // the blade hangs low behind him; to strike it swings back, up over the skull and down
  const LOW = 1.95, swing = () => (phase < 0.53 ? blow(phase, 0.45, LOW, -2.2 + TAU, 0.15 + TAU) : blow(phase, 0.45, LOW, -2.2, 0.15));
  const b = isAtk ? swing() : { a: LOW + stride * 0.22, slash: 0 };
  ribs(ctx, c); headOf(ctx, k, c, v);
  ctx.save(); ctx.translate(-4, -17); ctx.rotate(b.a); aSlash(ctx, 22, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 7, 0, 2, c);
  ctx.save(); ctx.translate(7, 0); ctx.rotate(isAtk ? (phase < 0.6 ? mix(0.55, 0, phase / 0.3) : mix(0, 0.55, (phase - 0.6) / 0.35)) : 0.55); sword(); ctx.restore(); disc(ctx, 7, 0, 1.6, c); ctx.restore();
  const x = 7.2 + (isAtk ? Math.sin(phase * Math.PI) * 1.8 : 0); ctx.translate(x - 0.6, lag * 0.2 - 1); ctx.scale(0.9, 0.95);
  shield();
  ctx.restore();
}
// BOWMAN: a black bow held clear of the body; one green arrow is the light you see first.
function bowman(ctx, k) {
  const { isAtk, phase, seed } = k, v = look(seed), c = BONE, { bob, stride, lag } = gait(k);
  const nocked = !isAtk || phase < 0.6, dr = isAtk && phase < 0.6 ? easeOutCubic(Math.min(1, phase / 0.42)) : 0;
  const quiver = () => {
    ctx.save(); ctx.translate(-5.6, -13.6); ctx.rotate(-0.42);
    for (const x of [-1.7, 1.1]) aFill(ctx, [x - 1.1, -4, x + 1.1, -4, x + 1.1, -9, x - 1.1, -9], GLOW, 1);
    aFill(ctx, [-2.8, -5, 2.8, -5, 2.2, 6, -2.2, 6], WOOD, 1.3); ctx.restore();
  };
  if (k.state === 'death') {
    const bow = () => { seg(ctx, 9, -28, 9, 4, 0.9, CREAM); inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(8.8, -28); ctx.quadraticCurveTo(16.8, -12, 8.8, 4); }, 2, '#4a3f5a'); };
    fallApart(ctx, k, v, (up) => [[-5.6, -17, -7, 13, -1.1, 0.06, up(quiver)], [12, -15.4, 0, 12.6, 1.35, 0.02, up(bow)]]);
    return;
  }
  boneLegs(ctx, k, c); ctx.save(); ctx.translate(0, bob - 3.4);
  quiver();
  ribs(ctx, c); headOf(ctx, k, c, v);
  const gx = 12.4, gy = isAtk ? -15 : -12.4 + lag * 0.3, H = 16, bend = dr * 2.4, px = gx - 3.4 - dr * 10;
  arm(ctx, 3.6, -16.6, 8, -14.4, gx, gy, 2, c, c);
  seg(ctx, gx - 3.4 - bend, gy - H + dr, px, gy, 0.9, CREAM); seg(ctx, px, gy, gx - 3.4 - bend, gy + H - dr, 0.9, CREAM);
  inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(gx - 3.6 - bend, gy - H + dr); ctx.quadraticCurveTo(gx + 4.4, gy, gx - 3.6 - bend, gy + H - dr); }, 2, '#4a3f5a');
  if (nocked) { seg(ctx, px, gy, gx + 4, gy, 1.5, A_INK, 'butt'); aFill(ctx, [gx + 3, gy - 2.6, gx + 9.4, gy, gx + 3, gy + 2.6], GLOW, 1); }
  disc(ctx, gx, gy, 1.6, c);
  const hx = nocked ? px : mix(-6, px, (phase - 0.65) / 0.3);
  arm(ctx, -3.8, -16.8, mix(-5.6, -8, dr), mix(-12, -17.4, dr), nocked && !isAtk ? -3.6 - stride * 2 : hx, nocked && !isAtk ? -8.6 : gy, 2, c, c);
  ctx.restore();
}

// ------------------------------------------------------------------ the rest of the host
// PLAGUE ZOMBIE: slumped, green, both arms out. Round-shouldered so he never reads as an ork.
function zombie(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, v = look(seed), { bob, stride, lag } = gait(k);
  const S = ['#a3b48a', '#93a99a', '#b3b184'][v], CL = ['#77603f', '#5a5668', '#7c4436'][v];
  for (const s of [-1, 1]) { // one leg drags
    const fx = s * 2.8 + s * stride * (s < 0 ? 2.4 : 4.4), up = isWalk && s > 0 ? Math.max(0, Math.cos(phase * TAU)) * 2.6 : 0;
    aLimb(ctx, s * 2, -8, fx, -2 - up, 3.2, s < 0 ? '#4b4136' : CL); aFill(ctx, [fx - 2, -2.4 - up, fx + 2.2, -2.4 - up, fx + 4, -0.6 - up, fx + 4, 0.5 - up, fx - 2, 0.5 - up], S, 1.1);
  }
  const lunge = isAtk ? jab(phase, 0.48) * 0.6 : 0, raise = isAtk && phase < 0.45 ? Math.sin((phase / 0.45) * Math.PI) * 5 : 0;
  ctx.save(); ctx.translate(lunge * 0.4, bob); ctx.rotate(0.14 + (isWalk ? stride * 0.06 : Math.sin(time * 1.4 + seed) * 0.04));
  const reach = 11.6 + lunge;
  arm(ctx, 3.4, -15.4, 7.6, -13.6 - raise * 0.6, reach + 1.6, -15.6 - raise + lag * 0.6, 2.6, S, S);
  const t = [-6.2, -14.4, -4.6, -18, 3.4, -18.4, 5.6, -15.4, 5.4, -4.6, 3, -6.6, 1, -4, -1.4, -6.4, -3.6, -4.2, -5.8, -6.2]; aFill(ctx, t, CL, 1.6); aHatch(ctx, t, -2, 1.5, 0.45);
  aFill(ctx, [0.2, -12.8, 4.2, -13, 4, -8.8, 0.8, -8.8], VOID, 0.9); for (const y of [-11.7, -10]) seg(ctx, 0.8, y, 4, y, 1, BONE, 'butt'); // hole to the ribs
  ctx.save(); ctx.translate(4.2, -21.2 + lag * 0.3); ctx.rotate(0.1 + (isWalk ? lag * 0.08 : 0));
  const g = isAtk ? 2.6 * Math.sin(Math.min(1, phase / 0.55) * Math.PI) : 1.2;
  aFill(ctx, [-1, 2, 5.2, 2.4, 5, 6 + g, 0.6, 6 + g], S, 1.3); aFill(ctx, [1, 2.6, 5, 2.8, 4.8, 4 + g, 1.2, 4 + g], VOID, 0.5);
  const h = [-5.4, 1.8, -5.4, -3.4, -2.6, -6.4, 2.4, -6.4, 5.4, -3.8, 6.4, 0.8, 5.6, 3, -1.6, 3.6]; aFill(ctx, h, S, 1.5);
  aFill(ctx, [-5.8, 3, -5.8, -3.6, -2.8, -7, 2.2, -7, 0.6, -4, -1.6, -3.4, -2.6, 0.4], ['#4c4335', '#393a40', '#5b3a28'][v], 1.2); // lank hair
  disc(ctx, 3, -0.8, 1.7, '#f3edcf', 0.9); ctx.fillStyle = A_INK; ctx.fillRect(3, -1.4, 1.2, 1.3);
  ctx.restore();
  if (v === 1) { ctx.save(); ctx.translate(reach, -11.6 - raise * 1.3); ctx.rotate(isAtk ? -0.9 - raise * 0.2 + Math.max(0, lunge) * 0.3 : -0.9); aLimb(ctx, -2, 0, 3.4, 0, 1.4, WOOD); aFill(ctx, [3, -2.4, 11, -3.4, 11.4, 3, 3, 2.4], RUST, 1.3); ctx.restore(); }
  arm(ctx, -3.6, -15, 3, -11.4 - raise * 0.7, reach, -11.6 - raise * 1.3 - lag * 0.6, 2.8, CL, S, S);
  ctx.restore();
}
// DREAD RIDER: one black shape on bone legs, a white horse skull in front, a long lance.
function rider(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, { lag } = gait(k);
  const c = BONE, can = isWalk ? Math.sin(phase * TAU) : 0, bob = isWalk ? -Math.abs(Math.cos(phase * TAU)) * 2.6 : Math.sin(time * 2 + seed) * 0.4;
  const push = isAtk ? jab(phase, 0.5) : 0, rear = isAtk && phase < 0.36 ? Math.sin((phase / 0.36) * Math.PI) * -0.13 : 0;
  // death: the legs fold, the horse drops, the knight is thrown off backwards
  const dying = k.state === 'death', p = dying ? phase : 0, fold = easeInCubic(Math.min(1, p / 0.45)), off = Math.max(0, Math.min(1, (p - 0.12) / 0.5));
  ctx.save(); ctx.translate(push * 0.4, 0); ctx.translate(-10, 0); ctx.rotate(rear + (isWalk ? can * 0.03 : 0)); ctx.translate(10, 0);
  for (const [hx, s, f] of [[-9.6, 1, 0], [9, -1, 0], [-6, 1, 1], [12, -1, 1]]) {
    const sw = can * s * 7 * (f ? 1 : 0.8) - s * fold * 7, up = isWalk ? Math.max(0, Math.cos(phase * TAU) * s) * 3 : 0, kx = hx + sw * 0.4 + (s > 0 ? -1.4 : 1), fy = -2 - up;
    aLimb(ctx, hx, -12 + bob + fold * 8, kx, -7 - up * 0.5 + fold * 4, 2.4, f ? c : BONE_D); aLimb(ctx, kx, -7 - up * 0.5 + fold * 4, hx + sw, fy, 2.2, f ? c : BONE_D);
    aFill(ctx, [hx + sw - 2, fy - 0.6, hx + sw + 1.8, fy - 0.6, hx + sw + 2.8, fy + 2.4, hx + sw - 2.2, fy + 2.4], SABLE_D, 1.1);
  }
  ctx.translate(0, bob + fold * 8);
  aFill(ctx, [-13, -21, -18 - lag, -20, -21.6 - lag * 1.6, -9 + can, -17 - lag, -11, -13, -14], SABLE_D, 1.4); // tail
  // neck and skull
  aFill(ctx, [7, -22, 13.4, -32.4, 18.4, -30, 15, -17], SABLE, 1.6);
  ctx.save(); ctx.translate(16.4, -31); ctx.rotate(0.42 + (isWalk ? lag * 0.06 : 0) + fold * 0.5);
  const g = isAtk ? 2 * Math.sin(phase * Math.PI) : 0; aFill(ctx, [2, 2, 11, 1.6 + g, 11, 3.8 + g, 3, 5 + g * 0.6], c, 1.2);
  aFill(ctx, [-3, -3, -2.4, -7.6, 0.6, -3.8, 4, -3.4, 12.4, -1.2, 13, 1.6, 4, 3, -2, 3.2], c, 1.5); aFill(ctx, [1.6, -2, 4.4, -1.8, 4, 0.6, 1.8, 0.6], VOID, 0.4); if (p < 0.7) { ctx.fillStyle = GLOW; ctx.fillRect(2.4, -1.6, 1.6, 1.6); } seg(ctx, 10, -0.4, 11.4, 0, 1.1, VOID, 'butt');
  ctx.restore();
  // barding: one skirt with a torn hem and a green edge
  const b = [-14, -20, -10, -22.6, 11, -22.6, 15.4, -18, 14.8, -11, 11, -13.4, 7.6, -10.4, 3.6, -13.2, -0.6, -10.2, -4.6, -13.2, -8.6, -10.4, -11.4, -13, -14.6, -11]; aFill(ctx, b, SABLE, 1.7); aHatch(ctx, b, -4, 1.6, 0.6);
  seg(ctx, -13.2, -18.6, 14.2, -18.2, 1.5, TEAL, 'butt');
  // rider
  if (dying) { const t = easeOutCubic(off); ctx.translate(-20 * t, (-fold * 8 + 14) * off * off - Math.sin(off * Math.PI) * 9); ctx.translate(0, -22); ctx.rotate(-1.5 * t); ctx.translate(0, 22); }
  aFill(ctx, [-4, -38, -9.6, -34, -17 - lag * 1.6, -21 + can, -12 - lag, -22, -9.4 - lag, -18, -4, -22], TEAL, 1.5);
  aLimb(ctx, 0.6, -23, 4.4, -16, 3.2, SABLE); aFill(ctx, [2.8, -15.6, 6.4, -15.6, 9, -13, 3, -12.6], IRON, 1.1);
  aFill(ctx, [-5.4, -35.4, -3.4, -37.6, 3.6, -37.6, 5.4, -35, 4, -23.4, -4.4, -23.4], SABLE, 1.6);
  ctx.save(); ctx.translate(0.4, -42.2);
  aFill(ctx, [-4.6, -3, -9.6, -5.4, -9.4, -11, -6, -7.4, -1, -5.6], c, 1.2); aFill(ctx, [2, -5.4, 7, -7, 8.6, -11.8, 9.4, -5.4, 5, -2], c, 1.2);
  aFill(ctx, [-5.6, 5, -5.8, -2.6, -3, -6, 2.6, -6, 5.8, -3, 6.2, 2.4, 4, 5.4], SABLE, 1.6); aFill(ctx, [0.6, -1.4, 6.2, -1.2, 6, 1, 0.8, 0.8], VOID, 0.5); if (p < 0.7) { ctx.fillStyle = GLOW; ctx.fillRect(3, -1, 2.4, 1.8); }
  ctx.restore();
  const low = isAtk ? Math.min(1, phase / 0.3, (1 - phase) / 0.2) : 0, ga = mix(-1.05, 0.06, low), hx = 6 + push * 0.6, hy = -29;
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(ga); aLimb(ctx, -12, 0, 22, 0, 1.8, WOOD); aFill(ctx, [20, -2.8, 23, -3, 31, 0, 23, 3, 20, 2.8], IRON, 1.3); ctx.restore();
  arm(ctx, -2.6, -34.4, 0, -28.6, hx, hy, 3, SABLE, IRON);
  ctx.restore();
}
/** Nobody inside: the robe sinks and thins into rags of mist, the eyes go last, the scythe drops. */
function reaperEnds(ctx, p, R, scythe) {
  const sink = easeInCubic(Math.min(1, p / 0.6)), fade = Math.max(0, 1 - Math.max(0, p - 0.35) / 0.45), fall = Math.min(1, p / 0.45);
  const a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * fade;
  ctx.save(); ctx.translate(0, -3); ctx.scale(1 + sink * 0.5, 1 - sink * 0.72);
  const r = [-6.4, -17, -7, -25, -3, -31, 2.4, -33, 7.4, -29, 9, -23, 6.6, -6, 4.8, 1, 2.4, -3, -0.6, 2.6, -2.8, -3, -6, 1.6, -7.6, -9]; aFill(ctx, r, R, 1.6); aHatch(ctx, r, -2, 1.5, 0.5);
  aFill(ctx, [0.6, -20, 0.8, -26, 4, -29, 7.4, -26, 7.4, -21, 5, -18.6], VOID, 0.9); ctx.restore();
  for (let i = 0; i < 5; i++) { const q = Math.max(0, p * 1.3 - i * 0.08), x = (i - 2) * 6 + Math.sin(i * 2 + p * 6) * 3, y = -8 - q * (14 + i * 3); ctx.globalAlpha = a0 * Math.max(0, 0.9 - q) * (q > 0 ? 1 : 0); aFill(ctx, [x - 2.4, y, x + 1, y - 3.4, x + 2.6, y + 1.4, x - 0.4, y + 3.6], R, 0.9); }
  ctx.globalAlpha = a0;
  if (p < 0.8) { const y = -26 + sink * 16; ctx.fillStyle = GLOW; ctx.fillRect(2.2, y, 1.9, 2.1); ctx.fillRect(5.2, y, 1.7, 2.1); }
  ctx.save(); ctx.translate(10, mix(-16, -2.4, fall * fall)); ctx.rotate(mix(-1.4, -0.06, fall * fall)); ctx.scale(1, mix(1, -0.7, fall)); scythe(); ctx.restore();
}
// SHROUD REAPER: a pale ragged robe with nobody inside, two green eyes, one great scythe.
function reaper(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, f = Math.sin(time * 3 + seed), w = (i) => Math.sin(time * 5 + phase * 5 - i) * 1.3, drift = isWalk ? 5 : 1;
  const R = '#6f8f8a', RD = '#48635f', c = BONE;
  const scythe = () => { aLimb(ctx, -13, 0, 20, 0, 1.6, WOOD); aFill(ctx, [17, -2, 21.6, -2, 22.4, 4, 19.6, 11, 13, 16.6, 15.6, 9.6, 16.8, 3.4], IRON, 1.4); seg(ctx, 15.8, 11.4, 17.9, 4, 1.3, GLOW); };
  if (k.state === 'death') { reaperEnds(ctx, phase, R, scythe); return; }
  ctx.save(); ctx.translate(0, -3.4 + f * 1.1); ctx.rotate(isWalk ? 0.12 : 0);
  const p = pole(isAtk, phase, 0.5, [10, -13, -1.4], [-3, -21, -2.5], [9, -14, 0.35]), g1 = along(p, 3), g2 = along(p, -4.6);
  arm(ctx, 3, -18.6, 7, -14.4, g1[0], g1[1], 2.8, RD, c);
  const r = [-6.4, -17, -4, -21, 4, -21, 6, -16.6, 6.6, -6, 4.8 - drift * 0.4, 1 + w(0), 2.4, -3.4, -0.6 - drift * 0.6, 2.6 + w(1), -2.8, -3, -6 - drift, 1.6 + w(2), -6.4, -4.4, -10 - drift, -1 + w(3), -7.6, -9]; aFill(ctx, r, R, 1.6); aHatch(ctx, r, -2, 1.5, 0.5);
  ctx.save(); ctx.translate(1, -23.4);
  const h = [-6.6, 6, -7.4, -2, -4, -7.4, 1.4, -10, 6.4, -5.8, 8, 0.4, 6.4, 5.6, 1, 7.4]; aFill(ctx, h, R, 1.6); aHatch(ctx, h, -3, 1.4, 0.5);
  aFill(ctx, [-0.4, 3.6, -0.2, -3, 3, -5.8, 6.4, -2.8, 6.4, 2.4, 4, 5], VOID, 0.9); ctx.fillStyle = GLOW; ctx.fillRect(1.2, -1.6, 1.9, 2.1); ctx.fillRect(4.2, -1.6, 1.7, 2.1);
  ctx.restore();
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 24, -1.2, 0.2, p.slash); scythe(); ctx.restore();
  disc(ctx, g1[0], g1[1], 1.8, c);
  const o = isAtk ? Math.min(1, phase / 0.14, (1 - phase) / 0.14) : 0;
  arm(ctx, -4.4, -17.6, mix(-4, -3, o), mix(-11.6, -13, o), mix(3.4, g2[0], o), mix(-9.6, g2[1], o), 3, R, c);
  ctx.restore();
}
// CHARNEL HULK: a stitched giant. One seam, one butcher's apron, one arm that is a cleaver.
function hulk(ctx, k) {
  const { isAtk, phase, time, seed } = k, { stride, bob, lag } = gait(k), F = '#b9a59c', FD = '#94807c', P = '#8fa18a';
  for (const s of [-1, 1]) { const fx = s * 5 + s * stride * 4.4, up = k.isWalk ? Math.max(0, Math.cos(phase * TAU) * s) * 2.4 : 0; aLimb(ctx, s * 4.4, -11, fx, -3.4 - up, 5.4, s < 0 ? FD : F); aFill(ctx, [fx - 3.4, -3 - up, fx + 3, -3 - up, fx + 5.4, -0.6 - up, fx + 5.4, 0.8 - up, fx - 3.4, 0.8 - up], s < 0 ? FD : F, 1.2); }
  ctx.save(); ctx.translate(0, bob * 0.8); const b = isAtk ? blow(phase, 0.58, 1.75, -2.7, 0.75) : { a: 1.75 + stride * 0.12, slash: 0 };
  ctx.rotate(isAtk ? mix(-0.05, 0.12, (phase - 0.3) / 0.3) : 0.03);
  arm(ctx, 9, -27, 14.4, -20, 15.6 - stride * 2, -11.6 + lag * 0.4, 4.8, P, P); // borrowed arm, another colour
  const t = [-12, -23, -10.4, -29.6, -5.4, -34.4, 2, -35.6, 8.6, -32.6, 12.2, -26, 13, -18, 10.4, -11, 6, -8.6, -6, -8.6, -10.6, -13]; aFill(ctx, t, F, 1.8); aHatch(ctx, t, -5, 1.7, 0.5);
  aFill(ctx, [-10.6, -15, 12.2, -15, 10.6 + lag * 0.3, -5.4, 5, -7, 0, -4.6, -4.4, -7, -8.8 + lag * 0.3, -5.4], '#74452b', 1.5);
  ctx.strokeStyle = A_INK; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(4.6, -33.4); ctx.lineTo(2.4, -24); ctx.lineTo(4.4, -15); for (const [x, y] of [[3.8, -30], [2.8, -26], [2.8, -22], [3.7, -18]]) { ctx.moveTo(x - 2.2, y); ctx.lineTo(x + 2.2, y - 0.4); } ctx.stroke();
  ctx.save(); ctx.translate(8.4, -34.4 + lag * 0.3); ctx.rotate(Math.sin(time * 1.3 + seed) * 0.05); const g = isAtk ? 2 * Math.sin(phase * Math.PI) : 0;
  aFill(ctx, [-3.4, 2, 6.6, 1.6, 6.8, 5.4 + g, 3.6, 7.4 + g, -2, 6.4 + g * 0.6], F, 1.5); seg(ctx, 1.4, 3.8 + g * 0.4, 6.6, 3.4 + g * 0.4, 1.2 + g, VOID, 'butt');
  aFill(ctx, [-5, 2.6, -5, -3, -2.4, -6, 3.4, -6, 6.2, -3, 7, 2.2, 1, 3], P, 1.5); // borrowed scalp
  aFill(ctx, [1.6, -2, 5.4, -1.8, 5.4, 0.6, 1.8, 0.6], VOID, 0.4); ctx.fillStyle = GLOW; ctx.fillRect(2.8, -1.8, 2, 2); aFill(ctx, [-7, -3.4, -7, -5.6, -4, -4.8, -4, -2.4], IRON, 1.1);
  ctx.restore();
  ctx.save(); ctx.translate(-6, -27.6); ctx.rotate(b.a); aSlash(ctx, 29, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 13, 0, 6, F); ctx.translate(12, 0); ctx.rotate(isAtk ? mix(-1.25, 0, phase / 0.3) * (phase > 0.8 ? 0 : 1) + (phase > 0.8 ? mix(0, -1.25, (phase - 0.8) / 0.2) : 0) : -1.25); ctx.translate(-12, 0); aFill(ctx, [10.6, -3.8, 13.6, -3.8, 13.6, 3.8, 10.6, 3.8], SABLE, 1.2);
  aFill(ctx, [13.4, -3, 27, -4, 27.6, 6.4, 13.8, 6], IRON, 1.6); seg(ctx, 14.6, 4.6, 26.8, 5, 1.6, RUST, 'butt'); disc(ctx, 24.2, -1, 1, VOID, 0.6); ctx.restore();
  ctx.restore();
}

const reg = (id, def) => registerWoodcutUnit(id, { meta: UNDEAD_UNIT_TYPES[id], wide: true, ...def });
reg('undead_skeleton', { paint: spearman, shadow: [7.6, 3.6], reach: [30, -14], variants: 3, customDeath: true });
reg('undead_swordsman', { paint: swordsman, shadow: [7.6, 3.6], reach: [18, -13], variants: 3, customDeath: true });
reg('undead_archer', { paint: bowman, shadow: [7.6, 3.6], ranged: true, variants: 3, customDeath: true });
reg('undead_zombie', { paint: zombie, shadow: [8.2, 3.8], reach: [19, -12], variants: 3 });
reg('undead_rider', { paint: rider, shadow: [17, 4.8], reach: [40, -26], customDeath: true });
reg('undead_wraith', { paint: reaper, shadow: [6.8, 2.8], reach: [22, -8], customDeath: true });
reg('undead_hulk', { paint: hulk, shadow: [14, 5.2], reach: [22, -8], heavy: true });
