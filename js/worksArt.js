// js/worksArt.js: a breach at which they are at work. It is open until it is shut, and it looks open: nothing lies over the
// gap. What they will close it with piles up in the yard, to both sides of it, out of everybody's way; when it shuts, all of
// that is up at once (drawTimberPatch, drawTimberTower).
import { RUBBLE_KIT, breachPalette } from './breachArt.js';
import { drawBush } from './groveGarrisonArt.js';
import { orkHeap, orkPoles, orkJunk } from './orkMend.js';
import { mulberry32 } from './terrain.js';

const { inkPoly } = RUBBLE_KIT, INK = '#17110a', IRON = '#37323f', IRON_L = '#c9ced8';
const YARD = { down: [0, 1], up: [0, -1], right: [1, 0], left: [-1, 0] };
/** A plank or a pole from the middle (x, y) along a: length l, width w; `tip` px of it sharpened. */
function bar(ctx, x, y, a, l, w, c, tip = 0) {
  const u = Math.cos(a), v = Math.sin(a), P = (s, t) => [x + u * s - v * t, y + v * s + u * t], h = l / 2, q = w / 2;
  inkPoly(ctx, [...P(-h, -q), ...P(h - tip, -q), ...(tip ? P(h, 0) : []), ...P(h - tip, q), ...P(-h, q)], c, 1.3);
}
const shade = (ctx, x, y, a, l, w) => { ctx.save(); ctx.translate(x + 2, y + 3); ctx.rotate(a); ctx.fillStyle = 'rgba(23, 17, 10, 0.28)'; ctx.fillRect(-l / 2, -w / 2, l, w); ctx.restore(); };

/** Planks, laid two by two, crosswise. */
function planks(ctx, x, y, a, n, pal) {
  shade(ctx, x, y, a, 32, 18);
  for (let i = 0; i < n; i++) { const r = i >> 1, o = (i % 2 ? 1 : -1) * 4.6, b = a + (r % 2 ? Math.PI / 2 : 0), l = r % 2 ? 22 : 32; bar(ctx, x - Math.sin(b) * o, y + Math.cos(b) * o - r * 2.6, b, l, 7.6, (i + r) % 3 ? pal.woodL : pal.wood); }
}
/** Stakes, or a Thorn Wright's iron, side by side. */
function stakes(ctx, x, y, a, n, pal, iron) {
  shade(ctx, x, y, a, 26, n * 4.4);
  for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 4.6, px = x - Math.sin(a) * o, py = y + Math.cos(a) * o; bar(ctx, px + Math.cos(a) * (i % 2 * 3), py + Math.sin(a) * (i % 2 * 3), a, 25, 5, iron ? IRON : i % 2 ? pal.wood : pal.woodL, 7); if (iron) { ctx.strokeStyle = IRON_L; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px - Math.cos(a) * 7, py - Math.sin(a) * 7); ctx.lineTo(px + Math.cos(a) * 8, py + Math.sin(a) * 8); ctx.stroke(); } }
}
/** A bucket of nails and a mallet. */
function tools(ctx, x, y, pal) {
  for (const [r, c] of [[6.4, pal.wood], [4.2, '#2c1f14']]) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = INK; ctx.stroke(); }
  ctx.fillStyle = '#c3c8d0'; for (const [u, v] of [[-1.6, -1], [1, 0.6], [0.4, -2.2], [-0.8, 1.8]]) ctx.fillRect(x + u, y + v, 1.6, 1.6);
  bar(ctx, x + 13, y + 1, 0.9, 15, 2.8, pal.woodL); bar(ctx, x + 9.4, y - 4.4, 0.9 + Math.PI / 2, 10, 6, '#6f7683');
}

/** Stretch `seg` lies in ruins, and `k` 0..1 of what shuts it is ready. `kind`: as in drawTimberPatch. */
export function drawWorks(ctx, castle, seg, k, kind) {
  if (k <= 0) return;
  const t = seg.takes?.tower && (castle.plan || castle).towers.find((q) => q.id === seg.takes.tower), c = seg.corner && !seg.corner.joint && seg.corner, [u, v] = c ? [c.w ? 0.7 : -0.7, c.n ? 0.7 : -0.7] : YARD[seg.approachDir];
  // the middle of the gap's edge on the yard, and how far from it to either side there is room
  const r = t && t.r, across = Math.abs(v) === 1, x = t ? t.x + u * (r + 17) : seg.x + seg.w / 2 + u * (seg.w / 2 + 15), y = t ? t.y + v * (r + 17) : seg.y + seg.h / 2 + v * (seg.h / 2 + 15), out = t ? r + 2 : (across ? seg.w : seg.h) / 2 + 2;
  const P = (s, d = 0) => [x - v * s + u * d, y + u * s + v * d], a = Math.atan2(u, -v), pal = breachPalette(castle), rng = mulberry32((seg.x * 5 + seg.y * 11) | 0), n = (from, most) => Math.ceil(Math.max(0, (k - from) / (1 - from)) * most);
  ctx.save(); ctx.lineJoin = 'round';
  if (kind === 'hedge') { // (young bushes, waiting to be set)
    const at = []; for (let i = 0; i < n(0, 8); i++) { const [bx, by] = P((i % 2 ? 1 : -1) * (out - 6 + (i >> 2) * 15), (i >> 1) % 2 * 13 - 4); at.push([bx, by, i]); }
    at.sort((p, q) => p[1] - q[1]).forEach(([bx, by, i]) => drawBush(ctx, bx, by + 7, i, 0.55));
  } else if (castle.look === 'ork') { orkHeap(ctx, ...P(-out), a, n(0, 6), rng); if (k > 0.35) orkPoles(ctx, ...P(out), a, n(0.35, 4)); if (k > 0.7) orkJunk(ctx, seg, ...P(out + 4, 22)); } else {
    planks(ctx, ...P(-out), a, n(0, 8), pal);
    if (k > 0.3) stakes(ctx, ...P(out), a + Math.PI / 2, n(0.3, 6), pal, kind === true);
    if (k > 0.65) tools(ctx, ...P(-out, 24), pal);
  }
  ctx.restore();
}
