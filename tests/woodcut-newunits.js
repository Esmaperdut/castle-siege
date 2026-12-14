// tests/woodcut-newunits.js
// PROPOSAL: three new Ork Horde units in the woodcut style (A), with their own animations.
// They plug into js/woodcutArt.js through registerWoodcutUnit, so they get the same shadow,
// "+ animations" layer (squash/stretch, hit-stop, impact burst, recoil) and death handling
// as the existing roster. Not in the game yet: no stats, no spawning.

import { registerWoodcutUnit, WOODCUT_KIT } from '../js/woodcutArt.js';

const {
  TAU, A_INK, A_OR, A_GULES, easeOutCubic, easeInCubic,
  trace, seg, aFill, aHatch, aLimb, aSlash, aOrkHead, aGoblinHead, swingCurve, spearJab,
} = WOODCUT_KIT;

const BONE = '#e9dfc2';
const IRON = '#8c8f94';
const IRON_D = '#5b5e64';

/** Piecewise key-framed value with ease-in-out between keys: keys = [[t, v], ...]. */
function keys(t, ks) {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) {
    if (t <= ks[i][0]) {
      const [t0, v0] = ks[i - 1], [t1, v1] = ks[i];
      const u = (t - t0) / (t1 - t0);
      const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      return v0 + (v1 - v0) * e;
    }
  }
  return ks[ks.length - 1][1];
}
function circle(ctx, x, y, r, fill, lw = 1.2) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
  if (lw > 0) { ctx.strokeStyle = A_INK; ctx.lineWidth = lw; ctx.stroke(); }
}

// =====================================================================================
// 1. CAVE GOBLIN — pallid tunnel-dweller: huge night eyes, bat ears, a candle-stub miner's
//    cap and a short pick. Scuttles low and fast; strikes twice (feint + real blow).
// =====================================================================================
export const CAVE_META = { id: 'ork_cave_goblin', name: 'Cave Goblin', faction: 'ork', hitPhase: 0.4, baseScale: 0.8, barY: -26, barW: 13 };

