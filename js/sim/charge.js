// KEEP & RAMPART - Duke Valmont's charge (js/lilyDirectors.js): lances from off the map, through a gap in the walls.
//
// A horn, and the course they will ride is there to be seen for WARN seconds. Then they cross the field at the gallop, out
// of everybody's reach but an arrow's: one lance, one man. Each rides on until he meets somebody no lance has struck yet;
// from there he fights on as any Tourney Knight does. Who meets nobody rides on to the Keep. The Commander is the one man
// who stops every lance that comes his way. A wall or a gate that stands takes the lances itself.
import { dist, rectDist } from '../utils.js';
import { WORLD_W, WORLD_H } from '../castles.js';
import { WORLD_SPEED, bodyRadius } from '../config.js';
import { emitBurst } from '../particles.js';
import { sfxAt, setFacing, nearestLiveKeep } from './state.js';
import { applyDamage, damageSegment, damageKeep, endAttack, tickLocomotion } from './combat.js';
import { invaderSolidAt } from './movement.js';
import { makeFreeRoads } from './freeRoads.js';
import { getKeepFlow, sampleFlow } from './nav.js';
import { knockBack } from './knock.js';

export const CHARGE = {
  warn: 3,           // s on the player's clock from the horn to the first lance
  speed: 330,        // px/s
  dmg: 110,          // to the man he hits
  king: 40,          // to the Commander
  wall: 45,          // to a wall or gate that stands in the way, each
  keep: 20,          // to the Keep, who gets that far
  push: 26,          // px he is thrown back
  row: 56, lane: 16, // px between two in a file, and from the middle of the course (they ride in two files, one half a length ahead)
};
const OFF = 56;      // px off the map they come from
const HALF = 26;     // px either side of its middle the course needs free
const BEYOND = 2.5;  // s past the gap, at most, looking for somebody

/** The ground from (x, y) on along (vx, vy) to the edge of the map, if a wedge can ride it: its length. */
function rideable(g, x, y, vx, vy) {
  for (let l = 24; ; l += 12) {
    const px = x + vx * l, py = y + vy * l;
    if (px < 6 || py < 6 || px > WORLD_W - 6 || py > WORLD_H - 6) return l;
    for (const o of [-HALF, 0, HALF]) if (invaderSolidAt(g, px - vy * o, py + vx * o)) return 0;
  }
}

/** The course to `seg`, from off the map to just inside it: straight, as near to square on to it as the land allows (every wall of the six castles has one). */
export function courseTo(g, seg) {
  const a = seg.dockPoint, b = seg.entryPoint, d = dist(a.x, a.y, b.x, b.y) || 1, nx = (a.x - b.x) / d, ny = (a.y - b.y) / d;
  for (let k = 0; k < 13; k++) {
    const t = Math.ceil(k / 2) * (k % 2 ? 1 : -1) * 0.12, vx = nx * Math.cos(t) - ny * Math.sin(t), vy = nx * Math.sin(t) + ny * Math.cos(t);
    const l = rideable(g, a.x, a.y, vx, vy);
    if (l) return measure([{ x: a.x + vx * (l + OFF), y: a.y + vy * (l + OFF) }, a, b]);
  }
  return null;
}
function measure(pts) {
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + dist(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y));
  return { pts, at, len: at[at.length - 1], gate: at[at.length - 2] };
}
/** The point `s` px along it, and the way it goes there. */
function onCourse({ pts, at }, s) {
  let i = 1;
  while (i < pts.length - 1 && at[i] < s) i++;
  const p = pts[i - 1], q = pts[i], l = at[i] - at[i - 1] || 1, vx = (q.x - p.x) / l, vy = (q.y - p.y) / l;
  return { x: p.x + vx * (s - at[i - 1]), y: p.y + vy * (s - at[i - 1]), vx, vy };
}

/** The horn: `types` will ride at `seg`, the first of them in front. False where there is no way for them. */
export function soundCharge(g, seg, types) {
  const course = courseTo(g, seg);
  if (!course) return false;
  g.charge = { seg, course, t: 0, go: CHARGE.warn * WORLD_SPEED, types, riders: null, struck: new Set() };
  return true;
}

