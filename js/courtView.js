// js/courtView.js
// What the Black Court's garrison shows on the map (rules: js/sim/courtGuard.js): how much of an enemy's health the Queen does
// without, the star where she or a Headsman has finished somebody, and the smoke at a rested dragon's mouth.
import { dragonReady } from './sim/courtGuard.js';

const cl = (v) => Math.max(0, Math.min(1, v));
const STAR = [0, -1, 0.2, -0.2, 0.75, 0, 0.2, 0.2, 0, 1.4, -0.2, 0.2, -0.75, 0, -0.2, -0.2];

/** The part of a health bar (as drawBar's) below which she finishes him, in purple. */
export function drawMercyPart(ctx, cx, y, w, h, pct, share) {
  ctx.fillStyle = '#b060e0';
  ctx.fillRect(cx - w / 2, y, w * Math.min(pct, share), h);
  ctx.fillStyle = '#17110a';
  ctx.fillRect(cx - w / 2 + w * share - 0.5, y - 1, 1, h + 2);
}

export function drawCourt(ctx, g, t) {
  if (g.defenderRace !== 'drowned') return;
  for (const m of g.mercies) {
    const k = cl((g.time - m.at) / 0.42);
    if (k >= 1) continue;
    const r = 6 + 13 * Math.sqrt(k);
    ctx.globalAlpha = 1 - k * k;
    for (const [q, c] of [[r + 2.4, '#3b1d50'], [r, '#d9a8ff'], [r * 0.55, '#ffffff']]) {
      ctx.fillStyle = c; ctx.beginPath();
      for (let i = 0; i < 16; i += 2) ctx.lineTo(m.x + STAR[i] * q, m.y - 14 + STAR[i + 1] * q);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  for (const d of g.defenders) {
    if (!(d.cfg.fly && d.cfg.fly.sweep) || d.state === 'death' || !dragonReady(g, d)) continue;
    for (let i = 0; i < 4; i++) { // (at rest its head is 50 px before its feet and 48 up)
      const k = (t * 0.5 + i / 4) % 1;
      ctx.fillStyle = `rgba(169, 136, 201, ${(0.75 * Math.sin(k * Math.PI)).toFixed(2)})`;
      ctx.beginPath(); ctx.arc(d.x + d.facing * (54 + k * 6 + Math.sin(k * 7 + i) * 2), d.y - 48 - k * 24, 2.2 + k * 4, 0, 7); ctx.fill();
    }
  }
}
