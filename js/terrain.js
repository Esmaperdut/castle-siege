// js/terrain.js
// Dynamic castle overlays (cracks, breaches, waving banners, beacons, commander aura),
// geometry debug overlay, and deterministic PRNG helper shared with js/woodcutTerrain.js.

import { WALL_FACE_H } from './castles.js';
import { isPerfOpt } from './perfMode.js';

const _rubbleCache = new WeakMap();
function getBakedRubble(castle, seg, pal) {
  let bySeg = _rubbleCache.get(castle);
  if (!bySeg) {
    bySeg = new Map();
    _rubbleCache.set(castle, bySeg);
  }
  let entry = bySeg.get(seg.id);
  if (entry) return entry;

  const breachH = seg.side === 'S' ? seg.h + WALL_FACE_H : seg.h;
  const pad = 6;
  const w = seg.w + pad * 2;
  const h = breachH + pad * 2;
  const scale = 2;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * scale);
  cv.height = Math.ceil(h * scale);
  const rctx = cv.getContext('2d');
  rctx.save();
  rctx.scale(scale, scale);
  rctx.translate(-(seg.x - pad), -(seg.y - pad));

  rctx.fillStyle = pal.road;
  rctx.fillRect(seg.x + 2, seg.y + 2, seg.w - 4, breachH - 4);
  rctx.fillStyle = 'rgba(34, 26, 18, 0.52)';
  rctx.beginPath();
  rctx.ellipse(seg.x + seg.w * 0.5, seg.y + breachH * 0.5, seg.w * 0.42, breachH * 0.42, 0, 0, Math.PI * 2);
  rctx.fill();

  const rng = mulberry32(seg.x * 31 + seg.y * 17);
  for (let i = 0; i < 18; i++) {
    const rx = seg.x + 6 + rng() * (seg.w - 12);
    const ry = seg.y + 6 + rng() * (breachH - 12);
    const rw = 5 + rng() * 9;
    const rh = 4 + rng() * 6;
    rctx.fillStyle = (seg.kind === 'gate' && i < 6) ? '#5a3b20' : (rng() < 0.5 ? '#888378' : '#69655c');
    rctx.strokeStyle = '#252019';
    rctx.lineWidth = 1.1;
    rctx.save();
    rctx.translate(rx, ry);
    rctx.rotate(rng() * Math.PI);
    rctx.fillRect(-rw * 0.5, -rh * 0.5, rw, rh);
    rctx.strokeRect(-rw * 0.5, -rh * 0.5, rw, rh);
    rctx.restore();
  }
  rctx.restore();
  entry = { cv, pad, w, h };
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

function getBiomePalette(biome) {
  if (biome === 'highlands') {
    return { road: '#b7a885' };
  }
  if (biome === 'river') {
    return { road: '#c5b89a' };
  }
  if (biome === 'volcanic') {
    return { road: '#786359' };
  }
  if (biome === 'frost') {
    return { road: '#bfb8a8' };
  }
  return { road: '#c8b484' };
}

/**
 * Draws dynamic per-frame castle visuals on top of the baked map:
 * - Waving royal blue Keep flag
 * - Progressive wall/gate cracks (<70% and <35% HP)
 * - Full breached rubble passage when segment HP === 0
 */
