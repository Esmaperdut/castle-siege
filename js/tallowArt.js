// js/tallowArt.js
// Mother Tallow, the Candle Widow, and hers: the Mourner, the Late Lord Tallow, the Funeral, and the
// candles it leaves behind. Black veils and warm light, against Vaelith's cold green.
// Painter contract as in js/woodcutArt.js.
import { registerWoodcutUnit, WOODCUT_KIT } from './woodcutArt.js';
import { UNDEAD_UNIT_TYPES } from './undeadMeta.js';
import { mix, disc, arm, blow, gait, crumble } from './leanKit.js';

const { TAU, seg, aFill, aHatch, aLimb, aSlash } = WOODCUT_KIT;
const C = { veil: '#2c2733', veilD: '#1c1922', veilL: '#4a4256', wax: '#f3e6c4', waxD: '#d6c092', skin: '#e4d8bd', flame: '#ffb02e', core: '#fff3bf', red: '#8f2f3a', bone: '#f4efde', boneD: '#cfc9b4', wood: '#5d3d29', woodD: '#3f2a1d', gold: '#d9a93a', iron: '#a3a8ad', void: '#17130f', velvet: '#5a2442' };

function flame(ctx, x, y, s = 1, t = 0) {
  const w = Math.sin(t * 9 + x * 3) * 0.5 * s;
  aFill(ctx, [x - 1.7 * s, y - 1.4 * s, x - 0.9 * s + w, y - 4 * s, x + w * 1.6, y - 7.2 * s, x + 1.3 * s + w * 0.5, y - 3.6 * s, x + 1.7 * s, y - 1.2 * s, x, y + 0.4 * s], C.flame, 0.9);
  ctx.fillStyle = C.core; ctx.beginPath(); ctx.ellipse(x, y - 1.9 * s, 0.75 * s, 1.5 * s, 0, 0, TAU); ctx.fill();
}
function candle(ctx, x, y, h, r = 1.7, t = 0, s = 1) {
  aFill(ctx, [x - r, y, x - r, y - h, x + r, y - h - 0.5, x + r, y], C.wax, 1.1);
  aFill(ctx, [x - r - 0.5, y - h * 0.7, x - r - 0.3, y - h, x - r + 1, y - h, x - r + 0.8, y - h * 0.55], C.waxD, 0.6);
  flame(ctx, x, y - h - 0.6, s, t);
}
/** A light on the ground where the funeral has passed. */
function graveLight(ctx, x, y, t = 0) {
  aFill(ctx, [x - 4.4, y + 1.4, x - 3, y - 1.4, x + 3, y - 1.4, x + 4.6, y + 1.2, x, y + 2.6], C.waxD, 1);
  candle(ctx, x - 1.8, y, 4, 1.2, t, 0.72); candle(ctx, x + 1.8, y + 0.6, 6.6, 1.4, t + 1, 0.85);
}

