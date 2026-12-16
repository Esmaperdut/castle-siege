// js/woodcutTerrain.js
// "Ironwood Woodcut" renderer for the five maps and castles, matching the woodcut units:
// flat colour fields, ink outlines, diagonal hatching for shadows, one stone/roof per castle.
// Uses exactly the same castle geometry as js/terrain.js, so bakeWoodcutBase is a drop-in
// replacement for bakeCastleBase (selected by the art style toggle, see js/artStyle.js).
// The layout proposals live only in tests/woodcut-terrain.js.

import {
  WORLD_W, WORLD_H, WALL_FACE_H, INNER_NORTH_FACE_H, towerDrumH,
  getOuterRects, getCourtyardRects, isInOuterFootprint, isInCourtyardArea,
} from './castles.js';
import { mulberry32 } from './terrain.js';

const TAU = Math.PI * 2;
const INK = '#17110a';
const OR = '#c9a227';
const AZURE = '#2c4b80';
const GULES = '#9e2b1d';

// ------------------------------------------------------------------ palettes (one stone per castle)
const PAL = {
  plains: {
    ground: '#dccb98', ground2: '#cfbb84', ground3: '#e6d8ac', tuft: '#7d6a35',
    road: '#c7a66b', roadEdge: '#8f7140',
    court: '#cdb98d', flag: '#dccfae', flagD: '#bfae88',
    stone: '#d8c8a0', stoneL: '#e8dcbc', stoneD: '#b7a47c', face: '#a99470',
    roof: '#a5532f', roofL: '#c06a42', wood: '#7a5530', woodL: '#a0784a',
    leaf: '#8a9a4c', leafD: '#66753a',
  },
  highlands: {
    ground: '#a6ad7b', ground2: '#959e6c', ground3: '#b5bb8a', tuft: '#4e5a2e',
    road: '#bba47a', roadEdge: '#7d6c4a',
    court: '#aca386', flag: '#bfbcab', flagD: '#9f9b88',
    stone: '#adafa8', stoneL: '#c5c7c0', stoneD: '#8f918a', face: '#7b7e78',
    roof: '#4b5562', roofL: '#5f6b79', wood: '#6b4a2a', woodL: '#8f6a42',
    leaf: '#46664a', leafD: '#2f4a35', rock: '#8b8d86', rockL: '#a8aaa2', rockD: '#64665f',
  },
  river: {
    ground: '#a3b98f', ground2: '#93ab80', ground3: '#b3c69d', tuft: '#4b6640',
    road: '#cdb88e', roadEdge: '#8a7754',
    court: '#c6bda2', flag: '#dad6c8', flagD: '#bab5a4',
    stone: '#dbdacf', stoneL: '#ebeae2', stoneD: '#bcbbb0', face: '#a3a69f',
    roof: '#3d5c7c', roofL: '#517494', wood: '#6e4c2a', woodL: '#94704a',
    leaf: '#7f9d5a', leafD: '#5b7a40', water: '#4f8395', waterD: '#3a6676', waterL: '#a9d0d6',
  },
  volcanic: {
    ground: '#5d4d47', ground2: '#504139', ground3: '#6b5a52', tuft: '#2a1f1c',
    road: '#806a5c', roadEdge: '#2e2420',
    court: '#665a55', flag: '#7d726e', flagD: '#5f5551',
    stone: '#7a757d', stoneL: '#928d95', stoneD: '#5f5a63', face: '#4b4650',
    roof: '#3a2c2c', roofL: '#523d3a', wood: '#4f3520', woodL: '#6e4c30',
    leaf: '#3b3438', leafD: '#2a2428', lava: '#e5622a', lavaL: '#f7b545', crust: '#2b201d',
  },
  frost: {
    ground: '#e4ebf0', ground2: '#d3dee7', ground3: '#f1f5f8', tuft: '#8aa0b2',
    road: '#cbc1ae', roadEdge: '#8d8676',
    court: '#d6dfe6', flag: '#c7cfd6', flagD: '#a9b3bc',
    stone: '#c3cbd2', stoneL: '#dbe2e8', stoneD: '#a3adb6', face: '#828f9b',
    roof: '#526579', roofL: '#687d93', wood: '#6b4a2e', woodL: '#8f6a48',
    leaf: '#3f5e57', leafD: '#2b4640', ice: '#b9d3e2', iceD: '#8fb1c6',
  },
};

// ------------------------------------------------------------------ drawing helpers
function trace(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
}
function inkPoly(ctx, pts, fill, lw = 1.6, ink = INK) {
  trace(ctx, pts);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (lw > 0) { ctx.lineJoin = 'miter'; ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.stroke(); ctx.lineJoin = 'round'; }
}
function rectPts(x, y, w, h) { return [x, y, x + w, y, x + w, y + h, x, y + h]; }
function blob(cx, cy, r, n, rng, jit = 0.25, squash = 1) {
  const pts = [];
  const a0 = rng() * TAU;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * TAU;
    const rr = r * (1 - jit + rng() * jit * 2);
    pts.push(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * squash);
  }
  return pts;
}
/** Clip a polygon to x >= minX (keepRight) or x <= maxX. */
function clipX(pts, xv, keepRight) {
  const out = [];
  const n = pts.length / 2;
  const inside = (x) => (keepRight ? x >= xv : x <= xv);
  for (let i = 0; i < n; i++) {
    const ax = pts[i * 2], ay = pts[i * 2 + 1];
    const j = (i + 1) % n;
    const bx = pts[j * 2], by = pts[j * 2 + 1];
    const aIn = inside(ax), bIn = inside(bx);
    if (aIn) out.push(ax, ay);
    if (aIn !== bIn) out.push(xv, ay + (by - ay) * ((xv - ax) / (bx - ax)));
  }
  return out;
}
const hp = [];
/** Engraved diagonal hatch inside any simple polygon (no clip region). d=+1 '/', d=-1 '\'. */
function hatch(ctx, pts, gap = 2.4, alpha = 0.35, d = 1, lw = 0.7, color = '23, 17, 10') {
  if (!pts || pts.length < 6) return;
  const n = pts.length / 2;
  let cMin = Infinity, cMax = -Infinity;
  for (let i = 0; i < n; i++) {
    const c = pts[i * 2] + d * pts[i * 2 + 1];
    if (c < cMin) cMin = c;
    if (c > cMax) cMax = c;
  }
  ctx.beginPath();
  for (let c = Math.ceil(cMin / gap) * gap; c < cMax; c += gap) {
    hp.length = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const ax = pts[i * 2], ay = pts[i * 2 + 1], bx = pts[j * 2], by = pts[j * 2 + 1];
      const fa = ax + d * ay - c, fb = bx + d * by - c;
      if ((fa < 0) !== (fb < 0)) hp.push(ay + (by - ay) * (fa / (fa - fb)));
    }
    if (hp.length < 2) continue;
    hp.sort((p1, p2) => p1 - p2);
    for (let k = 0; k + 1 < hp.length; k += 2) {
      ctx.moveTo(c - d * hp[k], hp[k]);
      ctx.lineTo(c - d * hp[k + 1], hp[k + 1]);
    }
  }
  ctx.strokeStyle = `rgba(${color}, ${alpha})`;
  ctx.lineWidth = lw;
  ctx.stroke();
}
function polyline(ctx, pts) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
}
function distToSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}
function circlePts(cx, cy, r, n = 28, sy = 1) {
  const pts = [];
  for (let i = 0; i < n; i++) pts.push(cx + Math.cos((i / n) * TAU) * r, cy + Math.sin((i / n) * TAU) * r * sy);
  return pts;
}

