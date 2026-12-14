// tests/woodcut-terrain.js
// PROPOSAL (not wired into the game): "Ironwood Woodcut" renderer for the five maps and
// castles, matching the woodcut units. Same castle geometry as js/terrain.js (it reads the
// real castle data), so it could replace bakeCastleBase 1:1.
//   bakeWoodcutBase(castle, scale, { concept })
// concept = true also paints the proposed map/castle improvements (see CONCEPTS).

import {
  WORLD_W, WORLD_H, WALL_FACE_H, TOWER_FACE_H, INNER_NORTH_FACE_H,
  getOuterRects, getCourtyardRects, isInOuterFootprint, isInCourtyardArea,
} from '../js/castles.js';
import { mulberry32 } from '../js/terrain.js';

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
function drawStairs(ctx, s, pal) {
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
    drum.push(px, py + (onDeck(px, py + 2.5) ? 3.5 : TOWER_FACE_H));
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
  for (let sx = t.x - t.r + 9; sx < t.x + t.r - 3; sx += 11) { ctx.moveTo(sx, t.y); ctx.lineTo(sx, t.y + t.r + TOWER_FACE_H); }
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

// ------------------------------------------------------------------ concept layers (proposals)
function conceptUnder(ctx, castle, pal, rng) {
  const id = castle.id;
  if (id === 'stonekeep') {
    // wheat fields with furrows + dry moat
    for (const f of [[40, 400, 300, 172], [962, 162, 288, 170]]) {
      const [x, y, w, h] = f;
      const strips = 4;
      for (let s = 0; s < strips; s++) {
        const p = [x + (s * w) / strips + 2, y, x + ((s + 1) * w) / strips - 2, y + 4, x + ((s + 1) * w) / strips - 2, y + h, x + (s * w) / strips + 2, y + h - 4];
        inkPoly(ctx, p, s % 2 ? '#d9b866' : '#c8ad62', 1.3);
        hatch(ctx, p, 4, 0.3, s % 2 ? 1 : -1, 0.8);
      }
    }
    moat(ctx, castle, pal, 'dry', rng);
  } else if (id === 'ironcrag') {
    // scree fans spilling from the crags + switchback ledge
    for (const [x, y, flip] of [[200, 108, 1], [1080, 108, 1], [520, 612, -1], [760, 612, -1]]) {
      const p = [x - 70, y, x + 70, y, x + 40, y + 46 * flip, x - 46, y + 40 * flip];
      inkPoly(ctx, p, pal.ground2, 0);
      for (let i = 0; i < 22; i++) inkPoly(ctx, blob(x + (rng() - 0.5) * 110, y + rng() * 38 * flip, 1.6 + rng() * 2.6, 5, rng), pal.rockL, 0.7);
    }
  } else if (id === 'riverwatch') {
    // channels joining the pools under each bridge (the bridges currently sit on dry ground)
    drawWater(ctx, [{ x: 62, y: 224, w: 164, h: 162 }, { x: 1054, y: 224, w: 164, h: 162 }, { x: 0, y: 132, w: 250, h: 92 }, { x: 1030, y: 132, w: 250, h: 92 }, { x: 0, y: 386, w: 230, h: 146 }, { x: 1050, y: 386, w: 230, h: 146 }], pal, rng);
  } else if (id === 'emberhold') {
    // lava runnels from the corner pits toward the W/E roads, crossed by basalt slabs
    for (const pts of [
      [128, 140, 170, 140, 178, 250, 164, 360, 176, 470, 168, 580, 126, 580, 136, 470, 124, 360, 138, 250],
      [1110, 140, 1152, 140, 1144, 250, 1158, 360, 1146, 470, 1156, 580, 1114, 580, 1104, 470, 1118, 360, 1102, 250],
    ]) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < pts.length; i += 2) { x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); y0 = Math.min(y0, pts[i + 1]); y1 = Math.max(y1, pts[i + 1]); }
      drawLava(ctx, pts, pal, rng, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
    }
  } else if (id === 'frostmarch') {
    // frozen meres on the open flanks
    for (const [x, y, r] of [[170, 250, 92], [1110, 470, 96]]) {
      const p = blob(x, y, r, 12, rng, 0.12, 0.62);
      inkPoly(ctx, p, pal.ice, 2.4);
      hatch(ctx, p, 6, 0.18, 1, 0.8, '60, 90, 110');
      ctx.strokeStyle = 'rgba(40, 70, 90, 0.6)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      for (let i = 0; i < 7; i++) {
        let cx = x + (rng() - 0.5) * r, cy = y + (rng() - 0.5) * r * 0.5;
        ctx.moveTo(cx, cy);
        for (let s = 0; s < 4; s++) { cx += (rng() - 0.5) * 24; cy += (rng() - 0.5) * 14; ctx.lineTo(cx, cy); }
      }
      ctx.stroke();
    }
  }
}
function moat(ctx, castle, pal, kind, rng) {
  const o = castle.outerRect;
  const g = 30, w = 16;
  const ring = [[o.x - g - w, o.y - g - w, o.w + (g + w) * 2, w], [o.x - g - w, o.y + o.h + g + WALL_FACE_H, o.w + (g + w) * 2, w],
    [o.x - g - w, o.y - g - w, w, o.h + (g + w) * 2 + WALL_FACE_H], [o.x + o.w + g, o.y - g - w, w, o.h + (g + w) * 2 + WALL_FACE_H]];
  for (const [x, y, ww, hh] of ring) {
    const p = rectPts(x, y, ww, hh);
    inkPoly(ctx, p, '#a98d5c', 1.8);
    hatch(ctx, p, 2, 0.55, 1);
    if (kind === 'dry') for (let i = 0; i < (ww + hh) / 18; i++) {
      const sx = x + rng() * ww, sy = y + rng() * hh;
      ctx.strokeStyle = 'rgba(23, 17, 10, 0.7)'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(sx, sy + 3); ctx.lineTo(sx + 1.5, sy - 3); ctx.stroke();
    }
  }
}
function conceptOver(ctx, castle, pal, rng) {
  const id = castle.id;
  const cottage = (x, y, w, h, rot = 0) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    const sh = rectPts(-w / 2 + 4, -h / 2 + 5, w, h);
    trace(ctx, sh); ctx.fillStyle = 'rgba(23, 17, 10, 0.2)'; ctx.fill(); hatch(ctx, sh, 2.4, 0.3, 1);
    const n = [-w / 2, -h / 2, w / 2, -h / 2, w / 2, 0, -w / 2, 0];
    const s = [-w / 2, 0, w / 2, 0, w / 2, h / 2, -w / 2, h / 2];
    inkPoly(ctx, n, '#d8b46a', 1.6);
    inkPoly(ctx, s, '#b8944e', 1.6);
    hatch(ctx, s, 2, 0.45, 1);
    ctx.strokeStyle = 'rgba(23, 17, 10, 0.45)'; ctx.lineWidth = 0.8; ctx.beginPath();
    for (let yy = -h / 2 + 4; yy < h / 2; yy += 4) { ctx.moveTo(-w / 2, yy); ctx.lineTo(w / 2, yy); }
    ctx.stroke();
    inkPoly(ctx, rectPts(w / 4, -h / 2 - 3, 5, 6), pal.stone, 1.1);
    ctx.restore();
  };
  if (id === 'stonekeep') {
    cottage(1068, 424, 46, 30, 0.05); cottage(1160, 440, 40, 28, -0.1); cottage(1150, 526, 48, 30, 0.08); cottage(1060, 520, 38, 26, 0);
    // windmill
    const mx = 92, my = 232;
    inkPoly(ctx, circlePts(mx, my, 13, 18), pal.stone, 1.8);
    hatch(ctx, clipX(circlePts(mx, my, 13, 18), mx, true), 2, 0.45, 1);
    for (let i = 0; i < 4; i++) {
      const a = i * TAU / 4 + 0.4;
      ctx.save(); ctx.translate(mx, my); ctx.rotate(a);
      inkPoly(ctx, [2, -3, 30, -6, 30, 3, 2, 2], pal.woodL, 1.2);
      ctx.strokeStyle = 'rgba(23, 17, 10, 0.55)'; ctx.lineWidth = 0.7; ctx.beginPath();
      for (let s = 8; s < 30; s += 5) { ctx.moveTo(s, -4); ctx.lineTo(s, 2.5); }
      ctx.stroke(); ctx.restore();
    }
    inkPoly(ctx, circlePts(mx, my, 3, 10), pal.wood, 1);
  } else if (id === 'ironcrag') {
    // mine adit in the south crag + rope bridge across the north gap
    inkPoly(ctx, [880, 630, 912, 630, 916, 652, 876, 652], '#2a2420', 1.8);
    for (const x of [878, 912]) inkPoly(ctx, rectPts(x - 2, 626, 4, 28), pal.wood, 1);
    inkPoly(ctx, rectPts(872, 624, 48, 5), pal.wood, 1.2);
    for (let i = 0; i < 6; i++) inkPoly(ctx, blob(930 + i * 9, 660 + (i % 2) * 6, 3.4, 6, rng), '#5b5f66', 0.9);
    // proposed crag spurs (dashed = layout change) squeezing the four corner roads into defiles
    const spurs = [
      [96, 104, 310, 104, 300, 132, 200, 136, 106, 128], [110, 166, 300, 166, 282, 214, 190, 222, 124, 204],
      [970, 104, 1184, 104, 1174, 128, 1080, 136, 980, 132], [980, 166, 1170, 166, 1156, 204, 1090, 222, 998, 214],
      [96, 552, 300, 548, 310, 562, 200, 568, 100, 570], [104, 612, 300, 600, 296, 640, 190, 650, 110, 640],
      [980, 548, 1184, 552, 1180, 570, 1080, 568, 970, 562], [984, 600, 1176, 612, 1170, 640, 1090, 650, 984, 640],
    ];
    for (const sp of spurs) {
      ctx.globalAlpha = 0.8;
      inkPoly(ctx, sp, pal.rock, 0);
      hatch(ctx, sp, 2.4, 0.4, 1);
      hatch(ctx, sp, 3.2, 0.25, -1);
      ctx.globalAlpha = 1;
      ctx.setLineDash([6, 4]);
      trace(ctx, sp); ctx.strokeStyle = GULES; ctx.lineWidth = 2; ctx.stroke();
      ctx.setLineDash([]);
    }
  } else if (id === 'riverwatch') {
    // narrow bridges with railings replace the plank platforms; watermill and moored boats
    for (const bx of [44, 1036]) {
      for (const by of [252, 326]) {
        inkPoly(ctx, rectPts(bx, by, 200, 34), pal.woodL, 2.2);
        ctx.strokeStyle = 'rgba(23, 17, 10, 0.55)'; ctx.lineWidth = 1; ctx.beginPath();
        for (let px = bx + 8; px < bx + 200; px += 8) { ctx.moveTo(px, by + 4); ctx.lineTo(px, by + 30); }
        ctx.stroke();
        for (const ry of [by, by + 30]) inkPoly(ctx, rectPts(bx - 2, ry, 204, 4), pal.wood, 1.2);
      }
    }
    const wx = 1180, wy = 404;
    inkPoly(ctx, rectPts(wx - 24, wy - 30, 44, 26), '#d8b46a', 1.6);
    hatch(ctx, rectPts(wx - 24, wy - 17, 44, 13), 2, 0.45, 1);
    inkPoly(ctx, rectPts(wx - 14, wy - 4, 6, 26), pal.wood, 1.4);
    for (let y = wy; y < wy + 22; y += 4) { ctx.strokeStyle = INK; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(wx - 16, y); ctx.lineTo(wx - 6, y); ctx.stroke(); }
    for (const [x, y, r] of [[420, 96, 0.1], [860, 104, -0.15], [140, 470, 0.4]]) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(r);
      const hull = [-18, 0, -10, -6, 12, -6, 20, 0, 12, 6, -10, 6];
      inkPoly(ctx, hull, pal.woodL, 1.6);
      hatch(ctx, [-18, 0, 20, 0, 12, 6, -10, 6], 1.8, 0.45, 1);
      ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-4, -6); ctx.lineTo(-4, 6); ctx.moveTo(4, -6); ctx.lineTo(4, 6); ctx.stroke();
      ctx.restore();
    }
  } else if (id === 'emberhold') {
    // basalt slab crossings over the runnels + obsidian spires
    for (const [x, y] of [[150, 360], [1130, 360]]) {
      const slab = [x - 34, y - 17, x + 34, y - 18, x + 36, y + 17, x - 32, y + 18];
      inkPoly(ctx, slab, '#5a5156', 2);
      hatch(ctx, clipX(slab, x + 6, true), 2.2, 0.4, 1);
      ctx.strokeStyle = 'rgba(23, 17, 10, 0.5)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x - 12, y - 17); ctx.lineTo(x - 10, y + 18); ctx.moveTo(x + 12, y - 18); ctx.lineTo(x + 14, y + 17); ctx.stroke();
    }
    for (const [x, y, s] of [[70, 300, 1], [90, 440, 0.7], [1210, 420, 1], [1196, 290, 0.7], [330, 650, 0.8], [960, 70, 0.8], [300, 620, 0.6]]) {
      const sp = [x, y - 26 * s, x + 9 * s, y, x, y + 5 * s, x - 9 * s, y];
      inkPoly(ctx, sp, '#2a2228', 1.6);
      inkPoly(ctx, [x, y - 26 * s, x - 9 * s, y, x, y + 5 * s], '#4a3f47', 0);
      ctx.strokeStyle = 'rgba(160, 140, 200, 0.6)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x - 2 * s, y - 16 * s); ctx.lineTo(x - 5 * s, y - 2 * s); ctx.stroke();
      trace(ctx, sp); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
    }
  } else if (id === 'frostmarch') {
    // snowdrifts banked against the outer walls + ice-fishing huts
    for (const o of getOuterRects(castle)) {
      for (let x = o.x + 10; x < o.x + o.w - 20; x += 34 + rng() * 20) {
        const p = blob(x + 12, o.y + o.h + WALL_FACE_H + 4, 14 + rng() * 6, 8, rng, 0.15, 0.4);
        if (isInOuterFootprint(castle, x + 12, o.y + o.h + WALL_FACE_H + 6, 0) || nearRoad(castle, x + 12, o.y + o.h + 20, 6)) continue;
        inkPoly(ctx, p, '#f4f8fb', 1.2);
        hatch(ctx, clipX(p, x + 16, true), 2.4, 0.25, 1, 0.7, '60, 90, 110');
      }
    }
    // proposed smooth flank roads (dashed = layout change)
    ctx.setLineDash([8, 5]);
    ctx.strokeStyle = GULES;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(400, -20); ctx.bezierCurveTo(400, 90, 520, 120, 628, 168);
    ctx.moveTo(880, 740); ctx.bezierCurveTo(880, 630, 760, 600, 652, 552); ctx.stroke();
    ctx.setLineDash([]);
    for (const [x, y] of [[150, 236], [1124, 486]]) {
      inkPoly(ctx, rectPts(x - 7, y - 6, 14, 12), pal.woodL, 1.4);
      hatch(ctx, rectPts(x, y - 6, 7, 12), 1.8, 0.45, 1);
      inkPoly(ctx, circlePts(x + 16, y + 4, 3, 10), '#2c4b5e', 1);
    }
  }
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
  const concept = !!opts.concept;

  drawGround(ctx, castle, pal, rng, concept ? conceptBlock(castle) : null);
  if (concept) conceptUnder(ctx, castle, pal, mulberry32(castle.seed + 7));

  // water / lava / crags from the real map data
  const cl = castle.cliffs || [];
  const water = cl.filter((c) => c.kind === 'water');
  if (water.length && !(concept && castle.id === 'riverwatch')) drawWater(ctx, water, pal, rng);
  else if (water.length) drawWater(ctx, water.filter((w) => w.y < 100), pal, rng);
  for (const c of cl) {
    if (c.kind === 'lava') drawLava(ctx, lavaShape(c, rng), pal, rng, c);
    else if (!c.kind || c.kind === 'cliff') drawCliff(ctx, cliffShape(c, rng), pal, rng, c, c.edge);
  }
  drawRoads(ctx, castle, pal, rng);
  if (castle.bridges && !(concept && castle.id === 'riverwatch')) for (const b of castle.bridges) drawBridge(ctx, b, pal);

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
  for (const s of castle.stairs) drawStairs(ctx, s, pal);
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

  const block = concept ? conceptBlock(castle) : null;
  for (const g of castle.scenicTrees) {
    for (let i = 0; i < g.count; i++) {
      const a = (i / g.count) * TAU + rng() * 0.9, d = i === 0 ? 0 : 14 + rng() * 12;
      const x = g.x + Math.cos(a) * d, y = g.y + Math.sin(a) * d * 0.8;
      if (block && block(x, y, 8)) continue;
      tree(ctx, castle.biome, x, y, 10 + rng() * 5, rng, pal);
    }
  }
  if (concept) conceptOver(ctx, castle, pal, mulberry32(castle.seed + 11));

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
function conceptBlock(castle) {
  const boxes = {
    stonekeep: [[30, 390, 320, 192], [952, 150, 308, 190], [1030, 396, 190, 170], [60, 200, 70, 70]],
    riverwatch: [[40, 220, 210, 170], [1030, 220, 210, 170]],
    frostmarch: [[70, 180, 200, 140], [1010, 400, 200, 140]],
  }[castle.id] || [];
  return (x, y, pad) => boxes.some(([bx, by, bw, bh]) => x > bx - pad && x < bx + bw + pad && y > by - pad && y < by + bh + pad);
}