/** MOTHER TALLOW: one black bell of a gown, a crown of burning candles, a snuffer as tall as she is. */
function widow(ctx, { t = 0, step = 0, burnt = 0 } = {}) {
  const sw = Math.sin(step * TAU) * 1.4, f = Math.sin(t * 1.6) * 0.4;
  // snuffer (behind her hand)
  ctx.save(); ctx.translate(14.4, -14); ctx.rotate(0.07 + sw * 0.02);
  aLimb(ctx, 0, 14, 0, -31, 1.5, C.wood); aLimb(ctx, 0, -31, 6.4, -33, 1.3, C.iron);
  aFill(ctx, [6.4, -35, 10.6, -24.6, 2.4, -24.6], C.iron, 1.5); aHatch(ctx, [6.4, -35, 10.6, -24.6, 6.4, -24.6], -1, 1.4, 0.5);
  ctx.restore();
  // gown: a bell, its hem set with wax drips
  const g = [-5.6, -25, 5.4, -25, 8, -17, 12.4 + sw, 0, 6, 1.4, 0, 0.4, -6, 1.6, -13 + sw, 0, -8.6, -16]; aFill(ctx, g, C.veilD, 1.8); aHatch(ctx, g, -3, 1.6, 0.55);
  aFill(ctx, [0.6, -23, 4.8, -23, 9.6 + sw, -0.4, 3, 0.4], C.veil, 1.1);
  for (const [x, h] of [[-9, 4], [-4.6, 2.6], [1.6, 3.6], [6.4, 2.4]]) aFill(ctx, [x - 1.2 + sw * 0.6, 0.6, x - 1 + sw * 0.6, -h, x + 0.9 + sw * 0.6, -h, x + 1.2 + sw * 0.6, 0.8], C.wax, 0.7);
  // head: a small wax face under a long veil
  aFill(ctx, [-3.4, -29, -3.6, -35.4, 0, -38, 4.6, -36.4, 5.6, -31.6, 3.6, -27.4, 0.6, -26.4], C.skin, 1.4);
  seg(ctx, 0.9, -32.7, 2.3, -32, 1.1, C.void, 'butt'); seg(ctx, 3.6, -32.2, 4.9, -32.8, 1.1, C.void, 'butt'); // eyes half shut
  seg(ctx, 1.8, -29.2, 4, -29.5, 0.9, C.red, 'butt'); aFill(ctx, [3, -32.4, 4, -30.4, 2.8, -30.5], C.waxD, 0.5);
  const v = [1.4, -39.6, -4.4, -38.4, -7.4, -33, -9.4, -22, -13.6 - f * 2, -7, -8.6, -9.6, -6.2, -5.6 + f, -3.4, -13, -1.6, -24, -2.6, -30, -1.2, -35, 3.4, -37.2, 6.6, -35, 6, -38.6]; aFill(ctx, v, C.veil, 1.7); aHatch(ctx, v, -3, 1.5, 0.5);
  // the crown: five candles, melted into one another
  aFill(ctx, [-5.6, -37.4, -5.2, -40.4, 0.6, -41.8, 6.4, -40.2, 7, -36.6, 5, -37.8, 3.4, -35.6, 1.4, -38.2, -0.8, -36, -2.4, -38.4], C.wax, 1.3);
  for (const [x, h, y] of [[-4.4, 4.4, -39.8], [-1.9, 7, -40.8], [0.8, 9, -41.2], [3.4, 6.6, -40.8], [5.6, 4, -39.6]]) candle(ctx, x, y, 1 + (h - 1) * (1 - burnt), 1.15, t + x, 0.72); // (it burns down with the night)
  // hands: one on the snuffer, one holding a taper
  arm(ctx, 5, -22.6, 9.4, -17.6, 14.2, -20, 2.7, C.veilL, C.skin); 
}

/** A MOURNER: a hooded skeleton with a tall candle in both hands. It plants a light every few steps. */
function mourner(ctx, { t = 0, step = 0, v = 0 } = {}) {
  const s = Math.sin(step * TAU);
  for (const q of [-1, 1]) { const fx = q * 2.2 + q * s * 3.4; aLimb(ctx, q * 1.6, -5, fx, -0.8, 1.8, C.bone); }
  const r = [-5.4, -14, -3.4, -18.6, 3, -18.6, 5, -14, 6 + s * 0.4, -3, 2, -4.4, -1.4, -2.4, -6.6 + s * 0.4, -3.2]; aFill(ctx, r, [C.veil, C.velvet, '#3a3f4e'][v % 3], 1.6); aHatch(ctx, r, -2, 1.5, 0.5);
  aFill(ctx, [0.8, -19.8, 5, -20, 5.4, -23.6, 3.6, -26, 0.4, -25.8], C.bone, 1); ctx.fillStyle = C.void; ctx.fillRect(2.4, -23.8, 2.2, 1.9); ctx.fillStyle = C.flame; ctx.fillRect(3, -23.3, 1.1, 1.1); seg(ctx, 2.6, -20.4, 5, -20.6, 0.8, C.void, 'butt');
  const h = [1.4, -28.6, -4, -26.4, -6, -21, -5, -17, 1, -17.4, 0.6, -20.6, 1.6, -24.6, 4.8, -26]; aFill(ctx, h, [C.veil, C.velvet, '#3a3f4e'][v % 3], 1.5);
  candle(ctx, 9, -8.6, 13, 1.7, t + v, 1);
  arm(ctx, -3, -15.6, 2, -10.6, 8.6, -11.4, 2.3, [C.veilL, '#74365a', '#525a6e'][v % 3], C.bone); 
}