// ------------------------------------------------------------------ terrain features
function drawWater(ctx, rects, pal, rng) {
  const inAny = (px, py) => rects.some((w) => px >= w.x && px <= w.x + w.w && py >= w.y && py <= w.y + w.h);
  // hatched earth bank just outside the water
  for (const w of rects) {
    ctx.fillStyle = pal.ground2;
    ctx.fillRect(w.x - 7, w.y - 7, w.w + 14, w.h + 14);
  }
  for (const w of rects) hatch(ctx, rectPts(w.x - 7, w.y - 7, w.w + 14, w.h + 14), 2.6, 0.3, -1);
  for (const w of rects) {
    ctx.fillStyle = pal.water;
    ctx.fillRect(w.x, w.y, w.w, w.h);
  }
  // engraved wave rows
  ctx.save();
  ctx.beginPath();
  for (const w of rects) ctx.rect(w.x, w.y, w.w, w.h);
  ctx.clip();
  for (const w of rects) {
    for (let y = w.y + 10; y < w.y + w.h - 4; y += 12) {
      const off = (Math.round(y / 12) % 2) * 9;
      for (let x = w.x + off - 18; x < w.x + w.w; x += 18) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 4.5, y - 3.6, x + 9, y);
        ctx.quadraticCurveTo(x + 13.5, y + 3.6, x + 18, y);
        ctx.strokeStyle = 'rgba(23, 40, 48, 0.45)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
      if (rng() < 0.7) {
        const sx = w.x + rng() * w.w;
        ctx.beginPath();
        ctx.moveTo(sx, y - 5);
        ctx.lineTo(sx + 14 + rng() * 18, y - 5);
        ctx.strokeStyle = 'rgba(214, 238, 240, 0.55)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    }
  }
  ctx.restore();
  // ink bank line only where water meets land
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  const step = 5;
  for (const c of rects) {
    for (const [ey, ny] of [[c.y, -2], [c.y + c.h, 2]]) {
      let on = false;
      for (let px = c.x; px < c.x + c.w; px += step) {
        const xe = Math.min(c.x + c.w, px + step);
        if (!inAny((px + xe) / 2, ey + ny)) { if (!on) { ctx.moveTo(px, ey); on = true; } ctx.lineTo(xe, ey); } else on = false;
      }
    }
    for (const [ex, nx] of [[c.x, -2], [c.x + c.w, 2]]) {
      let on = false;
      for (let py = c.y; py < c.y + c.h; py += step) {
        const ye = Math.min(c.y + c.h, py + step);
        if (!inAny(ex + nx, (py + ye) / 2)) { if (!on) { ctx.moveTo(ex, py); on = true; } ctx.lineTo(ex, ye); } else on = false;
      }
    }
  }
  ctx.stroke();
  // reeds along the banks
  for (const w of rects) {
    for (let i = 0; i < w.w / 40; i++) {
      const x = w.x + 8 + rng() * (w.w - 16);
      const y = rng() < 0.5 ? w.y + 3 : w.y + w.h - 3;
      if (!inAny(x, y < w.y + 10 ? y - 8 : y + 8)) reeds(ctx, x, y, rng);
    }
  }
}
function reeds(ctx, x, y, rng) {
  ctx.strokeStyle = '#3d5a2e';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (let k = 0; k < 4; k++) {
    const dx = (k - 1.5) * 2.2;
    ctx.moveTo(x + dx, y);
    ctx.lineTo(x + dx * 1.6 + (rng() - 0.5) * 2, y - 6 - rng() * 4);
  }
  ctx.stroke();
  ctx.fillStyle = '#5b3a1e';
  ctx.fillRect(x - 0.8, y - 9, 1.6, 3);
}

function lavaShape(c, rng) {
  const pts = [];
  const steps = Math.max(5, Math.floor(c.w / 40));
  if (c.edge === 'top') {
    pts.push(c.x, c.y, c.x + c.w, c.y);
    for (let i = steps; i >= 0; i--) pts.push(c.x + (i / steps) * c.w, c.y + c.h - 10 + (rng() - 0.5) * 22);
  } else {
    pts.push(c.x + c.w, c.y + c.h, c.x, c.y + c.h);
    for (let i = 0; i <= steps; i++) pts.push(c.x + (i / steps) * c.w, c.y + 10 + (rng() - 0.5) * 22);
  }
  return pts;
}
function drawLava(ctx, pts, pal, rng, bbox) {
  // scorched rim, molten fill, then cooled crust plates with glowing seams between them
  ctx.save();
  trace(ctx, pts);
  ctx.strokeStyle = 'rgba(20, 12, 10, 0.55)';
  ctx.lineWidth = 14;
  ctx.stroke();
  ctx.fillStyle = pal.lava;
  ctx.fill();
  ctx.clip();
  const { x, y, w, h } = bbox;
  for (let i = 0; i < (w * h) / 900; i++) {
    const px = x + rng() * w, py = y + rng() * h;
    inkPoly(ctx, blob(px, py, 9 + rng() * 11, 6, rng, 0.3, 0.7), pal.crust, 1.2, '#120c0a');
  }
  ctx.strokeStyle = pal.lavaL;
  ctx.lineWidth = 1.4;
  for (let i = 0; i < (w * h) / 2600; i++) {
    const px = x + rng() * w, py = y + rng() * h;
    ctx.beginPath();
    ctx.moveTo(px - 10, py - 3);
    ctx.lineTo(px - 2, py + 3);
    ctx.lineTo(px + 9, py - 2);
    ctx.stroke();
  }
  ctx.restore();
  trace(ctx, pts);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();
}

function cliffShape(c, rng) {
  const pts = [];
  const steps = Math.max(5, Math.floor(c.w / 44));
  if (c.edge === 'top') {
    pts.push(c.x, c.y, c.x + c.w, c.y);
    for (let i = steps; i >= 0; i--) pts.push(c.x + (i / steps) * c.w, c.y + c.h - 8 + (rng() - 0.5) * 24);
  } else {
    pts.push(c.x + c.w, c.y + c.h, c.x, c.y + c.h);
    for (let i = 0; i <= steps; i++) pts.push(c.x + (i / steps) * c.w, c.y + 10 + (rng() - 0.5) * 24);
  }
  return pts;
}
function drawCliff(ctx, pts, pal, rng, bbox, edge) {
  const p = { rock: pal.rock || pal.stoneD, rockL: pal.rockL || pal.stone, rockD: pal.rockD || pal.face };
  // cast shadow on the ground side
  const sh = pts.slice();
  for (let i = 1; i < sh.length; i += 2) sh[i] += edge === 'top' ? 9 : -4;
  trace(ctx, sh);
  ctx.fillStyle = 'rgba(23, 17, 10, 0.18)';
  ctx.fill();
  hatch(ctx, sh, 2.4, 0.35, 1);
  inkPoly(ctx, pts, p.rock, 0);
  ctx.save();
  trace(ctx, pts);
  ctx.clip();
  const { x, y, w, h } = bbox;
  // faceted boulders: light top facet, dark cross-hatched flank
  for (let i = 0; i < w / 18; i++) {
    const bx = x + rng() * w, by = y + rng() * h, r = 10 + rng() * 14;
    const bp = blob(bx, by, r, 6, rng, 0.25, 0.75);
    inkPoly(ctx, bp, rng() < 0.5 ? p.rockL : p.rock, 1.3);
    hatch(ctx, clipX(bp, bx, true), 2.2, 0.5, 1);
    hatch(ctx, clipX(bp, bx + r * 0.45, true), 2.4, 0.35, -1);
  }
  ctx.restore();
  trace(ctx, pts);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();
}

// ------------------------------------------------------------------ flora
function tree(ctx, biome, x, y, r, rng, pal) {
  // hatched cast shadow to the lower right
  const sp = circlePts(x + r * 0.45, y + r * 0.55, r * 0.95, 16, 0.6);
  trace(ctx, sp);
  ctx.fillStyle = 'rgba(23, 17, 10, 0.14)';
  ctx.fill();
  hatch(ctx, sp, 2.2, 0.3, 1);
  if (biome === 'highlands' || biome === 'frost') {
    // top-down conifer: two stacked stars
    for (const [rr, col, n] of [[r, pal.leafD, 8], [r * 0.62, pal.leaf, 7]]) {
      const pts = [];
      const a0 = rng() * TAU;
      for (let i = 0; i < n * 2; i++) {
        const a = a0 + (i / (n * 2)) * TAU;
        const rad = i % 2 ? rr * 0.55 : rr;
        pts.push(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
      }
      inkPoly(ctx, pts, col, 1.3);
      hatch(ctx, clipX(pts, x + rr * 0.1, true), 2, 0.45, 1);
    }
    if (biome === 'frost') {
      for (let i = 0; i < 4; i++) {
        const a = rng() * TAU, d = r * (0.2 + rng() * 0.5);
        inkPoly(ctx, blob(x + Math.cos(a) * d, y + Math.sin(a) * d, 2.4 + rng() * 2, 5, rng), '#f4f8fb', 0.8);
      }
    }
    return;
  }
  if (biome === 'volcanic') {
    // basalt columns: hex tops with hatched flanks
    for (let i = 0; i < 3; i++) {
      const hx = x + (i - 1) * r * 0.7, hy = y + (i === 1 ? -r * 0.35 : 0), hr = r * (0.5 + rng() * 0.2);
      const top = [];
      for (let k = 0; k < 6; k++) top.push(hx + Math.cos(k * TAU / 6) * hr, hy - hr * 0.8 + Math.sin(k * TAU / 6) * hr * 0.6);
      const flank = [hx - hr, hy - hr * 0.8, hx + hr, hy - hr * 0.8, hx + hr, hy + hr * 0.4, hx - hr, hy + hr * 0.4];
      inkPoly(ctx, flank, pal.leafD, 1.3);
      hatch(ctx, flank, 2, 0.5, 1);
      inkPoly(ctx, top, '#6f6468', 1.3);
    }
    return;
  }
  // broadleaf (plains olive / river willow): faceted canopy, hatched shadow half
  const c = blob(x, y, r, 9, rng, 0.18);
  inkPoly(ctx, c, pal.leaf, 1.5);
  hatch(ctx, clipX(c, x + r * 0.05, true), 2, 0.45, 1);
  const c2 = blob(x - r * 0.25, y - r * 0.25, r * 0.5, 7, rng, 0.2);
  inkPoly(ctx, c2, biome === 'river' ? '#9ab872' : '#a3b25e', 0.9);
  if (biome === 'river') {
    ctx.strokeStyle = 'rgba(23, 17, 10, 0.5)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      ctx.moveTo(x + Math.cos(a) * r * 0.35, y + Math.sin(a) * r * 0.35);
      ctx.lineTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9 + 3);
    }
    ctx.stroke();
  }
}