function caveGoblin(ctx, k) {
  const { isWalk, isAtk, phase, time, seed, fx, state } = k;
  const skin = '#b4bea2', skinD = '#939d83', cloth = seed % 2 ? '#6e5236' : '#634a31';
  const stride = isWalk ? Math.sin(phase * TAU * 2) : 0; // double-time scuttle
  const bob = isWalk ? -Math.abs(Math.cos(phase * TAU * 2)) * 1.3 : Math.sin(time * 5 + seed) * 0.25;
  const wig = isWalk ? Math.sin(phase * TAU * 2) * 0.07 : 0;
  const idle = state === 'idle';
  const sniff = idle ? Math.pow(Math.max(0, Math.sin(time * 2.3 + seed)), 10) : 0;

  // long-toed bare feet + bent legs
  for (const side of [-1, 1]) {
    const fx0 = side * 2.8 - side * stride * 2.6;
    const fy = -Math.max(0, side * -stride) * 1.7;
    const hip = [side * 1.2, -6.5 + bob];
    const knee = [fx0 + 2.4, -3.4 + fy * 0.5 + bob * 0.5];
    aLimb(ctx, hip[0], hip[1], knee[0], knee[1], 1.6, side < 0 ? skinD : skin);
    aLimb(ctx, knee[0], knee[1], fx0, fy - 0.8, 1.4, side < 0 ? skinD : skin);
    aFill(ctx, [fx0 - 2, fy, fx0 + 3.8, fy, fx0 + 4.6, fy - 0.7, fx0 + 1.4, fy - 1.6, fx0 - 1.4, fy - 1.8], side < 0 ? skinD : skin, 1);
    seg(ctx, fx0 + 2.2, fy - 0.2, fx0 + 2.4, fy - 1.1, 0.5, A_INK);
  }

  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(0.3 + wig + (isAtk ? keys(phase, [[0, 0], [0.1, -0.12], [0.25, 0.1], [0.32, -0.1], [0.47, 0.16], [0.7, 0.02], [1, 0]]) : 0));

  // back arm: clawed hand reaching forward
  const reach = isAtk ? keys(phase, [[0, 0.5], [0.25, 1.1], [0.47, 0.2], [1, 0.5]]) : 0.55 + stride * 0.3;
  ctx.save();
  ctx.translate(-1.5, -12.6);
  ctx.rotate(reach);
  aLimb(ctx, 0, 0, 6.2, 1, 1.5, skinD);
  for (const d of [-0.8, 0.2, 1.2]) seg(ctx, 6.4, 1 + d * 0.6, 8, 1.6 + d, 0.6, A_INK);
  ctx.restore();

  // hunched sackcloth tunic with a stitched patch, hatched back
  const tunic = [-5.4, -12.4, -2.4, -15.8, 3, -15, 5.2, -10.6, 4.4, -6, 2.6, -4.6, 1, -6, -0.8, -4.4, -2.6, -6, -4.6, -4.8, -6.2, -8.6];
  aFill(ctx, tunic, cloth, 1.6);
  aHatch(ctx, tunic, -1.2);
  aFill(ctx, [-4, -11.8, -1.6, -12.2, -1.4, -9.6, -3.8, -9.4], '#8a7a56', 0.7);
  ctx.strokeStyle = A_INK; ctx.lineWidth = 0.5; ctx.beginPath();
  for (let i = 0; i < 4; i++) { ctx.moveTo(-4.2 + i * 0.8, -12.4); ctx.lineTo(-3.8 + i * 0.8, -11.6); }
  ctx.stroke();
  // rope belt and a glowing mushroom pouch
  seg(ctx, -5.4, -7.8, 4.6, -7.2, 1.1, '#8a6a3a', 'butt');
  const glow = 0.55 + 0.2 * Math.sin(time * 3 + seed);
  ctx.fillStyle = `rgba(150, 214, 120, ${(glow * 0.35).toFixed(2)})`;
  ctx.beginPath(); ctx.arc(-4.4, -5.2, 3.4, 0, TAU); ctx.fill();
  aFill(ctx, [-6.4, -5.2, -5.6, -7, -3.2, -7.2, -2.4, -5.2], '#7fb069', 0.9);
  aLimb(ctx, -4.4, -5.2, -4.4, -3.4, 0.8, BONE);
  ctx.fillStyle = BONE;
  ctx.fillRect(-5.4, -6.4, 0.7, 0.7); ctx.fillRect(-3.8, -6.2, 0.7, 0.7);

  // big head: bat ears, huge eyes, snub nose, needle teeth, candle cap
  const hx = 4.4, hy = -17;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(-sniff * 0.3 + (isAtk ? keys(phase, [[0, 0], [0.47, 0.12], [1, 0]]) : 0));
  const r = 5.2;
  const earLag = isWalk ? Math.sin(phase * TAU * 2 - (fx ? 1.1 : 0)) * (fx ? 1.5 : 0.8) : Math.sin(time * 3 + seed) * 0.4;
  const ear = [-r * 0.45, -r * 0.55, -r * 2.3, -r * 0.35 + earLag, -r * 1.75, r * 0.05 + earLag * 0.6, -r * 2.15, r * 0.6 + earLag,
    -r * 1.4, r * 0.45, -r * 0.55, r * 0.3];
  aFill(ctx, ear, skin, 1.1);
  aHatch(ctx, ear, -r, 1.3, 0.45);
  seg(ctx, -r * 0.7, -r * 0.1, -r * 1.7, r * 0.05 + earLag * 0.4, 0.6, A_INK);
  const skull = [-r * 0.9, -r * 0.3, -r * 0.45, -r * 1.0, r * 0.45, -r * 0.98, r * 1.0, -r * 0.35, r * 1.05, r * 0.35,
    r * 0.55, r * 0.92, -r * 0.4, r * 0.85, -r * 0.85, r * 0.4];
  aFill(ctx, skull, skin, 1.5);
  aHatch(ctx, skull, -r * 0.25, 1.3, 0.5);
  // snub nose that twitches when sniffing
  const tw = sniff * 0.8 + (idle ? Math.sin(time * 19) * 0.15 * sniff : 0);
  aFill(ctx, [r * 0.9, -r * 0.05, r * 1.5 + tw, r * 0.08 - tw * 0.5, r * 1.35, r * 0.4, r * 0.95, r * 0.32], skinD, 1);
  // needle teeth
  ctx.fillStyle = BONE; ctx.strokeStyle = A_INK; ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(r * 0.15, r * 0.55);
  const gape = isAtk ? keys(phase, [[0, 0], [0.47, 0.35], [0.6, 0.1], [1, 0]]) : 0;
  for (let i = 0; i < 5; i++) { ctx.lineTo(r * (0.24 + i * 0.16), r * (0.78 + gape)); ctx.lineTo(r * (0.32 + i * 0.16), r * 0.56); }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // huge reflective eye: pale disc, dilated pupil, glint; blinks
  const blink = Math.sin(time * 1.3 + seed * 2.7) > 0.975 ? 0.15 : 1;
  ctx.save();
  ctx.translate(r * 0.42, -r * 0.25);
  ctx.scale(1, blink);
  circle(ctx, 0, 0, r * 0.44, '#efe2a2', 1.2);
  circle(ctx, r * 0.08, 0.1, r * 0.24, '#14100b', 0);
  ctx.fillStyle = '#fffbe8';
  ctx.fillRect(r * 0.12, -r * 0.16, 0.9, 0.9);
  ctx.restore();
  seg(ctx, -r * 0.05, -r * 0.78, r * 0.85, -r * 0.62, 1.1, A_INK, 'square');
  // leather skullcap + candle stub with wax drips and a flickering flame
  const cap = [-r * 0.95, -r * 0.35, -r * 0.55, -r * 1.08, r * 0.45, -r * 1.12, r * 0.95, -r * 0.62, r * 0.35, -r * 0.7, -r * 0.4, -r * 0.5];
  aFill(ctx, cap, '#5b4632', 1.2);
  aHatch(ctx, cap, 0, 1.3, 0.45);
  aFill(ctx, [-r * 0.12, -r * 1.05, r * 0.34, -r * 1.07, r * 0.34, -r * 1.5, -r * 0.12, -r * 1.48], BONE, 0.8);
  aFill(ctx, [r * 0.34, -r * 1.4, r * 0.52, -r * 1.34, r * 0.44, -r * 1.16], BONE, 0.5);
  const lean = isWalk ? -1.6 : isAtk ? -0.6 : 0;
  const fl = 0.8 + 0.2 * Math.sin(time * 23 + seed) + 0.12 * Math.sin(time * 37);
  const fxp = r * 0.11, fyp = -r * 1.52;
  ctx.fillStyle = 'rgba(255, 200, 90, 0.28)';
  ctx.beginPath(); ctx.arc(fxp + lean * 0.4, fyp - 3, 5.4 * fl, 0, TAU); ctx.fill();
  // teardrop flame: orange body, pale core, thin ink edge
  const tip = [fxp + lean, fyp - 6 * fl];
  ctx.beginPath();
  ctx.moveTo(fxp, fyp);
  ctx.quadraticCurveTo(fxp - 2.6, fyp - 1.6, tip[0], tip[1]);
  ctx.quadraticCurveTo(fxp + 2.6, fyp - 1.6, fxp, fyp);
  ctx.fillStyle = '#ef9a1c'; ctx.fill();
  ctx.strokeStyle = A_INK; ctx.lineWidth = 0.5; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(fxp, fyp - 0.4);
  ctx.quadraticCurveTo(fxp - 1.2, fyp - 1.4, fxp + lean * 0.6, fyp - 3.4 * fl);
  ctx.quadraticCurveTo(fxp + 1.2, fyp - 1.4, fxp, fyp - 0.4);
  ctx.fillStyle = '#fff1c4'; ctx.fill();
  if (fx && isWalk) {
    // engraved flame trail
    ctx.strokeStyle = 'rgba(201, 162, 39, 0.6)'; ctx.lineWidth = 0.6; ctx.beginPath();
    for (let i = 1; i <= 2; i++) { ctx.moveTo(fxp - i * 1.6, fyp - 2.4 + i * 0.3); ctx.lineTo(fxp - i * 1.6 - 1.4, fyp - 2.2 + i * 0.3); }
    ctx.stroke();
  }
  ctx.restore();

  // front arm + miner's pick: feint at 0.25, real blow at 0.47
  const a = isAtk ? keys(phase, [[0, 0.45], [0.12, -0.7], [0.25, 0.85], [0.33, -1.35], [0.47, 1.2], [0.62, 1.05], [1, 0.45]])
    : idle ? 0.45 + Math.sin(time * 1.6 + seed) * 0.06 : 0.45 - stride * 0.35;
  const slash = isAtk ? Math.max(0, 1 - Math.abs(phase - 0.47) / 0.07) * 0.9 + Math.max(0, 1 - Math.abs(phase - 0.25) / 0.06) * 0.5 : 0;
  ctx.save();
  ctx.translate(2.4, -12.8);
  ctx.rotate(a);
  aSlash(ctx, 14, -1.2, 0.3, slash);
  aLimb(ctx, 0, 0, 5.8, 1.2, 1.7, skin);
  aLimb(ctx, 4.2, 1.4, 12.4, 1.4, 0.9, '#6a4a28');
  const pick = [11.6, -3.6, 13.6, -3.8, 13.4, 0.2, 16.6, 5.6, 14.2, 2.6, 12, 1.2];
  aFill(ctx, pick, IRON, 1.1);
  aHatch(ctx, pick, 13, 1.2, 0.5);
  aFill(ctx, [10.9, 0.4, 13.6, 0.2, 13.6, 2.6, 10.9, 2.6], IRON_D, 0.8);
  ctx.restore();
  ctx.restore();
}

