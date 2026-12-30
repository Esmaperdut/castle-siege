// js/groveView.js
// What the Walking Wood has on the ground and on your walls (js/sim/grove.js): hedges, and the root of a Mother Root
// on its way to a wall, up it, and withering.
import { hedge, movingWood } from './groveArt.js';
import { rootRidge, rootRamp } from './groveSiegeArt.js';
import { dirVec, dist } from './utils.js';
import { watched } from './sim/woods.js';

const BUSH = 24, WITHER = 1.6; // px of hedge painted in one piece; s a cut root is still seen

/** How the tree itself stands. */
export const rootPose = (s) => ({ state: s.state === 'approach' ? 'move' : 'idle', rooted: s.rooted || 0 });

/** A walking wood: as many trees as it has health left, and eyes between them while nobody looks. */
export function drawWood(ctx, g, s, t, bar) {
  const pct = Math.max(0, s.hp / s.maxHp), still = s.entered && watched(g, s), k = s.state === 'approach' ? 1 : s.inside.length ? 0.85 : 0.6;
  if (s.state === 'destroyed') return;
  movingWood(ctx, s.x + (s.flash > 0 ? Math.sin(t * 70) * s.flash * 1.4 : 0), s.y, { walk: s.walks ? 1 : 0, eyes: !still && s.inside.length ? 1 : 0, time: t + (s.id % 7), seed: s.id % 9, hp: pct * k + (1 - k) * 0.1, s: 1.08 });
  if (pct < 0.999) bar(ctx, s.x, s.y - 76, pct);
}
/** What your Commander sees of them: a cone of looking from him to each wood he holds still, and to Old Yew. */
export function drawGaze(ctx, g) {
  const c = g.commander, eyes = c.y - 24;
  const seen = (x, y, half) => {
    const a = Math.atan2(y - eyes, x - c.x), l = dist(c.x, eyes, x, y), w = Math.atan2(half, l), f = ctx.createRadialGradient(c.x, eyes, 16, c.x, eyes, l + 50);
    f.addColorStop(0, 'rgba(120, 190, 255, 0.34)'); f.addColorStop(1, 'rgba(120, 190, 255, 0.05)');
    ctx.fillStyle = f; ctx.beginPath(); ctx.moveTo(c.x, eyes); ctx.arc(c.x, eyes, l + 46, a - w, a + w); ctx.closePath(); ctx.fill();
  };
  for (const s of g.sieges) if (s.kind === 'wood' && s.state === 'approach' && s.entered && watched(g, s)) seen(s.x, s.y - 22, 56);
  for (const u of g.invaders) if (u.still && u.state !== 'death' && !g.routing) seen(u.x, u.y - 40, 40);
}

/** Where a White Stag is bound for once it runs, and for a while where it has called the hunt to. */
export function drawHunt(ctx, g, t) {
  for (const u of g.invaders) {
    if (!u.cfg.leads || u.state === 'death' || !u.lair || g.routing) continue;
    const a = u.runs ? 1 : u.calledAt !== undefined ? Math.max(0, 1 - (g.time - u.calledAt) / 5) : 0;
    if (!a) continue;
    const { x, y } = u.lair, q = (t * 0.9) % 1;
    ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round';
    for (const [r, o] of [[30, 0.95], [30 + q * 26, 0.7 * (1 - q)]]) { ctx.globalAlpha = a * o; for (const [w, c] of [[6, 'rgba(26,19,14,0.5)'], [3, '#fff6dc']]) { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.52, 0, 0, Math.PI * 2); ctx.stroke(); } }
    ctx.restore();
  }
}

export function groveThings(g, all, bar) {
  for (const h of g.hedges) {
    const across = Math.abs(h.y1 - h.y0), n = Math.max(1, Math.round(across / 13)), pct = h.hp / h.maxHp;
    // (from the side it is painted bush behind bush, each in front of whoever stands further back)
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n, x = h.x0 + (h.x1 - h.x0) * u, y = h.y0 + (h.y1 - h.y0) * u, w = Math.max(BUSH, Math.abs(h.x1 - h.x0) / n + 8);
      all.push({ _ry: y + 2, paint: (ctx, t) => { hedge(ctx, x + (h.flash > 0 ? Math.sin(t * 60) * h.flash : 0), y, w, h.k * (0.55 + 0.45 * pct), t); if (i === n - 1 && pct < 0.999) bar(ctx, h.x, h.y - 32, pct); } });
    }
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