// ------------------------------------------------------------------ masonry
function stoneCourses(ctx, x, y, w, h, horizontal, rng, pal, course = 10, joint = 16) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const along = horizontal ? w : h, across = horizontal ? h : w;
  for (let r = 0; r * course < across; r++) {
    const off = (r % 2) * joint * 0.5;
    for (let a = -off; a < along; a += joint) {
      const t = rng();
      if (t > 0.72) {
        ctx.fillStyle = t > 0.88 ? pal.stoneL : pal.stoneD;
        if (horizontal) ctx.fillRect(x + a + 1, y + r * course + 1, joint - 2, course - 2);
        else ctx.fillRect(x + r * course + 1, y + a + 1, course - 2, joint - 2);
      }
    }
  }
  ctx.strokeStyle = 'rgba(23, 17, 10, 0.42)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (let r = 1; r * course < across; r++) {
    if (horizontal) { ctx.moveTo(x, y + r * course); ctx.lineTo(x + w, y + r * course); } else { ctx.moveTo(x + r * course, y); ctx.lineTo(x + r * course, y + h); }
  }
  for (let r = 0; r * course < across; r++) {
    const off = (r % 2) * joint * 0.5;
    for (let a = joint - off; a < along; a += joint) {
      if (horizontal) { ctx.moveTo(x + a, y + r * course); ctx.lineTo(x + a, y + Math.min(h, (r + 1) * course)); } else { ctx.moveTo(x + r * course, y + a); ctx.lineTo(x + Math.min(w, (r + 1) * course), y + a); }
    }
  }
  ctx.stroke();
  ctx.restore();
}
function faceBand(ctx, x, y, w, h, pal, rng, slits = true) {
  if (w <= 1 || h <= 1) return;
  ctx.fillStyle = pal.face;
  ctx.fillRect(x, y, w, h);
  stoneCourses(ctx, x, y, w, h, true, rng, { stoneL: pal.stoneD, stoneD: pal.face }, 5.5, 13);
  hatch(ctx, rectPts(x, y, w, h), 2.2, 0.32, 1);
  if (slits) {
    ctx.fillStyle = INK;
    for (let sx = x + 26; sx < x + w - 12; sx += 52) ctx.fillRect(sx, y + h * 0.2, 2.2, h * 0.55);
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
}
function exposedBand(ctx, x0, x1, y, h, isExposed, pal, rng) {
  let start = null;
  for (let px = x0; px < x1; px += 4) {
    const xe = Math.min(x1, px + 4);
    if (isExposed((px + xe) / 2)) { if (start === null) start = px; } else if (start !== null) { faceBand(ctx, start, y, px - start, h, pal, rng); start = null; }
  }
  if (start !== null) faceBand(ctx, start, y, x1 - start, h, pal, rng);
}
function merlons(ctx, x, y, w, h, side, pal, castle) {
  const mw = 11, gap = 8, d = 8;
  const one = (mx, my, ww, hh) => {
    const pts = rectPts(mx, my, ww, hh);
    inkPoly(ctx, pts, pal.stoneL, 1.4);
    hatch(ctx, rectPts(mx + ww * 0.55, my, ww * 0.45, hh), 1.8, 0.4, 1);
  };
  if (side === 'N' || side === 'S') {
    const my = side === 'N' ? y : y + h - d;
    const probe = side === 'N' ? y - 6 : y + h + 6;
    for (let cx = x + 6; cx + mw <= x + w - 6; cx += mw + gap) {
      if (castle && isInOuterFootprint(castle, cx + mw / 2, probe, 0)) continue;
      one(cx, my, mw, d);
    }
  } else {
    const mx = side === 'W' ? x : x + w - d;
    const probe = side === 'W' ? x - 6 : x + w + 6;
    for (let cy = y + 6; cy + mw <= y + h - 6; cy += mw + gap) {
      if (castle && isInOuterFootprint(castle, probe, cy + mw / 2, 0)) continue;
      one(mx, cy, d, mw);
    }
  }
}
function inkRampartEdges(ctx, castle) {
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'square';
  ctx.beginPath();
  const should = (px, py, nx, ny) => {
    const sx = px + nx * 3, sy = py + ny * 3;
    return !isInOuterFootprint(castle, sx, sy, 0) || isInCourtyardArea(castle, sx, sy, 0);
  };
  for (const r of castle.ramparts) {
    for (const [ey, ny] of [[r.y, -1], [r.y + r.h, 1]]) {
      let on = false;
      for (let px = r.x; px < r.x + r.w; px += 4) {
        const xe = Math.min(r.x + r.w, px + 4);
        if (should((px + xe) / 2, ey, 0, ny)) { if (!on) { ctx.moveTo(px, ey); on = true; } ctx.lineTo(xe, ey); } else on = false;
      }
    }
    for (const [ex, nx] of [[r.x, -1], [r.x + r.w, 1]]) {
      let on = false;
      for (let py = r.y; py < r.y + r.h; py += 4) {
        const ye = Math.min(r.y + r.h, py + 4);
        if (should(ex, (py + ye) / 2, nx, 0)) { if (!on) { ctx.moveTo(ex, py); on = true; } ctx.lineTo(ex, ye); } else on = false;
      }
    }
  }
  ctx.stroke();
  ctx.restore();
}
function heater(ctx, x, y, s, field, charge) {
  const pts = [x - 5 * s, y - 6 * s, x + 5 * s, y - 6 * s, x + 5 * s, y, x, y + 6.5 * s, x - 5 * s, y];
  inkPoly(ctx, pts, field, 1.3);
  if (charge === 'chevron') inkPoly(ctx, [x - 4 * s, y + 1 * s, x, y - 3 * s, x + 4 * s, y + 1 * s, x + 4 * s, y + 3.4 * s, x, y - 0.6 * s, x - 4 * s, y + 3.4 * s], OR, 0.7);
  else {
    // or tower
    inkPoly(ctx, [x - 2.2 * s, y + 3 * s, x - 2.2 * s, y - 2 * s, x - 2.6 * s, y - 2 * s, x - 2.6 * s, y - 3.6 * s, x + 2.6 * s, y - 3.6 * s, x + 2.6 * s, y - 2 * s, x + 2.2 * s, y - 2 * s, x + 2.2 * s, y + 3 * s], OR, 0.7);
  }
  hatch(ctx, clipX(pts, x, true), 1.6, 0.35, 1);
}
function door(ctx, x, y, w, h, pal, arch = true) {
  const pts = [];
  pts.push(x, y + h);
  if (arch) {
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI + (i / 10) * Math.PI;
      pts.push(x + w / 2 + Math.cos(a) * w / 2, y + w / 2 + Math.sin(a) * w / 2);
    }
  } else pts.push(x, y, x + w, y);
  pts.push(x + w, y + h);
  inkPoly(ctx, pts, pal.wood, 1.8);
  ctx.strokeStyle = 'rgba(23, 17, 10, 0.55)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let px = x + w / 4; px < x + w - 1; px += w / 4) { ctx.moveTo(px, y + 2); ctx.lineTo(px, y + h); }
  ctx.stroke();
  ctx.fillStyle = '#3a3a3e';
  for (const by of [y + h * 0.35, y + h * 0.75]) ctx.fillRect(x + 1, by, w - 2, 1.6);
  ctx.fillStyle = OR;
  ctx.fillRect(x + w / 2 - 1.5, y + h * 0.55, 1.4, 1.4);
}

