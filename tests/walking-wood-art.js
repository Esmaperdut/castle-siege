// Art proposed for the Walking Wood's warlords and garrison (tests/walking-wood-proposal.html). Not used by the game until approved.
import { registerWoodcutUnit, WOODCUT_KIT } from '../js/woodcutArt.js';
import { mix, disc, gait, blow, arm, taper, steed, along, pole } from '../js/leanKit.js';
import { leaf, clump, marks, blob, head, hairdo, MOSS, MOSS_L, MOSS_D, GOLD, GOLD_L, GOLD_D, BIRCH, BIRCH_D, BARK, BARK_L, BARK_D, BERRY } from '../js/groveArt.js';
const { TAU, A_INK, easeOutCubic, easeInCubic, trace, seg, aFill, aHatch, aLimb, aSlash, hBoots } = WOODCUT_KIT;
const YEW = '#85503a', YEW_L = '#a96b4c', YEW_D = '#4b2c22', NEEDLE = '#2f4a2c', NEEDLE_L = '#4a6b35', STEEL = '#cdd5c6', SKIN = '#e9c49d', FUR = '#5b4638', FUR_L = '#7c6350', BONE = '#efe6d2', BONE_D = '#b8ab93', AZ = '#33558c', AZ_D = '#223a63', AZ_L = '#7f9fd0';
const cl = (v) => Math.max(0, Math.min(1, v)), flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); };
const lowSwing = (phase, low, down = 0.3) => (phase < 0.56 ? blow(phase, 0.48, low, -2.2 + TAU, down + TAU) : blow(phase, 0.48, low, -2.2, down));
const swing = (isAtk, phase) => (isAtk ? (phase < 0.38 ? easeOutCubic(phase / 0.38) : phase < 0.55 ? 1 - easeInCubic((phase - 0.38) / 0.17) * 1.7 : -0.7 * (1 - easeOutCubic(cl((phase - 0.62) / 0.38)))) : 0);
/** Bare branches: curves [x0, y0, cx, cy, x1, y1] inked together, so that they join without a seam. */
function twigs(ctx, list, w, col) {
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [q, c] of [[w + 2.6, A_INK], [w, col]]) { ctx.strokeStyle = c; for (const [x0, y0, cx, cy, x1, y1, f = 1] of list) { ctx.lineWidth = q * (c === A_INK ? 1 : f) - (c === A_INK ? w * (1 - f) : 0); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke(); } }
  ctx.restore();
}
/** One antler from (x, y): s 1 leans forward, -1 back. */
function antler(ctx, x, y, s, k = 1, col = BONE, w = 2.4) {
  twigs(ctx, [[0, 0, 10, -5, 13, -13], [13, -13, 15, -19, 12, -26, 0.8], [4, -3, 5, -9, 3, -13, 0.8], [9, -6, 17, -8, 21, -14, 0.8], [13, -13, 19, -16, 21, -23, 0.7]].map((p) => p.map((v, i) => (i === 6 ? v : i % 2 ? y + v * k : x + v * k * s))), w * k, col);
}

