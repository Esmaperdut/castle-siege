// the Black Court's next two warlords and the Cage Tower.
// Approved on 2026-12-30; when each is built they go to js/drownedArt.js and js/drownedSiegeArt.js.
import { registerWoodcutUnit, WOODCUT_KIT } from '../js/woodcutArt.js';
import { mix, disc, gait, blow, arm, pole, along } from '../js/leanKit.js';
import { drawAnyUnit } from '../js/artStyle.js';
import { drawDrownedTower } from '../js/drownedSiegeArt.js';
import { body, face, spike, badge, IRON, IRON_L, IRON_D, WINE, WINE_L, WINE_D, STEEL, STEEL_D, BLOOD, BONE, HAIR, SKIN, WOOD, HIDE_L } from '../js/drownedArt.js';

const { TAU, A_INK, easeOutCubic, easeInCubic, trace, seg, aFill, aHatch, aLimb, aSlash, inkCurve, hBoots } = WOODCUT_KIT;
const flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); };
const ease = (p, a = 0.14) => Math.min(1, p / a, (1 - p) / a);
/** A chain along a curve given as points. */
export function links(ctx, pts, w = 1.6) {
  const path = () => { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i + 3 < pts.length; i += 4) ctx.quadraticCurveTo(pts[i], pts[i + 1], pts[i + 2], pts[i + 3]); };
  ctx.save(); ctx.lineCap = 'round'; path(); ctx.strokeStyle = A_INK; ctx.lineWidth = w + 1.5; ctx.stroke(); ctx.lineCap = 'butt'; ctx.setLineDash([3, 1.5]); path(); ctx.strokeStyle = STEEL; ctx.lineWidth = w; ctx.stroke(); ctx.restore();
}