// ------------------------------------------------------------------ castle pieces
function fanWedgePts(cx, cy, rIn, rOut, a0, a1, segs = 12) {
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const a = a0 + (a1 - a0) * (i / segs);
    pts.push(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
  }
  if (rIn > 0.5) {
    for (let i = segs; i >= 0; i--) {
      const a = a0 + (a1 - a0) * (i / segs);
      pts.push(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
    }
  } else {
    pts.push(cx, cy);
  }
  return pts;
}

function drawStairs(ctx, s, pal, castle) {
  if (s.fan) {
    const { cx, cy, r, a0, a1 } = s.fan;
    const tiers = 6;
    const minR = Math.max(13, r * 0.28);
    const dr = (r - minR) / (tiers - 1);

    ctx.save();
    if (castle) {
      ctx.beginPath();
      for (const cr of getCourtyardRects(castle)) ctx.rect(cr.x, cr.y, cr.w, cr.h);
      ctx.clip();
    }

    // Cast courtyard shadow
    ctx.beginPath();
    ctx.moveTo(cx + 3, cy + 4);
    ctx.arc(cx + 3, cy + 4, r + 2, a0, a1);
    ctx.closePath();
    ctx.fillStyle = 'rgba(23, 17, 10, 0.24)';
    ctx.fill();

    // Concentric stone arcs from lowest outer tread to top wall-flush landing
    for (let k = tiers - 1; k >= 0; k--) {
      const rk = minR + k * dr;
      const rIn = k === 0 ? 0 : minR + (k - 1) * dr;
      const tone = k <= 1 ? pal.stoneL : k <= 3 ? pal.stone : pal.stoneD;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, rk, a0, a1);
      ctx.closePath();
      ctx.fillStyle = tone;
      ctx.fill();

      if (k >= 2) {
        const t = k / (tiers - 1);
        hatch(ctx, fanWedgePts(cx, cy, rIn, rk, a0, a1, 10), 2.8, 0.08 + t * 0.16, 1, 0.7);
      }

      ctx.beginPath();
      ctx.arc(cx, cy, rk, a0, a1);
      ctx.strokeStyle = INK;
      ctx.lineWidth = k === 0 || k === tiers - 1 ? 1.5 : 1.15;
      ctx.stroke();

      // Staggered radial block joints along each arc step
      if (k >= 1) {
        const span = a1 - a0;
        const count = Math.max(2, Math.round((span / (Math.PI * 0.5)) * (k + 1)));
        ctx.strokeStyle = 'rgba(23, 17, 10, 0.36)';
        ctx.lineWidth = 0.95;
        for (let i = 1; i < count; i++) {
          const frac = (i + (k % 2 === 0 ? 0.14 : -0.14)) / count;
          const ang = a0 + span * Math.max(0.08, Math.min(0.92, frac));
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
          ctx.lineTo(cx + Math.cos(ang) * rk,  cy + Math.sin(ang) * rk);
          ctx.stroke();
        }
      }
    }

    // Carved stone newel finials at the wall-flush ends of the bottom arc
    const caps = [
      {
        px: cx + Math.cos(a0) * (r - 3) - Math.sin(a0) * 3.8,
        py: cy + Math.sin(a0) * (r - 3) + Math.cos(a0) * 3.8,
      },
      {
        px: cx + Math.cos(a1) * (r - 3) + Math.sin(a1) * 3.8,
        py: cy + Math.sin(a1) * (r - 3) - Math.cos(a1) * 3.8,
      },
    ];
    for (const p of caps) {
      ctx.beginPath();
      ctx.arc(p.px, p.py, 3.8, 0, TAU);
      ctx.fillStyle = pal.stoneL;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Crisp wall-junction ink border
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r);
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r);
    ctx.stroke();

    ctx.restore();
    return;
  }

  ctx.fillStyle = 'rgba(23, 17, 10, 0.22)';
  ctx.fillRect(s.x + 3, s.y + 4, s.w, s.h);
  inkPoly(ctx, rectPts(s.x, s.y, s.w, s.h), pal.stoneL, 1.8);
  const steps = 8;
  const vert = s.ascendDir === 'up' || s.ascendDir === 'down';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    ctx.beginPath();
    if (vert) {
      const sy = s.ascendDir === 'up' ? s.y + t * s.h : s.y + (1 - t) * s.h;
      ctx.moveTo(s.x + 1, sy); ctx.lineTo(s.x + s.w - 1, sy);
      ctx.stroke();
      const nh = s.h / steps;
      const y0 = s.ascendDir === 'up' ? sy : sy - nh;
      hatch(ctx, rectPts(s.x + 1, y0 + nh * 0.45, s.w - 2, nh * 0.55), 2.2, 0.1 + t * 0.35, 1);
    } else {
      const sx = s.ascendDir === 'left' ? s.x + t * s.w : s.x + (1 - t) * s.w;
      ctx.moveTo(sx, s.y + 1); ctx.lineTo(sx, s.y + s.h - 1);
      ctx.stroke();
      const nw = s.w / steps;
      const x0 = s.ascendDir === 'left' ? sx : sx - nw;
      hatch(ctx, rectPts(x0 + nw * 0.45, s.y + 1, nw * 0.55, s.h - 2), 2.2, 0.1 + t * 0.35, 1);
    }
  }
  if (vert) {
    const rx = s.x < WORLD_W / 2 ? s.x + s.w - 5 : s.x;
    inkPoly(ctx, rectPts(rx, s.y, 5, s.h), pal.face, 1.2);
  } else inkPoly(ctx, rectPts(s.x, s.y + s.h - 5, s.w, 5), pal.face, 1.2);
}