// OLD YEW: he has not moved. You are nearly sure of it.
function yew(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, w = phase * TAU, c = isWalk ? Math.sin(w) : 0, up = swing(isAtk, phase), s1 = Math.sin(time * 1.2 + seed) * 0.05, hi = Math.max(0, up), lo = Math.max(0, -up);
  const root = (x, s, col) => { const f = x * 1.5 + s * 6, u = Math.max(0, s) * 4; taper(ctx, [x, -20, x * 1.1, -10, f, -8 - u, f + (x < 0 ? -2 : 2), -2 - u], 12, 6, col); for (const e of [-8, -1, 7]) taper(ctx, [f, -4 - u, f + e * 0.6, -3 - u, f + e, -2 - u, f + e * 1.6, 0.4 - u], 4.4, 1.4, col); };
  const hand = (x, y, a, col) => twigs(ctx, [-0.85, -0.3, 0.25, 0.8].map((e) => [x, y, x + Math.cos(a + e * 1.5) * 7, y + Math.sin(a + e * 1.5) * 7, x + Math.cos(a + e * 0.8) * 13, y + Math.sin(a + e * 0.8) * 13]), 2.2, col);
  root(-10, -c, YEW_D); root(7, c, YEW);
  ctx.save(); ctx.translate(lo * 5 - hi * 3, isWalk ? -Math.abs(Math.cos(w)) * 1.6 : 0); ctx.rotate(c * 0.02 - up * 0.06);
  { const x = 34 + hi * 2 + c * 4, y = -8 - hi * 40; taper(ctx, [14, -44, 28, -46 - hi * 6, 33 + hi * 4, -28 - hi * 22, x, y], 9, 4.4, YEW_D); hand(x, y, 1.4 - hi * 1.6, YEW_D); } // the far arm: he leans on it
  for (const [x, y, r, q] of [[-24, -36, 13, 0], [-19, -54, 14.4, 1], [-5, -68, 15, 2], [11, -73, 12, 3], [-29, -22, 9, 4]]) clump(ctx, x, y, r, NEEDLE, q + s1, 1.8); // needles down his back like a cloak
  const t = [-16, -9, -15, -28, -11, -46, 0, -58, 13, -64, 24, -58, 27, -47, 21, -37, 11, -31, 10, -19, 14, -8, 4, -13, -3, -8, -9, -13]; aFill(ctx, t, YEW, 2.1); aHatch(ctx, t, -6, 2, 0.32);
  for (const [a, b, e, f] of [[-9, -40, -9.6, -20], [-3, -48, -5, -26], [6, -28, 5.6, -16], [2, -52, 0, -42]]) seg(ctx, a, b, e, f, 1.4, A_INK, 'butt');
  aFill(ctx, [-1.6, -36, 2.4, -40, 5.4, -34, 4, -20, 0.6, -18], YEW_D, 1.3); blob(ctx, 1.8, -31, 1, GOLD_D); blob(ctx, 3.4, -31.4, 1, GOLD_D); // somebody in the hollow
  // a face like a split log: brows that hang over the eyes, a crack for a mouth
  aFill(ctx, [9.4, -54, 14, -56.6, 16.6, -53, 14, -49.8, 10.6, -50], YEW_D, 1.1); aFill(ctx, [19.4, -54.4, 23, -56, 25.2, -52.6, 22.6, -50, 19.8, -50.6], YEW_D, 1.1);
  aFill(ctx, [11.4, -52.8, 15.8, -52, 12, -51], GOLD_L, 0.2); aFill(ctx, [20.4, -52.4, 24.4, -52.6, 21.2, -51], GOLD_L, 0.2); seg(ctx, 8, -57, 17, -54, 3, A_INK, 'butt'); seg(ctx, 18.6, -54.4, 26, -57.4, 3, A_INK, 'butt');
  aFill(ctx, [16, -52, 19.4, -52, 21.8, -45.4, 17, -45.6], YEW_L, 1.1); if (lo > 0.1) aFill(ctx, [11, -40, 17, -42.6, 23, -40.4, 21, -36.4, 13.6, -36], A_INK, 0.8); else for (const [q, r, e, f] of [[10.4, -38.6, 14.6, -41.8], [14.6, -41.8, 17.4, -40.8], [17.4, -40.8, 20, -42.2], [20, -42.2, 23.8, -39.8]]) seg(ctx, q, r, e, f, 1.9, A_INK, 'butt');
  for (const [x, y, r, q, m] of [[-13, -57, 10, 0.4, NEEDLE_L], [1, -70, 12.6, 1.4, NEEDLE_L], [14, -70, 10.4, 2, NEEDLE], [-22, -40, 9, 3, NEEDLE_L]]) clump(ctx, x, y, r, m, q - s1, 1.7);
  for (const [x, y] of [[-15, -60], [-9, -52], [-1, -74], [6, -67], [17, -72], [11, -76], [-24, -43], [-19, -35], [-22, -52]]) disc(ctx, x, y, 1.8, BERRY, 0.9);
  const A = up >= 0 ? mix(1.25 + c * 0.14, -1.5, up) : mix(1.25, 0.35, lo / 0.7); ctx.save(); ctx.translate(-4, -46); ctx.rotate(A); if (lo > 0.1) aSlash(ctx, 46, -0.8, 0.1, 0.6); taper(ctx, [0, 0, 14, -6, 24, 5, 38, 0], 11, 5.4, YEW); for (const x of [10, 20, 29]) seg(ctx, x, -2, x + 5, 0, 1.2, A_INK, 'butt'); hand(38, 0, 0.1, YEW); clump(ctx, 17, 2, 6, NEEDLE_L, s1, 1.3); disc(ctx, 18, 5, 1.6, BERRY, 0.8); ctx.restore();
  ctx.restore();
}

