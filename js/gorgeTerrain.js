// js/gorgeTerrain.js
// Woodcut renderer for Greyhorn Deep (biome 'gorge'): a mountain gorge seen from behind, sealed
// by a long wall that arcs across it, with an eight-sided rock citadel on the left reached by a
// causeway and an inner gate from the Deep, and a shallow stream that runs under the Culvert.
// The art follows the castle geometry in js/castles.js exactly where units can stand (wall runs,
// yard, Deep, towers); polygons only round off what nobody walks on (chamfered corners).

import { WORLD_W, WORLD_H, isInOuterFootprint, getCourtyardRects, towerDrumH } from './castles.js';
import { mulberry32 } from './terrain.js';
import { TERRAIN_KIT } from './woodcutTerrain.js';

const {
  TAU, INK, OR, trace, inkPoly, rectPts, blob, clipX, hatch, polyline, distToSeg, circlePts,
  stoneCourses, drawStairs, door, heater,
} = TERRAIN_KIT;

const P = {
  ground: '#6f6858', ground2: '#635c4d', ground3: '#7b735f', mud: '#5b5345', tuft: '#3e4530',
  grass: '#5e6544', grassD: '#4a5136',
  rock: '#6e6d69', rockL: '#878580', rockD: '#555450', rockDD: '#3c3b38',
  stone: '#bdbab1', stoneL: '#d3d0c7', stoneD: '#a19e95', face: '#7f7c75', faceD: '#64625c',
  flag: '#aaa79e', flagD: '#928f87', court: '#7a7262', courtD: '#6c6456', cobble: '#8c8574',
  water: '#58788a', waterL: '#a7c2cf', waterD: '#3d5867',
  wood: '#6b4a2c', woodL: '#987049', roof: '#4c5560', roofL: '#5f6a76',
  shrub: '#2d3a2b', shrubL: '#41523b', bloom: '#dfe3dc',
  banner: '#2f5a3e', bannerL: '#3f7350',
};
const PAL_STAIRS = { stoneL: P.stoneL, stone: P.stone, stoneD: P.stoneD, face: P.face };

// ------------------------------------------------------------------ small geometry helpers
function octagon(x, y, w, h, c) {
  return [x + c, y, x + w - c, y, x + w, y + c, x + w, y + h - c, x + w - c, y + h, x + c, y + h, x, y + h - c, x, y + c];
}
function inRect(r, x, y, pad = 0) {
  return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
}
function nearPolyline(pts, x, y, d) {
  for (let i = 0; i < pts.length - 1; i++) if (distToSeg(x, y, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y) < d) return true;
  return false;
}
function shadowFill(ctx, pts, a = 0.2) {
  trace(ctx, pts);
  ctx.fillStyle = `rgba(23, 17, 10, ${a})`;
  ctx.fill();
  hatch(ctx, pts, 2.6, 0.26, 1);
}
/** Jagged rock outline for a cliff rect: open edges (not on the world border) get a broken edge. */
function rockOutline(c, rng) {
  const pts = [];
  const step = 20;
  const jag = (onBorder) => (onBorder ? 0 : 3 + rng() * 9);
  const x0 = c.x, y0 = c.y, x1 = c.x + c.w, y1 = c.y + c.h;
  const topB = y0 <= 0, botB = y1 >= WORLD_H, leftB = x0 <= 0, rightB = x1 >= WORLD_W;
  for (let x = x0; x < x1; x += step) pts.push(x, y0 + jag(topB));
  for (let y = y0; y < y1; y += step) pts.push(x1 - jag(rightB), y);
  for (let x = x1; x > x0; x -= step) pts.push(x, y1 - jag(botB));
  for (let y = y1; y > y0; y -= step) pts.push(x0 + jag(leftB), y);
  return pts;
}

