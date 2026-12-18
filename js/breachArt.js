// js/breachArt.js
// Woodcut art for destroyed walls and gates: a collapsed section with broken, stepped wall
// ends, a rubble talus spilling out of both faces and fallen merlons; gates add smashed door
// leaves, splinters and a bent iron grate. The image stays the same while masons rebuild;
// only drawRebuildTag shows their progress.

import { WALL_FACE_H, breachInsets } from './castles.js';

const INK = '#17110a';
const TAU = Math.PI * 2;

// one stone per castle (matches the terrain palettes); dust = the floor of the gap
const PAL = {
  plains: { stone: '#d8c8a0', stoneL: '#e8dcbc', stoneD: '#b7a47c', face: '#a99470', dust: '#bba57c', wood: '#7a5530', woodL: '#a0784a' },
  highlands: { stone: '#adafa8', stoneL: '#c5c7c0', stoneD: '#8f918a', face: '#7b7e78', dust: '#9e9c8e', wood: '#6b4a2a', woodL: '#8f6a42' },
  river: { stone: '#dbdacf', stoneL: '#ebeae2', stoneD: '#bcbbb0', face: '#a3a69f', dust: '#c2bfaf', wood: '#6e4c2a', woodL: '#94704a' },
  volcanic: { stone: '#7a757d', stoneL: '#928d95', stoneD: '#5f5a63', face: '#4b4650', dust: '#66595a', wood: '#4f3520', woodL: '#6e4c30' },
  frost: { stone: '#c3cbd2', stoneL: '#dbe2e8', stoneD: '#a3adb6', face: '#828f9b', dust: '#b4bac0', wood: '#6b4a2e', woodL: '#8f6a48' },
  gorge: { stone: '#bdbab1', stoneL: '#d3d0c7', stoneD: '#a19e95', face: '#7f7c75', dust: '#a8a397', wood: '#6b4a2e', woodL: '#8f6a48' },
};
export function breachPalette(biome) { return PAL[biome] || PAL.plains; }

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function trace(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
}
function inkPoly(ctx, pts, fill, lw = 1.6) {
  trace(ctx, pts);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (lw > 0) { ctx.lineJoin = 'miter'; ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.stroke(); ctx.lineJoin = 'round'; }
}
function rectPts(x, y, w, h) { return [x, y, x + w, y, x + w, y + h, x, y + h]; }
const hp = [];
function hatch(ctx, pts, gap = 2.4, alpha = 0.35, d = 1, lw = 0.7) {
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
  ctx.strokeStyle = `rgba(23, 17, 10, ${alpha})`;
  ctx.lineWidth = lw;
  ctx.stroke();
}

// ------------------------------------------------------------------ local frame
function frameFor(seg) {
  if (seg.side === 'N') return { L: seg.w, T: seg.h, face: 0, m: [1, 0, 0, 1, seg.x, seg.y] };
  if (seg.side === 'S') return { L: seg.w, T: seg.h + WALL_FACE_H, face: WALL_FACE_H, m: [1, 0, 0, -1, seg.x, seg.y + seg.h + WALL_FACE_H] };
  // a side wall that breaks out through the castle's south-facing corner takes that
  // corner's hanging face with it: the gap runs on over the face band
  const L = seg.h + (seg.openEnd === 'end' ? WALL_FACE_H : 0);
  if (seg.side === 'W') return { L, T: seg.w, face: 0, m: [0, 1, 1, 0, seg.x, seg.y] };
  return { L, T: seg.w, face: 0, m: [0, 1, -1, 0, seg.x + seg.w, seg.y] };
}

/** Jagged broken-wall edge: stepped like snapped courses. Returns u-offsets at v stations. */
function brokenEdge(rng, T, base, depth) {
  const pts = [];
  let v = 0;
  while (v < T) {
    const u = base + rng() * depth;
    pts.push([u, v]);
    v += 7 + rng() * 7;
    pts.push([u, Math.min(T, v)]);
  }
  return pts;
}

function block(ctx, rng, u, v, s, pal, lw = 1.1) {
  const n = 5 + Math.floor(rng() * 2);
  const rot = rng() * TAU;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * TAU + (rng() - 0.5) * 0.5;
    const r = s * (0.62 + rng() * 0.38);
    pts.push(u + Math.cos(a) * r, v + Math.sin(a) * r * 0.85);
  }
  // cast shadow
  ctx.save();
  ctx.translate(1.1, 1.3);
  trace(ctx, pts);
  ctx.fillStyle = 'rgba(23, 17, 10, 0.28)';
  ctx.fill();
  ctx.restore();
  const tone = rng();
  inkPoly(ctx, pts, tone < 0.45 ? pal.stone : tone < 0.8 ? pal.stoneL : pal.stoneD, lw);
  hatch(ctx, pts, 1.7, 0.32, 1, 0.55);
  if (s > 5 && rng() < 0.5) {
    // a dressed face: one tooled line across the block
    ctx.strokeStyle = 'rgba(23, 17, 10, 0.5)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(u - s * 0.4, v - s * 0.1);
    ctx.lineTo(u + s * 0.35, v + s * 0.15);
    ctx.stroke();
  }
}