// ------------------------------------------------------------------ proposals text
export const GENERAL_NOTES = [
  ['Visual', 'One woodcut language for the whole board: flat colour fields, ink outlines, diagonal hatching for every shadow (cast shadows, south wall faces, the shaded half of towers, roofs, trees). Same light direction as the units (light from the upper left).'],
  ['Visual', 'Readability first: the blurry mottle under the current maps is replaced by flat tones and sparse ink marks, so units (which are now ink-outlined) stand out on every ground. Roads get ink borders and wheel ruts, so the lanes read at a glance.'],
  ['Visual', 'Each castle gets its own stone and roof: Stonekeep sandstone + terracotta, Ironcrag granite + slate, Riverwatch limestone + blue slate, Emberhold basalt + iron-dark roofs, Frostmarch pale granite + snow-capped slate.'],
  ['Visual', 'Castle pieces get real detail: hipped Keep roof with 4 conical corner turrets, proper gatehouses (timber doors, iron bands, murder-hole grate, azure shield with the or tower — the same arms as the Commander\'s banner), flagstone tower decks with a trapdoor, inked steps on the stairs.'],
  ['Visual', 'The courtyard stops being an empty floor: flagstone roads run from the Keep door to every gate and breach, and small props (well, hay, barrels, crates, a cart, a training dummy) fill the corners, kept clear of every path, stair and the Keep door.'],
  ['Gameplay', 'Nothing here changes where units can walk unless it is marked "Layout / gameplay" in the map notes; the woodcut version uses the exact same walls, docks and roads, so it can replace the current art 1:1.'],
];