// ------------------------------------------------------------------ rock & flora
function rockMass(ctx, pts, rng, bbox) {
  shadowFill(ctx, pts.map((v, i) => v + (i % 2 ? 7 : 5)), 0.22);
  inkPoly(ctx, pts, P.rockD, 0);
  ctx.save();
  trace(ctx, pts);
  ctx.clip();
  const { x, y, w, h } = bbox;
  // layered ledges: large slabs drawn top to bottom so each lower ledge overlaps the one above
  const n = Math.max(5, Math.round((w * h) / 4200));
  const slabs = [];
  for (let i = 0; i < n; i++) slabs.push({ x: x + rng() * w, y: y + rng() * h, r: 26 + rng() * 34 });
  slabs.sort((a, b) => a.y - b.y);
  for (const sl of slabs) {
    const bp = blob(sl.x, sl.y, sl.r, 9, rng, 0.34, 0.62);
    const t = rng();
    inkPoly(ctx, bp, t < 0.3 ? P.rockL : t < 0.8 ? P.rock : P.rockD, 1.1);
    // lit upper lip, hatched lower flank
    const lip = blob(sl.x - sl.r * 0.18, sl.y - sl.r * 0.22, sl.r * 0.55, 7, rng, 0.25, 0.45);
    inkPoly(ctx, lip, '#959390', 0);
    hatch(ctx, clipX(bp, sl.x + sl.r * 0.05, true), 2.3, 0.36, 1);
    hatch(ctx, clipX(bp, sl.x + sl.r * 0.45, true), 2.5, 0.28, -1);
  }
  // long fissures following the strata
  ctx.strokeStyle = 'rgba(16, 13, 10, 0.72)';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const cracks = Math.round((w * h) / 1700);
  for (let i = 0; i < cracks; i++) {
    let cx = x + rng() * w, cy = y + rng() * h;
    let a = (rng() < 0.55 ? 0.45 : -1.2) + (rng() - 0.5) * 0.7;
    ctx.lineWidth = 1 + rng() * 1.8;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    const segs = 3 + Math.floor(rng() * 5);
    for (let k = 0; k < segs; k++) {
      a += (rng() - 0.5) * 0.8;
      const len = 7 + rng() * 15;
      cx += Math.cos(a) * len;
      cy += Math.sin(a) * len;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }
  ctx.restore();
  trace(ctx, pts);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();
}
function boulder(ctx, x, y, r, rng) {
  const sh = blob(x + r * 0.35, y + r * 0.4, r, 7, rng, 0.2, 0.7);
  trace(ctx, sh); ctx.fillStyle = 'rgba(23, 17, 10, 0.22)'; ctx.fill();
  const b = blob(x, y, r, 7, rng, 0.28, 0.78);
  inkPoly(ctx, b, rng() < 0.5 ? P.rockL : P.rock, 1.4);
  hatch(ctx, clipX(b, x, true), 2, 0.45, 1);
}
function shrub(ctx, x, y, r, rng) {
  const sp = circlePts(x + r * 0.4, y + r * 0.5, r * 0.9, 14, 0.6);
  trace(ctx, sp); ctx.fillStyle = 'rgba(23, 17, 10, 0.18)'; ctx.fill();
  for (const [rr, col, n] of [[r, P.shrub, 9], [r * 0.6, P.shrubL, 7]]) {
    const pts = [];
    const a0 = rng() * TAU;
    for (let i = 0; i < n * 2; i++) {
      const a = a0 + (i / (n * 2)) * TAU;
      const rad = i % 2 ? rr * 0.5 : rr;
      pts.push(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    inkPoly(ctx, pts, col, 1.2);
    hatch(ctx, clipX(pts, x + rr * 0.1, true), 2, 0.4, 1);
  }
  for (let i = 0; i < 4; i++) {
    const a = rng() * TAU, d = r * (0.2 + rng() * 0.55);
    inkPoly(ctx, circlePts(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.6, 6), P.bloom, 0.6);
  }
}

// ------------------------------------------------------------------ ground, water, roads
function drawGround(ctx, castle, rng) {
  ctx.fillStyle = P.ground;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  for (let i = 0; i < 34; i++) {
    const x = rng() * WORLD_W, y = rng() * WORLD_H * 0.62, r = 50 + rng() * 100;
    const p = blob(x, y, r, 9, rng, 0.32, 0.6);
    trace(ctx, p);
    const t = rng();
    ctx.fillStyle = t < 0.4 ? P.ground2 : t < 0.7 ? P.grass : P.ground3;
    ctx.fill();
    if (rng() < 0.5) hatch(ctx, p, 7, 0.1, rng() < 0.5 ? 1 : -1, 0.8);
  }
  // grass tufts and pebbles on the open coomb
  ctx.lineWidth = 0.9;
  for (let i = 0; i < 700; i++) {
    const x = rng() * WORLD_W, y = rng() * WORLD_H;
    if (isInOuterFootprint(castle, x, y, 10) || castle.cliffs.some((c) => inRect(c, x, y, 4))) continue;
    if (rng() < 0.82) {
      ctx.strokeStyle = P.tuft;
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x - 2.4, y - 4);
      ctx.moveTo(x, y); ctx.lineTo(x, y - 5.4);
      ctx.moveTo(x, y); ctx.lineTo(x + 2.4, y - 4);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else {
      inkPoly(ctx, blob(x, y, 1.8 + rng() * 2.6, 5, rng), P.rockL, 0.8);
    }
  }
}
function puddle(ctx, x, y, r, rng) {
  const p = blob(x, y, r, 10, rng, 0.25, 0.55);
  inkPoly(ctx, p.map((v, i) => v + (i % 2 ? 1.5 : 0)), P.mud, 0);
  inkPoly(ctx, p, P.water, 1.4);
  hatch(ctx, clipX(p, x + r * 0.2, true), 2.6, 0.22, 1, 0.7, '20, 40, 55');
  ctx.strokeStyle = 'rgba(214, 230, 238, 0.7)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const yy = y - r * 0.25 + i * r * 0.22;
    ctx.moveTo(x - r * (0.55 - i * 0.12), yy);
    ctx.lineTo(x - r * (0.15 - i * 0.1), yy);
  }
  ctx.stroke();
}
function drawStream(ctx, pts, rng, fromY = -Infinity, toY = Infinity) {
  const seg = pts.filter((p, i) => (p.y >= fromY || (pts[i + 1] && pts[i + 1].y >= fromY)) && (p.y <= toY || (pts[i - 1] && pts[i - 1].y <= toY)));
  if (seg.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  polyline(ctx, seg); ctx.strokeStyle = P.mud; ctx.lineWidth = 30; ctx.stroke();
  polyline(ctx, seg); ctx.strokeStyle = INK; ctx.lineWidth = 22; ctx.stroke();
  polyline(ctx, seg); ctx.strokeStyle = P.water; ctx.lineWidth = 19; ctx.stroke();
  polyline(ctx, seg); ctx.strokeStyle = P.waterD; ctx.globalAlpha = 0.45; ctx.lineWidth = 7; ctx.stroke();
  ctx.globalAlpha = 1;
  // current streaks
  ctx.strokeStyle = 'rgba(220, 235, 242, 0.75)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < seg.length - 1; i++) {
    const a = seg[i], b = seg[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
    for (let d = 4; d < len; d += 14) {
      const off = (rng() - 0.5) * 11;
      const px = a.x + ux * d - uy * off, py = a.y + uy * d + ux * off;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + ux * 6, py + uy * 6); ctx.stroke();
    }
  }
  ctx.restore();
}
function drawWaterfall(ctx, pts, fromY, rng) {
  const seg = pts.filter((p, i) => p.y >= fromY || (pts[i + 1] && pts[i + 1].y >= fromY));
  if (seg.length < 2) return;
  const a = seg[0], b = seg[seg.length - 1];
  const fall = [a.x - 11, a.y, a.x + 11, a.y, b.x + 17, b.y, b.x - 17, b.y];
  inkPoly(ctx, fall, P.water, 2);
  ctx.save();
  trace(ctx, fall);
  ctx.clip();
  ctx.strokeStyle = 'rgba(235, 244, 248, 0.85)';
  ctx.lineWidth = 1.4;
  for (let k = -14; k <= 14; k += 3.5) {
    ctx.beginPath();
    for (let yy = a.y; yy <= b.y; yy += 6) {
      const f = (yy - a.y) / (b.y - a.y);
      const xx = a.x + (b.x - a.x) * f + k * (0.75 + f * 0.5) + Math.sin(yy * 0.4 + k) * 1.2;
      if (yy === a.y) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
    }
    ctx.stroke();
  }
  ctx.restore();
  // foam at the lip and in the splash pool
  for (let i = 0; i < 16; i++) {
    const lip = i < 6;
    const cx = (lip ? a.x : b.x) + (rng() - 0.5) * (lip ? 22 : 40);
    const cy = (lip ? a.y + 2 : b.y - 10) + (rng() - 0.5) * (lip ? 5 : 16);
    inkPoly(ctx, blob(cx, cy, 2.5 + rng() * 3.5, 6, rng, 0.2), '#eef4f6', 0.7, 'rgba(23, 17, 10, 0.45)');
  }
}
function drawTracks(ctx, castle, rng) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const roads = castle.approachRoads
    .map((r) => (r.causeway ? { waypoints: r.waypoints.slice(0, (r.causewayFrom || 0) + 1) } : r))
    .filter((r) => r.waypoints.length > 1);
  for (const r of roads) { polyline(ctx, r.waypoints); ctx.strokeStyle = P.mud; ctx.globalAlpha = 0.55; ctx.lineWidth = 22; ctx.stroke(); }
  for (const r of roads) { polyline(ctx, r.waypoints); ctx.strokeStyle = P.ground2; ctx.globalAlpha = 0.6; ctx.lineWidth = 9; ctx.stroke(); }
  ctx.globalAlpha = 1;
  ctx.restore();
  // trampled pebbles
  for (const r of roads) {
    const w = r.waypoints;
    for (let i = 0; i < w.length - 1; i++) {
      const len = Math.hypot(w[i + 1].x - w[i].x, w[i + 1].y - w[i].y);
      for (let d = 0; d < len; d += 22) {
        if (rng() < 0.45) continue;
        const t = d / len;
        const x = w[i].x + (w[i + 1].x - w[i].x) * t + (rng() - 0.5) * 16, y = w[i].y + (w[i + 1].y - w[i].y) * t + (rng() - 0.5) * 16;
        inkPoly(ctx, blob(x, y, 1.4 + rng() * 1.4, 5, rng), P.rockL, 0.6);
      }
    }
  }
}
function drawCauseway(ctx, cw) {
  const pts = cw.pts;
  const hw = cw.halfWidth, wall = cw.wall;
  const outerW = (hw + wall) * 2;
  ctx.save();
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  // cast shadow to the south-east, then the parapet walls, then the paved roadway
  ctx.save();
  ctx.translate(8, 9);
  polyline(ctx, pts); ctx.strokeStyle = 'rgba(23, 17, 10, 0.28)'; ctx.lineWidth = outerW; ctx.stroke();
  ctx.restore();
  polyline(ctx, pts); ctx.strokeStyle = INK; ctx.lineWidth = outerW + 3; ctx.stroke();
  polyline(ctx, pts); ctx.strokeStyle = P.stone; ctx.lineWidth = outerW - 1; ctx.stroke();
  polyline(ctx, pts); ctx.strokeStyle = INK; ctx.lineWidth = hw * 2 + 2; ctx.stroke();
  polyline(ctx, pts); ctx.strokeStyle = P.flag; ctx.lineWidth = hw * 2; ctx.stroke();
  ctx.restore();
  // paving courses across the ramp with offset joints, and the parapet merlons
  ctx.save();
  ctx.strokeStyle = 'rgba(23, 17, 10, 0.38)';
  ctx.lineWidth = 0.9;
  const pr = hw + wall * 0.5;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len, nx = -uy, ny = ux;
    let row = 0;
    for (let d = 0; d < len; d += 9, row++) {
      const cx = a.x + ux * d, cy = a.y + uy * d;
      ctx.beginPath();
      ctx.moveTo(cx - nx * (hw - 1), cy - ny * (hw - 1)); ctx.lineTo(cx + nx * (hw - 1), cy + ny * (hw - 1));
      for (let k = -hw + 4 + (row % 2) * 6; k < hw - 2; k += 12) {
        ctx.moveTo(cx + nx * k, cy + ny * k); ctx.lineTo(cx + nx * k + ux * 9, cy + ny * k + uy * 9);
      }
      ctx.stroke();
    }
    for (let d = 6; d < len - 4; d += 16) {
      for (const side of [-1, 1]) {
        const cx = a.x + ux * d + nx * pr * side, cy = a.y + uy * d + ny * pr * side;
        const m = [cx - ux * 4 - nx * 3, cy - uy * 4 - ny * 3, cx + ux * 4 - nx * 3, cy + uy * 4 - ny * 3,
          cx + ux * 4 + nx * 3, cy + uy * 4 + ny * 3, cx - ux * 4 + nx * 3, cy - uy * 4 + ny * 3];
        inkPoly(ctx, m, P.stoneL, 1);
      }
    }
  }
  // the foot of the ramp: two squat pillars flank the only way on
  const a = pts[0], b = pts[1];
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
  for (const side of [-1, 1]) {
    const cx = a.x + nx * pr * side, cy = a.y + ny * pr * side;
    inkPoly(ctx, circlePts(cx + 2, cy + 3, 7.5, 14), P.face, 1.4);
    inkPoly(ctx, circlePts(cx, cy, 7.5, 14), P.stoneL, 1.6);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ masonry pieces
function faceStrip(ctx, x, y, w, h, slits = true) {
  if (w <= 1) return;
  ctx.fillStyle = P.face;
  ctx.fillRect(x, y, w, h);
  stoneCourses(ctx, x, y, w, h, true, mulberry32(Math.round(x * 13 + y * 7)), { stoneL: P.stoneD, stoneD: P.faceD }, 5, 12);
  hatch(ctx, rectPts(x, y, w, h), 2.2, 0.3, 1);
  if (slits) {
    ctx.fillStyle = INK;
    for (let sx = x + 22; sx < x + w - 10; sx += 46) ctx.fillRect(sx, y + h * 0.22, 2, h * 0.55);
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(x, y, w, h);
}
function merlonRun(ctx, x0, y0, x1, y1, skip) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const ux = (x1 - x0) / len, uy = (y1 - y0) / len, nx = uy, ny = -ux; // outward normal (left of travel)
  for (let d = 7; d + 11 <= len - 4; d += 19) {
    const cx = x0 + ux * (d + 5.5), cy = y0 + uy * (d + 5.5);
    if (skip && skip(cx, cy)) continue;
    const bx = cx - nx * 4, by = cy - ny * 4;
    const m = [bx - ux * 5.5 - nx * 3.6, by - uy * 5.5 - ny * 3.6, bx + ux * 5.5 - nx * 3.6, by + uy * 5.5 - ny * 3.6,
      bx + ux * 5.5 + nx * 3.6, by + uy * 5.5 + ny * 3.6, bx - ux * 5.5 + nx * 3.6, by - uy * 5.5 + ny * 3.6];
    inkPoly(ctx, m, P.stoneL, 1.3);
    hatch(ctx, m, 1.8, 0.35, 1);
  }
}
function towerDrum(ctx, castle, t, faceH = 12) {
  const onDeck = (px, py) => isInOuterFootprint(castle, px, py, 0) && !getCourtyardRects(castle).some((c) => inRect(c, px, py));
  const N = 40;
  const drum = [t.x - t.r, t.y];
  for (let i = 0; i <= N; i++) {
    const a = Math.PI * (1 - i / N);
    const px = t.x + Math.cos(a) * t.r, py = t.y + Math.sin(a) * t.r;
    drum.push(px, py + (onDeck(px, py + 2.5) ? 3 : faceH));
  }
  drum.push(t.x + t.r, t.y);
  shadowFill(ctx, drum.map((v, i) => v + (i % 2 ? 6 : 5)), 0.2);
  inkPoly(ctx, drum, P.face, 2.2);
  ctx.strokeStyle = 'rgba(23, 17, 10, 0.4)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (let sx = t.x - t.r + 8; sx < t.x + t.r - 3; sx += 10) { ctx.moveTo(sx, t.y); ctx.lineTo(sx, t.y + t.r + faceH); }
  ctx.stroke();
  hatch(ctx, clipX(drum, t.x + t.r * 0.15, true), 2.1, 0.45, 1);
}
/** Round platform with a crenellated rim (all round, or only the north half for wall bastions). */
function roundTop(ctx, x, y, r, rng, northOnly = false) {
  inkPoly(ctx, circlePts(x, y, r, 40), P.stone, 2.2);
  const deck = circlePts(x, y, r - 6.5, 40);
  inkPoly(ctx, deck, P.flag, 1.1);
  ctx.strokeStyle = 'rgba(23, 17, 10, 0.32)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(x, y, (r - 6.5) * 0.5, 0, TAU);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + 0.2;
    ctx.moveTo(x + Math.cos(a) * (r - 6.5) * 0.5, y + Math.sin(a) * (r - 6.5) * 0.5);
    ctx.lineTo(x + Math.cos(a) * (r - 6.5), y + Math.sin(a) * (r - 6.5));
  }
  ctx.stroke();
  hatch(ctx, clipX(deck, x + (r - 6.5) * 0.25, true), 2.4, 0.18, 1);
  if (!northOnly) inkPoly(ctx, rectPts(x - 4, y - 4, 8, 8), P.woodL, 1);
  const n = Math.round(r * 0.36);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    if (northOnly && Math.sin(a) > 0.15) continue;
    ctx.save();
    ctx.translate(x + Math.cos(a) * (r - 3.4), y + Math.sin(a) * (r - 3.4));
    ctx.rotate(a);
    inkPoly(ctx, rectPts(-3.4, -4.2, 6.8, 8.4), P.stoneL, 1.2);
    ctx.restore();
  }
  void rng;
}
function cobblePath(ctx, pts, rng, half = 11) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 1) continue;
    const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len, nx = -uy, ny = ux;
    for (let d = 0; d < len; d += 8) {
      for (let off = -half; off <= half; off += 8) {
        const o = off + ((Math.round(d / 8) % 2) ? 4 : 0);
        if (Math.abs(o) > half + 1) continue;
        const q = blob(a.x + ux * d + nx * o, a.y + uy * d + ny * o, 3.8, 5, rng, 0.2);
        inkPoly(ctx, q, rng() < 0.3 ? P.courtD : P.cobble, 0.6, 'rgba(23, 17, 10, 0.5)');
      }
    }
  }
}
function prop(ctx, kind, x, y, rng) {
  const shadow = (rx, ry) => { trace(ctx, circlePts(x + 2.5, y + 3, rx, 14, ry / rx)); ctx.fillStyle = 'rgba(23, 17, 10, 0.22)'; ctx.fill(); };
  if (kind === 'barrels') {
    for (const [dx, dy] of [[-4, 0], [4, 0], [0, -7]]) {
      shadow(4, 3);
      inkPoly(ctx, circlePts(x + dx, y + dy, 4, 14), P.woodL, 1.2);
      ctx.strokeStyle = '#3a3a3e'; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.arc(x + dx, y + dy, 2.6, 0, TAU); ctx.stroke();
    }
  } else if (kind === 'crates') {
    for (const [dx, dy, s] of [[-4, 1, 8], [5, -2, 7], [0, -8, 6]]) {
      shadow(5, 3);
      inkPoly(ctx, rectPts(x + dx - s / 2, y + dy - s / 2, s, s), P.woodL, 1.2);
      ctx.strokeStyle = 'rgba(23, 17, 10, 0.6)'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(x + dx - s / 2, y + dy - s / 2); ctx.lineTo(x + dx + s / 2, y + dy + s / 2); ctx.stroke();
    }
  } else if (kind === 'bench') {
    shadow(15, 5);
    const b = rectPts(x - 15, y - 5, 30, 10);
    inkPoly(ctx, b, P.woodL, 1.4);
    ctx.strokeStyle = 'rgba(23, 17, 10, 0.55)'; ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let px = x - 10; px < x + 15; px += 5) { ctx.moveTo(px, y - 5); ctx.lineTo(px, y + 5); }
    ctx.stroke();
    hatch(ctx, rectPts(x - 15, y + 1, 30, 4), 1.8, 0.4, 1);
  } else if (kind === 'cart') {
    shadow(12, 6);
    const b = rectPts(x - 10, y - 6, 20, 12);
    inkPoly(ctx, b, P.woodL, 1.5);
    hatch(ctx, clipX(b, x + 2, true), 1.8, 0.4, 1);
    for (const wx of [x - 6, x + 6]) for (const wy of [y - 7, y + 7]) inkPoly(ctx, rectPts(wx - 3, wy - 1.2, 6, 2.4), P.wood, 1);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x - 10, y - 2); ctx.lineTo(x - 20, y - 2); ctx.moveTo(x - 10, y + 2); ctx.lineTo(x - 20, y + 2); ctx.stroke();
  } else if (kind === 'rack') {
    shadow(12, 4);
    ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x - 12, y); ctx.lineTo(x + 12, y); ctx.stroke();
    ctx.strokeStyle = P.woodL; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.strokeStyle = '#8d949a'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let px = x - 9; px <= x + 9; px += 4.5) { ctx.moveTo(px, y + 3); ctx.lineTo(px + 2, y - 11); }
    ctx.stroke();
  } else if (kind === 'brazier') {
    shadow(6, 4);
    inkPoly(ctx, circlePts(x, y, 5, 12), '#3a3a3e', 1.2);
    inkPoly(ctx, circlePts(x, y - 1, 3, 10), '#e8742a', 0.6);
    inkPoly(ctx, circlePts(x - 0.5, y - 1.5, 1.6, 8), '#ffd27a', 0);
  }
}

