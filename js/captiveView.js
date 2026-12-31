// js/captiveView.js
// Mistress Velka's prisoners (js/sim/captives.js): the circle where her chains will come down, the men in chains on
// their way through the air, and the cage on top of her siege tower, with whoever is in it and the Headsman beside it, who lifts his sword as the next one's time runs out.
import { WOODCUT_KIT } from './woodcutArt.js';
import { drawAnyUnit } from './artStyle.js';
import { drawDrownedTower } from './drownedSiegeArt.js';
import { badge, links, IRON, IRON_L, WINE, STEEL } from './drownedArt.js';
import { CIRCLE, MARK, inCircle } from './sim/captives.js';
import { realSeconds } from './config.js';

const { A_INK, seg, aFill } = WOODCUT_KIT;
const cl = (v) => Math.max(0, Math.min(1, v));

/** Where the chains will come down: the circle, a mark over each man they would take now, and the seconds left. */
export function drawChainsMark(ctx, g, t) {
  const V = g.captor;
  if (!V || V.phase !== 'marks') return;
  const { x, y } = V.at, k = V.t / MARK, left = Math.max(1, Math.ceil(realSeconds(MARK - V.t))), s = g.sieges.find((q) => q.id === V.tower), men = inCircle(g, V.at);
  ctx.save();
  ctx.globalAlpha = cl(V.t / 0.25);
  ctx.beginPath(); ctx.arc(x, y - 6, CIRCLE, 0, 7);
  ctx.fillStyle = `rgba(132, 64, 168, ${(0.14 + 0.1 * k).toFixed(3)})`; ctx.fill();
  ctx.strokeStyle = 'rgba(23, 17, 10, 0.55)'; ctx.lineWidth = 6.5; ctx.stroke();
  ctx.setLineDash([14, 8]); ctx.lineDashOffset = -t * 30;
  ctx.strokeStyle = '#c98bff'; ctx.lineWidth = 3.6; ctx.stroke();
  ctx.setLineDash([]);
  for (const d of men) { const X = d.x, Y = d.y - 38 - Math.sin(t * 7 + d.id) * 1.6; aFill(ctx, [X - 5, Y - 6, X + 5, Y - 6, X, Y], '#c98bff', 1.6); }
  // the last moment: the chains are on their way
  const f = cl((V.t - MARK + 0.35) / 0.35);
  if (f > 0 && s) for (const d of men) links(ctx, [s.x, s.y - 14, (s.x + d.x) / 2, (s.y + d.y) / 2 - 40, s.x + (d.x - s.x) * f, s.y - 14 + (d.y - s.y) * f], 1.8);
  ctx.translate(x, y - 6 - CIRCLE);
  ctx.beginPath(); ctx.arc(0, 0, 14, 0, 7);
  ctx.fillStyle = '#6b2f8f'; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = '#17110a'; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 11.2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - k)); ctx.strokeStyle = '#f0dcff'; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = '700 16px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(left, 0, 1);
  ctx.restore();
}

/** `d` has been chained: he hangs bound at the end of the chain that pulls him to her cage. */
export function drawHauled(ctx, d, time, type) {
  const h = d.hauled, t = Math.max(0, d.deathT), k = cl(t / 0.2), left = 1 - cl((t - 1.08) / 0.12), way = h.x1 < h.x0 ? -1 : 1;
  ctx.save();
  ctx.globalAlpha = left;
  if (k > 0) links(ctx, [d.x, d.y - 10, (d.x + h.x1) / 2, (d.y + h.y1) / 2 - 8, h.x1, h.y1], 1.9);
  ctx.translate(d.x, d.y);
  ctx.rotate(way * k * (0.6 + 0.25 * Math.sin(time * 9 + d.id)));
  drawAnyUnit(ctx, type, 0, 10 * k, { state: 'idle', phase: 0, facing: d.facing, time, seed: d.id, scale: 1 });
  for (const y of [-8, -1]) links(ctx, [-10, y, 0, y + 4, 10, y - 1], 1.7);
  ctx.restore();
}

/** The Stern Tower with the cage for its top storey. o.cage: the captives' unit types; o.axe: 0..1 until the next one dies, o.fell: s since the last one did. */
export function drawCageTower(ctx, x, y, o) {
  drawDrownedTower(ctx, x, y, o);
  if (o.state === 'destroyed' || o.hpPct <= 0) return;
  const men = o.cage, W = 21, Y = y + 13, H = 32, t = o.time || 0;
  ctx.save();
  ctx.lineJoin = 'round';
  aFill(ctx, [x - W, Y - H, x + W, Y - H, x + W, Y, x - W, Y], '#4b4354', 1.6);
  ctx.save();
  ctx.beginPath(); ctx.rect(x - W + 0.8, Y - H, 2 * W - 1.6, H); ctx.clip();
  // in rows of four, the first of them at the bars
  for (let row = Math.ceil(men.length / 4) - 1; row >= 0; row--) {
    const here = men.slice(row * 4, row * 4 + 4);
    here.forEach((m, i) => drawAnyUnit(ctx, m, x + (i - (here.length - 1) / 2) * 9.8 + (row % 2) * 2, Y - 1 - row * 6.5, { state: 'idle', phase: 0, facing: i % 2 ? -1 : 1, time: t, seed: row * 4 + i, scale: 0.72 }));
  }
  ctx.restore();
  for (let i = 0; i <= 5; i++) { const X = x - W + (i * 2 * W) / 5; seg(ctx, X, Y, X, Y - H, 2.6, A_INK, 'butt'); seg(ctx, X, Y, X, Y - H, 1.1, STEEL, 'butt'); }
  aFill(ctx, [x - W - 2, Y - 1.6, x + W + 2, Y - 1.6, x + W + 2, Y + 1.6, x - W - 2, Y + 1.6], IRON_L, 1.3);
  aFill(ctx, [x - W - 4, Y - H + 1, x - W + 4, Y - H - 9, x + W - 4, Y - H - 9, x + W + 4, Y - H + 1], WINE, 1.7);
  for (const i of [-1, 0, 1]) aFill(ctx, [x + i * 12 - 3, Y - H - 8, x + i * 12, Y - H - 17, x + i * 12 + 3, Y - H - 8], IRON, 1.3);
  badge(ctx, x, Y - H - 4.4, 3.6);
  ctx.restore();
  if (o.axe == null) return;
  const struck = o.fell < 0.45, side = o.dir === 'left' ? 1 : -1; // (on the side away from the bridge)
  drawAnyUnit(ctx, 'drowned_headsman', x + side * 24, Y + 5, { state: 'attack', phase: struck ? 0.45 + o.fell : 0.34 * o.axe, facing: -side, time: t, seed: 2, scale: 0.86 });
}