function merlonBlock(ctx, u, v, ang, pal) {
  ctx.save();
  ctx.translate(u, v);
  ctx.rotate(ang);
  ctx.fillStyle = 'rgba(23, 17, 10, 0.3)';
  ctx.fillRect(-5.5 + 1.2, -4 + 1.4, 11, 8);
  inkPoly(ctx, rectPts(-5.5, -4, 11, 8), pal.stoneL, 1.3);
  hatch(ctx, rectPts(0.5, -4, 5, 8), 1.8, 0.4, 1, 0.6);
  ctx.restore();
}

function doorLeaf(ctx, u, v, ang, len, pal, burnt) {
  ctx.save();
  ctx.translate(u, v);
  ctx.rotate(ang);
  const w = 9;
  ctx.fillStyle = 'rgba(23, 17, 10, 0.3)';
  ctx.fillRect(-len / 2 + 1.2, -w / 2 + 1.5, len, w);
  // splintered far end
  const pts = [-len / 2, -w / 2, len / 2 - 3, -w / 2, len / 2, -w / 2 + 2.5, len / 2 - 4, 0, len / 2 + 1, w / 2 - 2, len / 2 - 2, w / 2, -len / 2, w / 2];
  inkPoly(ctx, pts, pal.wood, 1.3);
  ctx.strokeStyle = 'rgba(23, 17, 10, 0.55)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  for (const py of [-w / 6, w / 6]) { ctx.moveTo(-len / 2, py); ctx.lineTo(len / 2 - 4, py); }
  ctx.stroke();
  ctx.fillStyle = '#3a3a3e';
  for (const bx of [-len / 2 + 3, len * 0.1]) ctx.fillRect(bx, -w / 2, 1.8, w);
  if (burnt) {
    const g = ctx.createLinearGradient(-len / 2, 0, len / 2, 0);
    g.addColorStop(0, 'rgba(20, 12, 8, 0)');
    g.addColorStop(1, 'rgba(20, 12, 8, 0.75)');
    trace(ctx, pts);
    ctx.fillStyle = g;
    ctx.fill();
  }
  ctx.restore();
}

function splinter(ctx, u, v, ang, len, pal) {
  ctx.save();
  ctx.translate(u, v);
  ctx.rotate(ang);
  inkPoly(ctx, [0, -1.2, len, 0, 0, 1.2], pal.woodL, 0.7);
  ctx.restore();
}

