// tests/design-proposals.js
// Design lab page: shows proposed unit art next to the real game units.
// Approved future assets (Saurian, Rune Golem) come from js/futureCreatures.js, which the game never loads.

import { registerWoodcutUnit, WOODCUT_KIT } from '../js/woodcutArt.js';
import { drawAnyUnit, bakeAnyCastleBase } from '../js/artStyle.js';
import { UNIT_TYPES } from '../js/unitArt.js';
import { CASTLES } from '../js/castles.js';
import { registerFutureCreatures } from '../js/futureCreatures.js';

const {
  TAU, A_INK, A_OR, A_AZURE, easeOutCubic, trace, seg, aFill, aHatch, aXHatch, aLimb, aSlash,
  swingCurve, spearJab, inkCurve,
  hBoots, hTorso, hHead, hBow, hQuiver, SKIN, STEEL, STEEL_L, AZ, AZ_L, SABLE,
} = WOODCUT_KIT;

// ------------------------------------------------------------------ shared human pose
function humanPose(k) {
  const { state, phase, time, fx } = k;
  const isWalk = state === 'walk', isAtk = state === 'attack';
  const idleBob = state === 'idle' ? Math.sin(phase * TAU) * 0.9 : 0;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const walkBob = isWalk ? Math.abs(Math.cos(phase * TAU)) * -1.8 : 0;
  const bodyY = -4 + idleBob + walkBob;
  const headLag = fx && isWalk ? (Math.abs(Math.cos(phase * TAU - 0.7)) - Math.abs(Math.cos(phase * TAU))) * -1.1 : 0;
  const flut = Math.sin(time * 6 + phase * 6) * 1.4 * (fx && isWalk ? 1.8 : 1);
  let swing = 0.25, slash = 0;
  if (isAtk) {
    if (phase < 0.35) swing = 0.25 - (phase / 0.35) * 1.55;
    else if (phase < 0.62) {
      const t = (phase - 0.35) / 0.27;
      swing = -1.3 + easeOutCubic(t) * 2.2;
      slash = 0.72 * (1 - t);
    } else swing = 0.9 - ((phase - 0.62) / 0.38) * 0.65;
  }
  const bowAmt = isAtk ? (phase < 0.65 ? phase / 0.65 : Math.max(0, 1 - (phase - 0.65) * 4)) : 0;
  const twang = isAtk && phase > 0.65 && phase < 0.9 ? Math.sin((phase - 0.65) * 140) * (1 - (phase - 0.65) / 0.25) * 1.6 : 0;
  return { isWalk, isAtk, idleBob, stride, bodyY, headLag, flut, swing, slash, bowAmt, twang };
}

// Approved assets kept for the future (never loaded by the game itself)
registerFutureCreatures();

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
  const W = 120 * scale, H = 110 * scale, ax = 60 * scale, ay = 80 * scale;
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

// --- 2. Rune Golem attack, frame by frame --------------------------------------------
function golemVsTarget(ctx, gx, gy, gPhase, t, scale, opts = {}) {
  // the target stands where the fists land and is struck at the impact frame
  const reach = 31 * 1.35 * scale;
  const hit = gPhase >= 0.55 && gPhase < 0.8;
  const knock = hit ? Math.sin(((gPhase - 0.55) / 0.25) * Math.PI) * 5 * scale : 0;
  drawUnitFx(ctx, opts.target || 'invader_raider', gx + reach + 4 * scale + knock, gy,
    { state: hit ? 'idle' : 'attack', phase: hit ? 0 : (t * 0.8) % 1, time: t, facing: -1, scale, seed: 2, flash: hit ? 1 - (gPhase - 0.55) / 0.25 : 0 });
  drawUnitFx(ctx, 'prop_golem', gx, gy, { state: 'attack', phase: gPhase, time: t, facing: 1, scale, seed: 0 });
}
{
  const host = document.getElementById('golem');
  const v = makeCanvas(host, 1120, 300);
  const KEYS = [[0.2, 'rear back'], [0.4, 'fists overhead'], [0.5, 'the drop'], [0.56, 'IMPACT'], [0.66, 'shockwave'], [0.85, 'heave up']];
  animators.push((t) => {
    const { ctx } = v;
    parchment(ctx, 1120, 300);
    // live loop, big, against a raider
    const live = ((t % 2.2) / 2.2);
    golemVsTarget(ctx, 120, 250, live, t, 2.4);
    label(ctx, 175, 285, 'live loop vs a raider', '#6d2520', 12);
    ctx.fillStyle = 'rgba(42,31,16,0.35)'; ctx.fillRect(330, 10, 2, 280);
    KEYS.forEach(([ph, name], i) => {
      const x = 345 + i * 129;
      ctx.save(); ctx.beginPath(); ctx.rect(x, 0, 127, 300); ctx.clip();
      golemVsTarget(ctx, x + 32, 230, ph, 1.0, 1.25);
      ctx.restore();
      label(ctx, x + 64, 270, `${Math.round(ph * 100)}%`, '#2a1f10', 11);
      label(ctx, x + 64, 285, name, name === 'IMPACT' ? '#9e2b1d' : '#2a1f10', 12);
    });
  });
}

