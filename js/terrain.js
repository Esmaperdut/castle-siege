// js/terrain.js
// Procedural HiDPI Canvas 2D renderer for Keep & Rampart biomes & fortresses.
// Bakes static terrain + intact castle into a 2x offscreen canvas for 60 FPS blitting,
// and draws dynamic cracks, breaches, waving banners, beacons, and aura overlays per-frame.

import {
  WORLD_W, WORLD_H, WALL_FACE_H, TOWER_FACE_H, INNER_NORTH_FACE_H,
  getOuterRects, getCourtyardRects, isInOuterFootprint, isInCourtyardArea,
} from './castles.js';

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

function drawStoneBlocks(ctx, x, y, w, h, horizontal, rng, tone) {
  const step = 14;
  ctx.save();
  ctx.strokeStyle = 'rgba(42, 36, 28, 0.28)';
  ctx.lineWidth = 1;
  if (horizontal) {
    for (let row = 0; row * 10 < h; row++) {
      const ry = y + row * 10;
      if (row > 0) {
        ctx.beginPath();
        ctx.moveTo(x, ry);
        ctx.lineTo(x + w, ry);
        ctx.stroke();
      }
      const off = (row % 2) * (step * 0.5);
      for (let cx = x + off; cx < x + w; cx += step) {
        ctx.beginPath();
        ctx.moveTo(cx, ry);
        ctx.lineTo(cx, Math.min(y + h, ry + 10));
        ctx.stroke();
        if (rng() < 0.22) {
          ctx.fillStyle = rng() < 0.5 ? 'rgba(255,252,240,0.10)' : 'rgba(30,26,20,0.09)';
          ctx.fillRect(cx + 1, ry + 1, Math.min(step - 2, x + w - cx - 1), Math.min(8, y + h - ry - 1));
        }
      }
    }
  } else {
    for (let col = 0; col * 10 < w; col++) {
      const rx = x + col * 10;
      if (col > 0) {
        ctx.beginPath();
        ctx.moveTo(rx, y);
        ctx.lineTo(rx, y + h);
        ctx.stroke();
      }
      const off = (col % 2) * (step * 0.5);
      for (let cy = y + off; cy < y + h; cy += step) {
        ctx.beginPath();
        ctx.moveTo(rx, cy);
        ctx.lineTo(Math.min(x + w, rx + 10), cy);
        ctx.stroke();
        if (rng() < 0.22) {
          ctx.fillStyle = rng() < 0.5 ? 'rgba(255,252,240,0.10)' : 'rgba(30,26,20,0.09)';
          ctx.fillRect(rx + 1, cy + 1, Math.min(8, x + w - rx - 1), Math.min(step - 2, y + h - cy - 1));
        }
      }
    }
  }
  ctx.restore();
}

function drawHorizontalMasonryBand(ctx, x, y, w, h, pal, rng) {
  if (w <= 1 || h <= 1) return;
  ctx.save();
  ctx.fillStyle = pal.wallFace;
  ctx.fillRect(x, y, w, h);

  // Subtle vertical depth gradient darker toward the ground base
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, 'rgba(255, 252, 240, 0.06)');
  grad.addColorStop(1, 'rgba(18, 14, 10, 0.24)');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  drawStoneBlocks(ctx, x, y, w, h, true, rng, pal.wallFace);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2.0;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

function drawExposedHorizontalBand(ctx, x0, x1, y, h, isExposed, pal, rng) {
  const step = 4;
  let start = null;
  for (let px = x0; px < x1; px += step) {
    const xEnd = Math.min(x1, px + step);
    const midX = (px + xEnd) * 0.5;
    if (isExposed(midX)) {
      if (start === null) start = px;
    } else if (start !== null) {
      drawHorizontalMasonryBand(ctx, start, y, px - start, h, pal, rng);
      start = null;
    }
  }
  if (start !== null) {
    drawHorizontalMasonryBand(ctx, start, y, x1 - start, h, pal, rng);
  }
}

function drawCrenellations(ctx, x, y, w, h, side, palette, castle) {
  ctx.save();
  ctx.fillStyle = palette.merlon;
  ctx.strokeStyle = palette.ink;
  ctx.lineWidth = 1.4;
  const merlonW = 12;
  const gap = 8;
  const depth = 8;

  if (side === 'N' || side === 'S') {
    const my = side === 'N' ? y : y + h - depth;
    const probeY = side === 'N' ? y - 6 : y + h + 6;
    for (let cx = x + 6; cx + merlonW <= x + w - 6; cx += merlonW + gap) {
      if (castle && isInOuterFootprint(castle, cx + merlonW * 0.5, probeY, 0)) continue;
      ctx.fillRect(cx, my, merlonW, depth);
      ctx.strokeRect(cx, my, merlonW, depth);
    }
  } else {
    const mx = side === 'W' ? x : x + w - depth;
    const probeX = side === 'W' ? x - 6 : x + w + 6;
    for (let cy = y + 6; cy + merlonW <= y + h - 6; cy += merlonW + gap) {
      if (castle && isInOuterFootprint(castle, probeX, cy + merlonW * 0.5, 0)) continue;
      ctx.fillRect(mx, cy, depth, merlonW);
      ctx.strokeRect(mx, cy, depth, merlonW);
    }
  }
  ctx.restore();
}