// =====================================================================================
// 2. GOBLIN WOLF RIDER — a goblin in a wolf-pelt hood on a lean grey wolf, couched spear
//    with a red rag. Real gallop cycle (4 jointed legs, spine pitch, suspension), bite +
//    spear attack, panting idle, and its own death: the wolf drops onto its side and the
//    rider is thrown forward.
// =====================================================================================
export const WOLF_META = { id: 'ork_wolf_rider', name: 'Goblin Wolf Rider', faction: 'ork', hitPhase: 0.5, baseScale: 1.0, barY: -38, barW: 20 };

/** Hind leg: thigh forward-down, hock back-down, long foot (dog-leg silhouette). */
function hindLeg(ctx, hx, hy, a, lift, fur, paw) {
  const t1 = a + 0.35 + lift * 0.45, t2 = a - 0.6 - lift * 0.9, t3 = a * 0.5 + 0.08 + lift * 0.5;
  const kx = hx + Math.sin(t1) * 4.4, ky = hy + Math.cos(t1) * 4.4;
  const jx = kx + Math.sin(t2) * 3.8, jy = ky + Math.cos(t2) * 3.8;
  const px = jx + Math.sin(t3) * 3, py = jy + Math.cos(t3) * 3;
  aFill(ctx, [hx - 2.6, hy - 1.5, hx + 2.4, hy - 1.2, kx + 1, ky, kx - 1.2, ky + 0.4], fur, 1.1);
  aLimb(ctx, kx, ky, jx, jy, 1.5, fur);
  aLimb(ctx, jx, jy, px, py, 1.2, fur);
  aFill(ctx, [px - 1, py + 0.5, px + 2.4, py + 0.5, px + 1.8, py - 0.9, px - 0.9, py - 1], paw, 0.8);
}
/** Fore leg: upper arm down, forearm folds back while the leg is lifted. */
function foreLeg(ctx, hx, hy, a, lift, fur, paw) {
  const t1 = a, t2 = a - lift * 1.5;
  const kx = hx + Math.sin(t1) * 5.2, ky = hy + Math.cos(t1) * 5.2;
  const px = kx + Math.sin(t2) * 5.1, py = ky + Math.cos(t2) * 5.1;
  aLimb(ctx, hx, hy, kx, ky, 1.9, fur);
  aLimb(ctx, kx, ky, px, py, 1.3, fur);
  aFill(ctx, [px - 1.1, py + 0.5, px + 2.4, py + 0.5, px + 1.8, py - 0.9, px - 0.9, py - 1], paw, 0.8);
}