// ------------------------------------------------------------------ the citadel
/** Rounded rectangle as a flat point list (corner radius r, `n` points per corner). */
function roundRect(x, y, w, h, r, n = 8) {
  const pts = [];
  const corner = (cx, cy, a0) => {
    for (let i = 0; i <= n; i++) {
      const a = a0 + (i / n) * (Math.PI / 2);
      pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
  };
  corner(x + w - r, y + r, -Math.PI / 2);
  corner(x + w - r, y + h - r, 0);
  corner(x + r, y + h - r, Math.PI / 2);
  corner(x + r, y + r, Math.PI);
  return pts;
}

/**
 * The citadel: a yard backed against the mountains, closed by a tall north wall (with the
 * Citadel Gate) and an east wall that runs down to the inner gate.
 */
function drawCitadel(ctx, castle, rng) {
  const yard = castle.innerWard;
  const pass = castle.segments.find((s) => s.inner);
  const gate = castle.segments.find((s) => s.id === 'citadel_gate');
  const wn = castle.ramparts.find((r) => r.id === 'cit_n');
  const we = castle.ramparts.find((r) => r.id === 'cit_e');
  const towers = castle.towers;

  // yard floor (the mountains lap over its west and south edges)
  ctx.fillStyle = P.court;
  ctx.fillRect(yard.x, yard.y, yard.w, yard.h);
  ctx.fillRect(pass.x - 2, pass.y, pass.w + 4, pass.h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(yard.x, yard.y, yard.w, yard.h);
  ctx.clip();
  for (let i = 0; i < 5; i++) {
    const p = blob(yard.x + rng() * yard.w, yard.y + rng() * yard.h, 26 + rng() * 34, 9, rng, 0.3, 0.6);
    trace(ctx, p); ctx.fillStyle = rng() < 0.5 ? P.courtD : '#857c69'; ctx.fill();
  }
  ctx.strokeStyle = 'rgba(23, 17, 10, 0.2)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let i = 0; i < 220; i++) {
    const x = yard.x + rng() * yard.w, y = yard.y + rng() * yard.h;
    ctx.moveTo(x, y); ctx.lineTo(x + 3 + rng() * 3, y);
  }
  ctx.stroke();
  // cobbled lanes round the Horn Tower's platform and the ways in from both gates
  const kp = castle.keepPlatform;
  const loop = [
    { x: kp.x - 18, y: kp.y - 18 }, { x: kp.x + kp.w + 18, y: kp.y - 18 }, { x: kp.x + kp.w + 18, y: kp.y + kp.h + 22 },
    { x: kp.x - 18, y: kp.y + kp.h + 22 }, { x: kp.x - 18, y: kp.y - 18 },
  ];
  cobblePath(ctx, loop, rng, 8);
  cobblePath(ctx, [{ x: gate.entryPoint.x, y: yard.y + 4 }, { x: gate.entryPoint.x, y: kp.y - 18 }], rng, 10);
  cobblePath(ctx, [{ x: kp.x + kp.w + 18, y: kp.y + kp.h + 22 }, { x: pass.x - 20, y: pass.y + pass.h / 2 }, { x: pass.x + pass.w + 4, y: pass.y + pass.h / 2 }], rng, 10);
  ctx.restore();

  // the citadel stands taller than the Long Wall: it throws a deep shadow onto the run that abuts it
  for (const st of castle.wallSteps || []) {
    const run = castle.ramparts.find((r) => r.zoneGroup === 'N' && Math.abs(r.x - st.x) < 2);
    if (!run) continue;
    const gr = ctx.createLinearGradient(st.x, 0, st.x + 50, 0);
    gr.addColorStop(0, 'rgba(23, 17, 10, 0.62)');
    gr.addColorStop(1, 'rgba(23, 17, 10, 0)');
    ctx.fillStyle = gr;
    ctx.fillRect(st.x, run.y, 50, run.h + 12);
  }
  // the east wall's shadow falls across the yard's east lane
  shadowFill(ctx, rectPts(we.x - 10, we.y + wn.h, 10, we.h - wn.h), 0.12);

  // inner faces seen from behind: the tall north wall, and the foot of the east wall
  faceStrip(ctx, wn.x, wn.y + wn.h, we.x - wn.x, wn.faceH);

  // wall-walks
  const outline = [wn.x, wn.y, we.x + we.w, wn.y, we.x + we.w, we.y + we.h, we.x, we.y + we.h, we.x, wn.y + wn.h, wn.x, wn.y + wn.h];
  inkPoly(ctx, outline, P.stone, 0);
  ctx.save();
  trace(ctx, outline);
  ctx.clip();
  stoneCourses(ctx, wn.x, wn.y, wn.w, wn.h, true, rng, P, 10, 17);
  stoneCourses(ctx, we.x, wn.y + wn.h, we.w, we.h - wn.h, false, rng, P, 10, 17);
  ctx.restore();
  trace(ctx, outline); ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();

  // battlements: along the north face (not over towers or the gate) and down the east face
  const skip = (x, y) => towers.some((t) => Math.hypot(x - t.x, y - t.y) < t.r + 4) || inRect(gate, x, y, 2);
  merlonRun(ctx, wn.x, wn.y, we.x + we.w, wn.y, skip);
  merlonRun(ctx, we.x + we.w, wn.y, we.x + we.w, we.y + we.h, skip);

  // where the lower Long Wall butts against the citadel: a tall end face and a heavy edge
  for (const st of castle.wallSteps || []) {
    const run = castle.ramparts.find((r) => r.zoneGroup === 'N' && Math.abs(r.x - st.x) < 2);
    if (!run) continue;
    const y0 = run.y, y1 = run.y + run.h;
    inkPoly(ctx, rectPts(st.x, y0, 13, y1 - y0 + 12), P.faceD, 1.8);
    stoneCourses(ctx, st.x + 1, y0 + 1, 11, y1 - y0 + 10, false, rng, { stoneL: P.stoneD, stoneD: P.faceD }, 5, 10);
    hatch(ctx, rectPts(st.x, y0, 13, y1 - y0 + 12), 2, 0.5, 1);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(st.x, y0 - 2); ctx.lineTo(st.x, y1 + 12); ctx.stroke();
  }
  if (castle.keepPlatform) drawKeepPlatform(ctx, castle, rng);
}

/** The square walled platform the Horn Tower stands on: a wall-walk all round, one stair at the bottom. */
function drawKeepPlatform(ctx, castle, rng) {
  const p = castle.keepPlatform;
  const sts = (castle.keepStairs || []).map((id) => castle.stairs.find((s) => s.id === id)).filter(Boolean);
  shadowFill(ctx, rectPts(p.x + 9, p.y + 10, p.w, p.h + 12), 0.2);
  faceStrip(ctx, p.x, p.y + p.h, p.w, p.faceH);
  inkPoly(ctx, rectPts(p.x, p.y, p.w, p.h), P.stone, 2.6);
  stoneCourses(ctx, p.x + 1, p.y + 1, p.w - 2, p.h - 2, true, rng, P, 10, 17);
  // battlements round the outer edge (left open where the stair arrives)
  // battlements stay open where each stair arrives
  const skip = (x, y) => sts.some((st) => Math.hypot(x - st.fan.cx, y - st.fan.cy) < st.fan.r + 3);
  merlonRun(ctx, p.x, p.y, p.x + p.w, p.y, skip);
  merlonRun(ctx, p.x + p.w, p.y, p.x + p.w, p.y + p.h, skip);
  merlonRun(ctx, p.x + p.w, p.y + p.h, p.x, p.y + p.h, skip);
  merlonRun(ctx, p.x, p.y + p.h, p.x, p.y, skip);
  trace(ctx, rectPts(p.x, p.y, p.w, p.h)); ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
}

function drawGatehouse(ctx, seg, rng) {
  const { x, y, w, h } = seg;
  inkPoly(ctx, rectPts(x, y, w, h), P.stoneL, 2.4);
  stoneCourses(ctx, x + 2, y + 2, w - 4, h - 4, true, rng, P, 9, 14);
  // murder-hole grate over the gate passage
  inkPoly(ctx, rectPts(x + 14, y + 16, w - 28, 12), '#2b241d', 1.4);
  ctx.strokeStyle = '#8d949a';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let bx = x + 18; bx < x + w - 15; bx += 5) { ctx.moveTo(bx, y + 16); ctx.lineTo(bx, y + 28); }
  ctx.stroke();
  // timber gate leaves on the inner face
  door(ctx, x + w * 0.24, y + h - 2, w * 0.52, 14, { wood: P.wood }, true);
  heater(ctx, x + w / 2, y + 40, 1.25, P.banner, 'tower');
}