/** THE FUNERAL: his coffin on the shoulders of six, under candles, a bell swinging behind. */
function funeral(ctx, { t = 0, step = 0 } = {}) {
  const bob = Math.sin(step * TAU * 2) * 0.7, sway = Math.sin(step * TAU) * 0.02;
  const bearer = (x, y, i) => { ctx.save(); ctx.translate(x, y); const s = Math.sin((step + i * 0.17) * TAU);
    for (const q of [-1, 1]) aLimb(ctx, q * 1.6, -6, q * 2 + q * s * 3.4, -0.8, 1.9, C.bone);
    const r = [-5, -15, -3, -20, 3, -20, 5, -15, 5.6, -3.6, 1.4, -5, -1.8, -3, -6, -4]; aFill(ctx, r, i % 2 ? C.veil : '#3a3f4e', 1.5); aHatch(ctx, r, -2, 1.5, 0.5);
    aFill(ctx, [-3.4, -19, -4, -24, -0.4, -27, 4, -25, 5, -20.6, 2.8, -18.4], C.bone, 1.3); ctx.fillStyle = C.void; ctx.fillRect(1, -23.8, 2.4, 2); ctx.fillStyle = C.flame; ctx.fillRect(1.7, -23.3, 1.1, 1.1); seg(ctx, 1, -20.2, 4.4, -20.5, 0.8, C.void, 'butt'); ctx.restore(); };
  for (const [i, x] of [-27, 0, 27].entries()) bearer(x + 5, -9, i);
  ctx.save(); ctx.translate(0, -30 + bob); ctx.rotate(sway);
  for (const y of [-8, 6]) aLimb(ctx, -46, y, 46, y, 2, C.wood); // carrying poles
  const lid = [-41, -10, -30, -17, 24, -17, 41, -12, 41, 0, 24, 5, -30, 5, -41, -2]; // top of the coffin
  aFill(ctx, [-41, -2, -30, 5, 24, 5, 41, 0, 41, 9, 24, 14.6, -30, 14.6, -41, 7], C.woodD, 1.8); aHatch(ctx, [-30, 5, 24, 5, 24, 14.6, -30, 14.6], -3, 2, 0.5);
  aFill(ctx, lid, C.wood, 1.9);
  aFill(ctx, [-34, -6.6, -27, -12.6, 21, -12.6, 34, -9, 34, -3, 21, 0.6, -27, 0.6, -34, -3.4], '#6f4a31', 1.2);
  aFill(ctx, [-20, -7.6, 10, -7.6, 10, -11.4, 14, -11.4, 14, -7.6, 26, -7.6, 26, -4.4, 14, -4.4, 14, -0.6, 10, -0.6, 10, -4.4, -20, -4.4], C.gold, 1.2);
  // pall: dark red cloth over the foot of it
  aFill(ctx, [-41, -2, -30, 5, -18, 5, -18, 17, -22, 14.6, -26, 18, -30, 15.6, -34, 16, -37, 11, -41, 9], C.red, 1.4);
  for (const x of [-20, -8, 4]) aFill(ctx, [x - 1.5, 6.6, x + 5, 6.6, x + 5, 9.6, x - 1.5, 9.6], C.gold, 0.9);
  for (const [x, y, h] of [[-36, -5, 8], [-24, -14, 11], [-9, -15, 8], [20, -14, 11], [36, -9, 8]]) candle(ctx, x, y, h, 1.9, t + x, 1.15);
  ctx.restore();
  for (const [i, x] of [-30, -3, 24].entries()) bearer(x, 3, i + 3);
  // the bell on its yoke, last
  ctx.save(); ctx.translate(-58, 0); aLimb(ctx, -6, 1, -1, -33, 1.8, C.wood); aLimb(ctx, 8, 1, 2, -33, 1.8, C.wood); ctx.translate(0.6, -32); ctx.rotate(Math.sin(t * 2.4) * 0.35);
  aFill(ctx, [-2.4, 1, 2.4, 1, 4.4, 9, 7.4, 13.6, -7.4, 13.6, -4.4, 9], C.gold, 1.7); aHatch(ctx, [0, 1, 2.4, 1, 4.4, 9, 7.4, 13.6, 0, 13.6], -2, 1.5, 0.5); disc(ctx, 0, 15, 2, C.woodD, 1); ctx.restore();
}