function drawGate(ctx, seg, pal, castle) {
  inkPoly(ctx, rectPts(seg.x, seg.y, seg.w, seg.h), pal.stoneL, 2.4);
  stoneCourses(ctx, seg.x + 2, seg.y + 2, seg.w - 4, seg.h - 4, seg.side === 'N' || seg.side === 'S', mulberry32(seg.x * 7 + seg.y), pal, 9, 14);
  const horiz = seg.side === 'N' || seg.side === 'S';
  if (horiz) {
    const gx = seg.x + seg.w * 0.26, gw = seg.w * 0.48;
    if (seg.side === 'S') {
      // murder-hole grate on the roof walk, timber doors on the south facade
      inkPoly(ctx, rectPts(gx + 6, seg.y + seg.h - 16, gw - 12, 8), '#2b241d', 1.4);
      ctx.strokeStyle = '#8d949a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let bx = gx + 10; bx < gx + gw - 7; bx += 5) { ctx.moveTo(bx, seg.y + seg.h - 16); ctx.lineTo(bx, seg.y + seg.h - 8); }
      ctx.stroke();
      door(ctx, gx, seg.y + seg.h + 1, gw, WALL_FACE_H - 2, pal, false);
    } else {
      const gy = seg.side === 'N' ? seg.y + 2 : seg.y + seg.h - 16;
      door(ctx, gx, gy, gw, 14, pal, false);
    }
    heater(ctx, seg.x + seg.w / 2, seg.y + seg.h * 0.45, 1.3, AZURE, 'tower');
  } else {
    const gy = seg.y + seg.h * 0.26, gh = seg.h * 0.48;
    const gx = seg.side === 'W' ? seg.x + 2 : seg.x + seg.w - 16;
    inkPoly(ctx, rectPts(gx, gy, 14, gh), pal.wood, 1.8);
    ctx.strokeStyle = 'rgba(23, 17, 10, 0.55)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let py = gy + gh / 4; py < gy + gh - 1; py += gh / 4) { ctx.moveTo(gx, py); ctx.lineTo(gx + 14, py); }
    ctx.stroke();
    ctx.fillStyle = '#3a3a3e';
    ctx.fillRect(gx + 4, gy, 1.6, gh);
    ctx.fillRect(gx + 9, gy, 1.6, gh);
    heater(ctx, seg.x + seg.w / 2 + (seg.side === 'W' ? 6 : -6), seg.y + seg.h / 2, 1.3, AZURE, 'tower');
  }
  if (seg.hasTurrets) {
    const pos = horiz ? [[seg.x + 8, seg.y + seg.h * 0.52, 16], [seg.x + seg.w - 8, seg.y + seg.h * 0.52, 16]]
      : [[seg.x + seg.w * 0.48, seg.y + 8, 17], [seg.x + seg.w * 0.48, seg.y + seg.h - 8, 17]];
    for (const [tx, ty, r] of pos) {
      const sh = circlePts(tx + 3, ty + 5, r, 22);
      trace(ctx, sh); ctx.fillStyle = 'rgba(23, 17, 10, 0.2)'; ctx.fill();
      const drum = [tx - r, ty];
      for (let i = 0; i <= 12; i++) { const a = Math.PI - (i / 12) * Math.PI; drum.push(tx + Math.cos(a) * r, ty + Math.sin(a) * r + 4); }
      drum.push(tx + r, ty);
      inkPoly(ctx, drum, pal.face, 1.6);
      hatch(ctx, clipX(drum, tx, true), 2, 0.4, 1);
      towerTop(ctx, tx, ty, r, pal, true);
    }
  }
}

function towerTop(ctx, x, y, r, pal, small = false) {
  const rim = circlePts(x, y, r, 36);
  inkPoly(ctx, rim, pal.stone, 2.2);
  const deck = circlePts(x, y, r - 6.5, 36);
  inkPoly(ctx, deck, pal.flag, 1.2);
  // flagstone deck: one ring + radial joints
  ctx.strokeStyle = 'rgba(23, 17, 10, 0.35)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  if (!small) ctx.arc(x, y, (r - 6.5) * 0.55, 0, TAU);
  const spokes = small ? 5 : 9;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * TAU + 0.3;
    const r0 = small ? 0 : (r - 6.5) * 0.55;
    ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
    ctx.lineTo(x + Math.cos(a) * (r - 6.5), y + Math.sin(a) * (r - 6.5));
  }
  ctx.stroke();
  if (!small) {
    // trapdoor
    inkPoly(ctx, rectPts(x - 4, y - 4, 8, 8), pal.woodL, 1);
  }
  hatch(ctx, clipX(deck, x + (r - 6.5) * 0.2, true), 2.4, 0.22, 1);
  const n = Math.round(r * 0.36);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    ctx.save();
    ctx.translate(x + Math.cos(a) * (r - 3.4), y + Math.sin(a) * (r - 3.4));
    ctx.rotate(a);
    inkPoly(ctx, rectPts(-3.4, -4.2, 6.8, 8.4), pal.stoneL, 1.2);
    ctx.restore();
  }
}

function drawTower(ctx, t, pal, castle) {
  const onDeck = (px, py) => isInOuterFootprint(castle, px, py, 0) && !isInCourtyardArea(castle, px, py, 0);
  const N = 48;
  const drum = [t.x - t.r, t.y];
  for (let i = 0; i <= N; i++) {
    const a = Math.PI * (1 - i / N);
    const px = t.x + Math.cos(a) * t.r, py = t.y + Math.sin(a) * t.r;
    drum.push(px, py + (onDeck(px, py + 2.5) ? 3.5 : towerDrumH(castle, t)));
  }
  drum.push(t.x + t.r, t.y);
  const sh = drum.map((v, i) => v + (i % 2 ? 6 : 5));
  trace(ctx, sh);
  ctx.fillStyle = 'rgba(23, 17, 10, 0.2)';
  ctx.fill();
  hatch(ctx, sh, 2.4, 0.3, 1);
  inkPoly(ctx, drum, pal.face, 2.2);
  ctx.strokeStyle = 'rgba(23, 17, 10, 0.4)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (let sx = t.x - t.r + 9; sx < t.x + t.r - 3; sx += 11) { ctx.moveTo(sx, t.y); ctx.lineTo(sx, t.y + t.r + towerDrumH(castle, t)); }
  ctx.stroke();
  hatch(ctx, clipX(drum, t.x + t.r * 0.15, true), 2.1, 0.45, 1);
  towerTop(ctx, t.x, t.y, t.r, pal);
}

