// tests/design-proposals.js
// Design lab page: shows proposed unit art next to the real game units.
// Register proposed painters as `<type>_v2` units and draw them beside the current ones.

import { WOODCUT_KIT } from '../js/woodcutArt.js';
import { drawAnyUnit, bakeAnyCastleBase } from '../js/artStyle.js';
import { UNIT_TYPES } from '../js/unitArt.js';
import { CASTLES } from '../js/castles.js';
import { drawSiegeEngine } from '../js/siegeEngineArt.js';

const { TAU } = WOODCUT_KIT;

// =====================================================================================
// PAGE: rendering helpers
// =====================================================================================
const DPR = 2;
function makeCanvas(host, w, h, zoom = 1) {
  const c = document.createElement('canvas');
  c.width = w * DPR * zoom; c.height = h * DPR * zoom;
  c.style.width = `${w * zoom}px`; c.style.height = `${h * zoom}px`;
  host.appendChild(c);
  const ctx = c.getContext('2d');
  ctx.setTransform(DPR * zoom, 0, 0, DPR * zoom, 0, 0);
  ctx.imageSmoothingEnabled = zoom === 1;
  return { c, ctx, w, h };
}

const scratch = [];
function getScratch(i, w, h) {
  let s = scratch[i];
  if (!s) { s = document.createElement('canvas'); scratch[i] = s; }
  if (s.width !== w * DPR || s.height !== h * DPR) { s.width = w * DPR; s.height = h * DPR; }
  const ctx = s.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, s.width, s.height);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  return { s, ctx };
}

/** Animation schedule: 6 s loop of idle -> walk -> attack. */
function cycle(t, atkDur = 1.3) {
  const u = t % 6;
  if (u < 1.6) return { state: 'idle', phase: (u / 1.6) % 1 };
  if (u < 3.4) return { state: 'walk', phase: ((u - 1.6) * 1.5) % 1 };
  return { state: 'attack', phase: ((u - 3.4) / atkDur) % 1 };
}

/** Draw a unit, optionally as a flat silhouette, with a rim or ground pool. */
function drawUnitFx(ctx, type, x, y, opts, mode = {}) {
  const scale = opts.scale || 1;
  const m = scale * (mode.box || 1); // box: bigger scratch for giants
  const W = 120 * m, H = 110 * m, ax = 60 * m, ay = 80 * m;
  if (mode.pool) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, 15 * scale);
    g.addColorStop(0, mode.pool);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.45); ctx.translate(-x, -y);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 15 * scale, 0, TAU); ctx.fill();
    ctx.restore();
  }
  if (!mode.silhouette && !mode.rim) { drawAnyUnit(ctx, type, x, y, { ...opts }); return; }
  const { s: lay, ctx: lc } = getScratch(0, W, H);
  drawAnyUnit(lc, type, ax, ay, { ...opts });
  const tint = (col) => {
    const { s: t, ctx: tc } = getScratch(1, W, H);
    tc.setTransform(1, 0, 0, 1, 0, 0);
    tc.drawImage(lay, 0, 0);
    tc.globalCompositeOperation = 'source-in';
    tc.fillStyle = col; tc.fillRect(0, 0, t.width, t.height);
    tc.globalCompositeOperation = 'source-over';
    return t;
  };
  if (mode.silhouette) { ctx.drawImage(tint(mode.silhouette), x - ax, y - ay, W, H); return; }
  const t = tint(mode.rim);
  const r = mode.rimW || 1;
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8;
    ctx.drawImage(t, x - ax + Math.cos(a) * r, y - ay + Math.sin(a) * r, W, H);
  }
  ctx.drawImage(lay, x - ax, y - ay, W, H);
}

function parchment(ctx, w, h) {
  ctx.fillStyle = '#e7dcc0'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(120,96,60,0.12)'; ctx.lineWidth = 1;
  for (let y = 6; y < h; y += 7) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y + 3); ctx.stroke(); }
}
function label(ctx, x, y, text, col = '#2a1f10', size = 12, align = 'center') {
  ctx.font = `bold ${size}px Georgia, serif`; ctx.textAlign = align; ctx.fillStyle = col; ctx.fillText(text, x, y);
}

const bases = {};
function terrain(id) {
  if (!bases[id]) bases[id] = bakeAnyCastleBase(CASTLES[id], 1);
  return bases[id];
}
function terrainCrop(ctx, id, sx, sy, w, h, dx = 0, dy = 0) {
  ctx.drawImage(terrain(id), sx, sy, w, h, dx, dy, w, h);
}

// =====================================================================================
// PAGE: sections
// =====================================================================================
const animators = [];
const T0 = performance.now();

// --- proposals go here: makeCanvas + animators.push((t) => ...), current next to proposed ---

function frame(now) {
  const t = (now - T0) / 1000;
  for (const a of animators) a(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__PROPOSALS_READY__ = true;