export function drawCastleDynamic(ctx, castle, state = {}) {
  const {
    time = 0, segmentHp = {}, breached = null, rebuildProgress = {},
    keepHpPct = 1, keepHit = false,
  } = state;
  const pal = getBiomePalette(castle.biome);

  // 1. Segment cracks, open breaches, and sky-blue scaffolding reconstruction
  for (const seg of castle.segments) {
    const hp = segmentHp[seg.id] !== undefined ? segmentHp[seg.id] : seg.maxHp;
    const pct = Math.max(0, Math.min(1, hp / seg.maxHp));
    const isBreached = breached ? breached.has(seg.id) : pct <= 0;
    if (!isBreached && pct >= 0.99) continue;

    ctx.save();
    if (isBreached) {
      const breachH = seg.side === 'S' ? seg.h + WALL_FACE_H : seg.h;
      if (isPerfOpt()) {
        const baked = getBakedRubble(castle, seg, pal);
        ctx.drawImage(baked.cv, seg.x - baked.pad, seg.y - baked.pad, baked.w, baked.h);
      } else {
        // BREACHED! Replace wall/gate section with dark scorched earth + jagged broken stone rubble
        ctx.fillStyle = pal.road;
        ctx.fillRect(seg.x + 2, seg.y + 2, seg.w - 4, breachH - 4);

        // Dark breach crater shadow
        ctx.fillStyle = 'rgba(34, 26, 18, 0.52)';
        ctx.beginPath();
        ctx.ellipse(seg.x + seg.w * 0.5, seg.y + breachH * 0.5, seg.w * 0.42, breachH * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();

        // Deterministic rubble stones & broken gate planks along the breach edges
        const rng = mulberry32(seg.x * 31 + seg.y * 17);
        for (let i = 0; i < 18; i++) {
          const rx = seg.x + 6 + rng() * (seg.w - 12);
          const ry = seg.y + 6 + rng() * (breachH - 12);
          const rw = 5 + rng() * 9;
          const rh = 4 + rng() * 6;
          ctx.fillStyle = (seg.kind === 'gate' && i < 6) ? '#5a3b20' : (rng() < 0.5 ? '#888378' : '#69655c');
          ctx.strokeStyle = '#252019';
          ctx.lineWidth = 1.1;
          ctx.save();
          ctx.translate(rx, ry);
          ctx.rotate(rng() * Math.PI);
          ctx.fillRect(-rw * 0.5, -rh * 0.5, rw, rh);
          ctx.strokeRect(-rw * 0.5, -rh * 0.5, rw, rh);
          ctx.restore();
        }
      }

      const rPct = Math.max(0, Math.min(1, (rebuildProgress[seg.id] || 0) / seg.maxHp));
      if (rPct > 0) {
        // Under reconstruction: still passable gap with progressive shoulder stone + timber scaffolding
        const horiz = seg.w > seg.h;
        if (horiz) {
          const buildW = Math.round(seg.w * rPct * 0.42);
          ctx.fillStyle = '#c8c1b1';
          ctx.strokeStyle = '#5c5446';
          ctx.lineWidth = 1.2;
          if (buildW > 2) {
            ctx.fillRect(seg.x + 2, seg.y + 4, buildW, breachH - 8);
            ctx.strokeRect(seg.x + 2, seg.y + 4, buildW, breachH - 8);
            ctx.fillRect(seg.x + seg.w - buildW - 2, seg.y + 4, buildW, breachH - 8);
            ctx.strokeRect(seg.x + seg.w - buildW - 2, seg.y + 4, buildW, breachH - 8);
          }
        } else {
          const buildH = Math.round(breachH * rPct * 0.42);
          ctx.fillStyle = '#c8c1b1';
          ctx.strokeStyle = '#5c5446';
          ctx.lineWidth = 1.2;
          if (buildH > 2) {
            ctx.fillRect(seg.x + 4, seg.y + 2, seg.w - 8, buildH);
            ctx.strokeRect(seg.x + 4, seg.y + 2, seg.w - 8, buildH);
            ctx.fillRect(seg.x + 4, seg.y + breachH - buildH - 2, seg.w - 8, buildH);
            ctx.strokeRect(seg.x + 4, seg.y + breachH - buildH - 2, seg.w - 8, buildH);
          }
        }

        // Timber scaffolding poles & cross-braces
        ctx.strokeStyle = '#a67238';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(seg.x + 6, seg.y + 6);
        ctx.lineTo(seg.x + seg.w - 6, seg.y + breachH - 6);
        ctx.moveTo(seg.x + seg.w - 6, seg.y + 6);
        ctx.lineTo(seg.x + 6, seg.y + breachH - 6);
        ctx.stroke();

        // Pulsing sky-blue construction zone outline
        const pulse = 0.55 + 0.35 * Math.sin(time * 5);
        ctx.strokeStyle = `rgba(56, 189, 248, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(seg.x + 3, seg.y + 3, seg.w - 6, breachH - 6);
        ctx.setLineDash([]);

        // Distinct hatched sky-blue Rebuild Progress Bar (visually distinct from live HP bars)
        const cx = seg.x + seg.w * 0.5;
        const bw = 50;
        const bh = 6;
        const bx = cx - bw * 0.5;
        const by = seg.y - 10;
        ctx.fillStyle = 'rgba(14, 29, 47, 0.92)';
        ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(bx, by, bw * rPct, bh);
        ctx.save();
        ctx.beginPath();
        ctx.rect(bx, by, bw * rPct, bh);
        ctx.clip();
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
        ctx.lineWidth = 1.4;
        for (let hx = -bh; hx < bw + bh; hx += 6) {
          ctx.beginPath();
          ctx.moveTo(bx + hx, by + bh);
          ctx.lineTo(bx + hx + bh, by);
          ctx.stroke();
        }
        ctx.restore();
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx - 0.5, by - 0.5, bw + 1, bh + 1);
      } else {
        // Subtle red pulsing breach warning outline
        const pulse = 0.35 + 0.25 * Math.sin(time * 5);
        ctx.strokeStyle = `rgba(210, 52, 42, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(seg.x + 3, seg.y + 3, seg.w - 6, breachH - 6);
        ctx.setLineDash([]);
      }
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

      // Tiny clean HP bar on damaged segment
      const bw = 42;
      const bx = cx - bw * 0.5;
      const by = seg.y - 8;
      ctx.fillStyle = 'rgba(20, 16, 12, 0.78)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
      ctx.fillStyle = pct > 0.5 ? '#5cb85c' : pct > 0.25 ? '#e8a838' : '#d9483b';
      ctx.fillRect(bx, by, bw * pct, 4);
    }
    ctx.restore();
  }

  // 2. Keep Progressive Destruction & Visible Keep Health Bar
  const k = castle.keep;
  const kPct = Math.max(0, Math.min(1, keepHpPct));
  const kDestroyed = kPct <= 0;

  if (kDestroyed) {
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
      const sy = k.y + k.h * 0.38 - cyc * 34;
      const rad = 5 + cyc * (kDestroyed ? 12 : 8);
      const a = (1 - cyc) * (kDestroyed ? 0.42 : 0.28);
      ctx.fillStyle = `rgba(60, 52, 44, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Keep health bar (hidden until first hit, then matches wall/gate HP bar style without text/numbers)
  if (keepHit || kPct < 0.999) {
    const bw = 54;
    const bh = 4;
    const bx = k.x + k.w * 0.5 - bw * 0.5;
    const by = k.y - 8;
    ctx.save();
    ctx.fillStyle = 'rgba(20, 16, 12, 0.78)';
    ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    if (kPct > 0) {
      ctx.fillStyle = kPct > 0.5 ? '#5cb85c' : kPct > 0.25 ? '#e8a838' : '#d9483b';
      ctx.fillRect(bx, by, bw * kPct, bh);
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
  if (isPerfOpt()) {
    const stamp = getAuraStamp(radius, rallyActive);
    ctx.drawImage(stamp, x - stamp.width * 0.5, y - stamp.height * 0.5);
  } else {
    const grad = ctx.createRadialGradient(x, y, radius * 0.35, x, y, radius);
    grad.addColorStop(0, rallyActive ? 'rgba(255, 224, 118, 0.24)' : 'rgba(252, 224, 128, 0.10)');
    grad.addColorStop(0.82, rallyActive ? 'rgba(255, 214, 96, 0.34)' : 'rgba(248, 216, 112, 0.20)');
    grad.addColorStop(1, 'rgba(255, 232, 140, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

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
