// the Black Court's next warlord and her Cage Tower.
// Approved on 2026-12-30; when she is built they go to js/drownedArt.js and js/drownedSiegeArt.js.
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
