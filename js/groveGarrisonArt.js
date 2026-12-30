// js/groveGarrisonArt.js
// What the Walking Wood has only when it defends the castle: its Commander, the golden leaves of those who have grown, and the
// bushes of a gap a Gardener has closed. (The rest are the attackers' own, js/groveArt.js, in the castle's blue: wearBlue, js/woodcutArt.js.)
import { registerWoodcutUnit, WOODCUT_KIT } from './woodcutArt.js';
import { disc, gait, arm, along, pole } from './leanKit.js';
import { UNIT_TYPES } from './unitArt.js';
import { leaf, clump, marks, head, MOSS, MOSS_L, MOSS_D, GOLD, GOLD_L, GOLD_D, BIRCH, BARK, BARK_L, BARK_D } from './groveArt.js';
const { TAU, A_INK, seg, aFill, aHatch, aLimb, aSlash, hBoots } = WOODCUT_KIT;
const AZ = '#33558c', AZ_D = '#223a63', AZ_L = '#7f9fd0', SKIN = '#e9c49d';
/** Bare branches: curves [x0, y0, cx, cy, x1, y1] inked together, so that they join without a seam. */
function twigs(ctx, list, w, col) {
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [q, c] of [[w + 2.6, A_INK], [w, col]]) { ctx.strokeStyle = c; for (const [x0, y0, cx, cy, x1, y1, f = 1] of list) { ctx.lineWidth = q * (c === A_INK ? 1 : f) - (c === A_INK ? w * (1 - f) : 0); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke(); } }
  ctx.restore();
}
/** A cloak in two tails. */
const lappet = (ctx, lag, col, w) => { aFill(ctx, [1, -21, -5, -21, -9 - lag * 0.6, -12, -13 - lag, -2 + w, -9.6 - lag * 0.6, -4, -7.6 - lag * 0.4, 1 + w, -4, -3, -1, 0], col, 1.7); for (const [x, y] of [[-9, -4], [-5, -3]]) seg(ctx, -2, -18, x - lag * 0.6, y, 1, A_INK, 'butt'); };
// THE KEEPER OF RINGS: she can tell the age of anything by looking at it, and she is not polite about it.
function keeper(ctx, k) {
  const { isAtk, phase, time, seed, isWalk } = k, { stride, bob, lag } = gait(k), w = Math.sin(time * 3 + phase * 6 + seed) * 0.8; lappet(ctx, lag, AZ_D, w); hBoots(ctx, stride * 0.8, BARK_D); ctx.save(); ctx.translate(0, bob);
  const t = [-4.4, -17, -3, -20, 3.4, -20, 4.8, -17, 3, -11, 7 + stride * 0.8, -1, 3, -2.6, 0.4, -0.4, -3, -2.6, -6.6 + stride * 0.4, -1, -3.8, -11]; aFill(ctx, t, AZ, 1.7); aHatch(ctx, t, -1.8, 1.5, 0.4); aFill(ctx, [-4, -12.4, 3.4, -12.4, 3.4, -10, -4, -10], BIRCH, 1); for (const [x, a] of [[-2.4, 1.8], [1.6, 1.35]]) leaf(ctx, x, -10, a + stride * 0.08, 8, 2.4, GOLD, 1);
  disc(ctx, 0.4, -16, 3.2, BARK_L, 1.1); ctx.strokeStyle = A_INK; ctx.lineWidth = 0.8; for (const r of [1, 2]) { ctx.beginPath(); ctx.arc(0.4, -16, r, 0, TAU); ctx.stroke(); } // a slice of tree for a brooch
  head(ctx, 0.4, -25.2, () => { const h = [-3.4, 6, -6.4, 4, -6.6, -2, -5, -7, -11 - lag * 0.5, -13.4, -1.6, -11.6, 4, -8.6, 7.4, -3.4, 2.4, -4.4, -0.6, -1.6, -0.4, 5]; aFill(ctx, h, AZ, 1.6); aHatch(ctx, h, -3, 1.5, 0.4); seg(ctx, -9, -12, 3, -6.4, 1, A_INK, 'butt'); for (const [x, y, a] of [[-4.6, -8, -2.1], [-1.6, -9.6, -1.8], [1.6, -9.4, -1.4]]) leaf(ctx, x, y, a, 8, 2.4, GOLD, 1.1); }, () => aFill(ctx, [-1, -3, -5, -2, -8 - lag * 0.6, 6, -9.4 - lag, 15, -5, 11, -3, 14, -1, 5], '#d9d3c4', 1.3));
  const p = pole(isAtk, phase, 0.5, [7.6, -12, isWalk ? -1.4 : -1.52], [1, -21, -2.4], [9.4, -13, 0.1]), a = along(p, 2.6), b = along(p, -4); // the staff: a young birch that has not stopped
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 36, -1, 0.1, p.slash); aLimb(ctx, -12, 0, 24, 0, 2, BIRCH); marks(ctx, [-7, 0, 0.9, 4, 0, 0.9, 13, 0, 0.9, 20, 0, 0.9]); for (const [e, l] of [[-0.9, 9], [0.9, 9], [-0.3, 13], [0.35, 12]]) twigs(ctx, [[22, 0, 26, e * 2, 23 + Math.cos(e) * l, Math.sin(e) * l]], 1.5, BIRCH);
  for (const [x, y, e, c] of [[30, -7, -1, GOLD], [30, 7, 1, GOLD_D], [35, -4, -0.4, GOLD_L], [35, 4, 0.5, GOLD], [27, -4, -1.6, MOSS_L], [38, 0, 0, GOLD_L]]) leaf(ctx, x, y, e + w * 0.06, 9, 3.2, c, 1.1); ctx.restore();
  arm(ctx, 3.4, -17.4, 6.4, -15, a[0], a[1], 2.1, AZ_L, SKIN); arm(ctx, -3.4, -17.4, -3.4, -12, b[0], b[1], 2.1, AZ_L, SKIN); ctx.restore();
}
registerWoodcutUnit('defender_keeper', { meta: UNIT_TYPES.defender_keeper, paint: keeper, shadow: [9, 4.4], reach: [32, -12], wide: true, box: { w: 150, h: 134, ax: 66, ay: 104 } });