function strokeCompoundRampartEdges(ctx, castle, palette) {
  const step = 4;
  ctx.save();
  ctx.strokeStyle = palette.ink;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'square';
  ctx.beginPath();

  const shouldInk = (px, py, nx, ny) => {
    const sx = px + nx * 3;
    const sy = py + ny * 3;
    return !isInOuterFootprint(castle, sx, sy, 0) || isInCourtyardArea(castle, sx, sy, 0);
  };

  for (const r of castle.ramparts) {
    for (const [ey, ny] of [[r.y, -1], [r.y + r.h, 1]]) {
      let drawing = false;
      for (let px = r.x; px < r.x + r.w; px += step) {
        const xEnd = Math.min(r.x + r.w, px + step);
        const midX = (px + xEnd) * 0.5;
        if (shouldInk(midX, ey, 0, ny)) {
          if (!drawing) { ctx.moveTo(px, ey); drawing = true; }
          ctx.lineTo(xEnd, ey);
        } else {
          drawing = false;
        }
      }
    }
    for (const [ex, nx] of [[r.x, -1], [r.x + r.w, 1]]) {
      let drawing = false;
      for (let py = r.y; py < r.y + r.h; py += step) {
        const yEnd = Math.min(r.y + r.h, py + step);
        const midY = (py + yEnd) * 0.5;
        if (shouldInk(ex, midY, nx, 0)) {
          if (!drawing) { ctx.moveTo(ex, py); drawing = true; }
          ctx.lineTo(ex, yEnd);
        } else {
          drawing = false;
        }
      }
    }
  }
  ctx.stroke();
  ctx.restore();
}

