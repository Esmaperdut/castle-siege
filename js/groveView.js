// js/groveView.js
// What the Walking Wood has on the ground and on your walls (js/sim/grove.js): hedges, and the root of a Mother Root
// on its way to a wall, up it, and withering.
import { hedge } from './groveArt.js';
import { rootRidge, rootRamp } from './groveSiegeArt.js';
import { dirVec, dist } from './utils.js';
import { ENGINE_SIZE } from './towerDeck.js';

const BUSH = 24, WITHER = 1.6; // px of hedge painted in one piece; s a cut root is still seen

/** How the tree itself stands. */
export const rootPose = (s) => ({ state: s.state === 'approach' ? 'move' : 'idle', rooted: s.rooted || 0 });

export function groveThings(g, all, bar) {
  for (const h of g.hedges) {
    const l = dist(h.x0, h.y0, h.x1, h.y1), across = Math.abs(h.y1 - h.y0), n = Math.max(1, Math.round(across / 13)), pct = h.hp / h.maxHp;
    // (from the side it is painted bush behind bush, each in front of whoever stands further back)
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n, x = h.x0 + (h.x1 - h.x0) * u, y = h.y0 + (h.y1 - h.y0) * u, w = Math.max(BUSH, Math.abs(h.x1 - h.x0) / n + 8);
      all.push({ _ry: y + 2, paint: (ctx, t) => { hedge(ctx, x + (h.flash > 0 ? Math.sin(t * 60) * h.flash : 0), y, w, h.k * (0.55 + 0.45 * pct), t); if (i === n - 1 && pct < 0.999) bar(ctx, h.x, h.y - 32, pct); } });
    }
    if (!l) continue;
  }
  for (const s of g.sieges) {
    if (s.kind === 'root' && s.state === 'attack' && (s.rampId || s.crawl > 0)) {
      const q = g.slotById.get(s.slotId);
      if (q) all.push({ _ry: Math.min(s.y, q.groundPt.y) - 4, paint: (ctx, t) => rootRidge(ctx, s.x + dirVec(s.dir).x * 22, s.y + dirVec(s.dir).y * 14, q.groundPt.x, q.groundPt.y, s.rampId ? 1 : s.crawl, t) });
    }
  }
}

/** The root up a wall: from its foot to the wall-walk. */
export function drawRootUp(ctx, g, s, t, bar) {
  const f = s.foot || { x: s.groundX, y: s.groundY }, gone = s.state === 'destroyed' ? Math.min(1, s.wreckT / WITHER) : 0;
  if (gone >= 1) return;
  const d = dirVec(s.dir), L = Math.abs((s.rampartX - f.x) * d.x + (s.rampartY - f.y) * d.y) + 8;
  ctx.save(); ctx.globalAlpha *= 1 - gone * gone;
  rootRamp(ctx, f.x + (s.flash > 0 ? Math.sin(t * 70) * s.flash : 0), f.y, s.dir, L, gone ? 1 - gone * 0.8 : Math.min(1, s.dockT / 0.7), t);
  ctx.restore();
  const pct = s.hp / s.maxHp;
  if (!gone && pct < 0.999) bar(ctx, s.rampartX, s.rampartY - 34, pct);
}