// HERN THE HUNTSMAN: nobody has seen his face, and nobody has outrun him. The antlers are his. So was the stag they came from.
function hernTop(ctx, k, lag) { // from the belt up
  aFill(ctx, [-3.6, -19.4, -9, -18, -12 - lag * 0.6, -9, -15 - lag, 2, -9 - lag, 0, -6, 4, -2, -1, 0, -12], FUR, 1.7); for (const [x, y] of [[-10, -9], [-7, -4], [-11, -3]]) seg(ctx, x, y, x - 1.6, y + 4, 1.1, A_INK, 'butt');
  const t = [-4.4, -8, -4.8, -17, -3, -19.6, 3.6, -19.6, 5, -16.6, 4, -8]; aFill(ctx, t, MOSS_D, 1.6); aHatch(ctx, t, -1.6, 1.5, 0.4); seg(ctx, -4, -17.4, 4, -9.6, 2.6, BARK, 'butt'); aFill(ctx, [-4.8, -9.8, 4.2, -9.8, 4.4, -7.4, -4.8, -7.4], BARK_L, 1); leaf(ctx, -0.4, -10.4, 1.57, 5, 2, GOLD, 0.9);
  aFill(ctx, [-6.4, -16, -5, -21.6, 0, -22.6, 5.4, -21, 6.4, -17.4, 2.4, -18.8, -2, -16.8], FUR_L, 1.5); // wolf's collar
}
function hernHead(ctx, x, y) { // a stag's skull, worn low over the face
  ctx.save(); ctx.translate(x, y); antler(ctx, -1.6, -5, -1, 0.92, BONE_D, 2.8);
  aFill(ctx, [-4.8, 5, -6.4, -1, -4.4, -5.8, 1, -7.4, 4, -5, 2, 0, 1.6, 6], MOSS_D, 1.5); aFill(ctx, [0.4, 2, 5, 3, 4.4, 6.4, 0.6, 6.8, -2, 5], SKIN, 1.1);
  aFill(ctx, [-3.4, -4.4, 0, -7, 4, -5.6, 6.6, -1.4, 10.4, 2.6, 9.4, 4.8, 4.6, 3.6, 1.4, 1.6, -2.4, 0.4], BONE, 1.5); aFill(ctx, [2, -3, 5, -2.4, 4.4, 0, 1.8, -0.6], A_INK, 0.3); blob(ctx, 3.6, -1.4, 0.9, GOLD); seg(ctx, 7.6, 2.2, 8.6, 3, 1, A_INK, 'butt');
  antler(ctx, 0.6, -6, 1, 0.96, BONE, 2.8); antler(ctx, -2.4, -5.6, -1, 0.62, BONE, 3); ctx.restore();
}
function spear(ctx, p, slash) {
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 34, -1, 0.1, slash); aLimb(ctx, -16, 0, 25, 0, 1.8, BARK_L); leaf(ctx, 24, 0, 0, 15, 3.8, STEEL, 1.4); aFill(ctx, [21, -4.6, 24.4, -1.6, 24.4, 1.6, 21, 4.6, 22.4, 0], GOLD, 1); leaf(ctx, 19, 1, 1.9, 7, 2, GOLD_D, 1); leaf(ctx, 16, 1, 2.1, 6, 1.8, MOSS_L, 1); ctx.restore();
}
function hern(ctx, k) {
  const { isAtk, phase, isWalk } = k, { stride, bob, lag } = gait(k); hBoots(ctx, stride, BARK_D); ctx.save(); ctx.translate(0, bob);
  const p = pole(isAtk, phase, 0.5, [6.8, -11, isWalk ? -1.05 : -1.2], [0, -21, -2.3], [10, -13, 0.2]), a = along(p, 3), b = along(p, -4); arm(ctx, 3.4, -17, 7, -14, a[0], a[1], 2.3, MOSS_D, BARK);
  hernTop(ctx, k, lag); spear(ctx, p, p.slash); arm(ctx, -3.4, -17, -5, -12, b[0], b[1], 2.3, MOSS_D, BARK); hernHead(ctx, 0.6, -26.4); ctx.restore();
}
// THE WHITE STAG: goes where it is quiet, and the hunt goes where it goes.
function stagBody(ctx, k, ride) {
  const push = -swing(k.isAtk, k.phase) * 5; ctx.save(); ctx.scale(1.16, 1.16);
  const s = steed(ctx, k, { col: BIRCH, dark: '#c4b9a3', hoof: '#6b5844', push, eye: '#3a2a20',
    tail: (c, x, y) => aFill(c, [x + 3, y - 2, x - 4, y - 5, x - 6, y + 1, x - 2, y + 4, x + 3, y + 2], '#fffdf6', 1.3),
    mane: (c, x, y) => { for (const [e, m] of [[-1, GOLD_D], [1, GOLD]]) antler(c, x + 5, y - 7, e, 1.12, m, 3); for (const [a, b, q] of [[-10, -28, -2.4], [15, -30, -0.8], [22, -23, -0.3], [-14, -16, 2.8]]) leaf(c, x + 5 + a, y - 5 + b * 0.92, q, 7, 2.2, a > 0 ? MOSS_L : GOLD_L, 1); aFill(c, [x + 1, y + 2, x - 2, y + 14, x - 8, y + 19, x - 3, y + 10, x - 6, y + 5], '#fffdf6', 1.2); },
    over: (c, Y) => { if (ride) aFill(c, [-7, Y - 6, 6, Y - 6.6, 7, Y + 2, 0, Y + 6, -7.6, Y + 2], MOSS_D, 1.4); else leaf(c, -3, Y - 1, 0.2, 9, 2.6, '#e2d8c2', 0.1); } });
  if (ride) { ctx.save(); ctx.translate(-1 + s.push, -15.4 + s.bob); ride(ctx); ctx.restore(); } ctx.restore();
}
const stag = (ctx, k) => stagBody(ctx, k);
function hernUp(ctx, k) {
  const { lag } = gait(k); stagBody(ctx, k, (c) => { aLimb(c, 0, -8, 5, -4.6, 2.6, BARK); aLimb(c, 5, -4.6, 3.6, 1.6, 2.2, BARK_D); const p = pole(k.isAtk, k.phase, 0.5, [7, -12, -0.35], [2, -20, -1.6], [11, -12, 0.35]), a = along(p, 3), b = along(p, -4); arm(c, 3.4, -17, 7, -15, a[0], a[1], 2.2, MOSS_D, BARK); hernTop(c, k, lag); spear(c, p, p.slash); arm(c, -3.4, -17, -4, -12, b[0], b[1], 2.2, MOSS_D, BARK); hernHead(c, 0.6, -26.4); });
}