// THE LATE LORD TALLOW: a giant in what is left of his wedding coat. He fights with his own coffin lid.
const lid = (ctx) => {
  aFill(ctx, [-6.4, -44, 6.4, -44, 12, -31, 7, 14, -7, 14, -12, -31], C.wood, 2); aHatch(ctx, [0, -44, 6.4, -44, 12, -31, 7, 14, 0, 14], -3, 2, 0.45);
  aFill(ctx, [-1.7, -39, 1.7, -39, 1.7, -30, 7, -30, 7, -26.6, 1.7, -26.6, 1.7, -8, -1.7, -8, -1.7, -26.6, -7, -26.6, -7, -30, -1.7, -30], C.gold, 1.2);
};
function lordLegs(ctx, s) {
  for (const q of [-1, 1]) {
    const fx = q * 9 + q * s * 6, kx = q * 7.5 + q * s * 3 + 2;
    aLimb(ctx, q * 6, -27, kx, -14.6, 5, C.boneD); aLimb(ctx, kx, -14.6, fx, -3, 5, C.bone); disc(ctx, kx, -14.6, 3.2, C.bone, 1.4);
    aFill(ctx, [fx - 4, -4.6, fx + 3, -4.6, fx + 9, -1.6, fx + 9, 1.4, fx - 4, 1.4], C.bone, 1.5);
  }
}
function lordBody(ctx, t, farArm = true) {
  aFill(ctx, [-13, -50, -17, -20, -20, -12, -14, -15, -12, -9, -8, -16, -5, -30, 5, -30, 9, -18, 13, -12, 14, -20, 15, -48], C.velvet, 1.8); // coat tails
  if (farArm) { arm(ctx, 14, -58, 23, -44, 25, -30, 5.4, C.velvet, C.bone, C.bone); for (const a of [-0.5, 0, 0.5]) aLimb(ctx, 25 + a * 5, -28, 26 + a * 9, -21, 1.9, C.bone); seg(ctx, 23.8, -25, 27.6, -25.6, 2.2, C.gold, 'butt'); } // the ring still on its finger
  aLimb(ctx, 0, -34, 1, -26, 5, C.bone);
  aFill(ctx, [-12, -60, -7, -65, 9, -65, 14, -58, 12, -41, 3, -35, -8, -39], C.bone, 2);
  for (const y of [-58, -52.4, -46.8, -41.6]) seg(ctx, -5, y, 11.6 - (y + 58) * 0.12, y + 0.8, 2.6, C.void, 'butt');
  flame(ctx, 2, -46, 1.7, t); // a candle still burns in him
  const c = [-13, -58, -9, -66, -3, -66, -7, -52, -8, -36, -14, -30, -17, -40]; aFill(ctx, c, C.velvet, 1.8); aHatch(ctx, c, -4, 1.8, 0.5); seg(ctx, -4.4, -64, -8, -40, 1.5, C.gold);
  aFill(ctx, [9, -66, 15, -60, 16.6, -44, 13.4, -34, 11, -46], C.velvet, 1.6);
  for (let i = 0; i < 7; i++) disc(ctx, -8 + i * 3.4, -66 - Math.abs(i - 3) * 0.4, 3, C.wax, 1.3); // ruff
}
function lordHead(ctx, t, gape = 0) {
  ctx.save(); ctx.translate(3.4, -78); ctx.rotate(0.06 + Math.sin(t * 1.5) * 0.025);
  aFill(ctx, [0, 7 + gape, 11.4, 6.4 + gape, 11, 12.6 + gape, 3, 13.4 + gape], C.bone, 1.7);
  aFill(ctx, [-11, -2, -10, -9, -5.4, -13.6, 2.4, -14.4, 9, -11, 11.4, -5, 10.6, 1, 12.6, 5, 10.8, 7.6, 1, 7.6, -2, 4.4, -8.6, 3.2], C.bone, 2);
  disc(ctx, 4.8, -2.8, 4, C.void, 0.6); flame(ctx, 5, -0.6, 0.62, t + 2); aFill(ctx, [9.6, 0.8, 11.4, 4, 8.6, 3.8], C.void, 0);
  for (const x of [3.4, 6, 8.6]) seg(ctx, x, 5.8, x, 10 + gape, 1.2, C.void, 'butt');
  // wax has run over his crown, and one of her candles stands in it
  aFill(ctx, [-9.4, -8.4, -6, -13.8, 2, -15, 8, -12, 6.6, -8, 4.6, -10.4, 1, -6.8, -1.6, -10.4, -5.6, -5.6], C.wax, 1.3); candle(ctx, -0.6, -13.6, 7, 2, t + 3, 1.2);
  ctx.restore();
}
function husband(ctx, k) {
  const { isAtk, phase, time: t } = k, { stride, bob } = gait(k);
  if (k.state === 'death') {
    crumble(ctx, phase, [
      [0, -14, -8, 11, -1.3, 0.05, () => lordLegs(ctx, 0)],
      [-10, -50, -14, 38, -1.25, 0, () => { ctx.save(); ctx.translate(-13, -60); ctx.rotate(-0.62); lid(ctx); ctx.restore(); }],
      [0, -40, 4, 31, -1.1, 0.12, () => lordBody(ctx, t)],
      [3, -78, 34, 70, 2.6, 0.22, () => lordHead(ctx, t)],
    ]);
    return;
  }
  lordLegs(ctx, stride);
  ctx.save(); ctx.translate(0, bob * 0.8);
  // the lid: over his shoulder; both hands on it, up and over, when he strikes
  const b = isAtk ? blow(phase, 0.58, -0.62, -1.15, 1.72) : { a: -0.62 + stride * 0.03, slash: 0 }, o = isAtk ? Math.min(1, phase / 0.16, (1 - phase) / 0.16) : 0;
  const px = mix(-13, 7, o), py = mix(-60, -56, o);
  const board = () => { ctx.save(); ctx.translate(px, py); ctx.rotate(b.a); if (b.slash) { ctx.save(); ctx.rotate(-Math.PI / 2); aSlash(ctx, 44, -1, 0.2, b.slash); ctx.restore(); } lid(ctx); ctx.restore(); };
  if (o < 0.5) board();
  ctx.save(); ctx.rotate(isAtk ? mix(-0.05, 0.1, (phase - 0.3) / 0.3) : 0);
  lordBody(ctx, t, o < 0.5); lordHead(ctx, t, isAtk ? 3 * Math.sin(phase * Math.PI) : 0);
  ctx.restore();
  if (o >= 0.5) board();
  const hx = px + Math.sin(b.a) * -6, hy = py + Math.cos(b.a) * 6;
  arm(ctx, -11, -60, mix(-18, -6, o), mix(-47, -48, o), mix(-8, hx, o), mix(-49, hy, o), 5.6, C.velvet, C.bone, C.bone);
  if (o >= 0.5) arm(ctx, 12, -58, 17, -50, px + Math.sin(b.a) * 6, py - Math.cos(b.a) * 6, 5.2, C.velvet, C.bone, C.bone);
  ctx.restore();
}