// --- 3. Future assets (not in any army) ----------------------------------------------
{
  const host = document.getElementById('creatures');
  const list = [
    { type: 'prop_saurian', name: 'Saurian Marsh-Raider', shape: 'humanoid · triangles · asset only, no army', atk: 1.1, crowd: 'riverwatch', cr: [420, 300],
      text: 'Approved. Saved as a future asset; no faction uses it, so it never appears in a match.' },
    { type: 'prop_golem', name: 'Rune Golem', shape: 'magical · squares · asset only, no army', atk: 2.2, crowd: 'emberhold', cr: [240, 120],
      text: 'Approved. It rears back with both fists locked overhead, lunges and crouches into the blow, and drives the fists into the ground a full stride ahead, right where the enemy stands, with a white impact flash, rune shockwave, ground cracks, flying rubble and dust. Hit lands at 55% of the swing.' },
  ];
  for (const c of list) {
    const card = document.createElement('div'); card.className = 'card'; host.appendChild(card);
    const h = document.createElement('h3'); h.innerHTML = `${c.name} <span>${c.shape}</span>`; card.appendChild(h);
    const v = makeCanvas(card, 1120, 250);
    const p = document.createElement('p'); p.textContent = c.text; card.appendChild(p);
    animators.push((t) => {
      const { ctx } = v;
      parchment(ctx, 520, 250);
      const st = cycle(t, c.atk);
      drawUnitFx(ctx, c.type, 190, 215, { ...st, time: t, facing: 1, scale: c.type === 'prop_golem' ? 2.6 : 4, seed: 0 });
      label(ctx, 190, 240, `${st.state}`, '#6d2520', 11);
      drawUnitFx(ctx, c.type, 450, 215, { state: 'idle', phase: 0, time: 0.4, facing: 1, scale: c.type === 'prop_golem' ? 2 : 2.4, seed: 0 }, { silhouette: '#17110a' });
      label(ctx, 450, 240, 'silhouette', '#6d2520', 11);
      ctx.save();
      ctx.beginPath(); ctx.rect(530, 0, 590, 250); ctx.clip();
      ctx.translate(530, 0); ctx.scale(2, 2);
      terrainCrop(ctx, c.crowd, c.cr[0], c.cr[1], 295, 125, 0, 0);
      ['defender_shieldbearer', 'defender_halberdier', 'defender_longbowman'].forEach((o, j) => {
        drawUnitFx(ctx, o, 30 + j * 30, 60 + (j % 2) * 34, { ...cycle(t + j, 1.2), time: t, facing: 1, seed: j });
      });
      if (c.type === 'prop_golem') {
        golemVsTarget(ctx, 210, 105, (t % 2.2) / 2.2, t, 1, { target: 'defender_shieldbearer' });
        // mirror: a golem striking leftwards at a shieldbearer
      } else {
        for (let j = 0; j < 3; j++) {
          drawUnitFx(ctx, c.type, 170 + j * 40, 55 + j * 24, { ...cycle(t + j * 0.7, c.atk), time: t, facing: -1, seed: j });
        }
      }
      ctx.restore();
      ctx.font = 'bold 11px Georgia, serif'; ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(536, 6, 210, 16);
      ctx.fillStyle = '#f1e2b8'; ctx.fillText('in-game size (2x zoom), next to the roster', 540, 18);
    });
  }
}

function frame(now) {
  const t = (now - T0) / 1000;
  for (const a of animators) a(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__PROPOSALS_READY__ = true;
