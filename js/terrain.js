// js/terrain.js
// Dynamic castle overlays (cracks, breaches, waving banners, beacons, commander aura),
// geometry debug overlay, and deterministic PRNG helper shared with js/woodcutTerrain.js.

import { drawTimberTower, drawTimberSteps } from './ruinArt.js';
import { WALL_FACE_H } from './castles.js';
import { faceOf } from './wholeCastle.js';
import { BREACH_SHUT } from './config.js';
import { drawBreachRubble, drawTimberPatch, drawBands } from './breachArt.js';

const _rubbleCache = new WeakMap();
/** The breach art (js/breachArt.js) baked once per segment; the masons' timber is drawn over it. */
function getBakedRubble(castle, seg) {
  let bySeg = _rubbleCache.get(castle);
  if (!bySeg) {
    bySeg = new Map();
    _rubbleCache.set(castle, bySeg);
  }
  let entry = bySeg.get(seg.id);
  const ins = seg.ins ? seg.ins.join() : '';
  if (entry && entry.ins === ins) return entry;

  const breachH = faceOf(seg) === 'S' ? seg.h + WALL_FACE_H : seg.h;
  const pad = 26; // rubble spills past both faces
  const w = seg.w + pad * 2;
  const h = breachH + pad * 2;
  const scale = 2;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * scale);
  cv.height = Math.ceil(h * scale);
  const rctx = cv.getContext('2d');
  rctx.scale(scale, scale);
  rctx.translate(-(seg.x - pad), -(seg.y - pad));
  drawBreachRubble(rctx, castle, seg);
  entry = { cv, pad, w, h, ins };
  bySeg.set(seg.id, entry);
  return entry;
}