// ------------------------------------------------------------------ painted once
const stamps = new Map(), RES = 3;
function stamp(key, w, h, ax, ay, paint) {
  let s = stamps.get(key);
  if (!s) {
    const canvas = document.createElement('canvas'); canvas.width = w * RES; canvas.height = h * RES;
    const c = canvas.getContext('2d'); c.scale(RES, RES); c.translate(ax, ay); c.lineJoin = 'round'; paint(c);
    stamps.set(key, s = { canvas, w, h, ax, ay });
  }
  return s;
}
const put = (ctx, s, x, y, k = 1) => ctx.drawImage(s.canvas, x - s.ax * k, y - s.ay * k, s.w * k, s.h * k);
/** The golden leaves over one who has grown, and the green one that is on its way (bud 0..1; 0: none). now: s since the last came. */
export function drawLeaves(ctx, x, y, n, bud, now) {
  const all = n + (bud > 0.05 ? 1 : 0);
  for (let i = 0; i < all; i++) {
    const e = i - (all - 1) / 2, green = i === n, a = -1.57 + e * 0.5, pop = i === n - 1 && now < 0.5 ? 1 + Math.sin(now / 0.5 * Math.PI) * 0.8 : 1;
    ctx.save(); ctx.translate(x + e * 4.4, y); ctx.rotate(a);
    put(ctx, stamp(green ? 'bud' : 'leaf', 14, 10, 2, 5, (c) => leaf(c, 0, 0, 0, 9, 3, green ? MOSS_L : GOLD, 1.2)), 0, 0, green ? 0.35 + bud * 0.6 : pop);
    ctx.restore();
  }
}
/** One bush of a hedge, its foot at (x, y), grown by k. */
export function drawBush(ctx, x, y, i, k = 1) {
  if (k <= 0) return;
  put(ctx, stamp(`bush${i % 4}`, 30, 38, 15, 34, (c) => {
    const h = 21 + (i % 2) * 4;
    for (const e of [-4, 3]) aLimb(c, e * 0.4, 0, e, -h * 0.8, 1.6, BARK);
    clump(c, 0, -h * 0.36, 9, MOSS_D, i * 2, 1.5); clump(c, 0, -h * 0.74, 9.6, i % 2 ? MOSS : MOSS_L, i, 1.6);
    for (const a of [-2.4, -1.4, -0.5]) aFill(c, [Math.cos(a - 0.25) * 6, -h * 0.72 + Math.sin(a - 0.25) * 5, Math.cos(a) * 14, -h * 0.72 + Math.sin(a) * 12, Math.cos(a + 0.25) * 6, -h * 0.72 + Math.sin(a + 0.25) * 5], '#e9dfc2', 1);
    if (i % 4 === 1) leaf(c, 2, -h * 0.8, -0.7, 7, 2.4, GOLD, 1);
  }), x, y, k);
}