function drawKeep(ctx, k, pal, rng, biome) {
  const sh = rectPts(k.x + 8, k.y + 10, k.w, k.h);
  trace(ctx, sh); ctx.fillStyle = 'rgba(23, 17, 10, 0.2)'; ctx.fill();
  hatch(ctx, sh, 2.4, 0.32, 1);
  // south facade
  const fy = k.y + k.h - 24;
  ctx.fillStyle = pal.face;
  ctx.fillRect(k.x, fy, k.w, 24);
  stoneCourses(ctx, k.x, fy, k.w, 24, true, rng, { stoneL: pal.stoneD, stoneD: pal.face }, 6, 14);
  hatch(ctx, rectPts(k.x + k.w * 0.55, fy, k.w * 0.45, 24), 2.2, 0.35, 1);
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.strokeRect(k.x, fy, k.w, 24);
  const dx = k.x + k.w / 2;
  door(ctx, dx - 10, k.y + k.h - 22, 20, 22, pal, true);
  ctx.fillStyle = INK;
  for (const sx of [k.x + 16, k.x + k.w - 19]) ctx.fillRect(sx, fy + 6, 2.6, 10);
  // hipped roof: four facets, shingle rows, shadow facets hatched
  const rx = k.x, ry = k.y, rw = k.w, rh = k.h - 22;
  const inset = Math.min(rh / 2, rw / 2) - 2;
  const r1x = rx + inset, r2x = rx + rw - inset, rcy = ry + rh / 2;
  const north = [rx, ry, rx + rw, ry, r2x, rcy, r1x, rcy];
  const south = [rx, ry + rh, r1x, rcy, r2x, rcy, rx + rw, ry + rh];
  const west = [rx, ry, r1x, rcy, rx, ry + rh];
  const east = [rx + rw, ry, rx + rw, ry + rh, r2x, rcy];
  inkPoly(ctx, north, pal.roofL, 0);
  inkPoly(ctx, west, pal.roofL, 0);
  inkPoly(ctx, south, pal.roof, 0);
  inkPoly(ctx, east, pal.roof, 0);
  ctx.strokeStyle = 'rgba(23, 17, 10, 0.4)';
  ctx.lineWidth = 0.8;
  ctx.save();
  trace(ctx, rectPts(rx, ry, rw, rh));
  ctx.clip();
  ctx.beginPath();
  for (let d = 5; d < inset; d += 5) {
    ctx.moveTo(rx + d, ry + d); ctx.lineTo(rx + rw - d, ry + d);
    ctx.lineTo(rx + rw - d, ry + rh - d); ctx.lineTo(rx + d, ry + rh - d); ctx.closePath();
  }
  ctx.stroke();
  ctx.restore();
  hatch(ctx, east, 2, 0.45, 1);
  hatch(ctx, south, 2.6, 0.28, 1);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(rx, ry); ctx.lineTo(r1x, rcy); ctx.lineTo(rx, ry + rh);
  ctx.moveTo(rx + rw, ry); ctx.lineTo(r2x, rcy); ctx.lineTo(rx + rw, ry + rh);
  ctx.moveTo(r1x, rcy); ctx.lineTo(r2x, rcy);
  ctx.stroke();
  ctx.lineWidth = 2.4;
  ctx.strokeRect(rx, ry, rw, rh);
  if (biome === 'frost') {
    for (const [px, py, s] of [[rx + rw * 0.3, ry + 6, 1], [rx + rw * 0.66, ry + 5, 0.8]]) inkPoly(ctx, blob(px, py, 7 * s, 7, rng, 0.2, 0.45), '#f4f8fb', 1);
  }
  // corner turrets with conical caps
  for (const [cx, cy] of [[rx + 2, ry + 2], [rx + rw - 2, ry + 2], [rx + 2, ry + rh - 2], [rx + rw - 2, ry + rh - 2]]) {
    const c = circlePts(cx, cy, 8.5, 20);
    inkPoly(ctx, c, pal.roofL, 1.6);
    ctx.strokeStyle = 'rgba(23, 17, 10, 0.55)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * 8.5, cy + Math.sin(a) * 8.5); }
    ctx.stroke();
    hatch(ctx, clipX(c, cx, true), 1.6, 0.5, 1);
    ctx.fillStyle = OR;
    ctx.beginPath(); ctx.arc(cx, cy, 1.4, 0, TAU); ctx.fill();
  }
}

