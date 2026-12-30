// js/anchorView.js
// What a Great Anchor (js/sim/anchor.js) has in the air and over the wall: the anchor on its way, the taut chain with
// the anchor in the stones, and the two ends of a chain just cut.
import { FLY } from './sim/anchor.js';
import { anchorMouth, drawAnchor, drawChain } from './drownedSiegeArt.js';
import { ENGINE_SIZE } from './towerDeck.js';

const K = ENGINE_SIZE.anchor, FALLS = 1.4; // s the ends of a cut chain are seen
const mouthOf = (s) => { const [x, y] = anchorMouth(s.dir); return [s.x + x * K, s.y + y * K]; };

/** What the engine itself shows: is an anchor in its trough, how far is its bow drawn. */
export function anchorPose(s, time) {
  const held = !!s.chain || time - (s.flyT || -9) < FLY || s.state === 'parked';
  if (s.state === 'approach') return { state: 'move', loaded: true, draw: 0, turn: s.turn || 0.4 };
  return { state: 'idle', loaded: !held && s.load > 0.35, draw: held ? 0 : s.load || 0, turn: (s.turn || 0.4) - (held ? 0 : (s.load || 0) * 5) };
}

/** `bar(ctx, x, y, share)`: a health bar. */
export function anchorThings(g, all, bar) {
  for (const s of g.sieges) {
    if (s.kind !== 'anchor' || s.state === 'destroyed') continue;
    const c = s.chain, t = g.time - (s.flyT || -9);
    if (c) all.push({ _ry: c.y + 1, paint: (ctx, time) => bitten(ctx, s, c, time, bar) });
    else if (s.hook && t < FLY) all.push({ _ry: Math.max(s.y, s.hook.y) + 40, paint: (ctx) => flying(ctx, s, t / FLY) });
    else if (s.cutT && g.time - s.cutT < FALLS) all.push({ _ry: s.cutAt.y + 1, paint: (ctx) => cut(ctx, s, (g.time - s.cutT) / FALLS) });
  }
}

function flying(ctx, s, k) {
  const [mx, my] = mouthOf(s), x = mx + (s.hook.x - mx) * k, y = my + (s.hook.y - 12 - my) * k, up = Math.sin(k * Math.PI) * 26, v = Math.cos(k * Math.PI) * 26 * Math.PI;
  drawChain(ctx, mx, my, x, y - up, 4);
  drawAnchor(ctx, x, y - up, Math.atan2(s.hook.y - 12 - my - v, s.hook.x - mx), 1.05);
}

function bitten(ctx, s, c, time, bar) {
  const [mx, my] = mouthOf(s), j = Math.sin(time * 31) * 0.5, a = Math.atan2(c.y - 12 - my, c.x - mx);
  ctx.save(); // the stones it is pulling loose
  ctx.strokeStyle = '#17110a'; ctx.lineWidth = 2;
  for (const i of [-20, 18]) {
    ctx.beginPath(); ctx.moveTo(c.x + i, c.y - 12);
    for (const [q, w] of [[6, -5], [-3, 3], [5, 11]]) ctx.lineTo(c.x + i + q, c.y + w);
    ctx.stroke();
  }
  ctx.restore();
  drawChain(ctx, mx, my, c.x - Math.cos(a) * 14, c.y - 12 - Math.sin(a) * 14 + j, 0);
  drawAnchor(ctx, c.x + 2 * Math.cos(a), c.y - 10 + j, a + 0.25, 1.05);
  const pct = c.hp / c.maxHp;
  if (pct < 0.999) bar(ctx, c.x, c.y - 34, pct);
}

function cut(ctx, s, k) {
  const [mx, my] = mouthOf(s), { x, y } = s.cutAt, f = Math.min(1, k * 2.4);
  ctx.save(); ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
  drawChain(ctx, mx, my, mx + (x - mx) * (0.55 - 0.2 * f), my + (y - my) * (0.55 - 0.2 * f) + 24 * f, 4 * f);
  drawAnchor(ctx, x, y - 10, Math.atan2(y - my, x - mx) + 0.25, 1.05);
  drawChain(ctx, x - 6, y - 16, x - 18 * f, y - 26 + 20 * f, 3 * f);
  ctx.restore();
}