export function stepCharge(g, dt) {
  const C = g.charge;
  if (!C) return;
  C.t += dt;
  if (!C.riders && C.t >= C.go) {
    const roads = makeFreeRoads(g), from = C.course.pts[0], alone = C.types[0] !== C.types[1];
    const road = roads.reduce((a, r) => (dist(r.spawnPt.x, r.spawnPt.y, from.x, from.y) < dist(a.spawnPt.x, a.spawnPt.y, from.x, from.y) ? r : a));
    C.riders = C.types.map((type, i) => {
      const u = g.spawnInvader(type, road.id, 'assault'), k = alone ? i + 1 : i; // (a lord rides alone, in front of the first rank)
      u.segId = C.seg.id;
      u._drive = { s: -k / 2 * CHARGE.row, lane: alone && !i ? 0 : k % 2 ? CHARGE.lane : -CHARGE.lane, past: 0 };
      place(g, u);
      return u;
    });
    sfxAt(g, from, 'chariot');
  }
  if (C.riders && C.riders.every((u) => !u._drive || u.state === 'death' || u.remove)) g.charge = null;
}

function place(g, u) {
  const p = onCourse(g.charge.course, u._drive.s);
  u.x = p.x - p.vy * u._drive.lane; u.y = p.y + p.vx * u._drive.lane;
  if (Math.abs(p.vx) > 0.15) setFacing(g, u, p.vx < 0 ? -1 : 1);
  return p;
}

/** A rider's turn, for as long as he is at the gallop. */
export function rideOn(g, u, dt) {
  const r = u._drive, C = g.charge, step = CHARGE.speed * dt;
  let v;
  u.dbg = 'charge';
  tickLocomotion(u, dt, true, CHARGE.speed);
  if (r.s < C.course.len) {
    r.s += step;
    v = place(g, u);
    if (!g.breached.has(C.seg.id) && r.s > C.course.gate - 22) {
      damageSegment(g, C.seg.id, CHARGE.wall * g.diff.dmgMul);
      emitBurst(g.fx, u.x + v.vx * 20, u.y + v.vy * 20, { count: 9, kind: 'debris', color: C.seg.kind === 'gate' ? '#8c6137' : '#8b8678', speed: 130, life: 0.6, size: 2.8, gravity: 200 });
      sfxAt(g, u, 'ramImpact', C.seg.kind);
      return rein(g, u);
    }
  } else { // through: on to the Keep
    r.past += dt;
    const k = nearestLiveKeep(g, u.x, u.y), f = k && sampleFlow(g.nav.invGround, getKeepFlow(g, k.def), u.x, u.y, u);
    if (k && rectDist(u.x, u.y, k.def) < bodyRadius(u) + 14) { damageKeep(g, CHARGE.keep * g.diff.dmgMul, k.def); sfxAt(g, u, 'ramImpact', 'wall'); return rein(g, u); }
    if (!f || !f.ok || !(f.vx || f.vy) || r.past > BEYOND || invaderSolidAt(g, u.x + f.vx * step, u.y + f.vy * step)) return rein(g, u);
    u.x += f.vx * step; u.y += f.vy * step;
    if (Math.abs(f.vx) > 0.15) setFacing(g, u, f.vx < 0 ? -1 : 1);
    v = f;
  }
  u.entered = u.x > 0 && u.y > 0 && u.x < WORLD_W && u.y < WORLD_H;
  // the first he meets whom no lance has struck
  let man = null, near = Infinity;
  const meet = (o) => {
    if (o.state === 'death' || o.remove || o.dead || o.layer !== 0 || (C.struck.has(o) && o !== g.commander)) return;
    const dx = o.x - u.x, dy = o.y - u.y, d = Math.hypot(dx, dy);
    if (d > 30 + bodyRadius(o) || d > near || (d > 14 && dx * v.vx + dy * v.vy < 0)) return;
    near = d; man = o;
  };
  g.defenderGrid.forEachInRadius(u.x, u.y, 52, meet);
  meet(g.commander);
  if (!man) return;
  C.struck.add(man);
  const king = man === g.commander;
  knockBack(g, { x: man.x - v.vx * 10, y: man.y - v.vy * 10 }, man, CHARGE.push);
  applyDamage(g, { ref: man, kind: 'unit' }, (king ? CHARGE.king : CHARGE.dmg) * g.diff.dmgMul, u.type);
  emitBurst(g.fx, man.x, man.y - 14, { count: 10, kind: 'spark', color: '#ffe6a8', speed: 150, life: 0.35, size: 2.4 });
  emitBurst(g.fx, man.x, man.y - 12, { count: 6, kind: 'debris', color: '#f5eedb', speed: 110, life: 0.6, size: 2.2, gravity: 200 }); // (the lance)
  sfxAt(g, u, 'ramImpact', 'gate');
  rein(g, u);
}

/** His ride is over: from here he is a knight like any other. */
function rein(g, u) {
  u._drive = null;
  u._runDist = 0;
  u.entered = true;
  endAttack(u);
}