// ADMIRAL CORVANE: has not set foot on dry land for sixty years, so he is taking some of yours with him. A hat like a
// dragon's two wings, a long coat, and an anchor where others carry an axe.
function corvane(ctx, k) {
  const { isAtk, phase, time, seed } = k, { stride, bob, lag } = gait(k), w = Math.sin(time * 2.4 + seed) * 0.6;
  const p = pole(isAtk, phase, 0.52, [12.6 + stride * 0.6, -27.4 + (k.isWalk ? -2 : 0) + lag * 0.3, 1.52], [-2, -33, -2], [9, -14, 0.5]), g1 = along(p, isAtk ? 3 : 9), g2 = along(p, 10);
  const head = () => { // the anchor on its haft
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 32, -0.9, 0.4, p.slash); aLimb(ctx, -1, 0, 24, 0, 2, STEEL_D); ctx.beginPath(); ctx.arc(-3.4, 0, 3, 0, TAU); ctx.strokeStyle = A_INK; ctx.lineWidth = 3.6; ctx.stroke(); ctx.strokeStyle = STEEL; ctx.lineWidth = 1.6; ctx.stroke();
    aFill(ctx, [3, -5.4, 5.6, -5.4, 5.6, 5.4, 3, 5.4], WINE, 1.2);
    aFill(ctx, [19, -2, 25, -2.6, 23.4, -9.6, 18.4, -11, 20, -14.6, 14, -14.4, 16.6, -8.2, 19, -6, 19, 6, 16.6, 8.2, 14, 14.4, 20, 14.6, 18.4, 11, 23.4, 9.6, 25, 2.6, 28.4, 0, 25, -2.6], STEEL, 1.6); ctx.restore();
  };
  const c = [-4.4, -22, 4.6, -22, 5.6, -12, 9.4 + stride, -1.4, 3, -3, -2, -0.4, -8, -2.4, -14.6 - lag + w, 0.6, -9.4, -11]; aFill(ctx, c, IRON_D, 1.8);
  flat(ctx, [1.8, -13, 3.2, -13, 5.8 + stride, -3, 2.6, -3.8, 0, -1.8, -1.2, -3], WINE); hBoots(ctx, stride * 0.8, IRON_D); aFill(ctx, c.slice(8).concat([-2, -12]), IRON, 1.6); aHatch(ctx, c, -6, 1.7, 0.4);
  seg(ctx, -8, -2.8, -14 - lag + w, -0.2, 1.4, STEEL_D, 'butt'); seg(ctx, 5, -12, 8.6 + stride, -2.4, 1.3, STEEL_D, 'butt');
  ctx.save(); ctx.translate(0, bob); aFill(ctx, [-5, -20, -3.4, -22.8, 3.6, -22.8, 5.2, -20, 4, -12, -4, -12], IRON, 1.6); aFill(ctx, [-0.2, -22.4, 4.2, -21, 2.8, -12.4, -0.2, -12.4], WINE, 1.1); for (const y of [-19, -16.4, -13.8]) disc(ctx, -1.6, y, 0.8, STEEL, 0.6); aFill(ctx, [-4.4, -12.8, 4.2, -12.8, 4.2, -10.4, -4.4, -10.4], STEEL, 1);
  for (const [x, s] of [[5, 0.9], [-4.6, 1.1]]) { aFill(ctx, [x - 4.4 * s, -18.6, x - 3.6 * s, -22.8, x + 3 * s, -22.8, x + 4.2 * s, -18.8], WINE, 1.4); for (let i = -1; i < 2; i++) seg(ctx, x + i * 2.4 * s, -18.8, x + i * 2.6 * s, -16.4, 1.5, STEEL, 'butt'); }
  head();
  arm(ctx, 4, -20, isAtk ? 8 : 8, isAtk ? -16.6 : -15.4, g1[0], g1[1], 2.3, IRON_L, IRON_D); if (isAtk) arm(ctx, -4, -20, 1, -15, g2[0] - 6, g2[1], 2.3, IRON_L, IRON_D); else { aLimb(ctx, -4.4, -19.8, -7.6, -15, 2.3, IRON_L); aLimb(ctx, -7.6, -15, -3.8, -11.6, 2.1, IRON_L); disc(ctx, -3.6, -11.6, 1.6, IRON_D); }
  aFill(ctx, [-6.4, -24, -5.4, -28.6, -2, -23.6, 3.4, -23.6, 5.8, -26.6, 5.6, -22, -4, -21.2], WINE, 1.3); // the collar
  face(ctx, 0.6, -29, () => { // the hat
    const h = [-19 - lag * 0.4, -8.6, -13.4, -9, -8.6, -12.4, -4.6, -10.2, 0.6, -11.6, 5.8, -10.2, 9.8, -12, 13.6, -8.4, 19, -7.4, 12.4, -4.4, 6, -3, 0.6, -4, -5.6, -3, -12, -4.8]; aFill(ctx, h, IRON, 1.7);
    flat(ctx, [-15.6, -7.6, -12.8, -7.8, -8.4, -10.8, -5, -8.8, -3.4, -5, -6, -4.2, -11.6, -5.8], WINE); flat(ctx, [15.4, -6.9, 13, -7.2, 9.6, -10.4, 6.2, -8.8, 4.6, -5, 6.4, -4.2, 11.8, -5.4], WINE);
    for (const [a, b, X, Y] of [[-3.6, -4.8, -8.4, -11], [4.8, -4.8, 9.6, -10.6]]) seg(ctx, a, b, X, Y, 1.1, A_INK, 'butt'); inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(-11.6, -4.6); ctx.quadraticCurveTo(0.6, -2.4, 12, -4.2); }, 1.4, STEEL); badge(ctx, 0.6, -7.4, 3.4);
  }, () => aFill(ctx, [-2, -3, -5.4, -1, -8.6 - lag * 0.6, 7, -11 - lag, 13, -6.4, 9.4, -3, 4], HAIR, 1.3)); ctx.restore();
}