/** The inner gate's archway (baked); its timber leaves are drawn live by drawInnerGateLeaves. */
function drawInnerGate(ctx, seg, rng) {
  const { x, y, w, h } = seg;
  for (const [py, ph] of [[y - 6, 12], [y + h - 6, 12]]) {
    inkPoly(ctx, rectPts(x - 4, py, w + 8, ph), P.stoneL, 1.8);
    stoneCourses(ctx, x - 3, py + 1, w + 6, ph - 2, true, rng, P, 6, 10);
  }
  ctx.fillStyle = 'rgba(23, 17, 10, 0.18)';
  ctx.fillRect(x, y + 6, w, h - 12);
  // hinge posts
  for (const py of [y + 6, y + h - 10]) inkPoly(ctx, rectPts(x + w * 0.5 - 2.5, py, 5, 4), '#3a3a3e', 1);
  heater(ctx, x + w + 9, y + h / 2, 0.9, P.banner, 'tower');
}

/**
 * The inner gate's two timber leaves: folded back against the passage walls while the gate is
 * open, swung across it while shut. `hpPct` darkens and splinters them as they take damage.
 */
export function drawInnerGateLeaves(ctx, seg, closed, hpPct = 1) {
  const { x, y, w, h } = seg;
  const gx = x + w * 0.5;
  const wood = hpPct > 0.6 ? P.woodL : hpPct > 0.3 ? '#87623e' : '#6e4d30';
  const leaf = (pts) => {
    inkPoly(ctx, pts, wood, 1.8);
  };
  ctx.save();
  ctx.lineJoin = 'round';
  if (closed) {
    const half = (h - 12) / 2;
    for (const y0 of [y + 6, y + 6 + half]) {
      leaf([gx - 6, y0, gx + 6, y0, gx + 6, y0 + half, gx - 6, y0 + half]);
      ctx.strokeStyle = 'rgba(23, 17, 10, 0.6)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      for (let py = y0 + 5; py < y0 + half; py += 5) { ctx.moveTo(gx - 6, py); ctx.lineTo(gx + 6, py); }
      ctx.stroke();
      ctx.strokeStyle = '#3a3a3e';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(gx - 6, y0 + half * 0.3); ctx.lineTo(gx + 6, y0 + half * 0.3); ctx.moveTo(gx - 6, y0 + half * 0.75); ctx.lineTo(gx + 6, y0 + half * 0.75); ctx.stroke();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(gx - 6, y + h / 2); ctx.lineTo(gx + 6, y + h / 2); ctx.stroke();
  } else {
    // folded back towards the citadel yard, flat against the passage walls
    const L = (h - 12) / 2;
    for (const [y0, dir] of [[y + 6, 1], [y + h - 6, -1]]) {
      const pts = [gx, y0, gx - L, y0, gx - L, y0 + 6 * dir, gx, y0 + 6 * dir];
      leaf(pts);
      ctx.strokeStyle = 'rgba(23, 17, 10, 0.55)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (let px = gx - 5; px > gx - L; px -= 5) { ctx.moveTo(px, y0); ctx.lineTo(px, y0 + 6 * dir); }
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** The Horn Tower: a slender round tower, tall enough to cast a long shadow, with a beacon on top. */
function drawHornTower(ctx, k, rng) {
  // A round tower seen from above and a little from the south: the crenellated roof disc,
  // below it the visible band of the drum's south face, and the door set into that face.
  const cx = k.x + k.w / 2;
  const r = k.w / 2;                  // roof radius
  const topY = k.y + 10;              // centre of the roof disc
  const baseY = k.y + k.h + 4;        // lowest point of the drum's foot (front of the base ellipse)
  const ry = r * 0.32;                // the foot ellipse, foreshortened
  // cast shadow: the drum footprint swept to the south-east (hull of two ellipses)
  {
    const fy = baseY - ry, dx = 30, dy = 18;
    const a0 = Math.atan2(dy / ry, dx / r) + Math.PI / 2;
    const sh = [];
    for (let i = 0; i <= 16; i++) { const a = a0 + (i / 16) * Math.PI; sh.push(cx + Math.cos(a) * r, fy + Math.sin(a) * ry); }
    for (let i = 0; i <= 16; i++) { const a = a0 + Math.PI + (i / 16) * Math.PI; sh.push(cx + dx + Math.cos(a) * r, fy + dy + Math.sin(a) * ry); }
    trace(ctx, sh); ctx.fillStyle = 'rgba(23, 17, 10, 0.24)'; ctx.fill();
    hatch(ctx, sh, 2.6, 0.24, 1);
  }
  // drum: straight sides from the roof's widest line down to the foot ellipse
  const drum = [cx - r, topY];
  for (let i = 0; i <= 24; i++) { const a = Math.PI - (i / 24) * Math.PI; drum.push(cx + Math.cos(a) * r, baseY - ry + Math.sin(a) * ry); }
  drum.push(cx + r, topY);
  inkPoly(ctx, drum, P.face, 2.2);
  ctx.save(); trace(ctx, drum); ctx.clip();
  stoneCourses(ctx, cx - r, topY, r * 2, baseY - topY, true, rng, { stoneL: P.stoneD, stoneD: P.faceD }, 5, 9);
  // round shading: lit on the left, dark on the right
  hatch(ctx, [cx + r * 0.25, topY, cx + r, topY, cx + r, baseY, cx + r * 0.25, baseY], 2, 0.42, 1);
  hatch(ctx, [cx + r * 0.65, topY, cx + r, topY, cx + r, baseY, cx + r * 0.65, baseY], 1.6, 0.35, -1);
  ctx.restore();
  trace(ctx, drum); ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
  // roof disc with a crenellated rim (drawn over the top of the drum)
  inkPoly(ctx, circlePts(cx, topY, r, 32), P.stone, 2.4);
  inkPoly(ctx, circlePts(cx, topY, r - 6, 32), P.flag, 1.1);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU + 0.15;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * (r - 3), topY + Math.sin(a) * (r - 3));
    ctx.rotate(a);
    inkPoly(ctx, rectPts(-3, -4, 6, 8), P.stoneL, 1.1);
    ctx.restore();
  }
  // door: an arched timber door set into the drum face, its sill on the foot line
  const dw = 11, dh = 11, dyB = baseY - 1.5;
  const arch = [cx - dw / 2, dyB];
  for (let i = 0; i <= 10; i++) { const a = Math.PI + (i / 10) * Math.PI; arch.push(cx + Math.cos(a) * dw / 2, dyB - dh + dw / 2 + Math.sin(a) * dw / 2); }
  arch.push(cx + dw / 2, dyB);
  inkPoly(ctx, arch, '#1f1a14', 1.6);
  const leaf = [];
  for (let i = 0; i < arch.length; i += 2) leaf.push(cx + (arch[i] - cx) * 0.78, dyB - (dyB - arch[i + 1]) * 0.84);
  inkPoly(ctx, leaf, P.wood, 0.9);
  ctx.strokeStyle = 'rgba(23, 17, 10, 0.6)'; ctx.lineWidth = 0.7;
  ctx.beginPath(); for (const px of [cx - 1.8, cx + 1.8]) { ctx.moveTo(px, dyB - dh + 2.5); ctx.lineTo(px, dyB); } ctx.stroke();
  ctx.fillStyle = '#3a3a3e'; ctx.fillRect(cx - dw * 0.39, dyB - 4.5, dw * 0.78, 1.2);
  // arrow slits either side of the door
  ctx.fillStyle = INK;
  for (const sx of [cx - r * 0.55, cx + r * 0.55]) ctx.fillRect(sx - 0.9, topY + r + 1.5, 1.8, 5.5);
  // the horn spire: a small upper turret with the beacon fire
  const sr = 9;
  inkPoly(ctx, circlePts(cx + 2, topY + 3, sr, 18), P.face, 1.6);
  inkPoly(ctx, circlePts(cx, topY, sr, 18), P.stoneL, 1.8);
  const glow = ctx.createRadialGradient(cx, topY, 1, cx, topY, 22);
  glow.addColorStop(0, 'rgba(255, 190, 90, 0.75)');
  glow.addColorStop(1, 'rgba(255, 140, 40, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - 22, topY - 22, 44, 44);
  inkPoly(ctx, circlePts(cx, topY, 6, 14), '#3a3a3e', 1.2);
  inkPoly(ctx, blob(cx, topY - 1, 4.4, 7, rng, 0.25), '#e8742a', 0.8);
  inkPoly(ctx, blob(cx, topY - 1.6, 2.2, 6, rng, 0.2), '#ffd27a', 0);
  // the banner is the live keep flag (js/terrain.js), planted on the rim at k.bannerX/Y
}

// ------------------------------------------------------------------ the Long Wall
function drawLongWall(ctx, castle, rng) {
  const runs = castle.ramparts.filter((r) => r.zoneGroup === 'N');
  const bastions = castle.towers.filter((t) => t.id.startsWith('bastion'));
  const culvert = castle.segments.find((s) => s.id === 'culvert');
  // inner faces (seen from behind) with timber hoardings
  for (const r of runs) {
    const y = r.y + r.h;
    faceStrip(ctx, r.x, y, r.w, r.faceH);
  }
  // timber hoardings and scaffold walks against the inner face, clear of stairs and wall runs
  const stairsX = castle.stairs.map((st) => st.fan ? st.fan.cx : st.x + st.w / 2);
  const entries = castle.segments.map((sg) => sg.entryPoint.x);
  for (const r of runs) {
    let start = null;
    const y = r.y + r.h + 12;
    const free = (x) => !stairsX.some((sx) => Math.abs(sx - x) < 46) && !entries.some((ex) => Math.abs(ex - x) < 30) && x > r.x + 10 && x < r.x + r.w - 10;
    const flush = (x0, x1) => {
      if (x1 - x0 < 26) return;
      inkPoly(ctx, rectPts(x0, y, x1 - x0, 9), P.woodL, 1.4);
      ctx.strokeStyle = 'rgba(23, 17, 10, 0.55)'; ctx.lineWidth = 0.8;
      ctx.beginPath(); for (let px = x0 + 5; px < x1; px += 5) { ctx.moveTo(px, y); ctx.lineTo(px, y + 9); } ctx.stroke();
      hatch(ctx, rectPts(x0, y + 5, x1 - x0, 4), 1.8, 0.35, 1);
      for (let px = x0 + 3; px < x1; px += 18) inkPoly(ctx, rectPts(px - 1.5, y + 8, 3, 5), P.wood, 0.9);
    };
    for (let x = r.x; x <= r.x + r.w; x += 4) {
      if (free(x)) { if (start === null) start = x; } else if (start !== null) { flush(start, x - 4); start = null; }
    }
    if (start !== null) flush(start, r.x + r.w - 10);
  }
  // culvert arch where the stream leaves the wall
  if (culvert) {
    const cx = culvert.x + culvert.w / 2, y = culvert.y + culvert.h - 2;
    inkPoly(ctx, [cx - 14, y + 14, cx - 14, y + 5, cx - 9, y, cx + 9, y, cx + 14, y + 5, cx + 14, y + 14], '#1f1a14', 1.8);
    ctx.strokeStyle = '#8d949a'; ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (let bx = cx - 10; bx <= cx + 10; bx += 4) { ctx.moveTo(bx, y + 2); ctx.lineTo(bx, y + 14); }
    ctx.stroke();
  }
  // walkways
  for (const r of runs) {
    ctx.fillStyle = P.stone;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    stoneCourses(ctx, r.x, r.y, r.w, r.h, true, rng, P, 10, 17);
  }
  // ink edges: north rim, inner edge, and the short step faces between runs
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (const r of runs) {
    ctx.moveTo(r.x, r.y); ctx.lineTo(r.x + r.w, r.y);
    ctx.moveTo(r.x, r.y + r.h); ctx.lineTo(r.x + r.w, r.y + r.h);
  }
  ctx.stroke();
  for (let i = 0; i < runs.length - 1; i++) {
    const a = runs[i], b = runs[i + 1];
    const x = a.x + a.w;
    ctx.beginPath();
    ctx.moveTo(x, Math.min(a.y, b.y)); ctx.lineTo(x, Math.max(a.y + a.h, b.y + b.h));
    ctx.strokeStyle = 'rgba(23, 17, 10, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // battlements on the enemy side
  const skip = (x, y) => castle.towers.some((t) => Math.hypot(x - t.x, y - t.y) < t.r + 4);
  for (const r of runs) merlonRun(ctx, r.x, r.y, r.x + r.w, r.y, skip);
  // bastions covering the steps
  for (const b of bastions) {
    shadowFill(ctx, circlePts(b.x + 4, b.y + 5, b.r, 30), 0.18);
    roundTop(ctx, b.x, b.y, b.r, rng, true);
  }
}

// ------------------------------------------------------------------ main bake
export function bakeGorgeBase(castle, scale = 2, opts = {}) {
  const off = document.createElement('canvas');
  off.width = Math.round(WORLD_W * scale);
  off.height = Math.round(WORLD_H * scale);
  const ctx = off.getContext('2d');
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  const rng = mulberry32(castle.seed);

  drawGround(ctx, castle, rng);
  if (opts.roads !== false) drawTracks(ctx, castle, rng); // the ground beside them stays clear either way

  // puddles on the coomb and in the Deep (never on the walls, tracks or stream)
  const stream = castle.stream || [];
  const roads = castle.approachRoads;
  const blocked = (x, y, r) => castle.cliffs.some((c) => inRect(c, x, y, r + 6))
    || nearPolyline(stream, x, y, r + 16)
    || roads.some((rd) => nearPolyline(rd.waypoints, x, y, r + (rd.causeway ? 34 : 16)))
    || (isInOuterFootprint(castle, x, y, r + 6) && !getCourtyardRects(castle).some((c) => inRect(c, x, y, -r - 14)));
  let tries = 0;
  for (let placed = 0; placed < 9 && tries < 400; tries++) {
    const x = 40 + rng() * (WORLD_W - 80), y = 30 + rng() * 560, r = 10 + rng() * 16;
    if (blocked(x, y, r)) continue;
    if (inRect(castle.keep, x, y, r + 46)) continue;
    puddle(ctx, x, y, r, rng);
    placed++;
  }

  // the gorge walls: left, right and the back rocks
  for (const c of castle.cliffs) rockMass(ctx, rockOutline(c, rng), rng, c);
  // loose boulders and shrubs at the foot of the mountains (outside every lane)
  const foot = [
    [40, 266], [18, 258], [1196, 310], [1246, 304], [1224, 300],
  ];
  for (const [x, y] of foot) boulder(ctx, x, y, 8 + rng() * 7, rng);
  for (const [x, y] of [[30, 120], [62, 70], [1240, 70], [1210, 140], [130, 30], [1150, 40], [470, 18], [1000, 30], [640, 60]]) shrub(ctx, x, y, 9 + rng() * 5, rng);

  // castle ground shadow
  for (const o of castle.outerRects) shadowFill(ctx, rectPts(o.x + 10, o.y + 12, o.w, Math.min(o.h, 600 - o.y)), 0.14);

  // the Deep floor
  for (const cr of castle.courtyardRects.filter((r) => r.x >= 470)) { ctx.fillStyle = P.court; ctx.fillRect(cr.x, cr.y, cr.w, cr.h); }
  ctx.save();
  ctx.beginPath();
  for (const cr of castle.courtyardRects.filter((r) => r.x >= 470)) ctx.rect(cr.x, cr.y, cr.w, cr.h);
  ctx.clip();
  for (let i = 0; i < 10; i++) {
    const p = blob(480 + rng() * 680, 380 + rng() * 220, 30 + rng() * 50, 9, rng, 0.3, 0.6);
    trace(ctx, p); ctx.fillStyle = rng() < 0.5 ? P.courtD : '#857c69'; ctx.fill();
  }
  ctx.strokeStyle = 'rgba(23, 17, 10, 0.2)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let i = 0; i < 340; i++) {
    const x = 470 + rng() * 700, y = 334 + rng() * 276;
    ctx.moveTo(x, y); ctx.lineTo(x + 3 + rng() * 3, y);
  }
  ctx.stroke();
  // cobbled way from the inner gate along the back of the Long Wall
  const ig = castle.segments.find((sg) => sg.inner);
  if (ig) cobblePath(ctx, [{ x: ig.x + ig.w, y: ig.y + ig.h / 2 }, { x: 600, y: 470 }, { x: 760, y: 452 }, { x: 990, y: 456 }, { x: 1150, y: 480 }], rng, 9);
  ctx.restore();

  // the shallow stream: field, under the Culvert, across the Deep and out through a cleft in the rocks
  if (stream.length) {
    ctx.save();
    ctx.lineCap = 'round';
    polyline(ctx, stream.filter((p) => p.y >= 560)); ctx.strokeStyle = P.rockDD; ctx.lineWidth = 46; ctx.stroke();
    ctx.restore();
    drawStream(ctx, stream, rng);
    // stepping stones and pebble bars where it is shallowest
    for (const [sx, sy] of [[824, 446], [836, 462], [848, 520], [856, 536], [826, 150], [842, 132]]) {
      inkPoly(ctx, blob(sx, sy, 3.6 + rng() * 1.6, 6, rng, 0.2), P.rockL, 1);
    }
  }
  // the causeway up to the Citadel Gate
  if (castle.causeway) drawCauseway(ctx, castle.causeway);

  // citadel ring, Long Wall, stairs, towers, gate
  drawLongWall(ctx, castle, rng);
  drawCitadel(ctx, castle, rng);
  for (const s of castle.stairs) drawStairs(ctx, s, PAL_STAIRS, castle);
  for (const t of castle.towers) {
    if (t.id.startsWith('bastion')) continue;
    // the citadel's towers stand taller than the Long Wall's bastions; the gate turret is squat
    towerDrum(ctx, castle, t, towerDrumH(castle, t));
    roundTop(ctx, t.x, t.y, t.r, rng, false);
  }
  const gate = castle.segments.find((s) => s.kind === 'gate');
  if (gate) drawGatehouse(ctx, gate, rng);

  // the inner gate and the Horn Tower
  for (const sg of castle.segments) if (sg.inner) drawInnerGate(ctx, sg, rng);
  drawHornTower(ctx, castle.keep, rng);

  // props: benches and stores along the yard walls, carts and racks in the Deep
  const props = [
    ['bench', 128, 440], ['barrels', 108, 606], ['crates', 380, 624], ['bench', 368, 432], ['rack', 118, 560],
    ['cart', 590, 584], ['barrels', 640, 590], ['crates', 690, 590], ['rack', 760, 594], ['barrels', 950, 590],
    ['crates', 1155, 590], ['bench', 1140, 430], ['brazier', 486, 400], ['brazier', 1150, 402],
  ];
  for (const [kind, x, y] of props) prop(ctx, kind, x, y, rng);

  // dark edges
  ctx.save();
  const vig = ctx.createRadialGradient(WORLD_W / 2, WORLD_H / 2, WORLD_W * 0.34, WORLD_W / 2, WORLD_H / 2, WORLD_W * 0.66);
  vig.addColorStop(0, 'rgba(23, 17, 10, 0)');
  vig.addColorStop(1, 'rgba(23, 17, 10, 0.26)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  ctx.restore();
  void OR;
  return off;
}
