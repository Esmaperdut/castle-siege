// js/captiveView.js
// Mistress Velka's prisoners (js/sim/captives.js): the man in chains on his way over the edge, and the cage on top of
// her siege tower, with whoever is in it and the Headsman beside it, who lifts his sword as the next one's time runs out.
import { WOODCUT_KIT } from './woodcutArt.js';
import { drawAnyUnit } from './artStyle.js';
import { drawDrownedTower } from './drownedSiegeArt.js';
import { badge, links, IRON, IRON_L, WINE, STEEL } from './drownedArt.js';

const { A_INK, seg, aFill } = WOODCUT_KIT;
const cl = (v) => Math.max(0, Math.min(1, v));

/** `d` has been chained: he lies bound, and the chain runs over the edge he is pulled to. */
export function drawHauled(ctx, d, time, type) {
  const h = d.hauled, t = d.deathT, k = cl(t / 0.3), left = 1 - cl((t - 1.2) / 0.3);
  ctx.save();
  ctx.globalAlpha = left;
  if (k >= 1) links(ctx, [d.x, d.y - 6, (d.x + h.x1) / 2, (d.y + h.y1) / 2 - 10, h.x1, h.y1], 1.8);
  ctx.translate(d.x, d.y - 4 * k);
  ctx.rotate(-1.3 * k * (d.facing < 0 ? -1 : 1));
  drawAnyUnit(ctx, type, 0, 10 * k, { state: 'idle', phase: 0, facing: d.facing, time, seed: d.id, scale: 1 });
  for (const y of [-6, 0]) links(ctx, [-10, y, 0, y + 4, 10, y - 1], 1.6);
  ctx.restore();
}

/** The Stern Tower with the cage for its top storey. o.cage: the captives' unit types; o.axe: 0..1 until the next one dies, o.fell: s since the last one did. */
export function drawCageTower(ctx, x, y, o) {
  drawDrownedTower(ctx, x, y, o);
  if (o.state === 'destroyed' || o.hpPct <= 0) return;
  const men = o.cage, W = 19, Y = y + 13, H = 25, t = o.time || 0;
  ctx.save();
  ctx.lineJoin = 'round';
  aFill(ctx, [x - W, Y - H, x + W, Y - H, x + W, Y, x - W, Y], '#4b4354', 1.6);
  ctx.save();
  ctx.beginPath(); ctx.rect(x - W + 0.8, Y - H, 2 * W - 1.6, H); ctx.clip();
  const n = men.length, front = Math.min(3, n), back = n - front; // (three at the bars, the rest between them)
  men.forEach((m, i) => {
    const b = i < back, q = b ? i : i - back, X = x + (q - ((b ? back : front) - 1) / 2) * 11.6;
    drawAnyUnit(ctx, m, X, Y - 1 - (b ? 6 : 0), { state: 'idle', phase: 0, facing: i % 2 ? -1 : 1, time: t, seed: i, scale: 0.78 });
  });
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