// ------------------------------------------------------------------ the garrison's Commander, two designs (in the castle's blue)
const lappet = (ctx, lag, col, w) => { aFill(ctx, [1, -21, -5, -21, -9 - lag * 0.6, -12, -13 - lag, -2 + w, -9.6 - lag * 0.6, -4, -7.6 - lag * 0.4, 1 + w, -4, -3, -1, 0], col, 1.7); for (const [x, y] of [[-9, -4], [-5, -3]]) seg(ctx, -2, -18, x - lag * 0.6, y, 1, A_INK, 'butt'); };
// 1. THE OAK REGENT: one half of him is as old as the castle. The other half is older.
function oak(ctx, k) {
  const { isAtk, phase, time, seed } = k, { stride, bob, lag } = gait(k), w = Math.sin(time * 3 + phase * 6 + seed) * 0.8;
  lappet(ctx, lag, AZ, w); hBoots(ctx, stride * 0.9, BARK_D); ctx.save(); ctx.translate(0, bob);
  const t = [-5, -8, -5.6, -17, -3.6, -20.4, 4, -20.4, 5.8, -17, 4.6, -8]; for (const [x, a, c] of [[-3.4, 1.95, AZ], [3.6, 1.15, AZ], [0, 1.57, GOLD]]) leaf(ctx, x, -9.6, a + stride * 0.12, 9, 3.2, c, 1.2); aFill(ctx, t, AZ, 1.7); aHatch(ctx, t, -1.6, 1.5, 0.4); aFill(ctx, [-5, -10.6, 4.8, -10.6, 4.8, -8, -5, -8], BARK_L, 1.1);
  aFill(ctx, [-8, -15.6, -8.4, -20.4, -3, -22.6, 0, -20, -3, -15.4], BARK_L, 1.5); leaf(ctx, -6.4, -21.6, -2.2, 8, 2.6, GOLD, 1.1); leaf(ctx, -4, -22, -1.6, 7, 2.2, MOSS_L, 1.1); // a shoulder of oak
  ctx.save(); ctx.translate(0.4, -26.6); // a square bark mask over half of the face; a crown that is still growing
  for (const [x, a, l, c] of [[-4, -2.35, 13, 0], [-2, -1.95, 17, 1], [1, -1.6, 20, 0], [3.4, -1.2, 16, 1], [5, -0.8, 11, 0]]) { twigs(ctx, [[x, -4, x + Math.cos(a - 0.3) * l * 0.55, -4 + Math.sin(a - 0.3) * l * 0.55, x + Math.cos(a) * l, -4 + Math.sin(a) * l]], 2, BARK_L); leaf(ctx, x + Math.cos(a) * l * 0.9, -4 + Math.sin(a) * l * 0.9, a + (c ? 0.5 : -0.4) + w * 0.05, 7.4, 2.8, c ? GOLD_L : GOLD, 1.1); }
  aFill(ctx, [-4.8, 4, -5, -3, -2.6, -6, 3.6, -6, 5.4, -1.4, 6.6, 1.4, 5.2, 2.4, 4.6, 5.6, 1, 7, -2.4, 6], SKIN, 1.3); aFill(ctx, [-5.2, 5, -5.4, -3.4, -2.6, -6.4, 4.2, -6.4, 5, -3, 1, -2.4, 0.4, 2, 2, 7.4, -2.4, 7], BARK_L, 1.3); seg(ctx, -3, -3, -2.4, 4.6, 1, A_INK, 'butt'); seg(ctx, 2.4, -1.6, 5, -1.2, 1.5, A_INK, 'butt'); blob(ctx, -0.9, -0.2, 0.9, GOLD_L); ctx.restore();
  aLimb(ctx, 3.8, -17.4, 8, -14, 2.4, AZ_D); const b = isAtk ? lowSwing(phase, 1.9) : { a: 1.9 + stride * 0.14, slash: 0 }; // his wooden arm, with the axe-leaf grown into it
  ctx.save(); ctx.translate(-4.4, -18); ctx.rotate(b.a); aSlash(ctx, 33, -1, 0.2, b.slash); taper(ctx, [0, 0, 5, -3, 9, 2, 14, 0], 6.4, 5, BARK_L); aLimb(ctx, 4, 0, 31, 0, 2.2, BARK); for (const q of [-1, 1]) { aFill(ctx, [20, q, 18, q * 6, 22, q * 11, 28, q * 10, 32, q * 5, 29, q], STEEL, 1.4); seg(ctx, 24.6, q * 1.4, 24.8, q * 8, 1, '#8f9a8c', 'butt'); } leaf(ctx, 29, 0, 0, 9, 2.6, GOLD, 1.2); twigs(ctx, [[12, 0, 15, -4, 18, 1], [12, 0, 15, 4, 18, -1]], 1.8, BARK_L); ctx.restore();
  disc(ctx, 8.4, -13.6, 1.8, SKIN); ctx.restore();
}
// 2. THE KEEPER OF RINGS: she can tell the age of anything by looking at it, and she is not polite about it.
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