// ------------------------------------------------------------------ as units
const step = (k) => (k.isWalk ? k.phase : 0);
function mournerUnit(ctx, k) { // (his candle is all he has to hit with)
  const j = k.isAtk ? Math.sin(Math.min(1, k.phase / 0.62) * Math.PI) : 0;
  ctx.save(); ctx.translate(j * 3, 0); ctx.rotate(j * 0.16); mourner(ctx, { t: k.time, step: step(k), v: ((k.seed % 3) + 3) % 3 }); ctx.restore();
}
const reg = (id, def) => registerWoodcutUnit(id, { meta: UNDEAD_UNIT_TYPES[id], wide: true, ...def });
reg('undead_mourner', { paint: mournerUnit, shadow: [7, 3.2], reach: [16, -14], variants: 3 });
reg('undead_lord', { paint: husband, shadow: [22, 8], reach: [42, -20], heavy: true, customDeath: true, box: { w: 216, h: 156, ax: 104, ay: 132 } });
reg('undead_widow', { paint: (ctx, k) => widow(ctx, { t: k.time, step: step(k) }), shadow: [13, 5] });

// ------------------------------------------------------------------ the funeral, and its lights
let glowPic = null;
/** Warm light round (x, y), radius r. */
function glow(ctx, x, y, r, a) {
  if (!glowPic) {
    glowPic = document.createElement('canvas'); glowPic.width = glowPic.height = 128;
    const c = glowPic.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255, 190, 80, 1)'); g.addColorStop(0.45, 'rgba(255, 178, 68, 0.4)'); g.addColorStop(1, 'rgba(255, 170, 60, 0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  }
  ctx.globalAlpha = a; ctx.drawImage(glowPic, x - r, y - r, 2 * r, 2 * r); ctx.globalAlpha = 1;
}
const lights = [];
/** One of the lights, flickering through eight pictures of it. */
function light(ctx, x, y, t) {
  const i = ((Math.floor(t * 9 + x * 0.37 + y * 0.11) % 8) + 8) % 8;
  if (!lights[i]) {
    const cv = document.createElement('canvas'); cv.width = 48; cv.height = 60; const c = cv.getContext('2d');
    c.scale(3, 3); c.lineJoin = 'round'; graveLight(c, 8, 16, i / 8 * TAU / 9 * 4); lights[i] = cv;
  }
  ctx.drawImage(lights[i], x - 8, y - 16, 16, 20);
}
const shade = (ctx, x, y, rx, ry) => { ctx.fillStyle = 'rgba(20, 16, 20, 0.32)'; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill(); };