// MISTRESS VELKA: never raises her voice. A fan of black blades behind the head, white hair to the knee, and a chain that comes back when called.
function velka(ctx, k) {
  const { isAtk, phase, time, seed } = k, { stride, bob, lag } = gait(k), w = Math.sin(time * 2.2 + seed) * 0.8, o = isAtk ? ease(phase, 0.2) : 0;
  const t = isAtk ? (phase < 0.34 ? -easeOutCubic(phase / 0.34) : phase < 0.52 ? mix(-1, 1, easeInCubic((phase - 0.34) / 0.18)) : 1 - easeOutCubic(Math.min(1, (phase - 0.6) / 0.36))) : 0;
  ctx.save(); ctx.translate(0, bob); // the fan
  for (let i = 0; i < 8; i++) { const a = -3.5 + i * 0.4, L = [17, 20, 22.6, 24, 24, 22, 19, 15][i], b = a + 0.4; if (i < 7) aFill(ctx, [-0.6, -23, -0.6 + Math.cos(a) * L * 0.86, -23 + Math.sin(a) * L * 0.86, -0.6 + Math.cos((a + b) / 2) * L * 0.62, -23 + Math.sin((a + b) / 2) * L * 0.62, -0.6 + Math.cos(b) * L * 0.86, -23 + Math.sin(b) * L * 0.86], WINE, 0.9); }
  for (let i = 0; i < 8; i++) { const a = -3.5 + i * 0.4, L = [17, 20, 22.6, 24, 24, 22, 19, 15][i], c = Math.cos(a), s = Math.sin(a), X = (r, q) => [-0.6 + c * r - s * q, -23 + s * r + c * q]; aFill(ctx, [...X(5, -1), ...X(L * 0.62, -1.3), ...X(L + 1.5, 0), ...X(L * 0.62, 1.3), ...X(5, 1)], i % 2 ? STEEL_D : IRON_L, 1.1); }
  ctx.restore();
  const d = [-3.4, -14, 3.4, -14, 5, -7, 8.4 + stride * 1.4, -0.4, 1, 0.6, -6, 0.4, -14 - lag * 1.2 + w, 1, -8, -4, -4.8, -8]; aFill(ctx, d, WINE, 1.7); aHatch(ctx, d, -5, 1.6, 0.4); aFill(ctx, [-0.6, -13.6, 2.4, -13.6, 4.4 + stride, -0.6, -1.4, 0.2], IRON_D, 1);
  ctx.save(); ctx.translate(0, bob); aFill(ctx, [-4.4, -19.8, -3, -22.6, 3, -22.6, 4.6, -19.8, 2.8, -14, -2.8, -14], IRON, 1.6); flat(ctx, [0.8, -21.4, 2.8, -21.4, 3.6, -19.6, 2.4, -15, 0.8, -15], IRON_L); aFill(ctx, [-3.6, -14.8, 3.6, -14.8, 3.6, -12.4, -3.6, -12.4], STEEL, 1); spike(ctx, -3.8, -20.4, 0.76);
  ctx.beginPath(); ctx.arc(-2.6, -9.6, 2.6, 0, TAU); ctx.strokeStyle = A_INK; ctx.lineWidth = 2.8; ctx.stroke(); ctx.strokeStyle = STEEL; ctx.lineWidth = 1.2; ctx.stroke(); for (const [x, y] of [[-4.4, -4], [-1.6, -3.4]]) { seg(ctx, -2.8, -7.4, x, y, 2.6, A_INK, 'butt'); seg(ctx, -2.8, -7.4, x, y, 1.1, STEEL, 'butt'); }
  aLimb(ctx, -3.6, -19.6, -7, -15.4, 2, IRON_L); aLimb(ctx, -7, -15.4, -3.6, -12.8, 1.9, IRON_L); disc(ctx, -3.4, -12.8, 1.5, SKIN);
  const hx = 8 + t * 4, hy = -14 - Math.abs(t) * 6 - (t < 0 ? 4 * -t : 0);
  const H = (x, y, a) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(-1, 0); ctx.quadraticCurveTo(8, 0, 7, -6); ctx.quadraticCurveTo(5, -9, 2, -7); }, 2.4, STEEL); ctx.restore(); };
  if (o > 0.3) { if (t < 0) { links(ctx, [hx, hy, -4, -44, -22, -34 - t * 4, -30, -28, -28, -18]); H(-28, -18, 1.8); } else { links(ctx, [hx, hy, 22, -30 + t * 14, 24 + t * 14, -15]); H(24 + t * 14, -15, 0.1); } }
  else { links(ctx, [hx, hy, 8, -1, 14, 0.4 + w * 0.3, 21, 1.6, 18, -4, 14, -7, 12.6, -2.6]); H(20 , -0.4, 0); }
  arm(ctx, 3.4, -19.6, mix(7.4, 8, o), mix(-17, -21, o), hx, hy, 2, IRON_L, SKIN);
  face(ctx, 0.4, -27.4, () => { aFill(ctx, [-4.2, 1.6, -4.8, -3, -2.8, -6.2, 2, -6.6, 4.8, -3.8, 1.4, -3.8, -1.6, -1.2], HAIR, 1.3); aFill(ctx, [-3.4, -4.6, 1, -5, 5.2, -4.2, 3.4, -6.4, 2.8, -10.4, 0.6, -7, -1.6, -9.6, -2, -6.6], STEEL, 1.1); }, () => { const h = [-1.4, -5.6, -4.8, -5, -8, 1, -10.6 - lag * 0.6, 10, -13 - lag * 1.4 + w, 21, -9.6 - lag, 17.6, -7.4 - lag, 22, -5, 13, -2.6, 5]; aFill(ctx, h, HAIR, 1.5); aHatch(ctx, h, -7, 1.5, 0.35); });
  ctx.restore();
}