// ------------------------------------------------------------------ courtyard
function courtyard(ctx, castle, pal, rng) {
  const rects = getCourtyardRects(castle);
  for (const cr of rects) { ctx.fillStyle = pal.court; ctx.fillRect(cr.x, cr.y, cr.w, cr.h); }
  ctx.save();
  ctx.beginPath();
  for (const cr of rects) ctx.rect(cr.x, cr.y, cr.w, cr.h);
  ctx.clip();
  // packed-earth texture: sparse ink ticks
  ctx.strokeStyle = 'rgba(23, 17, 10, 0.22)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  const cy = castle.courtyard;
  for (let i = 0; i < 260; i++) {
    const x = cy.x + rng() * cy.w, y = cy.y + rng() * cy.h;
    ctx.moveTo(x, y); ctx.lineTo(x + 3 + rng() * 3, y);
  }
  ctx.stroke();
  // flagstone roads: keep door -> every gate / breach entry point
  const k = castle.keep;
  const kd = castle.keepDoor;
  const paths = castle.segments.map((s) => s.entryPoint).filter(Boolean);
  for (const ep of paths) {
    const pts = [kd, { x: ep.x, y: kd.y }, ep];
    if (Math.abs(ep.x - kd.x) < Math.abs(ep.y - kd.y)) pts[1] = { x: kd.x, y: ep.y };
    flagPath(ctx, pts, pal, rng);
  }
  ctx.restore();
  return paths;
}
function flagPath(ctx, pts, pal, rng) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 1) continue;
    const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
    const nx = -uy, ny = ux;
    for (let d = -9; d < len + 9; d += 9) {
      for (let l = -1; l <= 1; l++) {
        const off = l * 9 + ((Math.round(d / 9) % 2) ? 4.5 : 0) - 0;
        if (Math.abs(off) > 13) continue;
        const cx = a.x + ux * d + nx * off, cy = a.y + uy * d + ny * off;
        const q = blob(cx, cy, 4.6, 5, rng, 0.18);
        inkPoly(ctx, q, rng() < 0.3 ? pal.flagD : pal.flag, 0.7, 'rgba(23, 17, 10, 0.55)');
      }
    }
  }
}
function courtProps(ctx, castle, pal, rng, avoid) {
  const rects = getCourtyardRects(castle);
  const k = castle.keep;
  const placed = [];
  const ok = (x, y, r) => {
    if (!rects.some((c) => x - r > c.x + 6 && x + r < c.x + c.w - 6 && y - r > c.y + 14 && y + r < c.y + c.h - 6)) return false;
    if (x + r > k.x - 22 && x - r < k.x + k.w + 22 && y + r > k.y - 16 && y - r < k.y + k.h + 30) return false;
    for (const s of castle.stairs) if (x + r > s.x - 12 && x - r < s.x + s.w + 12 && y + r > s.y - 12 && y - r < s.y + s.h + 12) return false;
    for (const ep of avoid) {
      const kd = castle.keepDoor;
      if (distToSeg(x, y, kd.x, kd.y, ep.x, kd.y) < r + 16 || distToSeg(x, y, ep.x, kd.y, ep.x, ep.y) < r + 16
        || distToSeg(x, y, kd.x, kd.y, kd.x, ep.y) < r + 16 || distToSeg(x, y, kd.x, ep.y, ep.x, ep.y) < r + 16) return false;
    }
    return placed.every((p) => Math.hypot(p.x - x, p.y - y) > p.r + r + 26);
  };
  const kinds = ['well', 'hay', 'barrels', 'crates', 'dummy', 'cart'];
  let tries = 0;
  for (const kind of kinds) {
    for (let t = 0; t < 60; t++, tries++) {
      const cr = rects[Math.floor(rng() * rects.length)];
      const x = cr.x + rng() * cr.w, y = cr.y + rng() * cr.h;
      const r = kind === 'cart' ? 13 : 9;
      if (!ok(x, y, r)) continue;
      placed.push({ x, y, r });
      prop(ctx, kind, x, y, pal, rng);
      break;
    }
  }
}
function prop(ctx, kind, x, y, pal, rng) {
  const shadow = (rx, ry) => { trace(ctx, circlePts(x + 2.5, y + 3, rx, 14, ry / rx)); ctx.fillStyle = 'rgba(23, 17, 10, 0.2)'; ctx.fill(); };
  if (kind === 'well') {
    shadow(9, 7);
    inkPoly(ctx, circlePts(x, y, 8, 18), pal.stone, 1.6);
    inkPoly(ctx, circlePts(x, y, 4.8, 16), '#2c4b5e', 1.2);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x - 9, y); ctx.lineTo(x + 9, y); ctx.stroke();
    inkPoly(ctx, rectPts(x - 1.8, y - 3, 3.6, 4), pal.woodL, 0.8);
  } else if (kind === 'hay') {
    for (const [dx, dy] of [[-5, 2], [5, -1], [0, -6]]) {
      shadow(6, 4);
      const h = blob(x + dx, y + dy, 5.5, 7, rng, 0.15, 0.85);
      inkPoly(ctx, h, '#d9b85a', 1.2);
      hatch(ctx, clipX(h, x + dx, true), 1.6, 0.5, -1);
    }
  } else if (kind === 'barrels') {
    for (const [dx, dy] of [[-4, 0], [4, 0], [0, -7]]) {
      shadow(4, 3);
      inkPoly(ctx, circlePts(x + dx, y + dy, 4, 14), pal.woodL, 1.2);
      ctx.strokeStyle = '#3a3a3e'; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.arc(x + dx, y + dy, 2.6, 0, TAU); ctx.stroke();
    }
  } else if (kind === 'crates') {
    for (const [dx, dy, s] of [[-4, 1, 8], [5, -2, 7], [0, -8, 6]]) {
      shadow(5, 3);
      const p = rectPts(x + dx - s / 2, y + dy - s / 2, s, s);
      inkPoly(ctx, p, pal.woodL, 1.2);
      ctx.strokeStyle = 'rgba(23, 17, 10, 0.6)'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(x + dx - s / 2, y + dy - s / 2); ctx.lineTo(x + dx + s / 2, y + dy + s / 2); ctx.stroke();
    }
  } else if (kind === 'dummy') {
    shadow(6, 4);
    ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(x - 7, y - 4); ctx.lineTo(x + 7, y - 4); ctx.stroke();
    ctx.strokeStyle = pal.woodL; ctx.lineWidth = 1.4; ctx.stroke();
    inkPoly(ctx, circlePts(x, y - 2, 4.5, 14), '#c9b27a', 1.3);
    inkPoly(ctx, circlePts(x, y - 8, 2.8, 12), '#c9b27a', 1.1);
    ctx.strokeStyle = GULES; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(x, y - 2, 2, 0, TAU); ctx.stroke();
  } else if (kind === 'cart') {
    shadow(12, 6);
    const b = rectPts(x - 10, y - 6, 20, 12);
    inkPoly(ctx, b, pal.woodL, 1.5);
    hatch(ctx, clipX(b, x + 2, true), 1.8, 0.4, 1);
    for (const wx of [x - 6, x + 6]) for (const wy of [y - 7, y + 7]) inkPoly(ctx, rectPts(wx - 3, wy - 1.2, 6, 2.4), pal.wood, 1);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x - 10, y - 2); ctx.lineTo(x - 20, y - 2); ctx.moveTo(x - 10, y + 2); ctx.lineTo(x - 20, y + 2); ctx.stroke();
    inkPoly(ctx, blob(x + 1, y - 1, 5, 6, rng, 0.2), '#d9b85a', 1);
  }
}

// ------------------------------------------------------------------ ground
function nearRoad(castle, x, y, pad) {
  for (const r of castle.approachRoads) {
    const w = r.waypoints;
    for (let i = 0; i < w.length - 1; i++) if (distToSeg(x, y, w[i].x, w[i].y, w[i + 1].x, w[i + 1].y) < 16 + pad) return true;
  }
  return false;
}
function inRects(list, x, y, pad = 0) {
  return list.some((c) => x > c.x - pad && x < c.x + c.w + pad && y > c.y - pad && y < c.y + c.h + pad);
}

function drawGround(ctx, castle, pal, rng, extraBlocked) {
  ctx.fillStyle = pal.ground;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  // flat tonal patches (no blur) with faint engraved contour hatching in some
  for (let i = 0; i < 26; i++) {
    const x = rng() * WORLD_W, y = rng() * WORLD_H, r = 60 + rng() * 110;
    const p = blob(x, y, r, 9, rng, 0.3, 0.65);
    trace(ctx, p);
    ctx.fillStyle = rng() < 0.6 ? pal.ground2 : pal.ground3;
    ctx.fill();
    if (rng() < 0.5) hatch(ctx, p, 7, castle.biome === 'volcanic' ? 0.25 : 0.1, rng() < 0.5 ? 1 : -1, 0.8);
  }
  const blocked = (x, y, pad) => isInOuterFootprint(castle, x, y, pad + 14) || nearRoad(castle, x, y, pad) || inRects(castle.cliffs || [], x, y, pad + 8) || inRects(castle.bridges || [], x, y, pad) || (extraBlocked && extraBlocked(x, y, pad));
  // grass tufts / ash cracks / snow drifts
  ctx.lineWidth = 0.9;
  for (let i = 0; i < 520; i++) {
    const x = rng() * WORLD_W, y = rng() * WORLD_H;
    if (blocked(x, y, 4)) continue;
    if (castle.biome === 'volcanic') {
      if (rng() < 0.35) {
        ctx.strokeStyle = 'rgba(14, 9, 8, 0.55)';
        ctx.beginPath(); ctx.moveTo(x, y);
        let cx = x, cy = y;
        for (let s = 0; s < 4; s++) { cx += (rng() - 0.5) * 16; cy += (rng() - 0.5) * 10; ctx.lineTo(cx, cy); }
        ctx.stroke();
        if (rng() < 0.25) { ctx.strokeStyle = 'rgba(240, 120, 50, 0.5)'; ctx.lineWidth = 0.8; ctx.stroke(); ctx.lineWidth = 0.9; }
      } else {
        inkPoly(ctx, blob(x, y, 2 + rng() * 3, 5, rng), '#3a2e2b', 0.8);
      }
    } else if (castle.biome === 'frost') {
      if (rng() < 0.4) {
        ctx.strokeStyle = 'rgba(70, 92, 112, 0.5)';
        ctx.beginPath(); ctx.arc(x, y, 7 + rng() * 9, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(80, 100, 120, 0.4)';
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 2, y - 3); ctx.moveTo(x, y); ctx.lineTo(x + 2, y - 3); ctx.stroke();
      }
    } else {
      ctx.strokeStyle = pal.tuft;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x - 2.4, y - 4);
      ctx.moveTo(x, y); ctx.lineTo(x, y - 5.2);
      ctx.moveTo(x, y); ctx.lineTo(x + 2.4, y - 4);
      ctx.stroke();
      ctx.globalAlpha = 1;
      if (rng() < 0.08) inkPoly(ctx, blob(x + 6, y, 2.5 + rng() * 2.5, 5, rng), pal.stoneD, 0.9);
    }
  }
}

