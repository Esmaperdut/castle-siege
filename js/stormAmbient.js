// js/stormAmbient.js
// Night-storm ambience for maps with `ambient: 'storm'` (Greyhorn Deep): a blue-grey dusk tint,
// warm torch and brazier pools on the walls, slanting rain with splashes, and lightning flashes.
// Everything is a pure function of time (no state), so it costs nothing in the simulation and
// is identical on replays. Drawn over the units and under popups/HUD, so labels stay readable.

import { WORLD_W, WORLD_H } from './castles.js';

let glowSprite = null;
function getGlow() {
  if (glowSprite) return glowSprite;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 196, 120, 0.85)');
  grad.addColorStop(0.35, 'rgba(255, 160, 80, 0.35)');
  grad.addColorStop(1, 'rgba(255, 140, 60, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  glowSprite = c;
  return c;
}

const lightCache = new WeakMap();
/** Torch / brazier points: every tower, the gate, both holds and every ~110px along the walls. */
export function stormLights(castle) {
  if (lightCache.has(castle)) return lightCache.get(castle);
  const pts = [];
  for (const t of castle.towers) pts.push({ x: t.x, y: t.y, r: 46 });
  for (const s of castle.segments) if (s.kind === 'gate') pts.push({ x: s.x + s.w / 2, y: s.y + s.h, r: 56 });
  for (const k of castle.keeps || [castle.keep]) pts.push({ x: k.x + k.w / 2, y: k.style === 'cavern' ? k.y : k.y + k.h * 0.3, r: k.style === 'cavern' ? 90 : 70 });
  for (const r of castle.ramparts) {
    if (r.w < r.h) continue;
    for (let x = r.x + 55; x < r.x + r.w - 30; x += 110) pts.push({ x, y: r.y + r.h - 6, r: 34 });
  }
  lightCache.set(castle, pts);
  return pts;
}

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Lightning intensity 0..1 at time t: a strike every ~9-16s, double flicker, fast decay. */
export function lightningAt(t) {
  const slot = Math.floor(t / 12.5);
  const at = slot * 12.5 + 2 + hash(slot) * 8.5;
  const d = t - at;
  if (d < 0 || d > 0.9) return 0;
  const a = Math.exp(-d * 9);
  const b = d > 0.18 ? Math.exp(-(d - 0.18) * 7) * 0.75 : 0;
  return Math.min(1, a + b);
}

export function drawStorm(ctx, castle, t, { rain = true, darkness = 1 } = {}) {
  const flash = lightningAt(t);
  ctx.save();
  // dusk tint (multiply keeps the ink and shapes readable)
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = `rgba(${Math.round(120 + 70 * flash)}, ${Math.round(136 + 60 * flash)}, ${Math.round(176 + 40 * flash)}, ${darkness})`;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  // torch pools
  ctx.globalCompositeOperation = 'lighter';
  const glow = getGlow();
  for (let i = 0; i < stormLights(castle).length; i++) {
    const p = stormLights(castle)[i];
    const flick = 0.78 + 0.22 * Math.sin(t * 9.3 + i * 2.1) * Math.sin(t * 5.7 + i);
    const r = p.r * (0.95 + 0.05 * flick);
    ctx.globalAlpha = 0.42 * flick * (1 - flash * 0.6);
    ctx.drawImage(glow, p.x - r, p.y - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;
  // lightning wash
  if (flash > 0.01) {
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = `rgba(200, 215, 255, ${(flash * 0.45).toFixed(3)})`;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  }
  ctx.globalCompositeOperation = 'source-over';
  if (rain) {
    // slanting rain: 260 streaks on fixed lanes, each falling at its own speed
    ctx.strokeStyle = 'rgba(200, 214, 230, 0.34)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const N = 260;
    for (let i = 0; i < N; i++) {
      const sp = 620 + hash(i) * 380;
      const len = 11 + hash(i + 7) * 9;
      const x0 = hash(i + 13) * (WORLD_W + 200) - 100;
      const yy = ((hash(i + 29) * (WORLD_H + 60) + t * sp) % (WORLD_H + 60)) - 30;
      const xx = x0 + yy * 0.28;
      ctx.moveTo(xx, yy);
      ctx.lineTo(xx - len * 0.28, yy - len);
    }
    ctx.stroke();
    // splashes
    ctx.strokeStyle = 'rgba(210, 222, 236, 0.4)';
    ctx.beginPath();
    for (let i = 0; i < 46; i++) {
      const life = (t * 2.2 + hash(i + 101)) % 1;
      const x = ((hash(i + 211) * WORLD_W + Math.floor(t * 2.2 + hash(i + 101)) * 397) % WORLD_W);
      const y = 40 + ((hash(i + 307) * WORLD_H + Math.floor(t * 2.2 + hash(i + 101)) * 211) % (WORLD_H - 80));
      const r = 1 + life * 3.5;
      ctx.moveTo(x + r, y);
      ctx.ellipse(x, y, r, r * 0.45, 0, 0, Math.PI * 2);
    }
    ctx.stroke();
  }
  ctx.restore();
}