const F = 'drowned', meta = (id, name, o) => ({ id, name, faction: F, hitPhase: 0.5, baseScale: 1.28, barY: -52, barW: 30, ...o });
const reg = (id, def) => registerWoodcutUnit(id, { wide: true, shadow: [9, 4.4], ...def });
reg('court_corvane', { meta: meta('court_corvane', 'Admiral Corvane'), paint: corvane, reach: [32, -14], box: { w: 140, h: 128, ax: 66, ay: 102 } });
reg('court_velka', { meta: meta('court_velka', 'Mistress Velka'), paint: velka, reach: [40, -14], box: { w: 150, h: 128, ax: 66, ay: 102 } });

/** The Stern Tower with her cage as its top storey; men: the captives' unit types, at most six. */
export function drawCageTower(ctx, x, y, o = {}, men = []) {
  drawDrownedTower(ctx, x, y, o); if (o.state === 'destroyed') return;
  const W = 19, Y = y + 13, H = 25, t = o.time || 0; ctx.save(); ctx.lineJoin = 'round';
  aFill(ctx, [x - W, Y - H, x + W, Y - H, x + W, Y, x - W, Y], '#4b4354', 1.6); ctx.save(); ctx.beginPath(); ctx.rect(x - W + 0.8, Y - H, 2 * W - 1.6, H); ctx.clip();
  const n = Math.min(6, men.length), row = (k) => (k < n - 3 ? 1 : 0); men.slice(0, 6).forEach((m, i) => { const b = row(i), q = b ? i : i - Math.max(0, n - 3); drawAnyUnit(ctx, m, x - 11.6 + q * 11.6 + b * 5.8, Y - 1 - b * 6, { state: 'idle', phase: 0, facing: i % 2 ? -1 : 1, time: t, seed: i, scale: 0.78 }); }); ctx.restore();
  for (let i = 0; i <= 5; i++) { const X = x - W + (i * 2 * W) / 5; seg(ctx, X, Y, X, Y - H, 2.6, A_INK, 'butt'); seg(ctx, X, Y, X, Y - H, 1.1, STEEL, 'butt'); }
  aFill(ctx, [x - W - 2, Y - 1.6, x + W + 2, Y - 1.6, x + W + 2, Y + 1.6, x - W - 2, Y + 1.6], IRON_L, 1.3);
  aFill(ctx, [x - W - 4, Y - H + 1, x - W + 4, Y - H - 9, x + W - 4, Y - H - 9, x + W + 4, Y - H + 1], WINE, 1.7); for (const i of [-1, 0, 1]) aFill(ctx, [x + i * 12 - 3, Y - H - 8, x + i * 12, Y - H - 17, x + i * 12 + 3, Y - H - 8], IRON, 1.3); badge(ctx, x, Y - H - 4.4, 3.6); ctx.restore();
}