function drawRoads(ctx, castle, pal, rng) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const r of castle.approachRoads) { polyline(ctx, r.waypoints); ctx.strokeStyle = INK; ctx.lineWidth = 29; ctx.stroke(); }
  for (const r of castle.approachRoads) { polyline(ctx, r.waypoints); ctx.strokeStyle = pal.road; ctx.lineWidth = 25; ctx.stroke(); }
  // wheel ruts: darker band with the centre filled back in
  for (const r of castle.approachRoads) { polyline(ctx, r.waypoints); ctx.strokeStyle = pal.roadEdge; ctx.globalAlpha = 0.55; ctx.lineWidth = 15; ctx.stroke(); ctx.globalAlpha = 1; }
  for (const r of castle.approachRoads) { polyline(ctx, r.waypoints); ctx.strokeStyle = pal.road; ctx.lineWidth = 12.5; ctx.stroke(); }
  ctx.restore();
  // pebbles
  for (const r of castle.approachRoads) {
    const w = r.waypoints;
    for (let i = 0; i < w.length - 1; i++) {
      const len = Math.hypot(w[i + 1].x - w[i].x, w[i + 1].y - w[i].y);
      for (let d = 0; d < len; d += 26) {
        if (rng() < 0.5) continue;
        const t = d / len;
        const x = w[i].x + (w[i + 1].x - w[i].x) * t + (rng() - 0.5) * 16, y = w[i].y + (w[i + 1].y - w[i].y) * t + (rng() - 0.5) * 16;
        inkPoly(ctx, blob(x, y, 1.6 + rng() * 1.4, 5, rng), pal.roadEdge, 0.6);
      }
    }
  }
}
function drawBridge(ctx, b, pal) {
  ctx.fillStyle = 'rgba(23, 17, 10, 0.28)';
  ctx.fillRect(b.x + 3, b.y + 6, b.w, b.h);
  inkPoly(ctx, rectPts(b.x, b.y, b.w, b.h), pal.woodL, 2.4);
  ctx.strokeStyle = 'rgba(23, 17, 10, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let px = b.x + 9; px < b.x + b.w; px += 9) { ctx.moveTo(px, b.y + 5); ctx.lineTo(px, b.y + b.h - 5); }
  ctx.stroke();
  hatch(ctx, rectPts(b.x, b.y + b.h * 0.6, b.w, b.h * 0.4), 2.6, 0.18, 1);
  for (const ry of [b.y, b.y + b.h - 5]) inkPoly(ctx, rectPts(b.x - 2, ry, b.w + 4, 5), pal.wood, 1.4);
  for (let px = b.x; px <= b.x + b.w; px += b.w / 4) for (const ry of [b.y - 1, b.y + b.h - 6]) inkPoly(ctx, rectPts(px - 3, ry, 6, 7), pal.wood, 1.2);
}

// ------------------------------------------------------------------ main bake
export function bakeWoodcutBase(castle, scale = 2, opts = {}) {
  const off = document.createElement('canvas');
  off.width = Math.round(WORLD_W * scale);
  off.height = Math.round(WORLD_H * scale);
  const ctx = off.getContext('2d');
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  const rng = mulberry32(castle.seed);
  const pal = PAL[castle.biome] || PAL.plains;

  drawGround(ctx, castle, pal, rng, null);

  // water / lava / crags from the real map data
  const cl = castle.cliffs || [];
  const water = cl.filter((c) => c.kind === 'water');
  if (water.length) drawWater(ctx, water, pal, rng);
  for (const c of cl) {
    if (c.kind === 'lava') drawLava(ctx, lavaShape(c, rng), pal, rng, c);
    else if (!c.kind || c.kind === 'cliff') drawCliff(ctx, cliffShape(c, rng), pal, rng, c, c.edge);
  }
  if (opts.roads !== false) drawRoads(ctx, castle, pal, rng); // the ground beside them stays clear either way
  if (castle.bridges) for (const b of castle.bridges) drawBridge(ctx, b, pal);

  // castle ground shadow (hatched)
  for (const o of getOuterRects(castle)) {
    const p = rectPts(o.x + 10, o.y + 12, o.w, o.h + WALL_FACE_H);
    trace(ctx, p); ctx.fillStyle = 'rgba(23, 17, 10, 0.16)'; ctx.fill();
    hatch(ctx, p, 2.6, 0.28, 1);
  }
  const avoid = courtyard(ctx, castle, pal, rng);
  for (const cr of getCourtyardRects(castle)) {
    exposedBand(ctx, cr.x, cr.x + cr.w, cr.y, INNER_NORTH_FACE_H, (mx) => !isInCourtyardArea(castle, mx, cr.y - 2, 0), pal, rng);
  }
  for (const s of castle.stairs) drawStairs(ctx, s, pal, castle);
  for (const o of getOuterRects(castle)) {
    exposedBand(ctx, o.x, o.x + o.w, o.y + o.h, WALL_FACE_H, (mx) => !isInOuterFootprint(castle, mx, o.y + o.h + 2, 0), pal, rng);
  }
  for (const r of castle.ramparts) {
    ctx.fillStyle = pal.stone;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    stoneCourses(ctx, r.x, r.y, r.w, r.h, r.side === 'N' || r.side === 'S', rng, pal, 10, 17);
  }
  inkRampartEdges(ctx, castle);
  for (const r of castle.ramparts) merlons(ctx, r.x, r.y, r.w, r.h, r.side, pal, castle);
  for (const seg of castle.segments) if (seg.kind === 'gate') drawGate(ctx, seg, pal, castle);
  for (const t of castle.towers) drawTower(ctx, t, pal, castle);
  drawKeep(ctx, castle.keep, pal, rng, castle.biome);
  courtProps(ctx, castle, pal, mulberry32(castle.seed + 3), avoid);

  for (const g of castle.scenicTrees) {
    for (let i = 0; i < g.count; i++) {
      const a = (i / g.count) * TAU + rng() * 0.9, d = i === 0 ? 0 : 14 + rng() * 12;
      const x = g.x + Math.cos(a) * d, y = g.y + Math.sin(a) * d * 0.8;
      tree(ctx, castle.biome, x, y, 10 + rng() * 5, rng, pal);
    }
  }

  // engraved vignette: darker hatch bands at the map edges
  ctx.save();
  const vig = ctx.createRadialGradient(WORLD_W / 2, WORLD_H / 2, WORLD_W * 0.36, WORLD_W / 2, WORLD_H / 2, WORLD_W * 0.64);
  vig.addColorStop(0, 'rgba(23, 17, 10, 0)');
  vig.addColorStop(1, 'rgba(23, 17, 10, 0.22)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  ctx.restore();
  return off;
}

// Shared drawing kit for map-specific renderers (js/gorgeTerrain.js), so they keep the same
// ink weights, hatching and masonry as the five standard maps.
export const TERRAIN_KIT = {
  TAU, INK, OR, AZURE, GULES,
  trace, inkPoly, rectPts, blob, clipX, hatch, polyline, distToSeg, circlePts,
  stoneCourses, drawStairs, door, heater, towerTop, drawCliff,
};