function wolfRider(ctx, k) {
  const { isWalk, isAtk, phase, time, seed, fx, state } = k;
  const dead = state === 'death';
  const idle = state === 'idle';
  const fur = seed % 2 ? '#625e57' : '#6b665c', furD = '#45423d', furL = '#9a948a';
  const p = phase;

  // body motion
  let pitch = 0, lift = 0, lunge = 0, jaw = 0.12, crouch = 0;
  if (isWalk) {
    pitch = Math.sin(p * TAU) * 0.1;
    lift = -Math.max(0, Math.sin(p * TAU + 0.5)) * 3;
  } else if (isAtk) {
    lunge = keys(p, [[0, 0], [0.32, -2.6], [0.57, 6.5], [0.75, 4], [1, 0]]);
    pitch = keys(p, [[0, 0], [0.32, 0.1], [0.57, -0.08], [1, 0]]);
    crouch = keys(p, [[0, 0], [0.32, 2], [0.5, -1], [0.7, 0], [1, 0]]);
    jaw = keys(p, [[0, 0.12], [0.45, 0.75], [0.57, 0], [0.7, 0.1], [1, 0.12]]);
  } else if (idle) {
    jaw = 0.32 + Math.sin(time * 9 + seed) * 0.08; // panting
    lift = Math.sin(time * 9 + seed) * 0.25;
  }
  // death: hind legs buckle, body drops onto its side, rider thrown
  const dd = dead ? p : 0;
  const drop = dead ? keys(dd, [[0, 0], [0.25, 3], [0.55, 9], [0.65, 8], [1, 9]]) : 0;
  const roll = dead ? keys(dd, [[0, 0], [0.25, -0.12], [0.55, 0.12], [1, 0.1]]) : 0;
  if (dead) jaw = keys(dd, [[0, 0.1], [0.2, 0.6], [0.6, 0.3], [1, 0.25]]);

  const legSwing = (off) => (isWalk ? Math.sin((p + off) * TAU) * 0.55 : 0);
  const legLift = (off) => (isWalk ? Math.max(0, Math.cos((p + off) * TAU)) : 0);

  ctx.save();
  ctx.translate(lunge, lift + crouch + drop);
  ctx.rotate(pitch + roll);
  const fold = dead ? Math.min(1, dd * 1.6) : 0;
  // far legs (darker), drawn behind the body
  const atkH = isAtk ? -lunge * 0.05 - crouch * 0.12 : 0, atkF = isAtk ? lunge * 0.06 : 0;
  hindLeg(ctx, -7.6, -10.4, legSwing(0.1) + atkH - fold * 0.2, legLift(0.1) + fold * 1.1, furD, '#2a2725');
  foreLeg(ctx, 7.4, -10.2, legSwing(0.6) + atkF + fold * 0.5, legLift(0.6) + fold * 1.4, furD, '#2a2725');

  // bushy tail streaming back
  const tw = isWalk ? Math.sin(p * TAU - (fx ? 1.2 : 0)) * (fx ? 2.6 : 1.6) : Math.sin(time * (idle ? 7 : 3) + seed) * 1.2;
  const tail = [-10.5, -14.6, -15.4, -16 + tw * 0.6, -20.5, -15 + tw, -18.2, -13.2 + tw * 0.8, -20, -11.6 + tw, -15.6, -11.6 + tw * 0.4, -10.8, -11.4];
  aFill(ctx, tail, fur, 1.4);
  aHatch(ctx, tail, -14, 1.3, 0.55);

  // lean body with a jagged neck ruff, pale belly, hatched flank
  const body = [-11.8, -15.2, -6.5, -17.4, 3.5, -17.2, 9.4, -17.6, 12.6, -13.6, 10.4, -8.6, 4.2, -9.2, -2.6, -9.8, -7.6, -9.2, -11.8, -10.6];
  aFill(ctx, body, fur, 1.8);
  aFill(ctx, [-6, -10, 4, -9.4, 9.6, -9.2, 7.6, -11, -4, -11.2], furL, 0);
  aHatch(ctx, body, -1.5, 1.5, 0.55);
  ctx.strokeStyle = A_INK; ctx.lineWidth = 0.7; ctx.beginPath();
  for (let i = 0; i < 3; i++) { ctx.moveTo(-4 + i * 3, -15.6); ctx.lineTo(-3 + i * 3, -12.8); }
  ctx.stroke();
  const ruff = [6.6, -18.2, 8.2, -20, 9.2, -18.6, 10.8, -20.2, 11.6, -18, 13.2, -18.8, 13, -15.2, 11.4, -12.6, 8.4, -13.6];
  aFill(ctx, ruff, furD, 1.3);

  // saddle blanket (gules, zigzag hem, or studs) + saddle
  const blanket = [-6.4, -17.4, 3, -17.2, 3.8, -12.8, 2.2, -13.9, 0.6, -12.6, -1, -13.9, -2.6, -12.6, -4.2, -13.9, -6, -12.8];
  aFill(ctx, blanket, A_GULES, 1.3);
  aHatch(ctx, blanket, -2, 1.4, 0.45);
  for (const sx of [-4.6, -1.4, 1.8]) circle(ctx, sx, -15.6, 0.55, A_OR, 0.4);
  aFill(ctx, [-5, -17.4, 2.6, -17.2, 2.2, -19, 0.4, -18.4, -3.6, -18.6, -5.4, -19.6], '#5b3e22', 1.2);

  // head: long muzzle, swept ear, or eye, hinged jaw with fangs
  ctx.save();
  ctx.translate(12.4, -16.4);
  ctx.rotate(isAtk ? keys(p, [[0, 0], [0.32, 0.12], [0.57, -0.18], [1, 0]]) : idle ? Math.sin(time * 1.4 + seed) * 0.05 : dead ? keys(dd, [[0, 0], [0.55, 0.35], [1, 0.3]]) : Math.sin(p * TAU + 0.8) * 0.06);
  const ear = isWalk ? -0.5 : idle ? Math.max(0, Math.sin(time * 2.1 + seed)) ** 12 * 1.6 : 0;
  aFill(ctx, [-0.4, -3.4, 0.8 - ear * 0.6, -8.2 + ear, 2.6, -3.6], furD, 1.1);
  aFill(ctx, [-1.4, -2.6, 1.2, -4.6, 4, -4.2, 9.6, -1.8, 10, 0, 4, 0.8, -0.6, 1.8], fur, 1.5);
  aHatch(ctx, [-1.4, -2.6, 1.2, -4.6, 4, -4.2, 9.6, -1.8, 10, 0, 4, 0.8, -0.6, 1.8], 1.6, 1.3, 0.5);
  // lower jaw
  ctx.save();
  ctx.translate(3.4, 0.6);
  ctx.rotate(jaw * 0.7);
  const lj = [0, -0.2, 6.2, -0.4, 6, 1.4, 0.6, 1.8];
  if (idle && jaw > 0.2) aFill(ctx, [3.6, 0.6, 6.6, 1, 6.2, 3.4, 4.4, 2.6], '#c4544a', 0.8); // tongue
  aFill(ctx, lj, furD, 1.2);
  for (const tx of [2.4, 4.4]) aFill(ctx, [tx - 0.6, -0.3, tx, -1.8, tx + 0.6, -0.3], BONE, 0.5);
  ctx.restore();
  for (const tx of [4.6, 6.8]) aFill(ctx, [tx - 0.6, 0.4, tx, 2.2, tx + 0.6, 0.4], BONE, 0.5);
  circle(ctx, 9.6, -1, 0.75, A_INK, 0);
  trace(ctx, [2.4, -2.8, 4, -3.4, 4.6, -2.4, 3, -2]);
  ctx.fillStyle = A_OR; ctx.fill();
  seg(ctx, 2, -3.6, 4.8, -3.2, 0.9, A_INK, 'square');
  ctx.restore();

  // near legs
  hindLeg(ctx, -6.4, -10.2, legSwing(0) + atkH - fold * 0.3, legLift(0) + fold * 1.2, fur, '#2a2725');
  foreLeg(ctx, 8.6, -10, legSwing(0.5) + atkF + fold * 0.6, legLift(0.5) + fold * 1.5, fur, '#2a2725');
  ctx.restore();

  // ---- rider (bounces a beat behind the wolf; thrown forward on death)
  const lag = isWalk ? -Math.max(0, Math.sin(p * TAU + 0.5 - (fx ? 0.9 : 0.3))) * 3 : lift;
  let rx = lunge * 0.8, ry = lag + crouch * 0.7, rrot = pitch * 0.6;
  if (dead) {
    const th = easeOutCubic(Math.min(1, dd / 0.6));
    rx += th * 16;
    ry += keys(dd, [[0, 0], [0.25, -6], [0.6, 18], [1, 18]]);
    rrot += th * 1.5;
  }
  ctx.save();
  ctx.translate(rx - 1, ry - 17.5);
  ctx.rotate(rrot);
  const skin = '#83983f';
  // round gules shield slung on the back
  circle(ctx, -3.6, -4.6, 3.2, A_GULES, 1.2);
  circle(ctx, -3.6, -4.6, 1, A_OR, 0.6);
  // dangling leg with a stirrup
  aLimb(ctx, -0.6, -0.6, 2.4, 2.6, 1.4, skin);
  aLimb(ctx, 2.4, 2.6, 1.6, 5.6, 1.2, skin);
  aFill(ctx, [0.2, 5.6, 3.4, 5.6, 3, 6.6, 0.4, 6.6], '#3a2a1a', 0.7);
  // leather jerkin
  const torso = [-3, -8.4, 1.8, -8.8, 3, -4, 1.6, 0.4, -3, 0.6, -3.8, -4];
  aFill(ctx, torso, '#6b4a2a', 1.4);
  aHatch(ctx, torso, -0.8, 1.3, 0.5);
  seg(ctx, -3.4, -3.6, 2.8, -4.2, 0.9, '#3a2a1a', 'butt');
  // head + wolf-pelt hood with ears
  aGoblinHead(ctx, 0.9, -11.2, 3.5, skin, { earFlop: isWalk ? Math.sin(p * TAU - 1) * 1.4 : 0, grin: isAtk ? 0.12 : 0 });
  aFill(ctx, [-3, -11.8, -2, -15, 1.4, -15.8, 3.8, -14.4, 4.2, -12.6, 1, -13.2, -1.6, -11.6], furD, 1.1);
  aFill(ctx, [-0.6, -15.2, 0.2, -18, 1.6, -15.6], furD, 0.9);
  aFill(ctx, [1.8, -15.2, 3, -17.6, 3.6, -14.6], furD, 0.9);
  // couched spear with a ragged gules pennant
  const jab = isAtk ? spearJab(true, Math.max(0, Math.min(1, (p - 0.1) / 0.75))) * 1.1 : 0;
  ctx.save();
  ctx.translate(jab, 0);
  aLimb(ctx, -9, -5.6, 17, -8.2, 0.9, '#6a4a28');
  aFill(ctx, [16.4, -9.8, 22, -8.6, 16.6, -6.8, 17.6, -8.3], '#b9b6a6', 1);
  const pf = Math.sin(time * 11 + seed) * 1.2 + (isWalk ? (fx ? Math.sin(p * TAU - 1.2) * 1.6 : 0) - 1 : 0);
  aFill(ctx, [14.6, -8.1, 9.6 + pf, -6.4, 11, -5.4 + pf * 0.4, 8.4 + pf, -4.4, 14.4, -6.4], A_GULES, 0.8);
  ctx.restore();
  aLimb(ctx, 0.6, -7, 4.6 + jab * 0.5, -6.6, 1.3, skin);
  ctx.restore();
}