export const CONCEPTS = {
  stonekeep: [
    { n: 1, x: 640, y: 112, kind: 'Layout / gameplay', title: 'Dry moat with causeways', text: 'A ditch ring around the walls. Rams can only reach the walls along the four road causeways; ladders and siege towers spend a few seconds bridging it first. Gives the tutorial map one simple, readable rule.' },
    { n: 2, x: 180, y: 486, kind: 'Visual', title: 'Wheat fields', text: 'Striped fields in the empty plains corners break up the flat sand and say "farmland under siege".' },
    { n: 3, x: 1120, y: 480, kind: 'Visual', title: 'Hamlet', text: 'Four thatched cottages east of the walls (scenery only, out of every lane).' },
    { n: 4, x: 92, y: 232, kind: 'Visual', title: 'Windmill', text: 'A landmark for the west side, so players can say "the mill side".' },
  ],
  ironcrag: [
    { n: 1, x: 205, y: 190, kind: 'Layout / gameplay', title: 'Crags that shape the pass', text: 'Today the crags are thin strips at the map edge and never matter. Add rock spurs (red dashed) so the four corner roads run through narrow defiles before reaching the walls: real chokepoints for boiling oil and archers, matching the "highland pass" name. The W and E roads stay open.' },
    { n: 2, x: 640, y: 596, kind: 'Visual', title: 'Scree fans', text: 'Loose rock spilling from the crags ties the cliffs into the ground instead of floating as grey bars.' },
    { n: 3, x: 896, y: 640, kind: 'Visual', title: 'Mine adit', text: 'A timbered mine entrance and ore cart track in the south crag: why the citadel is here.' },
  ],
  riverwatch: [
    { n: 1, x: 144, y: 300, kind: 'Layout / gameplay', title: 'Bridges over real water', text: 'The two big plank platforms sit on dry land between the pools. Join the pools under them so the river actually flows under the bridges, and make each bridge one road wide: the W and E attacks become true bridge chokepoints.' },
    { n: 2, x: 1180, y: 404, kind: 'Visual', title: 'Watermill', text: 'Mill house with a water wheel on the eastern channel.' },
    { n: 3, x: 420, y: 96, kind: 'Visual', title: 'Moored boats', text: 'Small boats on the northern river so it reads as a river, not a blue band.' },
  ],
  emberhold: [
    { n: 1, x: 150, y: 312, kind: 'Layout / gameplay', title: 'Lava runnels across the roads', text: 'The four lava pits are cut off in the corners and never touch play. Let runnels flow from them across the W and E diagonal roads, crossed by basalt slabs: units on a slab can be knocked in by oil splashes, and an optional eruption every few minutes scorches both sides near the vents.' },
    { n: 2, x: 330, y: 610, kind: 'Visual', title: 'Obsidian spires', text: 'Glassy black spires give the volcanic plain a skyline and hide the empty corners.' },
  ],
  frostmarch: [
    { n: 1, x: 170, y: 250, kind: 'Layout / gameplay', title: 'Frozen meres', text: 'Two frozen ponds on the open flanks. Light units cross; heavy units (Troll, Giant, Black Ork) and rams must go around or the ice cracks under them: a terrain rule that only this map has.' },
    { n: 2, x: 640, y: 120, kind: 'Layout / gameplay', title: 'Straighten the flank roads', text: 'The N and S flank roads bend twice right before the gate, which looks accidental. Let them curve in smoothly from the corners.' },
    { n: 3, x: 470, y: 600, kind: 'Visual', title: 'Snowdrifts', text: 'Drifts banked against the outer walls and small ice-fishing huts on the meres.' },
  ],
};
