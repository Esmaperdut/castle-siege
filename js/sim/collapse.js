// js/sim/collapse.js: castles that can fall whole (js/wholeCastle.js)
//   A stretch that falls shakes the ones beside it: holes grow from holes.
//   Two gaps side by side are one gap. A corner tower that falls is raised again as any wall: in timber, then in stone.
import { standing, faceOf } from '../wholeCastle.js';
import { emitBurst, emitRing } from '../particles.js';
import { bakeRuined, pictureOf, cornerSpace } from '../ruinArt.js';

const SHAKES = 0.1;        // of its full health each stretch beside it loses
const SHAKES_TOWER = 0.15; // ... and a tower whose wall is gone

export const touch = (a, b) => a !== b && a.x <= b.x + b.w + 48 && b.x <= a.x + a.w + 48 && a.y <= b.y + b.h + 48 && b.y <= a.y + a.h + 48
  && (faceOf(a) === faceOf(b) || a.kind === 'tower' || b.kind === 'tower' || !!a.corner || !!b.corner);

/** Which ends of each open stretch still have wall beside them. */
export function joinGaps(g) {
  const E = 6, all = g.castle.segments;
  for (const s of all) {
    if (s.corner) continue;
    const horiz = lies(s);
    const gone = (end) => all.some((o) => o !== s && g.breached.has(o.id) && (o.corner ? cornerAt(o, s, end) : faceOf(o) === faceOf(s) && inLine(o, s, horiz)
      && Math.abs((horiz ? (end ? o.x - s.x - s.w : o.x + o.w - s.x) : (end ? o.y - s.y - s.h : o.y + o.h - s.y))) < E));
    const full = horiz ? [8, 8] : [18, 6];
    s.ins = [gone(0) ? 0 : full[0], gone(1) ? 0 : full[1]];
  }
}
const lies = (s) => s.approachDir === 'up' || s.approachDir === 'down';
/** Do two stretches lie on one wall? */
const inLine = (a, b, horiz) => (horiz ? a.y < b.y + b.h && b.y < a.y + a.h : a.x < b.x + b.w && b.x < a.x + a.w);
/** Does the ground of corner `t` begin where stretch `s` ends? */
function cornerAt(t, s, end) {
  const E = 6, horiz = lies(s);
  return (t.corner.joint ? t.corner.foot.slice(0, 2) : [t.corner.foot[horiz ? 0 : 1]]).some((f) => inLine(f, s, horiz) && Math.abs(horiz ? (end ? f.x - s.x - s.w : f.x + f.w - s.x) : (end ? f.y - s.y - s.h : f.y + f.h - s.y)) < E);
}

/** The castle and its picture after a stretch with a tower or a stair has come down, or stands again. */
export function asItStands(g) {
  const ruins = g.castle.segments.filter((s) => s.takes && g.breached.has(s.id));
  standing(g.castle, ruins);
  for (const s of g.castle.segments) if (s.takes?.tower && g.patched[s.id]) g.castle.towers.find((t) => t.id === s.takes.tower).timber = true;
  if (typeof document === 'undefined') return;
  // only where something has come down or stands again is the picture painted anew: the land and the yard stay as they were
  const was = g._stood || {}, now = {};
  for (const s of g.castle.segments) if (s.takes) now[s.id] = g.breached.has(s.id) ? 'down' : g.patched[s.id] ? 'timber' : undefined;
  g._stood = now;
  g.base = bakeRuined(g.castle, ruins, g.base, g.castle.segments.filter((s) => now[s.id] !== was[s.id]));
}

/** `seg` has just been breached. `strike(g, id, dmg)` hurts another stretch. */
export function collapse(g, seg, from, strike) {
  const c = g.castle, tower = seg.kind === 'tower' || !!seg.corner, face = faceOf(seg) === 'S' || tower ? 16 : 0;
  const box = seg.corner ? cornerBox(seg) : { x: seg.x, y: seg.y, w: seg.w, h: seg.h + face };
  const of = [seg.takes?.tower && c.towers.find((t) => t.id === seg.takes.tower), ...(seg.corner ? seg.corner.foot.slice(0, 2).map((f, i) => (i || seg.corner.n ? f : { ...f, h: f.h + 16 })) : tower ? c.ramparts.map((r) => overlap(r, box)) : [{ ...box }]), seg.takes?.stair && c.stairs.find((s) => s.id === seg.takes.stair)].filter(Boolean).map((s) => ({ ...s }));
  if (!seg.corner) for (const s of of) { // (the box holds all of it: a bastion's drum, a stair against the wall)
    const x = Math.min(box.x, s.x - (s.r || 0)), y = Math.min(box.y, s.y - (s.r || 0)), x1 = Math.max(box.x + box.w, s.x + (s.r || s.w)), y1 = Math.max(box.y + box.h, s.y + (s.r ? s.r + 14 : s.h));
    Object.assign(box, { x, y, w: x1 - x, h: y1 - y });
  }
  (g.falls || (g.falls = [])).push({ of, ...box, t0: g.time, was: g.base, hx: from ? from.x : seg.x + seg.w / 2, hy: from ? from.y : seg.y + seg.h / 2 });
  g.falls = g.falls.filter((f) => g.time - f.t0 < 3);
  if (seg.takes) asItStands(g);
  if (tower) {
    seg.space = cornerSpace(c, seg);
    if (g.base && typeof document !== 'undefined') seg.ruin = pictureOf(g.base, seg);
    emitRing(g.fx, seg.x + seg.w / 2, seg.y + seg.h / 2, { r0: 20, r1: 150, life: 0.9, color: 'rgba(205, 190, 150, 0.8)', width: 7 });
    g.hitstop = Math.max(g.hitstop, 0.12);
  }
  joinGaps(g);
  for (const s of c.segments) if (touch(seg, s) && !g.breached.has(s.id) && g.segmentHp[s.id] > s.maxHp * 0.08) strike(g, s.id, Math.min(g.segmentHp[s.id] - s.maxHp * 0.08, s.maxHp * (s.kind === 'tower' ? SHAKES_TOWER : SHAKES))); // (cracks it, never fells it)
}

function overlap(a, b) {
  const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y), w = Math.min(a.x + a.w, b.x + b.w) - x, h = Math.min(a.y + a.h, b.y + b.h) - y;
  return w > 0 && h > 0 ? { x, y, w, h: h + (a.side === 'S' ? 16 : 0) } : null;
}

function cornerBox(seg) {
  const { n, foot } = seg.corner;
  const x0 = Math.min(...foot.map((f) => f.x)), x1 = Math.max(...foot.map((f) => f.x + f.w)), y0 = Math.min(...foot.map((f) => f.y)), y1 = Math.max(...foot.map((f) => f.y + f.h)) + (n ? 0 : 14);
  return { x: x0 - 2, y: y0 - (n ? 4 : 0), w: x1 - x0 + 4, h: y1 - y0 + 4 };
}

/** Dust where the pieces strike (asked by the picture as they land). */
export function dustAt(g, x, y) {
  for (const [n, size, life] of [[2, 11, 1.5], [2, 6, 1.1], [3, 3.2, 0.8]]) emitBurst(g.fx, x + (Math.random() - 0.5) * 14, y + (Math.random() - 0.5) * 10, { count: n, kind: n === 2 && size > 10 ? 'smoke' : 'dust', color: size > 10 ? '#a89c80' : '#d8cdb2', speed: 90 - size * 4, life, size, gravity: -10 });
  emitBurst(g.fx, x, y, { count: 2, kind: 'debris', color: '#8b8678', speed: 120, life: 0.6, size: 3, gravity: 240 });
}