// ------------------------------------------------------------------ things
/** A wood on the move. n trees round (x, y); walk: it lifts its roots; eyes 0..1: who is in it. */
export function movingWood(ctx, x, y, { walk = 0, eyes = 1, time = 0, seed = 1, hp = 1, s = 1 } = {}) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.beginPath(); ctx.ellipse(0, 3, 60, 21, 0, 0, TAU); ctx.fillStyle = 'rgba(23,17,10,.34)'; ctx.fill();
  const T = [[-22, -12, 0, 46], [16, -14, 1, 54], [-42, -5, 2, 38], [40, -6, 0, 42], [-4, -4, 3, 60], [-28, 5, 1, 44], [24, 6, 2, 48], [48, 5, 3, 33], [-50, 8, 3, 30], [-3, 12, 0, 40]].filter((_, i) => hp > 0.5 || i % 3), C = [[GOLD_D, GOLD, BIRCH], [MOSS_D, MOSS, BARK], [NEEDLE, NEEDLE_L, YEW], [MOSS, MOSS_L, BARK_L]];
  T.forEach(([tx, ty, c, h], i) => { const u = walk ? Math.max(0, Math.sin(time * 6 + i * 2)) * 4 : 0, lean = walk ? 0.06 : 0, [a, b, bark] = C[c]; ctx.save(); ctx.translate(tx, ty - u); ctx.rotate(lean + Math.sin(time + i) * 0.02); const e = i % 2 ? 1 : -1;
    for (const q of [-8, 0, 8]) taper(ctx, [0, -10, q * 0.4, -5, q * 0.9, -3, q * (walk ? 1.3 : 1.1), 1 + u * 0.8], 5, 1.6, bark); taper(ctx, [0, -4, e, -h * 0.3, -e * 2, -h * 0.5, 0, -h * 0.7], 8, 5, bark); if (bark === BIRCH) marks(ctx, [0, -h * 0.25, 1.8, -1, -h * 0.42, 1.8], 1.4);
    clump(ctx, -h * 0.17, -h * 0.68, h * 0.24, a, i + seed, 1.6); clump(ctx, h * 0.18, -h * 0.72, h * 0.23, a, i * 2 + seed, 1.6); clump(ctx, 0, -h * 0.94, h * 0.3, b, i * 3 + seed, 1.7); ctx.restore(); });
  if (eyes) for (const [a, b] of [[-34, -8], [-13, -13], [9, -10], [33, -9], [-22, -20], [22, -22], [44, -6]]) { ctx.beginPath(); ctx.ellipse(a, b - 1, 8, 6, 0, 0, TAU); ctx.fillStyle = 'rgba(18,14,8,.85)'; ctx.fill(); for (const e of [-2.2, 2.6]) blob(ctx, a + e, b - 1, 1.3, GOLD_L); }
  ctx.restore();
}
/** What an owl let fall: 0 an acorn in the paving, 1 a sapling, 2 a young birch that begins to look round. */
export function sprout(ctx, x, y, stage, time = 0) {
  ctx.save(); ctx.translate(x, y); const R = [13, 19, 27][stage]; flat(ctx, Array.from({ length: 24 }, (_, i) => (i % 2 ? Math.sin((i >> 1) / 12 * TAU) * R * 0.5 * (i % 4 === 1 ? 1 : 0.76) : Math.cos((i >> 1) / 12 * TAU) * R * (i % 4 ? 1 : 0.76))), '#6b4e35');
  for (let i = 0; i < 7 + stage * 2; i++) { const a = i / (7 + stage * 2) * TAU + 0.3, q = R * 1.05; ctx.save(); ctx.translate(Math.cos(a) * q, Math.sin(a) * q * 0.52); ctx.rotate(a * 1.7); aFill(ctx, [-3.6, -2.4, 3, -3, 3.8, 1.8, -2.6, 2.8], '#cfc3a4', 1.1); ctx.restore(); }
  if (stage === 0) { ctx.save(); ctx.translate(0, -5); ctx.rotate(0.35); aFill(ctx, [-5, -2, -4.4, 4, 0, 8.4, 4.4, 4, 5, -2], GOLD, 1.5); aFill(ctx, [-6, -1.6, -5, -6, 0, -8, 5, -6, 6, -1.6], BARK_L, 1.5); seg(ctx, 0, -8, -1, -11, 2, A_INK); seg(ctx, -2, 0, -1.6, 4, 1.4, GOLD_L); ctx.restore(); for (const a of [-2.6, -1.9, -1.2, -0.5]) seg(ctx, Math.cos(a) * 14, -6 + Math.sin(a) * 14, Math.cos(a) * 19, -6 + Math.sin(a) * 19, 2, GOLD_L); }
  if (stage === 1) { taper(ctx, [0, 2, 1, -6, -1, -14, 1, -22], 3.6, 1.8, BIRCH); for (const [Y, a, l] of [[-8, -0.5, 11], [-12, -2.6, 12], [-17, -0.7, 10], [-20, -2.3, 10], [-21, -1.5, 11]]) leaf(ctx, 0, Y, a + Math.sin(time * 2 + Y) * 0.05, l, 3.6, Y % 2 ? GOLD : MOSS_L, 1.2); }
  if (stage === 2) { for (const q of [-13, -5, 6, 14]) taper(ctx, [0, -8, q * 0.5, -5, q, -3, q * 1.5, 3], 6, 1.8, BIRCH_D); clump(ctx, -9, -45, 10, GOLD_D, 1); clump(ctx, 10, -46, 10, GOLD_D, 2); taper(ctx, [0, 0, 2, -14, -1, -26, 0, -42], 12, 7, BIRCH); marks(ctx, [-1, -10, 2.4, 2, -17, 2.2, -1, -34, 2], 1.5); for (const e of [-2.4, 3]) { aFill(ctx, [e - 2, -27.4, e + 2, -27, e + 1.4, -24.4, e - 1.6, -24.6], BARK_D, 0.8); blob(ctx, e, -26, 0.9, GOLD_L); } twigs(ctx, [-1, 1].map((e) => [e * 5, -29, e * 13, -27, e * 17, -34]), 2, BIRCH); clump(ctx, 0, -53, 12, GOLD, 0.4); }
  ctx.restore();
}
/** The rings of a man who has stood his ground: 1..3 golden leaves over his head. */
export function rings(ctx, x, y, n) { ctx.save(); ctx.translate(x, y); for (let i = 0; i < n; i++) { const e = i - (n - 1) / 2; leaf(ctx, e * 4.4, 0, -1.57 + e * 0.5, 9, 3, GOLD, 1.2); } ctx.restore(); }

const reg = (id, name, paint, baseScale, o = {}) => registerWoodcutUnit(id, { meta: { id, name, faction: 'grove', hitPhase: 0.5, baseScale, barY: -60, barW: 30 }, paint, wide: true, shadow: [9, 4.4], box: { w: 170, h: 170, ax: 76, ay: 134 }, ...o });
reg('ww_yew', 'Old Yew', yew, 1.12, { shadow: [27, 8] }); reg('ww_hern', 'Hern the Huntsman', hern, 1.2); reg('ww_stag', 'The White Stag', stag, 1.1, { shadow: [22, 6] }); reg('ww_hern_up', 'Hern the Huntsman', hernUp, 1.1, { shadow: [22, 6] });
reg('ww_oak', 'The Oak Regent', oak, 1.2); reg('ww_keeper', 'The Keeper of Rings', keeper, 1.2);
