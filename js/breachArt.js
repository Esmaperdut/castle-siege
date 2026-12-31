// js/breachArt.js
// Woodcut art for destroyed walls and gates: a collapsed section with broken, stepped wall
// ends, a rubble talus spilling out of both faces and fallen merlons; gates add smashed door
// leaves, splinters and a bent iron grate. The masons shut it with timber laid over that image
// (drawTimberPatch); drawWallBar shows a wall's strength.

import { WALL_FACE_H, breachInsets } from './castles.js';
import { faceOf } from './wholeCastle.js';
import { drawBush } from './groveGarrisonArt.js';
import { drawJunkPatch } from './orkMend.js';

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
// ... and of an army that has made the castle its own (js/castleStyles.js)
const LOOK_PAL = {
  ork: { stone: '#b9a47d', stoneL: '#cdb98f', stoneD: '#947f5c', face: '#7f6a4c', dust: '#94794f', wood: '#80582f', woodL: '#a67a48' },
  tomb: { stone: '#ecdcb0', stoneL: '#faf0d2', stoneD: '#d2ba86', face: '#c5a96e', dust: '#dcc28a', wood: '#7a5a3a', woodL: '#a88250' },
  undead: { stone: '#8388a0', stoneL: '#999eb5', stoneD: '#676b84', face: '#454960', dust: '#7c7b62', wood: '#4f4a52', woodL: '#736c74' },
  dwarf: { stone: '#99948b', stoneL: '#b8b2a7', stoneD: '#79746b', face: '#5f5a51', dust: '#8f8877', wood: '#6f4b2a', woodL: '#9c7040' },
  lily: { stone: '#e2dccd', stoneL: '#f7f3e8', stoneD: '#c9c0ae', face: '#b5ab98', dust: '#a9a678', wood: '#8a5b33', woodL: '#a97745' },
  drowned: { stone: '#6d677e', stoneL: '#8f89a0', stoneD: '#4b465a', face: '#282431', dust: '#938d9f', wood: '#46384a', woodL: '#66526c' },
  grove: { stone: '#987a60', stoneL: '#b39475', stoneD: '#7a5f4b', face: '#4b382d', dust: '#8a7b4e', wood: '#7a5f4b', woodL: '#dcb77e' },
};
/** What the dwarfs do to a stretch they make stronger: bronze bands across it, two when half is done and four when all is (`times` 1, 2; js/sim/castleRules.js). */
export function drawBands(ctx, castle, seg, times) {
  const t = seg.takes?.tower && castle.towers.find((q) => q.id === seg.takes.tower), band = (x, y, w, h) => { ctx.fillStyle = '#17110a'; ctx.fillRect(x - 1.2, y - 1.2, w + 2.4, h + 2.4); ctx.fillStyle = '#c1823a'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#e6b364'; if (w > h) ctx.fillRect(x, y, w, 1.6); else ctx.fillRect(x, y, 1.6, h); ctx.fillStyle = '#17110a'; for (const k of [0.12, 0.5, 0.88]) ctx.fillRect(x + (w > h ? w * k : w / 2) - 1.1, y + (w > h ? h / 2 : h * k) - 1.1, 2.2, 2.2); };
  ctx.save();
  if (t) for (let i = 0; i < times; i++) for (const [r, c, w] of [[t.r - 17 - i * 7, '#17110a', 6.6], [t.r - 17 - i * 7, '#e6b364', 4]]) { ctx.beginPath(); for (let k = 0; k <= 8; k++) { const a = (k + 0.5) / 8 * Math.PI * 2; ctx.lineTo(t.x + Math.cos(a) * r, t.y + Math.sin(a) * r); } ctx.closePath(); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(); }
  else { const across = seg.side === 'N' || seg.side === 'S', L = across ? seg.w : seg.h; for (let i = 0; i < times; i++) for (const e of [7 + i * 9, L - 12 - i * 9]) across ? band(seg.x + e, seg.y + 2, 5, seg.h - 4) : band(seg.x + 2, seg.y + e, seg.w - 4, 5); }
  ctx.restore();
}

/** The light between the stones of a gap where the dead are about to stand up; k: 0..1, how near they are to it. */
export function drawWaking(ctx, seg, k, t) {
  ctx.save(); ctx.globalAlpha = 0.75 * k; ctx.strokeStyle = '#86efd0'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  const n = Math.round(seg.w * seg.h / 520); ctx.beginPath();
  for (let i = 0; i < n; i++) { const x = seg.x + 10 + ((i * 0.618) % 1) * (seg.w - 20), y = seg.y + 12 + ((i * 0.382 + 0.17) % 1) * (seg.h - 20), l = 4 + 3 * Math.sin(t * 9 + i * 2); ctx.moveTo(x - l, y + 1); ctx.lineTo(x, y - 2); ctx.lineTo(x + l, y + 2); }
  ctx.stroke(); ctx.restore();
}
/** One of the dead in the wall: only as much of him as is out of the stones. body(): paints him; since: s since he began to climb; gone: s since he fell, or 0. */
export function drawWallDead(ctx, castle, u, since, gone, body) {
  const out = Math.max(0, Math.min(1, since / 0.7)), deep = 11 + (1 - out * out * (3 - 2 * out)) * 34 + Math.min(1, gone / 0.45) * 34, pal = breachPalette(castle);
  ctx.save(); ctx.globalAlpha = 0.34 * out * (1 - Math.min(1, gone / 0.45)); ctx.fillStyle = '#86efd0'; ctx.beginPath(); ctx.ellipse(u.x, u.y - 1, 17, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  if (since > 0 && deep < 44) { ctx.save(); ctx.beginPath(); ctx.rect(u.x - 70, u.y - 90, 140, 91); ctx.clip(); ctx.translate(0, deep); try { body(); } finally { ctx.restore(); } }
  if (gone > 0.45) return;
  const rng = mulberry32((u.id * 7919) >>> 0); // the stones he stands in
  for (const [a, b, r] of [[-10, 0, 5.4], [9.5, 0.6, 5.8], [-4.4, 3, 5.2], [3.6, 3.6, 5.6], [-0.6, 0.4, 3.6]]) { const p = []; for (let i = 0; i < 6; i++) { const q = (i + rng() * 0.5) / 6 * Math.PI * 2, s = r * (0.85 + rng() * 0.3); p.push(u.x + a + Math.cos(q) * s, u.y + b + Math.sin(q) * s * 0.76); } trace(ctx, p); ctx.fillStyle = [pal.stone, pal.stoneL, pal.stoneD][Math.floor(rng() * 3)]; ctx.fill(); ctx.strokeStyle = '#17110a'; ctx.lineWidth = 1.3; ctx.stroke(); }
}

export function breachPalette(castle) { return LOOK_PAL[castle.look] || PAL[castle.biome] || PAL.plains; }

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
export function frameFor(seg) {
  const face = faceOf(seg);
  if (face === 'N') return { L: seg.w, T: seg.h, face: 0, m: [1, 0, 0, 1, seg.x, seg.y] };
  if (face === 'S') return { L: seg.w, T: seg.h + WALL_FACE_H, face: WALL_FACE_H, m: [1, 0, 0, -1, seg.x, seg.y + seg.h + WALL_FACE_H] };
  // a side wall that breaks out through the castle's south-facing corner takes that
  // corner's hanging face with it: the gap runs on over the face band
  const L = seg.h + (seg.openEnd === 'end' ? WALL_FACE_H : 0);
  if (face === 'W') return { L, T: seg.w, face: 0, m: [0, 1, 1, 0, seg.x, seg.y] };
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

export const RUBBLE_KIT = { block, merlonBlock, inkPoly, hatch };

export function drawBreachRubble(ctx, castle, seg) {
  const pal = breachPalette(castle);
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

/**
 * The masons' timber patch over a breach: palisade stakes on the outer face and a plank deck
 * behind them, laid from both broken ends to the middle. `k` 0..1 = how much is laid.
 * `stone` 0..1 = how much of it masonry has replaced since, again from the ends.
 */
export function drawTimberPatch(ctx, castle, seg, k, stone = 0, thorns = false) {
  if (k <= 0) return;
  if (castle.look === 'ork') { drawJunkPatch(ctx, seg, k); return; }
  const pal = breachPalette(castle);
  const { L, T, face, m } = frameFor(seg);
  const rng = mulberry32(seg.x * 13 + seg.y * 7 + 3);
  const ins = breachInsets(seg), W = 8, n = Math.max(2, Math.round((L - ins[0] - ins[1] + 6) / W)), w = (L - ins[0] - ins[1] + 6) / n, u0 = ins[0] - 3;
  const laid = k * n / 2, gone = stone * n / 2;
  ctx.save();
  ctx.transform(...m);
  const v0 = Math.max(4, face), v1 = T - 2;
  for (let i = 0; i < n; i++) {
    const e = Math.min(i, n - 1 - i);
    const j = [rng(), rng(), rng(), rng()];
    if (e >= laid || e < gone) continue;
    const u = u0 + i * w, last = k < 1 && e + 1 > laid ? laid - e : 1;
    // deck plank across the wall's thickness (the one being laid is still short)
    const a = v0 + j[0] * 3, b = a + (v1 + j[1] * 3 - a) * last;
    ctx.fillStyle = 'rgba(23, 17, 10, 0.3)';
    ctx.fillRect(u + 1.4, a + 1.6, w - 0.6, b - a);
    const deck = rectPts(u + 0.3, a, w - 0.6, b - a);
    inkPoly(ctx, deck, j[2] < 0.5 ? pal.woodL : pal.wood, 1.2);
    hatch(ctx, deck, 3.4, 0.22, 0.12, 0.6);
    if (thorns === 'hedge') continue;
    // pointed stake on the outer face
    const y0 = -5 - j[3] * 3, y1 = v0 + 3;
    inkPoly(ctx, [u + 0.8, y1, u + 0.8, y0 + 5, u + w / 2, y0, u + w - 0.8, y0 + 5, u + w - 0.8, y1], j[2] < 0.5 ? pal.wood : pal.woodL, 1.3);
  }
  // iron thorns between the stakes, every other one long, hooked towards the middle (the Thorn Wright's: js/sim/courtGuard.js)
  if (thorns === true) for (let i = 0; i <= n; i++) {
    if (Math.min(i, n - i) < gone || Math.min(i, n - i) > laid) continue;
    const u = u0 + i * w, l = i % 2 ? 21 : 14, b = i * 2 < n ? 5 : -5;
    inkPoly(ctx, [u - 3.2, v0 + 5, u - 2 - b * 0.35, -l * 0.45, u + b, -l, u + 2 + b * 0.15, -l * 0.4, u + 3.2, v0 + 5], '#37323f', 1.3);
    ctx.fillStyle = '#c9ced8'; ctx.beginPath(); ctx.moveTo(u + b, -l + 0.6); ctx.lineTo(u + b * 0.2 - 1.4, -l * 0.5); ctx.lineTo(u + b * 0.2 + 1.2, -l * 0.46); ctx.fill();
  }
  // cross beams, spiked down
  const beams = (a, b) => {
    if (b - a < 6) return;
    for (const v of [v0 + (v1 - v0) * 0.28, v0 + (v1 - v0) * 0.78]) {
      inkPoly(ctx, rectPts(a, v - 2, b - a, 4.2), pal.wood, 1.2);
      ctx.fillStyle = '#3a3a3e';
      for (let u = a + 4; u < b - 2; u += w * 2) ctx.fillRect(u, v - 0.8, 1.8, 1.8);
    }
  };
  const p = Math.floor(laid) * w, q = gone * w, end = u0 + n * w;
  if (k >= 1) beams(u0 + q, end - q);
  else { beams(u0 + q, u0 + p); beams(end - p, end - q); }
  ctx.restore();
  if (thorns !== 'hedge') return;
  // (a Gardener's: js/sim/rings.js) a hedge on both faces instead of the stakes, the deck between them
  const N = Math.max(3, Math.round((end - u0) / 11)), step = (end - u0) / N, at = [];
  for (const v of [v0 - 1, v1 + 1]) for (let i = 0; i < N; i++) {
    const e = Math.min(i, N - 1 - i) / N * 2, u = u0 + (i + 0.5) * step, g = Math.min(1, (k - e * 0.7) / 0.3);
    if (g <= 0 || e < stone) continue;
    at.push([m[0] * u + m[2] * v + m[4], m[1] * u + m[3] * v + m[5], i, g]);
  }
  at.sort((a, b) => a[1] - b[1]);
  for (const [x, y, i, g] of at) drawBush(ctx, x, y + 5, i, 0.3 + g * 0.7);
}

/**
 * A wall's or gate's strength: one slim bar along its yard side, where nobody fights while it
 * stands, over everyone. A breach being closed shows the same bar filling up to the notch
 * (`notch`: the share of strength at which it is shut again).
 */
export function drawWallBar(ctx, seg, pct, { notch = 0, time = 0 } = {}) {
  const face = faceOf(seg), across = face === 'N' || face === 'S';
  const len = Math.max(40, Math.min(76, (across ? seg.w : seg.h) * 0.62)), H = 6;
  const cx = seg.x + seg.w / 2, cy = seg.y + seg.h / 2, off = H / 2 + 1;
  ctx.save();
  if (face === 'N') ctx.translate(cx, seg.y + seg.h - 9); // (on the parapet: masons stand close below it)
  else if (face === 'S') ctx.translate(cx, seg.y - off);
  else { ctx.translate(face === 'W' ? seg.x + seg.w + off : seg.x - off, cy); ctx.rotate(-Math.PI / 2); }
  const low = pct < 0.25 && !notch;
  const col = notch ? '#6fa8dc' : pct > 0.5 ? '#6cc05c' : pct > 0.25 ? '#f0ab35' : '#e2493a';
  if (low) { ctx.fillStyle = `rgba(226, 73, 58, ${(0.35 + 0.3 * Math.sin(time * 8)).toFixed(3)})`; ctx.fillRect(-len / 2 - 4, -H / 2 - 4, len + 8, H + 8); }
  ctx.fillStyle = '#17110a'; ctx.fillRect(-len / 2 - 1.6, -H / 2 - 1.6, len + 3.2, H + 3.2);
  ctx.fillStyle = '#efe4c6'; ctx.fillRect(-len / 2 - 0.6, -H / 2 - 0.6, len + 1.2, H + 1.2);
  ctx.fillStyle = '#3a3026'; ctx.fillRect(-len / 2, -H / 2, len, H);
  ctx.fillStyle = col; ctx.fillRect(-len / 2, -H / 2, len * pct, H);
  ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(-len / 2, -H / 2, len * pct, 1.6);
  if (notch) { ctx.fillStyle = '#efe4c6'; ctx.fillRect(-len / 2 + len * notch - 0.9, -H / 2 - 2.6, 1.8, H + 5.2); }
  ctx.restore();
}