function drawOliveCluster(ctx, cx, cy, count, rng) {
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + rng() * 0.9;
    const dist = i === 0 ? 0 : 12 + rng() * 14;
    const tx = cx + Math.cos(ang) * dist;
    const ty = cy + Math.sin(ang) * dist * 0.85;
    const r = 9 + rng() * 6;

    // Ground shadow
    ctx.fillStyle = 'rgba(55, 48, 32, 0.24)';
    ctx.beginPath();
    ctx.ellipse(tx + 5, ty + 6, r * 1.05, r * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();

    // Canopy base
    ctx.fillStyle = '#6f8b4b';
    ctx.strokeStyle = '#334022';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(tx, ty, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Sunlit crown highlight
    ctx.fillStyle = '#96b368';
    ctx.beginPath();
    ctx.arc(tx - r * 0.25, ty - r * 0.25, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPineCluster(ctx, cx, cy, count, rng) {
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + rng() * 0.8;
    const dist = i === 0 ? 0 : 14 + rng() * 16;
    const tx = cx + Math.cos(ang) * dist;
    const ty = cy + Math.sin(ang) * dist * 0.85;
    const r = 10 + rng() * 6;

    // Shadow
    ctx.fillStyle = 'rgba(26, 34, 24, 0.28)';
    ctx.beginPath();
    ctx.ellipse(tx + 5, ty + 7, r * 0.95, r * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();

    // Layered star-pine silhouette
    const tiers = [
      { rad: r,        col: '#385436' },
      { rad: r * 0.74, col: '#486b42' },
      { rad: r * 0.44, col: '#628856' },
    ];
    for (const tier of tiers) {
      ctx.fillStyle = tier.col;
      ctx.strokeStyle = '#1f2d1e';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      const spikes = 7;
      for (let k = 0; k < spikes * 2; k++) {
        const a = (k / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
        const rr = k % 2 === 0 ? tier.rad : tier.rad * 0.62;
        const px = tx + Math.cos(a) * rr;
        const py = ty + Math.sin(a) * rr;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
}

function drawWillowCluster(ctx, cx, cy, count, rng) {
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + rng() * 0.9;
    const dist = i === 0 ? 0 : 12 + rng() * 14;
    const tx = cx + Math.cos(ang) * dist;
    const ty = cy + Math.sin(ang) * dist * 0.85;
    const r = 10 + rng() * 6;

    ctx.fillStyle = 'rgba(22, 42, 46, 0.25)';
    ctx.beginPath();
    ctx.ellipse(tx + 5, ty + 6, r * 1.08, r * 0.80, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#4f8564';
    ctx.strokeStyle = '#1f3e2e';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(tx, ty, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#7db58d';
    ctx.beginPath();
    ctx.arc(tx - r * 0.24, ty - r * 0.22, r * 0.54, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBasaltCluster(ctx, cx, cy, count, rng) {
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + rng() * 0.8;
    const dist = i === 0 ? 0 : 12 + rng() * 14;
    const tx = cx + Math.cos(ang) * dist;
    const ty = cy + Math.sin(ang) * dist * 0.85;
    const r = 9 + rng() * 6;

    ctx.fillStyle = 'rgba(18, 12, 10, 0.38)';
    ctx.beginPath();
    ctx.ellipse(tx + 5, ty + 6, r * 1.05, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#3c363a';
    ctx.strokeStyle = '#1a1517';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.3;
      const rr = k % 2 === 0 ? r : r * 0.78;
      const px = tx + Math.cos(a) * rr;
      const py = ty + Math.sin(a) * rr;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(249, 115, 22, 0.22)';
    ctx.beginPath();
    ctx.arc(tx - r * 0.18, ty - r * 0.18, r * 0.38, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFrostPineCluster(ctx, cx, cy, count, rng) {
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + rng() * 0.8;
    const d = i === 0 ? 0 : 14 + rng() * 16;
    const tx = cx + Math.cos(ang) * d;
    const ty = cy + Math.sin(ang) * d * 0.85;
    const r = 10 + rng() * 6;

    // Cool blue-slate snow shadow
    ctx.fillStyle = 'rgba(72, 92, 114, 0.28)';
    ctx.beginPath();
    ctx.ellipse(tx + 5, ty + 7, r * 0.96, r * 0.66, 0, 0, Math.PI * 2);
    ctx.fill();

    // Snow-dusted pine tiers
    const tiers = [
      { rad: r,        col: '#2b4744', ink: '#18282a' },
      { rad: r * 0.72, col: '#456f6c', ink: '#1d3233' },
      { rad: r * 0.44, col: '#e6f1f7', ink: '#607a8e' },
    ];
    for (const tier of tiers) {
      ctx.fillStyle = tier.col;
      ctx.strokeStyle = tier.ink;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      const spikes = 7;
      for (let k = 0; k < spikes * 2; k++) {
        const a = (k / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
        const rr = k % 2 === 0 ? tier.rad : tier.rad * 0.60;
        const px = tx + Math.cos(a) * rr;
        const py = ty + Math.sin(a) * rr;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
}

function drawCliffs(ctx, cliffs, rng) {
  const waterRects = cliffs.filter((c) => (c.kind || 'cliff') === 'water');
  const inAnyWater = (px, py) => {
    for (const w of waterRects) {
      if (px >= w.x && px <= w.x + w.w && py >= w.y && py <= w.y + w.h) return true;
    }
    return false;
  };

  for (const c of cliffs) {
    ctx.save();
    const kind = c.kind || 'cliff';

    if (kind === 'water') {
      const grad = ctx.createLinearGradient(c.x, c.y, c.x, c.y + c.h);
      grad.addColorStop(0, '#1e4d63');
      grad.addColorStop(0.5, '#2b6a84');
      grad.addColorStop(1, '#1a4458');
      ctx.fillStyle = grad;
      ctx.fillRect(c.x, c.y, c.w, c.h);

      // Subtle shimmering water ripples (clipped to water rect)
      ctx.save();
      ctx.beginPath();
      ctx.rect(c.x, c.y, c.w, c.h);
      ctx.clip();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.26)';
      ctx.lineWidth = 1.6;
      const rows = Math.max(2, Math.floor(c.h / 26));
      for (let r = 0; r < rows; r++) {
        const ry = c.y + 14 + r * 24;
        for (let wx = c.x + 18; wx < c.x + c.w - 30; wx += 48 + rng() * 34) {
          const len = 18 + rng() * 22;
          ctx.beginPath();
          ctx.moveTo(wx, ry);
          ctx.quadraticCurveTo(wx + len * 0.5, ry - 3, wx + len, ry);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Stroke only exposed bank edges so joined river pools have no interior grid seam
      ctx.strokeStyle = '#14303e';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      const step = 6;
      for (const [ey, ny] of [[c.y, -2], [c.y + c.h, 2]]) {
        let on = false;
        for (let px = c.x; px < c.x + c.w; px += step) {
          const xEnd = Math.min(c.x + c.w, px + step);
          if (!inAnyWater((px + xEnd) * 0.5, ey + ny)) {
            if (!on) { ctx.moveTo(px, ey); on = true; }
            ctx.lineTo(xEnd, ey);
          } else on = false;
        }
      }
      for (const [ex, nx] of [[c.x, -2], [c.x + c.w, 2]]) {
        let on = false;
        for (let py = c.y; py < c.y + c.h; py += step) {
          const yEnd = Math.min(c.y + c.h, py + step);
          if (!inAnyWater(ex + nx, (py + yEnd) * 0.5)) {
            if (!on) { ctx.moveTo(ex, py); on = true; }
            ctx.lineTo(ex, yEnd);
          } else on = false;
        }
      }
      ctx.stroke();
      ctx.restore();
      continue;
    }

    if (kind === 'lava') {
      const grad = ctx.createRadialGradient(
        c.x + c.w * 0.5, c.y + c.h * 0.5, 16,
        c.x + c.w * 0.5, c.y + c.h * 0.5, Math.max(c.w, c.h) * 0.72,
      );
      grad.addColorStop(0, '#fb923c');
      grad.addColorStop(0.55, '#dc3b14');
      grad.addColorStop(1, '#7c1d0c');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#241918';
      ctx.lineWidth = 3;
      const lavaPts = [];
      if (c.edge === 'top') {
        lavaPts.push([c.x, c.y], [c.x + c.w, c.y], [c.x + c.w, c.y + c.h - 14]);
        const steps = Math.max(4, Math.floor(c.w / 46));
        for (let i = steps; i >= 0; i--) {
          lavaPts.push([c.x + (i / steps) * c.w, c.y + c.h - 8 + (rng() - 0.5) * 18]);
        }
      } else {
        lavaPts.push([c.x, c.y + c.h], [c.x + c.w, c.y + c.h], [c.x + c.w, c.y + 14]);
        const steps = Math.max(4, Math.floor(c.w / 46));
        for (let i = steps; i >= 0; i--) {
          lavaPts.push([c.x + (i / steps) * c.w, c.y + 8 + (rng() - 0.5) * 18]);
        }
      }
      const traceLavaPath = () => {
        ctx.beginPath();
        lavaPts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
        ctx.closePath();
      };
      traceLavaPath();
      ctx.fill();
      ctx.save();
      ctx.clip();

      // Bright yellow-orange magma veins + cooled basalt crust plates (strictly inside pit)
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 6; i++) {
        const vx = c.x + 28 + rng() * (c.w - 56);
        const vy = c.y + 24 + rng() * (c.h - 48);
        ctx.beginPath();
        ctx.moveTo(vx - 18, vy - 6);
        ctx.lineTo(vx, vy + 4);
        ctx.lineTo(vx + 22, vy - 5);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(42, 30, 28, 0.65)';
      for (let i = 0; i < 5; i++) {
        const rx = c.x + 24 + rng() * (c.w - 56);
        const ry = c.y + 18 + rng() * (c.h - 40);
        ctx.beginPath();
        ctx.ellipse(rx, ry, 14 + rng() * 14, 7 + rng() * 7, rng() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      traceLavaPath();
      ctx.stroke();
      ctx.restore();
      continue;
    }

    // Default rocky cliff crag polygon
    ctx.fillStyle = '#7e837c';
    ctx.strokeStyle = '#2c2f2c';
    ctx.lineWidth = 2;
    const cliffPts = [];
    if (c.edge === 'top') {
      cliffPts.push([c.x, c.y], [c.x + c.w, c.y]);
      const steps = Math.max(5, Math.floor(c.w / 48));
      for (let i = steps; i >= 0; i--) {
        cliffPts.push([c.x + (i / steps) * c.w, c.y + c.h - 10 + (rng() - 0.5) * 26]);
      }
    } else {
      cliffPts.push([c.x, c.y + c.h], [c.x + c.w, c.y + c.h]);
      const steps = Math.max(5, Math.floor(c.w / 48));
      for (let i = steps; i >= 0; i--) {
        cliffPts.push([c.x + (i / steps) * c.w, c.y + 12 + (rng() - 0.5) * 26]);
      }
    }
    const traceCliffPath = () => {
      ctx.beginPath();
      cliffPts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.closePath();
    };
    traceCliffPath();
    ctx.fill();
    ctx.save();
    ctx.clip();

    // Faceted highlights (clipped cleanly inside the crag boundary)
    ctx.fillStyle = 'rgba(225, 232, 224, 0.22)';
    for (let i = 0; i < 6; i++) {
      const rx = c.x + 20 + rng() * (c.w - 40);
      const ry = c.y + 12 + rng() * (c.h - 24);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + 28, ry - 8);
      ctx.lineTo(rx + 42, ry + 12);
      ctx.lineTo(rx + 12, ry + 16);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    traceCliffPath();
    ctx.stroke();
    ctx.restore();
  }
}

function getBiomePalette(biome) {
  if (biome === 'highlands') {
    return {
      bgTop: '#9aa476',
      bgBot: '#869165',
      mottleA: 'rgba(130, 145, 96, 0.20)',
      mottleB: 'rgba(176, 180, 134, 0.16)',
      road: '#b7a885',
      roadEdge: 'rgba(92, 82, 58, 0.26)',
      courtyard: '#a89f87',
      cobble: '#c0b8a4',
      wallTop: '#b7b9b2',
      wallFace: '#8b8f89',
      merlon: '#caccc5',
      towerTop: '#c4c6bf',
      keepRoof: '#aeb2ab',
      keepWall: '#7f837d',
      ink: '#2a2a26',
    };
  }
  if (biome === 'river') {
    return {
      bgTop: '#8da989',
      bgBot: '#779575',
      mottleA: 'rgba(110, 145, 108, 0.22)',
      mottleB: 'rgba(165, 188, 150, 0.16)',
      road: '#c5b89a',
      roadEdge: 'rgba(72, 68, 52, 0.28)',
      courtyard: '#bcb59d',
      cobble: '#d1cbb6',
      wallTop: '#c7cdd0',
      wallFace: '#8d979d',
      merlon: '#d8dde0',
      towerTop: '#d0d6d9',
      keepRoof: '#bcc3c7',
      keepWall: '#818b91',
      ink: '#212b32',
    };
  }
  if (biome === 'volcanic') {
    return {
      bgTop: '#564947',
      bgBot: '#433837',
      mottleA: 'rgba(34, 26, 26, 0.26)',
      mottleB: 'rgba(105, 84, 74, 0.18)',
      road: '#786359',
      roadEdge: 'rgba(24, 16, 14, 0.34)',
      courtyard: '#6e6460',
      cobble: '#867b77',
      wallTop: '#928f96',
      wallFace: '#5e5a63',
      merlon: '#a8a4ac',
      towerTop: '#9d9aa2',
      keepRoof: '#848088',
      keepWall: '#514d55',
      ink: '#1a1518',
    };
  }
  if (biome === 'frost') {
    return {
      bgTop: '#dce6ee',
      bgBot: '#c6d5e2',
      mottleA: 'rgba(155, 178, 198, 0.12)',
      mottleB: 'rgba(248, 252, 255, 0.16)',
      road: '#bfb8a8',
      roadEdge: 'rgba(104, 118, 132, 0.28)',
      courtyard: '#aebbc6',
      cobble: '#cedae3',
      wallTop: '#c2ccd4',
      wallFace: '#7c8b98',
      merlon: '#dce5ec',
      towerTop: '#cfd8e0',
      keepRoof: '#b5c1cb',
      keepWall: '#6f7e8b',
      ink: '#1e2730',
    };
  }
  return {
    bgTop: '#dfd2a8',
    bgBot: '#d2c295',
    mottleA: 'rgba(182, 165, 118, 0.22)',
    mottleB: 'rgba(235, 226, 188, 0.18)',
    road: '#c8b484',
    roadEdge: 'rgba(130, 112, 74, 0.24)',
    courtyard: '#c8bc9d',
    cobble: '#d4cab0',
    wallTop: '#c3beb0',
    wallFace: '#999486',
    merlon: '#d4cfc1',
    towerTop: '#cec9bb',
    keepRoof: '#b9b4a6',
    keepWall: '#8b8678',
    ink: '#2d2820',
  };
}

/**
 * Bakes the static biome terrain, roads, scenic foliage, courtyard cobbles,
 * intact castle walls, staircases, watchtowers, gatehouses, and Keep onto an offscreen canvas.
 */
export function bakeCastleBase(castle, scale = 2) {
  const off = document.createElement('canvas');
  off.width = Math.round(WORLD_W * scale);
  off.height = Math.round(WORLD_H * scale);
  const ctx = off.getContext('2d');
  ctx.scale(scale, scale);

  const rng = mulberry32(castle.seed);
  const pal = getBiomePalette(castle.biome);

  // 1. Base parchment / highland gradient
  const bg = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  bg.addColorStop(0, pal.bgTop);
  bg.addColorStop(1, pal.bgBot);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // 2. Painterly mottle blobs (matching Aquila & Phalanx parchment texture)
  for (let i = 0; i < 420; i++) {
    const x = rng() * WORLD_W;
    const y = rng() * WORLD_H;
    const r = 18 + rng() * 44;
    ctx.fillStyle = rng() < 0.5 ? pal.mottleA : pal.mottleB;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Dirt Approach Roads & Wooden Causeway Bridges (bridges sit cleanly over road ends)
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const road of castle.approachRoads) {
    // Soft road border
    ctx.strokeStyle = pal.roadEdge;
    ctx.lineWidth = 34;
    ctx.beginPath();
    road.waypoints.forEach((p, idx) => idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.stroke();

    // Inner packed earth
    ctx.strokeStyle = pal.road;
    ctx.lineWidth = 26;
    ctx.beginPath();
    road.waypoints.forEach((p, idx) => idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.stroke();
  }
  ctx.restore();
  if (castle.bridges && castle.bridges.length) {
    ctx.save();
    for (const b of castle.bridges) {
      ctx.fillStyle = 'rgba(20, 26, 32, 0.30)';
      ctx.fillRect(b.x + 2, b.y + 4, b.w, b.h + 2);
      ctx.fillStyle = '#6c4d2d';
      ctx.strokeStyle = '#2b1d0f';
      ctx.lineWidth = 2;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = 'rgba(32, 20, 10, 0.45)';
      ctx.lineWidth = 1.2;
      for (let px = b.x + 12; px < b.x + b.w; px += 14) {
        ctx.beginPath();
        ctx.moveTo(px, b.y + 2);
        ctx.lineTo(px, b.y + b.h - 2);
        ctx.stroke();
      }
      // Side stringer rails on bridge deck
      ctx.fillStyle = '#4f361e';
      ctx.fillRect(b.x, b.y, b.w, 4);
      ctx.fillRect(b.x, b.y + b.h - 4, b.w, 4);
    }
    ctx.restore();
  }

  // 4. Scattered small stones & grass tufts on outer map
  for (let i = 0; i < 95; i++) {
    const x = rng() * WORLD_W;
    const y = rng() * WORLD_H;
    if (isInOuterFootprint(castle, x, y, 24)) continue;
    ctx.fillStyle = 'rgba(92, 86, 70, 0.32)';
    ctx.beginPath();
    ctx.ellipse(x, y, 2.5 + rng() * 3.5, 1.8 + rng() * 2.5, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Castle Ground Drop Shadow (supports compound footprints + 2.5D south facade)
  ctx.fillStyle = 'rgba(38, 32, 22, 0.26)';
  for (const o of getOuterRects(castle)) {
    ctx.fillRect(o.x + 10, o.y + 12, o.w, o.h + WALL_FACE_H);
  }

  // 6. Inner Courtyard + Cobblestone Plaza (supports compound courtyards)
  const cy = castle.courtyard;
  const courtRects = getCourtyardRects(castle);
  ctx.fillStyle = pal.courtyard;
  for (const cr of courtRects) {
    ctx.fillRect(cr.x, cr.y, cr.w, cr.h);
  }

  // Cobble paths from Keep toward walls/gates
  const k = castle.keep;
  const kcx = k.x + k.w * 0.5;
  const kcy = k.y + k.h * 0.5;
  ctx.save();
  ctx.beginPath();
  for (const cr of courtRects) {
    ctx.rect(cr.x + 2, cr.y + 2, cr.w - 4, cr.h - 4);
  }
  ctx.clip();
  for (let i = 0; i < 420; i++) {
    const px = cy.x + rng() * cy.w;
    const py = cy.y + rng() * cy.h;
    const nearCross = Math.abs(px - kcx) < 54 || Math.abs(py - kcy) < 42 || Math.hypot(px - kcx, py - kcy) < 115;
    if (!nearCross && rng() > 0.25) continue;
    ctx.fillStyle = rng() < 0.5 ? pal.cobble : 'rgba(130, 122, 104, 0.45)';
    ctx.strokeStyle = 'rgba(65, 58, 45, 0.25)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(px, py, 4 + rng() * 5, 3 + rng() * 3.5, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // 6b. Interior Courtyard North Wall Vertical Masonry Faces
  for (const cr of courtRects) {
    drawExposedHorizontalBand(
      ctx, cr.x, cr.x + cr.w, cr.y, INNER_NORTH_FACE_H,
      (mx) => !isInCourtyardArea(castle, mx, cr.y - 2, 0),
      pal, rng,
    );
  }

  // 7. Interior Stone Staircases
  for (const s of castle.stairs) {
    ctx.save();
    // Stair shadow
    ctx.fillStyle = 'rgba(35, 30, 22, 0.25)';
    ctx.fillRect(s.x + 3, s.y + 4, s.w, s.h);
    // Stair body
    ctx.fillStyle = pal.wallTop;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 1.8;
    ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.strokeRect(s.x, s.y, s.w, s.h);
    // Individual steps (darker toward bottom landing)
    const steps = 8;
    const isVert = s.ascendDir === 'up' || s.ascendDir === 'down';
    if (isVert) {
      const stepH = s.h / steps;
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const sy = s.ascendDir === 'up' ? s.y + t * s.h : s.y + (1 - t) * s.h;
        ctx.fillStyle = `rgba(38, 34, 28, ${0.06 + t * 0.24})`;
        ctx.fillRect(s.x + 2, Math.min(sy, sy + (s.ascendDir === 'up' ? stepH : -stepH)), s.w - 4, stepH);
        ctx.strokeStyle = 'rgba(42, 36, 28, 0.55)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(s.x + 1, sy);
        ctx.lineTo(s.x + s.w - 1, sy);
        ctx.stroke();
      }
      // Stone curb along inner courtyard-facing edge
      const railOnRight = s.x < WORLD_W * 0.5;
      const rx = railOnRight ? s.x + s.w - 5 : s.x;
      ctx.fillStyle = pal.wallFace;
      ctx.fillRect(rx, s.y, 5, s.h);
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(rx, s.y, 5, s.h);
    } else {
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const sx = s.ascendDir === 'left' ? s.x + t * s.w : s.x + (1 - t) * s.w;
        ctx.fillStyle = `rgba(38, 34, 28, ${0.06 + t * 0.24})`;
        ctx.fillRect(Math.min(sx, sx + (s.ascendDir === 'left' ? s.w / steps : -s.w / steps)), s.y + 2, s.w / steps, s.h - 4);
        ctx.strokeStyle = 'rgba(42, 36, 28, 0.55)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(sx, s.y + 1);
        ctx.lineTo(sx, s.y + s.h - 1);
        ctx.stroke();
      }
      // Parapet stone railing along inner edge
      ctx.fillStyle = pal.wallFace;
      ctx.fillRect(s.x, s.y + s.h - 5, s.w, 5);
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(s.x, s.y + s.h - 5, s.w, 5);
    }
    ctx.restore();
  }

  // 8. Walkable Outer Ramparts (2.5D vertical outer masonry face + seamless flat stone walkway)
  for (const o of getOuterRects(castle)) {
    drawExposedHorizontalBand(
      ctx, o.x, o.x + o.w, o.y + o.h, WALL_FACE_H,
      (mx) => !isInOuterFootprint(castle, mx, o.y + o.h + 2, 0),
      pal, rng,
    );
  }
  for (const r of castle.ramparts) {
    ctx.save();
    ctx.fillStyle = pal.wallTop;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    drawStoneBlocks(ctx, r.x, r.y, r.w, r.h, r.side === 'N' || r.side === 'S', rng, pal.wallTop);
    ctx.restore();
  }
  strokeCompoundRampartEdges(ctx, castle, pal);
  for (const r of castle.ramparts) {
    drawCrenellations(ctx, r.x, r.y, r.w, r.h, r.side, pal, castle);
  }

  // 9. Intact Gatehouses (wooden portcullis arch + twin flanking turrets if flagged)
  for (const seg of castle.segments) {
    if (seg.kind !== 'gate') continue;
    ctx.save();
    // Stone gatehouse frame
    ctx.fillStyle = pal.merlon;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2.2;
    ctx.fillRect(seg.x, seg.y, seg.w, seg.h);
    ctx.strokeRect(seg.x, seg.y, seg.w, seg.h);

    // Heavy iron-bound wooden gate doors
    ctx.fillStyle = '#6c492b';
    ctx.strokeStyle = '#2a1b0e';
    ctx.lineWidth = 1.8;
    const isHoriz = seg.side === 'N' || seg.side === 'S';
    if (isHoriz) {
      const gx = seg.x + seg.w * 0.24;
      const gw = seg.w * 0.52;
      if (seg.side === 'S') {
        // Murder-hole / portcullis grate on the gatehouse roof walkway
        ctx.fillStyle = '#332b22';
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 1.4;
        ctx.fillRect(gx + 6, seg.y + seg.h - 15, gw - 12, 8);
        ctx.strokeRect(gx + 6, seg.y + seg.h - 15, gw - 12, 8);
        ctx.strokeStyle = '#6c737a';
        ctx.lineWidth = 1.1;
        for (let bx = gx + 10; bx < gx + gw - 7; bx += 6) {
          ctx.beginPath();
          ctx.moveTo(bx, seg.y + seg.h - 15);
          ctx.lineTo(bx, seg.y + seg.h - 7);
          ctx.stroke();
        }

        // Arched iron-bound double gate doors on the vertical South masonry facade
        const dy = seg.y + seg.h + WALL_FACE_H - 1;
        const doorMid = gx + gw * 0.5;
        const archR = Math.min(11, gw * 0.22);
        const topY = seg.y + seg.h + 2;
        ctx.fillStyle = '#6c492b';
        ctx.strokeStyle = '#2a1b0e';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(gx, dy);
        ctx.lineTo(gx, topY + archR * 0.5);
        ctx.quadraticCurveTo(doorMid, topY - 2, gx + gw, topY + archR * 0.5);
        ctx.lineTo(gx + gw, dy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(doorMid, topY + 1);
        ctx.lineTo(doorMid, dy);
        ctx.moveTo(gx + 1, topY + 6);
        ctx.lineTo(gx + gw - 1, topY + 6);
        ctx.moveTo(gx + 1, topY + 11);
        ctx.lineTo(gx + gw - 1, topY + 11);
        ctx.stroke();
      } else {
        const gy = seg.y + 2;
        ctx.fillRect(gx, gy, gw, 14);
        ctx.strokeRect(gx, gy, gw, 14);
        // Gate double-door seam & iron straps
        ctx.beginPath();
        ctx.moveTo(gx + gw * 0.5, gy);
        ctx.lineTo(gx + gw * 0.5, gy + 14);
        ctx.moveTo(gx, gy + 5);
        ctx.lineTo(gx + gw, gy + 5);
        ctx.moveTo(gx, gy + 10);
        ctx.lineTo(gx + gw, gy + 10);
        ctx.stroke();
      }

      if (seg.hasTurrets) {
        for (const tx of [seg.x + 8, seg.x + seg.w - 8]) {
          const ty = seg.y + seg.h * 0.52;
          ctx.fillStyle = 'rgba(32, 26, 18, 0.24)';
          ctx.beginPath();
          ctx.arc(tx + 2, ty + 4.5, 16.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = pal.wallFace;
          ctx.strokeStyle = pal.ink;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(tx - 16, ty);
          ctx.lineTo(tx - 16, ty + 3);
          ctx.arc(tx, ty + 3, 16, Math.PI, 0, true);
          ctx.lineTo(tx + 16, ty);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = pal.towerTop;
          ctx.strokeStyle = pal.ink;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(tx, ty, 16, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = 'rgba(42,36,28,0.35)';
          ctx.beginPath();
          ctx.arc(tx, ty, 10, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    } else {
      const gy = seg.y + seg.h * 0.24;
      const gh = seg.h * 0.52;
      const gx = seg.side === 'W' ? seg.x + 2 : seg.x + seg.w - 16;
      ctx.fillRect(gx, gy, 14, gh);
      ctx.strokeRect(gx, gy, 14, gh);
      ctx.beginPath();
      ctx.moveTo(gx, gy + gh * 0.5);
      ctx.lineTo(gx + 14, gy + gh * 0.5);
      ctx.moveTo(gx + 5, gy);
      ctx.lineTo(gx + 5, gy + gh);
      ctx.moveTo(gx + 10, gy);
      ctx.lineTo(gx + 10, gy + gh);
      ctx.stroke();

      if (seg.hasTurrets) {
        for (const ty of [seg.y + 8, seg.y + seg.h - 8]) {
          const tx = seg.x + seg.w * 0.48;
          ctx.fillStyle = 'rgba(32, 26, 18, 0.24)';
          ctx.beginPath();
          ctx.arc(tx + 2, ty + 4.5, 17.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = pal.wallFace;
          ctx.strokeStyle = pal.ink;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(tx - 17, ty);
          ctx.lineTo(tx - 17, ty + 3);
          ctx.arc(tx, ty + 3, 17, Math.PI, 0, true);
          ctx.lineTo(tx + 17, ty);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = pal.towerTop;
          ctx.strokeStyle = pal.ink;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(tx, ty, 17, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = 'rgba(42,36,28,0.35)';
          ctx.beginPath();
          ctx.arc(tx, ty, 11, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  // 10. Round Watchtowers (elevation-aware 2.5D drum height + crenellated roof deck)
  const onRampartDeck = (px, py) => isInOuterFootprint(castle, px, py, 0) && !isInCourtyardArea(castle, px, py, 0);
  const TOWER_OVER_WALL_H = 3.5;

  for (const t of castle.towers) {
    ctx.save();
    // Sample the lower-rim drop across the southern arc so portions resting over elevated
    // ramparts drop ~3.5px above the wall deck, while outer/courtyard drops keep full 12px height.
    const N = 96;
    const rimDrops = [];
    for (let i = 0; i <= N; i++) {
      const a = Math.PI * (1 - i / N); // PI (left) -> PI/2 (bottom) -> 0 (right)
      const px = t.x + Math.cos(a) * t.r;
      const py = t.y + Math.sin(a) * t.r;
      const drop = onRampartDeck(px, py + 2.5) ? TOWER_OVER_WALL_H : TOWER_FACE_H;
      rimDrops.push({ px, py, drop });
    }
    const drawDrumPath = (ox = 0, oy = 0) => {
      ctx.beginPath();
      ctx.moveTo(t.x - t.r + ox, t.y + oy);
      for (let i = 0; i < rimDrops.length; i++) {
        const pt = rimDrops[i];
        ctx.lineTo(pt.px + ox, pt.py + pt.drop + oy);
      }
      ctx.lineTo(t.x + t.r + ox, t.y + oy);
      ctx.closePath();
    };

    // Elevation-aware drop shadow underneath the drum skirt
    ctx.fillStyle = 'rgba(32, 26, 18, 0.28)';
    drawDrumPath(5, 5);
    ctx.fill();

    // 2.5D vertical stone drum extending downward below tower rim
    drawDrumPath(0, 0);
    ctx.fillStyle = pal.wallFace;
    ctx.fill();

    ctx.save();
    drawDrumPath(0, 0);
    ctx.clip();
    const drumGrad = ctx.createLinearGradient(t.x - t.r, 0, t.x + t.r, 0);
    drumGrad.addColorStop(0, 'rgba(255, 252, 240, 0.08)');
    drumGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.02)');
    drumGrad.addColorStop(1, 'rgba(18, 14, 10, 0.28)');
    ctx.fillStyle = drumGrad;
    ctx.fillRect(t.x - t.r, t.y, t.r * 2, t.r + TOWER_FACE_H);
    ctx.strokeStyle = 'rgba(42, 36, 28, 0.28)';
    ctx.lineWidth = 1;
    for (let sx = t.x - t.r + 10; sx < t.x + t.r - 4; sx += 12) {
      ctx.beginPath();
      ctx.moveTo(sx, t.y);
      ctx.lineTo(sx, t.y + t.r + TOWER_FACE_H);
      ctx.stroke();
    }
    ctx.restore();

    drawDrumPath(0, 0);
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Outer stone cylinder rim
    ctx.fillStyle = pal.wallFace;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Flat inner circular roof deck
    ctx.fillStyle = pal.towerTop;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r - 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(42, 36, 28, 0.45)';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Radial merlon crenellations around tower rim
    const merlons = Math.round(t.r * 0.36);
    ctx.fillStyle = pal.merlon;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 1.2;
    for (let i = 0; i < merlons; i++) {
      const a = (i / merlons) * Math.PI * 2;
      ctx.save();
      ctx.translate(t.x + Math.cos(a) * (t.r - 3.5), t.y + Math.sin(a) * (t.r - 3.5));
      ctx.rotate(a);
      ctx.fillRect(-3.5, -4.5, 7, 9);
      ctx.strokeRect(-3.5, -4.5, 7, 9);
      ctx.restore();
    }
    ctx.restore();
  }

  // 11. Central Stone Keep
  ctx.save();
  // Drop shadow
  ctx.fillStyle = 'rgba(32, 26, 18, 0.32)';
  ctx.fillRect(k.x + 8, k.y + 10, k.w, k.h);
  // Lower wall front facade (gives crisp 2.5D height)
  ctx.fillStyle = pal.keepWall;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2.2;
  ctx.fillRect(k.x, k.y + k.h - 24, k.w, 24);
  ctx.strokeRect(k.x, k.y + k.h - 24, k.w, 24);

  // Keep roof deck
  ctx.fillStyle = pal.keepRoof;
  ctx.fillRect(k.x, k.y, k.w, k.h - 22);
  drawStoneBlocks(ctx, k.x + 4, k.y + 4, k.w - 8, k.h - 30, true, rng, pal.keepRoof);
  ctx.strokeRect(k.x, k.y, k.w, k.h - 22);
  drawCrenellations(ctx, k.x, k.y, k.w, k.h - 22, 'N', pal);
  drawCrenellations(ctx, k.x, k.y, k.w, k.h - 22, 'S', pal);

  // Arched wooden Keep spawn door on south face
  const dx = k.x + k.w * 0.5;
  const dy = k.y + k.h;
  ctx.fillStyle = '#5c3c22';
  ctx.strokeStyle = '#25170c';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(dx - 11, dy);
  ctx.lineTo(dx - 11, dy - 13);
  ctx.arc(dx, dy - 13, 11, Math.PI, 0);
  ctx.lineTo(dx + 11, dy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Arrow slits on Keep front wall
  ctx.fillStyle = '#2b241d';
  ctx.fillRect(k.x + 18, dy - 16, 4, 9);
  ctx.fillRect(k.x + k.w - 22, dy - 16, 4, 9);
  ctx.restore();

  // 12. Scenic Trees & Rocky Highland Crags
  if (castle.cliffs && castle.cliffs.length) {
    drawCliffs(ctx, castle.cliffs, rng);
  }
  for (const grove of castle.scenicTrees) {
    if (castle.biome === 'highlands') {
      drawPineCluster(ctx, grove.x, grove.y, grove.count, rng);
    } else if (castle.biome === 'river') {
      drawWillowCluster(ctx, grove.x, grove.y, grove.count, rng);
    } else if (castle.biome === 'volcanic') {
      drawBasaltCluster(ctx, grove.x, grove.y, grove.count, rng);
    } else if (castle.biome === 'frost') {
      drawFrostPineCluster(ctx, grove.x, grove.y, grove.count, rng);
    } else {
      drawOliveCluster(ctx, grove.x, grove.y, grove.count, rng);
    }
  }

  // 13. Subtle parchment vignette around edges
  const vig = ctx.createRadialGradient(WORLD_W * 0.5, WORLD_H * 0.5, WORLD_W * 0.34, WORLD_W * 0.5, WORLD_H * 0.5, WORLD_W * 0.62);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(38, 30, 18, 0.24)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  return off;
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
  const grad = ctx.createRadialGradient(x, y, radius * 0.35, x, y, radius);
  grad.addColorStop(0, rallyActive ? 'rgba(255, 224, 118, 0.24)' : 'rgba(252, 224, 128, 0.10)');
  grad.addColorStop(0.82, rallyActive ? 'rgba(255, 214, 96, 0.34)' : 'rgba(248, 216, 112, 0.20)');
  grad.addColorStop(1, 'rgba(255, 232, 140, 0.0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();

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