export function drawBreachRubble(ctx, castle, seg) {
  const pal = PAL[castle.biome] || PAL.plains;
  const { L, T, face, m } = frameFor(seg);
  const rng = mulberry32(seg.x * 31 + seg.y * 17 + 7);
  const gate = seg.kind === 'gate';
  ctx.save();
  ctx.transform(...m);

  // 1. the gap floor: packed stone dust and gravel (no road). It spills a few px past both
  //    faces (ragged), erasing the wall's straight ink lines across the gap.
  const floor = [];
  for (let u = 0; u <= L; u += 6) floor.push(u, -3 - rng() * 5);
  for (let u = L; u >= 0; u -= 6) floor.push(u, T + 3 + rng() * 5);
  inkPoly(ctx, floor, pal.dust, 0);
  hatch(ctx, floor, 2.6, 0.16, -1, 0.6);
  for (let i = 0; i < 70; i++) {
    const gu = rng() * L, gv = -2 + rng() * (T + 4), gs = 0.8 + rng() * 1.6;
    ctx.fillStyle = rng() < 0.5 ? pal.stoneD : pal.stone;
    ctx.fillRect(gu, gv, gs, gs * 0.8);
  }

  // 2. broken wall stubs on both ends (they cover the cut edge of the baked wall), broken
  //    off within a few px of where the sim ends the wall-walk and opens the passage
  const insets = breachInsets(seg);
  const jagDepth = 6;
  for (const end of [0, 1]) {
    if (!insets[end]) continue; // an open end (outer corner gone): no stub
    const edge = brokenEdge(rng, T + 4, insets[end] - jagDepth / 2, jagDepth);
    edge.forEach((p) => { p[1] -= 2; });
    const pts = [];
    for (const [u, v] of edge) pts.push(end ? L - u : u, v);
    pts.push(end ? L : 0, T, end ? L : 0, 0);
    // the broken end, in the castle's own stone
    inkPoly(ctx, pts, pal.stone, 1.8);
    hatch(ctx, pts, 2.2, 0.3, 1, 0.7);
    if (face) {
      // the wall face on the south side keeps its darker band
      ctx.save();
      trace(ctx, pts);
      ctx.clip();
      ctx.fillStyle = pal.face;
      ctx.fillRect(-2, -2, L + 4, face + 2);
      hatch(ctx, rectPts(-2, -2, L + 4, face + 2), 1.8, 0.4, 1, 0.6);
      ctx.restore();
    }
    // exposed rubble core along the break
    ctx.strokeStyle = pal.stoneD;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    edge.forEach(([u, v], i) => { const x = end ? L - u + 2.2 : u - 2.2; if (i) ctx.lineTo(x, v); else ctx.moveTo(x, v); });
    ctx.stroke();
  }

  // 3. rubble talus
  const n = (gate ? 40 : 50);
  for (let i = 0; i < n; i++) {
    const end = rng() < 0.5 ? 0 : 1;
    const t = Math.pow(rng(), 2);
    const reachU = insets[end] + jagDepth / 2 + 2 + t * (L * 0.34);
    const u = end ? L - reachU : reachU;
    // spill: more blocks at the two faces, some out beyond them
    const side = rng();
    const v = side < 0.42 ? -9 + rng() * 16 : side < 0.8 ? T - 7 + rng() * 14 : rng() * T;
    const s = (1 - t) * 6 + 2.4 + rng() * 2.5;
    block(ctx, rng, u, v, s, pal);
  }
  // a scatter across the lane, kept low so it still reads as passable
  for (let i = 0; i < 10; i++) block(ctx, rng, L * 0.3 + rng() * L * 0.4, -6 + rng() * (T + 12), 1.6 + rng() * 1.6, pal, 0.8);
  merlonBlock(ctx, L * 0.22, -7, 0.5, pal);
  merlonBlock(ctx, L * 0.8, T + 5, -0.7, pal);

  // 4. gate wreckage
  if (gate) {
    const len = Math.min(26, L * 0.3);
    doorLeaf(ctx, L * 0.4, T * 0.26, 0.35, len, pal, true);
    doorLeaf(ctx, L * 0.63, T * 0.42, -0.5, len * 0.85, pal, false);
    // bent iron grate
    ctx.save();
    ctx.translate(L * 0.52, T * 0.72);
    ctx.rotate(0.12);
    ctx.strokeStyle = '#4a4c52';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let gx = -10; gx <= 10; gx += 4) { ctx.moveTo(gx, -5); ctx.quadraticCurveTo(gx + 1.5, 0, gx - 0.5, 5); }
    ctx.moveTo(-11, -2); ctx.lineTo(11, -1); ctx.moveTo(-11, 3); ctx.lineTo(11, 3.5);
    ctx.stroke();
    ctx.restore();
    for (let i = 0; i < 7; i++) splinter(ctx, (i % 2 ? L - jagDepth - 6 : jagDepth + 6) + (rng() - 0.5) * 8, rng() * T, rng() * TAU, 4 + rng() * 4, pal);
  }

  // 5. grit
  ctx.fillStyle = 'rgba(23, 17, 10, 0.55)';
  for (let i = 0; i < 46; i++) ctx.fillRect(rng() * L, -8 + rng() * (T + 16), 0.9, 0.9);

  ctx.restore();
}

/** Rebuild notice, centred on the breach,
 *  drawn as a parchment ribbon with an engraved azure label and a progress fill along its foot.
 *  An open breach has no marker: the rubble says it all. */
export function drawRebuildTag(ctx, seg, pct) {
  const cx = seg.x + seg.w / 2, cy = seg.y + seg.h / 2;
  const label = `REBUILD ${Math.round(pct * 100)}%`;
  ctx.save();
  ctx.font = 'bold 8.5px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = Math.max(56, ctx.measureText(label).width + 16), h = 16;
  const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2;
  // ribbon tails
  for (const s of [-1, 1]) {
    const ex = s < 0 ? x0 : x1;
    inkPoly(ctx, [ex, y0 + 3, ex + s * 7, y0 + 3, ex + s * 4, cy + 2, ex + s * 7, y1 + 1, ex, y1 + 1], '#c9b98f', 1);
  }
  ctx.fillStyle = 'rgba(23, 17, 10, 0.35)';
  ctx.fillRect(x0 + 1.5, y0 + 2, w, h);
  inkPoly(ctx, [x0, y0, x1, y0, x1, y1, x0, y1], '#eadfc0', 1.3);
  // progress fill along the foot of the ribbon
  ctx.fillStyle = '#2c4b80';
  ctx.fillRect(x0 + 2, y1 - 4, (w - 4) * pct, 2.4);
  ctx.strokeStyle = 'rgba(23, 17, 10, 0.6)';
  ctx.lineWidth = 0.6;
  ctx.strokeRect(x0 + 2, y1 - 4, w - 4, 2.4);
  ctx.fillStyle = '#2c4b80';
  ctx.fillText(label, cx, cy - 1.2);
  ctx.restore();
}