// =====================================================================================
// 3. ORC BOYZ — the rank-and-file mob: one iron pauldron, a notched cleaver ("choppa")
//    and a painted round shield. Three variants (topknot / iron pot-helm / gules bandana,
//    three shield designs) so a mob never looks copy-pasted. Swagger walk, overhead chop +
//    shield shove, and an idle that beats the cleaver on the shield.
// =====================================================================================
export const BOYZ_META = { id: 'ork_boyz', name: 'Orc Boyz', faction: 'ork', hitPhase: 0.48, baseScale: 1.12, barY: -38, barW: 18 };

function orcBoy(ctx, k) {
  const { isWalk, isAtk, phase, time, seed, fx, state } = k;
  const v = ((seed % 3) + 3) % 3;
  const idle = state === 'idle';
  const skin = ['#6e8a3d', '#748f42', '#66833a'][v], skinD = '#536a2c';
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const bob = isWalk ? -Math.abs(Math.cos(phase * TAU)) * 1.9 : Math.sin(time * 2.6 + seed) * 0.5;
  const swag = isWalk ? Math.sin(phase * TAU) * (fx ? 0.1 : 0.06) : 0;

  // feet, wrapped shins, breeches
  for (const side of [-1, 1]) {
    const x = side * 4.2 - side * stride * 4;
    const y = -Math.max(0, side * -stride) * 2.1;
    const c = side < 0 ? skinD : skin;
    aLimb(ctx, side * 1.8, -6.6 + bob, x + 0.6, y - 2.2, 2.6, c);
    seg(ctx, x - 0.6, y - 3.6, x + 1.8, y - 3.2, 0.9, '#4b3220', 'butt');
    aFill(ctx, [x - 2.6, y, x + 4, y, x + 3.2, y - 2.6, x - 2.2, y - 2.8], '#3e3326', 1.2);
  }

  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(0.1 + swag);

  // idle: beat the cleaver on the shield rim every ~0.75 s
  const beat = idle ? (time * 1.35 + seed * 0.37) % 1 : 0;
  const tap = idle ? Math.pow(Math.max(0, Math.sin(beat * Math.PI)), 6) : 0;

  // back arm + choppa (drawn behind the torso)
  let ca = isWalk ? -2.0 + stride * 0.12 : idle ? -1.0 + tap * 1.0 : -2.0, slash = 0;
  if (isAtk) {
    const c = swingCurve(phase, 0.48, -2.0, -2.9, 0.9);
    ca = c.a; slash = c.slash;
  }
  ctx.save();
  ctx.translate(-2.6, -19);
  ctx.rotate(ca);
  aSlash(ctx, 18, -1.1, 0.6, slash);
  aLimb(ctx, 0, 0, 7.4, 2.2, 3.3, skinD);
  aFill(ctx, [5.2, 0.4, 7.6, 0.2, 7.6, 4.2, 5.2, 4.2], '#4b3220', 0.9); // iron-studded bracer
  aLimb(ctx, 7, 2.4, 10.6, 2.4, 1.4, '#5a3c22');
  const blade = [9.8, -2.2, 18.4, -4.2, 19, -1.4, 18, -0.6, 19.2, 1.4, 18.4, 4.2, 10, 3.8];
  aFill(ctx, blade, IRON, 1.3);
  aHatch(ctx, blade, 14, 1.2, 0.5);
  seg(ctx, 10.4, -1.6, 18, -3.4, 0.7, '#d6d8da', 'butt');
  circle(ctx, 12.2, 1.2, 0.8, '#2a2a2e', 0.5);
  ctx.restore();

  // barrel torso + crossed harness straps + studded belt + gules loin flap
  const torso = [-7.6, -20.6, -3, -23.6, 4, -23.8, 8.6, -20.2, 7.4, -12, 5, -6, -5, -6, -7.2, -12];
  aFill(ctx, torso, skin, 1.7);
  aHatch(ctx, torso, -2.6);
  seg(ctx, -5.6, -21.4, 5.6, -8.4, 1.4, '#4b3220', 'butt');
  seg(ctx, 5.8, -21.6, -4.8, -8.8, 1.4, '#4b3220', 'butt');
  circle(ctx, 0.4, -15, 1.2, IRON_D, 0.7);
  aFill(ctx, [-5.6, -8.4, 5.6, -8.4, 5.6, -6, -5.6, -6], '#4b3220', 1);
  for (const sx of [-3.6, -0.6, 2.4, 4.8]) circle(ctx, sx, -7.2, 0.5, '#b9b6a6', 0);
  const flap = [-2.6, -6.2, 3, -6.2, 3.6, -1.6, 0.2, -2.8, -3, -1.4];
  aFill(ctx, flap, A_GULES, 1.1);
  aHatch(ctx, flap, 0, 1.3, 0.45);

  // spiked iron pauldron on the near shoulder
  const pd = [-2.6, -21.6, 4.6, -22, 6, -17.8, 2.8, -15.4, -2, -16.6];
  aFill(ctx, pd, IRON_D, 1.4);
  aHatch(ctx, pd, 2.4, 1.2, 0.5);
  for (const [sx, sy] of [[-1, -21.8], [1.6, -22.2], [4.2, -21.8]]) aFill(ctx, [sx - 0.8, sy, sx, sy - 2.6, sx + 0.8, sy], '#b9b6a6', 0.7);

  // head + variant headgear
  const roar = idle ? Math.max(0, Math.sin(time * 0.7 + seed * 1.3)) ** 30 : 0;
  const jawOpen = isAtk ? keys(phase, [[0, 0.3], [0.48, 1.8], [0.7, 0.8], [1, 0.3]]) : 0.3 + roar * 2;
  const hx = 3, hy = -25.4;
  aOrkHead(ctx, hx, hy, 5, skin, { jawOpen, ear: 6, eye: '#d8341f' });
  ctx.save();
  ctx.translate(hx, hy);
  if (v === 0) {
    const sw = isWalk ? Math.sin(phase * TAU - (fx ? 1.1 : 0.4)) * 1.6 : Math.sin(time * 2 + seed) * 0.5;
    aFill(ctx, [-2.6, -4.4, 0.4, -5.2, -0.6, -8 + sw * 0.2, -3.4 + sw, -11.6, -2.8, -7.4], '#1f1d1a', 1);
    aFill(ctx, [-2.4, -6.6, -0.4, -7, -0.2, -5.8, -2.2, -5.4], A_GULES, 0.6);
  } else if (v === 1) {
    const helm = [-5, -1.6, -3.8, -5.2, 0, -6.6, 3.8, -5.6, 5.2, -1.8, 0, -2.6];
    aFill(ctx, helm, IRON_D, 1.3);
    aHatch(ctx, helm, 0, 1.2, 0.5);
    for (const rx of [-3, 0, 3]) circle(ctx, rx, -3, 0.45, '#b9b6a6', 0);
    aFill(ctx, [3.8, -2.4, 5, -2.4, 5.2, 1.2, 4.2, 1.6], IRON, 0.8);
  } else {
    const fl = isWalk ? Math.sin(phase * TAU - (fx ? 1.2 : 0.4)) * 1.4 : Math.sin(time * 3 + seed) * 0.6;
    aFill(ctx, [-4.8, -1.4, -3.4, -5, 0.6, -5.8, 4.4, -4.2, 4.8, -2.2, 0, -3.2], A_GULES, 1.2);
    aFill(ctx, [-4.4, -2.6, -8.4, -4.4 + fl, -8, -2.6 + fl, -4.6, -1.6], A_GULES, 0.9);
    aFill(ctx, [-4.4, -2, -7.6, -0.6 + fl, -7, 0.6 + fl, -4.4, -1], A_GULES, 0.9);
    circle(ctx, -1, -4.2, 0.7, A_OR, 0);
  }
  ctx.restore();

  // shield arm (near): guard in front; shoves after the chop
  let sa = isWalk ? 0.9 - stride * 0.15 : 0.85, push = 0;
  if (isAtk) {
    sa = keys(phase, [[0, 0.85], [0.3, 1.05], [0.56, 0.95], [0.72, 0.35], [0.86, 0.5], [1, 0.85]]);
    push = keys(phase, [[0, 0], [0.56, 0], [0.72, 3.4], [1, 0]]);
  }
  ctx.save();
  ctx.translate(3.4 + push, -18.4);
  ctx.rotate(sa);
  aLimb(ctx, 0, 0, 6.4, 1, 3.2, skin);
  ctx.restore();
  const shx = 3.4 + push + Math.cos(sa) * 6.4 - Math.sin(sa) * 1 + 2.6;
  const shy = -18.4 + Math.sin(sa) * 6.4 + Math.cos(sa) * 1 + 0.4;
  ctx.save();
  ctx.translate(shx, shy);
  ctx.scale(0.82, 1);
  circle(ctx, 0, 0, 6.6, '#8a6236', 1.8);
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, 5.6, 0, TAU); ctx.clip();
  if (v === 0) {
    // gules field, or fang-mouth
    ctx.fillStyle = A_GULES; ctx.fillRect(-6, -6, 12, 12);
    ctx.fillStyle = A_OR; ctx.strokeStyle = A_INK; ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(-5, -0.8);
    for (let i = 0; i < 5; i++) { ctx.lineTo(-4 + i * 2, 1.8); ctx.lineTo(-3 + i * 2, -0.8); }
    ctx.lineTo(5, -0.8); ctx.lineTo(5, -2); ctx.lineTo(-5, -2); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (v === 1) {
    // per bend: gules / plain wood, with an or skull dot
    ctx.fillStyle = A_GULES; ctx.beginPath(); ctx.moveTo(-6, -6); ctx.lineTo(6, -6); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill();
    circle(ctx, 1.6, 1.6, 1.6, BONE, 0.6);
    ctx.fillStyle = A_INK; ctx.fillRect(0.8, 1, 0.6, 0.6); ctx.fillRect(2, 1, 0.6, 0.6);
  } else {
    // checky gules and wood
    ctx.fillStyle = A_GULES;
    for (let gx = -6; gx < 6; gx += 3) for (let gy = -6; gy < 6; gy += 3) if (((gx + gy) / 3) % 2 === 0) ctx.fillRect(gx, gy, 3, 3);
  }
  ctx.strokeStyle = 'rgba(23, 17, 10, 0.45)'; ctx.lineWidth = 0.6; ctx.beginPath();
  for (const px of [-2.4, 0.6, 3.6]) { ctx.moveTo(px, -6); ctx.lineTo(px, 6); }
  ctx.stroke();
  aHatch(ctx, [-6, -6, 6, -6, 6, 6, -6, 6], -1.4, 1.4, 0.4);
  ctx.restore();
  ctx.strokeStyle = IRON_D; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(0, 0, 5.9, 0, TAU); ctx.stroke();
  ctx.strokeStyle = A_INK; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(0, 0, 6.6, 0, TAU); ctx.stroke();
  circle(ctx, 0, 0, 1.4, IRON, 0.8);
  // engraved "clang" ticks when the cleaver hits the rim
  if (tap > 0.6) {
    ctx.strokeStyle = A_INK; ctx.lineWidth = 0.8; ctx.beginPath();
    for (const a of [-2.4, -1.9, -1.4]) { ctx.moveTo(Math.cos(a) * 7.6, Math.sin(a) * 7.6); ctx.lineTo(Math.cos(a) * 10, Math.sin(a) * 10); }
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

// ------------------------------------------------------------------ registration
registerWoodcutUnit('ork_cave_goblin', { meta: CAVE_META, paint: caveGoblin, shadow: [6.4, 3.2], reach: [15, -8] });
registerWoodcutUnit('ork_wolf_rider', { meta: WOLF_META, paint: wolfRider, shadow: [14, 4.4], reach: [24, -14], customDeath: true });
registerWoodcutUnit('ork_boyz', { meta: BOYZ_META, paint: orcBoy, shadow: [9, 4.4], reach: [21, -14] });

export const NEW_UNITS = [
  {
    type: 'ork_cave_goblin', meta: CAVE_META,
    pitch: 'Pallid tunnel-dweller from under the mountain: grey-green skin, huge reflective night eyes, bat ears, a leather miner\'s cap with a lit candle stub, a short iron pick and a glowing mushroom pouch on the belt.',
    anim: ['Walk: low double-time scuttle with a side-to-side wiggle; the candle flame leans back.', 'Attack: a quick feint, then the real pick blow; the head darts in and the needle teeth bare.', 'Idle: sniffs the air (head tilts up, nose twitches), slow blinks, flame flickers, mushroom glow pulses.'],
  },
  {
    type: 'ork_wolf_rider', meta: WOLF_META,
    pitch: 'Fast cavalry: a goblin in a wolf-pelt hood riding a lean grey wolf, couched spear with a ragged red pennant, red shield slung on the back, red zigzag saddle blanket with gold studs.',
    anim: ['Walk: a real gallop — four jointed legs, spine pitch, a moment of suspension; the rider bounces a beat late, the tail streams back.', 'Attack: the wolf crouches, lunges and snaps (jaw opens, then closes on the hit) while the rider jabs the spear.', 'Idle: the wolf pants with its tongue out, flicks an ear, wags the tail.', 'Death: its own fall — the wolf\'s legs fold and it drops onto its side while the rider is thrown forward.'],
  },
  {
    type: 'ork_boyz', meta: BOYZ_META,
    pitch: 'The rank-and-file mob between Savage and Black Orks: one spiked iron pauldron, crossed harness, a notched iron cleaver and a painted round shield. Three looks (topknot / iron pot-helm / red bandana) with three shield designs, picked per unit.',
    anim: ['Walk: swaggering shoulder roll with the cleaver resting on the shoulder; topknot and bandana tails swing behind.', 'Attack: cleaver hauled overhead behind the shield, chopped down, then a shield shove.', 'Idle: beats the cleaver on the shield rim (ink "clang" ticks) and now and then roars.'],
  },
];