/** Under everybody: the night she brings, and the light on the ground. */
export function drawWake(ctx, g, W, H) {
  const F = g.funeral;
  if (!F) return;
  ctx.fillStyle = `rgba(20, 16, 44, ${(0.12 + 0.3 * F.toll).toFixed(3)})`; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const c of F.candles) if (c.lit != null) glow(ctx, c.x, c.y - 4, 30 + 3 * Math.sin(g.time * 5 + c.x) + (F.midnight != null ? 10 * Math.max(0, 1 - (g.time - F.midnight) / 3) : 0), 0.42);
  if (F.on) glow(ctx, F.x, F.y - 16, 118, 0.36);
  for (const u of g.invaders) if (u.type === 'undead_mourner' && u.state !== 'death') glow(ctx, u.x + 8 * u.facing, u.y - 16, 30, 0.4);
  ctx.restore();
}

/** The things of hers that stand among the units, to be sorted with them: { _ry, paint(ctx, t) }. */
export function wakeThings(g, out) {
  const F = g.funeral;
  if (!F) return;
  for (const c of F.candles) if (c.lit != null) out.push({ _ry: c.y, paint: (ctx, t) => light(ctx, c.x, c.y, t) });
  if (!F.on) return;
  const at = (x, y, s, f, paint) => out.push({ _ry: y, paint: (ctx, t) => { ctx.save(); ctx.lineJoin = 'round'; ctx.translate(x, y); ctx.scale(s * f, s); paint(ctx, t); ctx.restore(); } });
  const f = F.facing, st = (F.walked / 34) % 1;
  if (F.midnight != null) at(F.x, F.y, 1, f, (ctx) => { shade(ctx, 0, 6, 46, 12); emptyCoffin(ctx); });
  else at(F.x, F.y, 1, f, (ctx, t) => { shade(ctx, 0, 1, 50, 15); funeral(ctx, { t, step: st }); });
  // she walks before it, and at midnight stands beside it
  at(F.x + f * 72, F.y + 8, 1.12, f, (ctx, t) => { shade(ctx, 0, 1, 13, 4.6); widow(ctx, { t, step: F.midnight != null ? 0 : st, burnt: F.toll }); });
}

/** His coffin on the ground, the lid gone. */
function emptyCoffin(ctx) {
  aFill(ctx, [-41, -8, -30, -1, 24, -1, 41, -6, 41, 3, 24, 9, -30, 9, -41, 1], C.woodD, 1.8);
  aFill(ctx, [-41, -16, -30, -23, 24, -23, 41, -18, 41, -6, 24, -1, -30, -1, -41, -8], C.wood, 1.9);
  aFill(ctx, [-35, -13.4, -27, -18.6, 21, -18.6, 35, -15, 35, -8.6, 21, -5, -27, -5, -35, -9.4], C.void, 1.2);
  aFill(ctx, [-33, -9.6, -26, -6, 20, -6, 33, -9, 20, -10.6, -25, -11], C.velvet, 1);
  for (const x of [-20, -8, 4]) aFill(ctx, [x - 1.5, 1.6, x + 5, 1.6, x + 5, 4.6, x - 1.5, 4.6], C.gold, 0.9);
}