const _auraStampCache = new Map();
function getAuraStamp(radius, rallyActive) {
  const r = Math.max(1, Math.round(radius));
  const key = `${r}|${rallyActive ? 1 : 0}`;
  let stamp = _auraStampCache.get(key);
  if (stamp) return stamp;
  const dim = r * 2 + 4;
  stamp = document.createElement('canvas');
  stamp.width = dim;
  stamp.height = dim;
  const actx = stamp.getContext('2d');
  const cx = dim * 0.5;
  const grad = actx.createRadialGradient(cx, cx, radius * 0.35, cx, cx, radius);
  grad.addColorStop(0, rallyActive ? 'rgba(255, 224, 118, 0.24)' : 'rgba(252, 224, 128, 0.10)');
  grad.addColorStop(0.82, rallyActive ? 'rgba(255, 214, 96, 0.34)' : 'rgba(248, 216, 112, 0.20)');
  grad.addColorStop(1, 'rgba(255, 232, 140, 0.0)');
  actx.fillStyle = grad;
  actx.beginPath();
  actx.arc(cx, cx, radius, 0, Math.PI * 2);
  actx.fill();
  _auraStampCache.set(key, stamp);
  return stamp;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Damage on the round Horn Tower (Greyhorn Deep). Its geometry matches drawHornTower in
 * js/gorgeTerrain.js: roof disc centred at k.y + 10 with radius k.w / 2, drum foot at k.y + k.h + 4.
 */
function drawHornDamage(ctx, k, kPct, time) {
  const cx = k.x + k.w / 2, r = k.w / 2, topY = k.y + 10, baseY = k.y + k.h + 4, ry = r * 0.32;
  const ink = '#1c150f';
  ctx.save();
  if (kPct <= 0) {
    // collapsed: the tower is gone down to a broken stump ringed by fallen masonry, in a
    // scorched pit that covers its baked silhouette
    ctx.beginPath();
    ctx.arc(cx, topY, r + 3, Math.PI, 0);
    ctx.lineTo(cx + r + 3, baseY - ry);
    ctx.ellipse(cx, baseY - ry, r + 3, ry + 4, 0, 0, Math.PI);
    ctx.closePath();
    const g = ctx.createRadialGradient(cx, (topY + baseY) / 2, 4, cx, (topY + baseY) / 2, r + 16);
    g.addColorStop(0, '#4a423a'); g.addColorStop(1, '#8a857b');
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(23, 17, 10, 0.5)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = 'rgba(23, 17, 10, 0.35)';
    ctx.beginPath(); ctx.ellipse(cx + 3, baseY - ry + 3, r + 6, ry + 7, 0, 0, Math.PI * 2); ctx.fill();
    const stump = [];
    const rng = mulberry32(k.x * 41 + k.y * 23);
    for (let i = 0; i <= 20; i++) { const a = Math.PI + (i / 20) * Math.PI; stump.push([cx + Math.cos(a) * r, baseY - ry - 10 - rng() * 7 + Math.sin(a) * ry]); }
    for (let i = 0; i <= 20; i++) { const a = (i / 20) * Math.PI; stump.push([cx + Math.cos(a) * r * (1 - i / 40 * 0), baseY - ry + Math.sin(a) * ry]); }
    ctx.beginPath(); stump.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
    ctx.fillStyle = '#6f6b63'; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#2a211a';
    ctx.beginPath(); ctx.ellipse(cx, baseY - ry - 12, r - 5, ry * 0.9, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 22; i++) {
      const a = rng() * Math.PI * 2, d = r * (0.5 + rng() * 0.75);
      const bx = cx + Math.cos(a) * d, by = baseY - ry - 6 + Math.sin(a) * d * 0.45;
      const s = 3 + rng() * 5;
      ctx.save(); ctx.translate(bx, by); ctx.rotate(rng() * Math.PI);
      ctx.fillStyle = rng() < 0.5 ? '#9a968c' : '#7f7c75';
      ctx.fillRect(-s / 2, -s * 0.35, s, s * 0.7);
      ctx.strokeStyle = ink; ctx.lineWidth = 1; ctx.strokeRect(-s / 2, -s * 0.35, s, s * 0.7);
      ctx.restore();
    }
    for (let i = 0; i < 4; i++) {
      const flick = 0.45 + 0.35 * Math.sin(time * 9 + i * 1.7);
      ctx.fillStyle = `rgba(255, 130, 36, ${flick.toFixed(2)})`;
      ctx.beginPath(); ctx.arc(cx - 9 + i * 6, baseY - ry - 12 + (i % 2) * 2, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    return;
  }
  if (kPct >= 0.8) { ctx.restore(); return; }
  // cracks and scorch stay on the tower: clip to roof disc + drum
  ctx.beginPath();
  ctx.arc(cx, topY, r, 0, Math.PI * 2);
  ctx.rect(cx - r, topY, r * 2, baseY - topY);
  ctx.clip();
  ctx.strokeStyle = ink;
  ctx.lineWidth = kPct < 0.45 ? 1.8 : 1.2;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.7, topY - r * 0.5); ctx.lineTo(cx - r * 0.2, topY - r * 0.05); ctx.lineTo(cx - r * 0.35, topY + r * 0.5);
  ctx.moveTo(cx - r * 0.75, topY + r + 2); ctx.lineTo(cx - r * 0.5, baseY - 4);
  if (kPct < 0.55) {
    ctx.moveTo(cx + r * 0.75, topY - r * 0.35); ctx.lineTo(cx + r * 0.3, topY + r * 0.15); ctx.lineTo(cx + r * 0.5, topY + r * 0.7);
    ctx.moveTo(cx + r * 0.55, topY + r + 1); ctx.lineTo(cx + r * 0.75, baseY - 2);
  }
  ctx.stroke();
  if (kPct < 0.55) {
    ctx.fillStyle = 'rgba(28, 22, 16, 0.45)';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.45, topY + r * 0.35, 5, 3.4, 0.3, 0, Math.PI * 2);
    ctx.ellipse(cx + r * 0.5, topY - r * 0.4, 4.5, 3, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (kPct < 0.3) {
    // the roof has partly fallen in around the beacon
    ctx.fillStyle = 'rgba(26, 18, 12, 0.72)';
    ctx.beginPath(); ctx.ellipse(cx + 3, topY + 2, r * 0.55, r * 0.4, -0.18, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = ink; ctx.lineWidth = 1.4; ctx.stroke();
    const flick = 0.48 + 0.35 * Math.sin(time * 8.5);
    ctx.fillStyle = `rgba(255, 136, 38, ${flick.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(cx, topY + 2, 2.8, 0, Math.PI * 2);
    ctx.arc(cx + 6, topY + 4, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The Keep's health bar (hidden until it is hit for the first time), over whoever stands on it or before it. */
export function drawKeepBar(ctx, k, pct, hit) {
  if (!hit && pct >= 0.999) return;
  const w = 54, h = 4, x = k.x + k.w * 0.5 - w * 0.5, y = k.style === 'horn' ? k.y + 10 - k.w / 2 - 8 : k.y - 8, p = Math.max(0, Math.min(1, pct));
  ctx.fillStyle = 'rgba(20, 16, 12, 0.78)';
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  if (p > 0) {
    ctx.fillStyle = p > 0.5 ? '#5cb85c' : p > 0.25 ? '#e8a838' : '#d9483b';
    ctx.fillRect(x, y, w * p, h);
  }
}

/**
 * Draws dynamic per-frame castle visuals on top of the baked map:
 * - Waving royal blue Keep flag
 * - Progressive wall/gate cracks (<70% and <35% HP)
 * - Collapsed rubble section (js/breachArt.js) when segment HP === 0, the timber masons lay
 *   over it, and the stone that replaces the timber
 * (Health bars are drawn over the units: see drawWallBars in js/render.js, and drawKeepBar)
 */
export function drawCastleDynamic(ctx, castle, state = {}) {
  const {
    time = 0, segmentHp = {}, breached = null, rebuildProgress = {}, patched = {},
    keepHpPct = 1, hedges = false, // (hedges: those of this garrison close a gap with one)
    boards = false, // (what the orks close stays of planks)
    bettered = {}, // (how far, 0..1, the dwarfs have made each stretch stronger: js/sim/castleRules.js)
    flag = null, // (the banner of an army that has made the castle its own: js/castleStyles.js)
  } = state;
  const kindOf = (p) => (p && (p.thorns ? true : p.hedge !== undefined ? 'hedge' : false)) || (hedges && p === undefined ? 'hedge' : false);
  // 1. Segment cracks and open breaches
  for (const seg of castle.segments) {
    const hp = segmentHp[seg.id] !== undefined ? segmentHp[seg.id] : seg.maxHp;
    const pct = Math.max(0, Math.min(1, hp / seg.maxHp));
    const isBreached = breached ? breached.has(seg.id) : pct <= 0;
    if ((seg.takes?.tower || seg.corner) && (isBreached || patched[seg.id])) { // (its ruin is in the picture of the land)
      const k = isBreached ? Math.min(1, (rebuildProgress[seg.id] || 0) / (seg.maxHp * BREACH_SHUT)) : 1;
      drawTimberTower(ctx, castle, seg, k, isBreached || boards ? 0 : Math.max(0, (pct - BREACH_SHUT) / (1 - BREACH_SHUT)), kindOf(patched[seg.id]));
      continue;
    }
    if (bettered[seg.id] >= 0.5 && !isBreached && !patched[seg.id]) drawBands(ctx, castle, seg, Math.floor(bettered[seg.id] * 2));
    if (!isBreached && pct >= 0.99 && !(boards && patched[seg.id])) continue;

    if (patched[seg.id] && !isBreached && seg.takes?.stair) drawTimberSteps(ctx, castle, seg, 1); // (its stair stays of planks till the wall is whole)
    ctx.save();
    if (isBreached) {
      // Collapsed section, with as much timber over it as the masons have laid
      const baked = getBakedRubble(castle, seg);
      ctx.drawImage(baked.cv, seg.x - baked.pad, seg.y - baked.pad, baked.w, baked.h);
      const k = Math.min(1, (rebuildProgress[seg.id] || 0) / (seg.maxHp * BREACH_SHUT));
      drawTimberPatch(ctx, castle, seg, k, 0, kindOf());
      drawTimberSteps(ctx, castle, seg, (k - 0.7) / 0.3);
    } else if (patched[seg.id]) {
      // shut with timber: the stronger it gets, the more of it is stone again, from both ends
      // (an inner gate is an opening with doors: it keeps its timber until it is whole)
      const stone = seg.inner || boards ? 0 : Math.max(0, (pct - BREACH_SHUT) / (1 - BREACH_SHUT));
      const baked = getBakedRubble(castle, seg);
      const across = faceOf(seg) === 'N' || faceOf(seg) === 'S';
      const cut = (stone * (across ? seg.w : seg.h)) / 2;
      const spill = stone > 0 ? 0 : baked.pad;
      ctx.beginPath();
      if (across) ctx.rect(seg.x + cut - spill, seg.y - baked.pad, seg.w - 2 * (cut - spill), baked.h);
      else ctx.rect(seg.x - baked.pad, seg.y + cut - spill, baked.w, seg.h - 2 * (cut - spill));
      ctx.clip();
      ctx.drawImage(baked.cv, seg.x - baked.pad, seg.y - baked.pad, baked.w, baked.h);
      drawTimberPatch(ctx, castle, seg, 1, stone, kindOf(patched[seg.id]));
    } else {
      // Progressive stone cracks
      const cx = seg.x + seg.w * 0.5;
      const cy = seg.y + seg.h * 0.5;
      ctx.strokeStyle = '#241e17';
      ctx.lineWidth = pct < 0.35 ? 2.2 : 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy - 8);
      ctx.lineTo(cx - 2, cy - 1);
      ctx.lineTo(cx + 8, cy + 9);
      if (pct < 0.55) {
        ctx.moveTo(cx - 2, cy - 1);
        ctx.lineTo(cx + 12, cy - 10);
        ctx.moveTo(cx - 10, cy + 10);
        ctx.lineTo(cx + 2, cy + 3);
      }
      if (pct < 0.35) {
        ctx.moveTo(cx - 18, cy);
        ctx.lineTo(cx - 6, cy + 6);
        ctx.lineTo(cx + 16, cy + 2);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // 2. Keep Progressive Destruction & Visible Keep Health Bar
  const k = castle.keep;
  const kPct = Math.max(0, Math.min(1, keepHpPct));
  const kDestroyed = kPct <= 0;

  const horn = k.style === 'horn';
  if (horn) {
    drawHornDamage(ctx, k, kPct, time);
  } else if (kDestroyed) {
    // Stage 4 (0% HP): Keep collapsed into blackened rubble ruins + charred crater + embers + smoke
    ctx.save();
    ctx.fillStyle = '#3c3329';
    ctx.strokeStyle = '#19140e';
    ctx.lineWidth = 2.2;
    ctx.fillRect(k.x + 2, k.y + 4, k.w - 4, k.h - 6);
    ctx.strokeRect(k.x + 2, k.y + 4, k.w - 4, k.h - 6);

    ctx.fillStyle = 'rgba(20, 14, 10, 0.72)';
    ctx.beginPath();
    ctx.ellipse(k.x + k.w * 0.5, k.y + k.h * 0.54, k.w * 0.44, k.h * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();

    const kRng = mulberry32(k.x * 41 + k.y * 23);
    for (let i = 0; i < 30; i++) {
      const rx = k.x + 8 + kRng() * (k.w - 16);
      const ry = k.y + 10 + kRng() * (k.h - 18);
      const rw = 6 + kRng() * 12;
      const rh = 5 + kRng() * 8;
      ctx.fillStyle = kRng() < 0.28 ? '#4c3522' : (kRng() < 0.55 ? '#8a8376' : '#656056');
      ctx.strokeStyle = '#1e1913';
      ctx.lineWidth = 1.2;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(kRng() * Math.PI);
      ctx.fillRect(-rw * 0.5, -rh * 0.5, rw, rh);
      ctx.strokeRect(-rw * 0.5, -rh * 0.5, rw, rh);
      ctx.restore();
    }
    // Flickering fire embers across collapsed ruins
    for (let i = 0; i < 6; i++) {
      const ex = k.x + 22 + i * 13;
      const ey = k.y + 34 + ((i * 19) % 28);
      const flick = 0.45 + 0.35 * Math.sin(time * 9 + i * 1.7);
      ctx.fillStyle = `rgba(255, 130, 36, ${flick.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(ex, ey, 3.2 + Math.sin(time * 7 + i) * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (kPct < 0.80) {
    ctx.save();
    // Stage 1 (< 80%): Stone fissures & chipped battlements
    ctx.strokeStyle = '#221c15';
    ctx.lineWidth = kPct < 0.45 ? 2.4 : 1.6;
    ctx.beginPath();
    ctx.moveTo(k.x + 20, k.y + 14);
    ctx.lineTo(k.x + 40, k.y + 36);
    ctx.lineTo(k.x + 34, k.y + 56);
    if (kPct < 0.55) {
      // Stage 2 (< 55%): Deep facade fractures & splintered doorway
      ctx.moveTo(k.x + k.w - 22, k.y + 18);
      ctx.lineTo(k.x + k.w - 42, k.y + 42);
      ctx.lineTo(k.x + k.w - 26, k.y + k.h - 4);
      ctx.moveTo(k.x + 48, k.y + k.h - 22);
      ctx.lineTo(k.x + 62, k.y + k.h - 2);
    }
    ctx.stroke();

    if (kPct < 0.55) {
      // Scorched scorch holes along roof
      ctx.fillStyle = 'rgba(28, 22, 16, 0.45)';
      ctx.beginPath();
      ctx.ellipse(k.x + 32, k.y + 28, 8, 5, 0.3, 0, Math.PI * 2);
      ctx.ellipse(k.x + k.w - 28, k.y + 44, 7, 5, -0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    if (kPct < 0.30) {
      // Stage 3 (< 30%): Partial roof collapse crater, rubble & glowing embers
      ctx.fillStyle = 'rgba(26, 18, 12, 0.72)';
      ctx.beginPath();
      ctx.ellipse(k.x + k.w * 0.52, k.y + k.h * 0.38, 20, 13, -0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1c150f';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      const flick = 0.48 + 0.35 * Math.sin(time * 8.5);
      ctx.fillStyle = `rgba(255, 136, 38, ${flick.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(k.x + k.w * 0.46, k.y + k.h * 0.38, 3.6, 0, Math.PI * 2);
      ctx.arc(k.x + k.w * 0.58, k.y + k.h * 0.41, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Rising smoke wisps whenever Keep is below 55% HP
  if (kPct < 0.55) {
    ctx.save();
    const smokeN = kDestroyed ? 6 : kPct < 0.30 ? 4 : 2;
    for (let i = 0; i < smokeN; i++) {
      const cyc = (time * 0.65 + i * (1 / smokeN)) % 1;
      const sx = k.x + k.w * (0.3 + (i % 3) * 0.2) + Math.sin(time * 2 + i * 2.1) * 6;
      const sy = (horn ? k.y + 10 : k.y + k.h * 0.38) - cyc * 34;
      const rad = 5 + cyc * (kDestroyed ? 12 : 8);
      const a = (1 - cyc) * (kDestroyed ? 0.42 : 0.28);
      ctx.fillStyle = `rgba(60, 52, 44, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 3. Waving Royal Blue Keep Banner (leans at <30% HP, snapped & lying in debris at 0%)
  const bx = k.bannerX;
  const by = k.bannerY;
  const wave = Math.sin(time * 4.5) * 3;
  ctx.save();
  if (kDestroyed) {
    ctx.translate(bx - 4, by + 10);
    ctx.rotate(1.32);
  } else if (kPct < 0.30) {
    ctx.translate(bx, by);
    ctx.rotate(0.24);
    ctx.translate(-bx, -by);
  }
  if (flag) { flag(ctx, bx, by, kDestroyed ? 0 : time); ctx.restore(); return; }
  // Pole shadow
  ctx.strokeStyle = 'rgba(30, 24, 16, 0.35)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(bx + 14, by + 6);
  ctx.stroke();
  // Flagpole
  ctx.strokeStyle = '#3a2c1e';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(bx, by - 26);
  ctx.stroke();
  // Cloth pennant
  ctx.fillStyle = kDestroyed ? '#1f3f72' : '#2b5ea8';
  ctx.strokeStyle = '#182c4d';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(bx + 1, by - 25);
  ctx.quadraticCurveTo(bx + 12, by - 27 + (kDestroyed ? 0 : wave), bx + 24, by - 22 - (kDestroyed ? 0 : wave * 0.5));
  ctx.lineTo(bx + 19, by - 17);
  ctx.lineTo(bx + 24, by - 12 - (kDestroyed ? 0 : wave * 0.5));
  ctx.quadraticCurveTo(bx + 12, by - 14 + (kDestroyed ? 0 : wave), bx + 1, by - 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Gold finial
  ctx.fillStyle = '#e5bd56';
  ctx.beginPath();
  ctx.arc(bx, by - 27, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draws the Commander's golden buff aura ring (matching the reference mockup).
 */
export function drawCommanderAura(ctx, x, y, radius, time = 0, rallyActive = false) {
  ctx.save();
  const pulse = 0.88 + 0.12 * Math.sin(time * (rallyActive ? 10 : 3.5));
  const stamp = getAuraStamp(radius, rallyActive);
  ctx.drawImage(stamp, x - stamp.width * 0.5, y - stamp.height * 0.5);

  // Crisp outer golden halo ring
  ctx.strokeStyle = rallyActive
    ? `rgba(255, 236, 148, ${(0.85 * pulse).toFixed(2)})`
    : `rgba(250, 222, 126, ${(0.72 * pulse).toFixed(2)})`;
  ctx.lineWidth = rallyActive ? 3.2 : 2.2;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Rotating subtle inner dashed compass ring
  ctx.strokeStyle = 'rgba(255, 240, 175, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([8, 10]);
  ctx.lineDashOffset = -time * (rallyActive ? 42 : 16);
  ctx.beginPath();
  ctx.arc(x, y, radius - 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

/**
 * Draws a glowing royal-blue stationing beacon where a newly recruited defender is marching to lock in.
 */
export function drawStationBeacon(ctx, x, y, time = 0) {
  const pulse = 0.5 + 0.5 * Math.sin(time * 7);
  ctx.save();
  ctx.strokeStyle = `rgba(74, 168, 255, ${(0.45 + 0.4 * pulse).toFixed(2)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 11 + pulse * 4, 7 + pulse * 2.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(80, 175, 255, 0.35)';
  ctx.beginPath();
  ctx.arc(x, y + 2, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Toggleable geometry debug overlay ('G' key) verifying 100% alignment of courtyard,
 * ramparts, towers, staircases, breach segments, dock slots, and approach roads.
 */
export function drawDebugGeometry(ctx, castle) {
  ctx.save();
  // Courtyard
  ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.5;
  ctx.fillRect(castle.courtyard.x, castle.courtyard.y, castle.courtyard.w, castle.courtyard.h);
  ctx.strokeRect(castle.courtyard.x, castle.courtyard.y, castle.courtyard.w, castle.courtyard.h);

  // Ramparts
  ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
  ctx.strokeStyle = '#facc15';
  for (const r of castle.ramparts) {
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeRect(r.x, r.y, r.w, r.h);
  }

  // Towers
  ctx.fillStyle = 'rgba(168, 85, 247, 0.24)';
  ctx.strokeStyle = '#c084fc';
  for (const t of castle.towers) {
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Stairs
  ctx.fillStyle = 'rgba(34, 197, 94, 0.32)';
  ctx.strokeStyle = '#22c55e';
  for (const s of castle.stairs) {
    ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.strokeRect(s.x, s.y, s.w, s.h);
  }

  // Breach segments
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 2;
  for (const seg of castle.segments) {
    ctx.strokeRect(seg.x, seg.y, seg.w, seg.h);
  }

  // Dock slots
  ctx.fillStyle = '#fb923c';
  for (const d of castle.dockSlots) {
    ctx.beginPath();
    ctx.arc(d.groundPt.x, d.groundPt.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(d.groundPt.x, d.groundPt.y);
    ctx.lineTo(d.rampartPt.x, d.rampartPt.y);
    ctx.stroke();
  }

  // Keep spawn door
  ctx.fillStyle = '#22d3ee';
  ctx.beginPath();
  ctx.arc(castle.keepDoor.x, castle.keepDoor.y, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
