// KEEP & RAMPART - the crowd map: one picture of where bodies stand, shared by all who walk.
//
// Nobody is given a place of its own. A unit heads for an area (the foot of a wall, the reach of
// a foe) down a small field laid around it: the way there through open ground, with ground where
// others stand costing more. So it goes to whatever is still free, round those already there
// when that is shorter than waiting behind them, and otherwise closes up behind them. Whether it
// fits is for sim/bodies.js alone to say: held up behind someone, it has arrived.
import { bodyRadius, MOVE } from '../config.js';
import { rectDist } from '../utils.js';
import { hasGridLOS } from './nav.js';
import { FCELL, FCOLS, FROWS, fineGrid, sizeClass } from './flow.js';

const REFRESH = 0.25;             // s a field stands before it is laid again
const THROUGH = 4;                // a px where somebody stands counts as this many more
export const CLASS_R = [8.5, 12.5, 21];  // a body of each size class (sim/flow.js)
const INF = 1e9;
// the eight cells round one: straight ones first
const OX = [1, -1, 0, 0, 1, 1, -1, -1], OY = [0, 0, 1, -1, 1, -1, 1, -1];

/** One that stands where it is: fighting, waiting, or held up by the others. */
export const stands = (u) => u.attacking || u._held || u.state === 'idle';
/** The same, for the map of the way in: one who only halts between two steps is no obstacle yet (the way round him changed with every halt). */
const settled = (u, now) => u.attacking || u._held || now - (u._steerAt ?? -9) > 1;

/**
 * The field round a goal, laid again every REFRESH s.
 *   key    what it is for (one field per key and size class)
 *   box    { x0, y0, x1, y1 } the ground it covers
 *   goal   (x, y) => is this spot in the area to get to?
 *   shut   (x, y) => ground nobody may stand on, though it is open (optional)
 *   surf   the walkable surface (sim/flow.js)
 *   foe    the one it is after, who is no obstacle
 */
export function crowdField(g, u, key, box, goal, shut = null, surf = 'inv0', foe = null) {
  const c = surf[0] === 'd' ? 0 : sizeClass(u);
  const F = fineGrid(g, surf);
  const all = g._crowdFields || (g._crowdFields = new Map());
  const id = `${key}|${c}|${surf}`;
  let f = all.get(id);
  if (f && f.ver === F.ver && g.time - f.t < REFRESH) return f;
  if (all.size > 160) for (const [k, q] of all) if (g.time - q.t > 2) all.delete(k);
  f = lay(g, F, c, box, goal, shut, surf, foe);
  all.set(id, f);
  return f;
}

function lay(g, F, c, box, goal, shut, surf, foe) {
  const f = begin(g, F, c, ground(F, c, box, goal, shut, surf), surf, foe);
  spread(f, Infinity);
  return f;
}

/** The ground a field covers, before anybody stands on it: what a cell costs (0 = shut), and which are the goal. */
function ground(F, c, box, goal, shut, surf) {
  const cx0 = Math.max(0, Math.floor(box.x0 / FCELL)), cy0 = Math.max(0, Math.floor(box.y0 / FCELL));
  const cx1 = Math.min(FCOLS - 1, Math.floor(box.x1 / FCELL)), cy1 = Math.min(FROWS - 1, Math.floor(box.y1 / FCELL));
  const w = Math.max(1, cx1 - cx0 + 1), h = Math.max(1, cy1 - cy0 + 1);
  const need = surf[0] === 'd' ? MOVE.classClear[0] : MOVE.classClear[c];
  const open = new Float32Array(w * h), goals = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (F.clear[(cy0 + y) * FCOLS + cx0 + x] < need) continue;
    const px = (cx0 + x + 0.5) * FCELL, py = (cy0 + y + 0.5) * FCELL;
    if (shut && shut(px, py)) continue;
    open[y * w + x] = FCELL;
    if (goal(px, py)) goals.push(y * w + x);
  }
  return { cx0, cy0, w, h, open, goals };
}

/** A field with the bodies on it and its goal, for `spread` to fill in. */
function begin(g, F, c, { cx0, cy0, w, h, open, goals }, surf, foe, counts = stands) {
  const cost = open.slice(); // px-cost of a cell
  const layer = +surf[3];
  const stamp = (b) => {
    if (b === foe || b.layer !== layer || b.state === 'death' || b.remove || !counts(b, g.time)) return;
    const r = bodyRadius(b) + CLASS_R[c] * 0.85;
    const ax = Math.max(0, Math.floor((b.x - r) / FCELL) - cx0), bx = Math.min(w - 1, Math.floor((b.x + r) / FCELL) - cx0);
    const ay = Math.max(0, Math.floor((b.y - r) / FCELL) - cy0), by = Math.min(h - 1, Math.floor((b.y + r) / FCELL) - cy0);
    for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) {
      const dx = (cx0 + x + 0.5) * FCELL - b.x, dy = (cy0 + y + 0.5) * FCELL - b.y;
      if (dx * dx + dy * dy < r * r && cost[y * w + x]) cost[y * w + x] = FCELL * (1 + THROUGH);
    }
  };
  for (const b of g.invaders) stamp(b);
  for (const b of g.defenders) stamp(b);
  const dist = new Float32Array(w * h).fill(INF);
  const buckets = [];
  for (const i of goals) {
    const d = cost[i] - FCELL;
    dist[i] = d;
    (buckets[d | 0] || (buckets[d | 0] = [])).push(i);
  }
  return { t: g.time, ver: F.ver, cx0, cy0, w, h, dist, cost, buckets, at: 0 };
}

/**
 * The way to the goal area, from every cell (a small Dijkstra with a bucket per px of cost):
 * goes on with it for about `cells` cells; true once it is whole.
 */
function spread(f, cells) {
  const { w, h, dist, cost, buckets } = f;
  for (let done = 0; f.at < buckets.length; f.at++) {
    if (done >= cells) return false;
    const k = f.at, b = buckets[k];
    if (!b) continue;
    done += b.length;
    for (let q = 0; q < b.length; q++) {
      const i = b[q], di = dist[i], ci = cost[i];
      if ((di | 0) !== k) continue;
      const x = i % w, y = (i / w) | 0;
      for (let n = 0; n < 8; n++) {
        const nx = x + OX[n], ny = y + OY[n];
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = ny * w + nx, cj = cost[j];
        if (cj === 0 || (n > 3 && (cost[y * w + nx] === 0 || cost[ny * w + x] === 0))) continue;
        const d = n > 3 ? di + (ci + cj) * 0.5 * Math.SQRT2 : di + (ci + cj) * 0.5;
        if (d >= dist[j] - 0.01) continue;
        dist[j] = d;
        const to = buckets[d | 0];
        if (to) to.push(j); else buckets[d | 0] = [j];
      }
    }
    buckets[k] = undefined;
  }
  f.cost = f.buckets = null;
  return true;
}

/** Way to the goal from (x, y): the cost still ahead, blended between cells (INF: no way). */
function costAt(f, x, y) {
  const { dist, w, h } = f;
  const fx = x / FCELL - 0.5 - f.cx0, fy = y / FCELL - 0.5 - f.cy0;
  const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
  let s = 0, ws = 0;
  for (let k = 0; k < 4; k++) {
    const a = k & 1, b = k >> 1, cx = x0 + a, cy = y0 + b;
    if (cx < 0 || cy < 0 || cx >= w || cy >= h) continue;
    const d = dist[cy * w + cx];
    if (d >= INF) continue;
    const v = (a ? tx : 1 - tx) * (b ? ty : 1 - ty);
    s += d * v; ws += v;
  }
  return ws > 0.3 ? s / ws : INF;
}

const KEEP_ON = 6; // px of way another direction must save before it leaves the one it has
const RAYS = 16, RX = [], RY = [], gain = new Float64Array(RAYS);
for (let k = 0; k < RAYS; k++) { RX.push(Math.cos(k * Math.PI / 8)); RY.push(Math.sin(k * Math.PI / 8)); }

/**
 * Which way from (x, y): the direction that brings it nearest to the goal over its next steps,
 * or null outside the field. It keeps the way it had (`hx, hy`) unless another is clearly better.
 */
export function downField(f, x, y, hx = 0, hy = 0, look = 14) {
  const here = costAt(f, x, y);
  let best = 0;
  for (let k = 0; k < RAYS; k++) {
    const c = costAt(f, x + RX[k] * look, y + RY[k] * look);
    const v = gain[k] = c >= INF ? -INF : (here >= INF ? 1e4 : here) - c + Math.max(0, RX[k] * hx + RY[k] * hy) * KEEP_ON;
    if (v > best) best = v;
  }
  if (best <= 0) return null;
  // the best way and those nearly as good beside it, blended (no 22-degree steps)
  let sx = 0, sy = 0;
  for (let k = 0; k < RAYS; k++) { const w = gain[k] - best * 0.8; if (w > 0) { sx += RX[k] * w; sy += RY[k] * w; } }
  const l = Math.hypot(sx, sy);
  if (l < 1e-6) { const k = gain.indexOf(best); return { x: RX[k], y: RY[k], cost: here }; }
  return { x: sx / l, y: sy / l, cost: here };
}

/** Px to the goal that way once past its own body (which the map counts too): as long as the walk, if nobody stands on it. */
export const openWay = (f, x, y, way) => 24 + costAt(f, x + way.x * 24, y + way.y * 24);

const PLACE_BOX = 240; // px round a place its field covers

/** Which way `u` walks to a place (a stair's foot), round those who stand on the way; null further off, or once there. */
export function wayToPlace(g, u, key, p, surf) {
  if (Math.abs(p.x - u.x) > PLACE_BOX - 12 || Math.abs(p.y - u.y) > PLACE_BOX - 12 || Math.hypot(p.x - u.x, p.y - u.y) < 28) return null;
  const f = crowdField(g, u, key, { x0: p.x - PLACE_BOX, y0: p.y - PLACE_BOX, x1: p.x + PLACE_BOX, y1: p.y + PLACE_BOX },
    (x, y) => Math.hypot(x - p.x, y - p.y) < 18, null, surf);
  const way = downField(f, u.x, u.y, u._wantX || 0, u._wantY || 0);
  // (as at a wall: stopped behind one who is in the queue, or is at the foot of it, it has its place there)
  const o = u._held ? u._waitFor : null;
  if (o && (o._inCrowd === key || Math.hypot(p.x - o.x, p.y - o.y) < 28)) u._inCrowd = key;
  // (and one turned back by them, soon after it was before: no pacing up and down behind the queue)
  if (way && way.x * (u._wantX || 0) + way.y * (u._wantY || 0) < -0.3) {
    if (g.time - (u._turnT ?? -9) < 3) u._inCrowd = key;
    u._turnT = g.time;
  }
  if (u._inCrowd !== key || !way) return way;
  const dx = p.x - u.x, dy = p.y - u.y, d = Math.hypot(dx, dy);
  if (openWay(f, u.x, u.y, way) < d + 16 || !hasGridLOS(g.nav.invGround, u.x, u.y, p.x, p.y)) { u._inCrowd = null; return way; }
  return { x: dx / d, y: dy / d };
}

const HOLD_BOX = 200;   // px round the castle the map of the way in covers
const HOLD_CELLS = 1500; // cells of it filled in per step: it is a big one, laid over several

/** The crowd map of the way in to hold `k`: the last whole one, while the next is being laid. */
function holdField(g, u, k) {
  const c = sizeClass(u), F = fineGrid(g, 'inv0'), id = `${k.id || ''}|${c}`;
  const all = g._holdFields || (g._holdFields = new Map());
  let h = all.get(id);
  if (!h || h.ver !== F.ver) { // (a wall fell or rose)
    const o = g.castle.outerRect, box = { x0: o.x - HOLD_BOX, y0: o.y - HOLD_BOX, x1: o.x + o.w + HOLD_BOX, y1: o.y + o.h + HOLD_BOX };
    all.set(id, h = { ver: F.ver, ground: ground(F, c, box, (x, y) => rectDist(x, y, k) < 24, null, 'inv0'), now: null, next: null, tick: -1 });
  }
  if (h.tick === g.tick) return h.now;
  h.tick = g.tick;
  if (!h.next && (!h.now || g.time - h.now.t >= REFRESH)) {
    h.next = begin(g, F, c, h.ground, 'inv0', null, settled);
  } else if (h.next && spread(h.next, HOLD_CELLS)) { h.now = h.next; h.next = null; }
  return h.now;
}

/**
 * Which way `u` goes in to hold `k`: by whatever gap and to whatever side of it is soonest
 * reached through those who stand there; null further off.
 */
export function wayToHold(g, u, k) {
  const f = holdField(g, u, k);
  const way = f && downField(f, u.x, u.y, u._wantX || 0, u._wantY || 0);
  if (!way || g.time < (u._stayT ?? -9)) return null;
  // (two sharp turns close together: no pacing before the crowd, it keeps to the shortest way for a while)
  if (way.x * (u._wantX || 0) + way.y * (u._wantY || 0) < 0.3) {
    if (g.time - (u._turnT ?? -9) < 2.5) { u._stayT = g.time + 6; return null; }
    u._turnT = g.time;
  }
  return way;
}

/** Px to hold `k` by the gaps for `u` where it stands, those in the way counted; Infinity with no way in. */
export function wayInCost(g, u, k) {
  const f = holdField(g, u, k), c = f ? costAt(f, u.x, u.y) : INF;
  return c >= INF ? Infinity : c;
}

const FOE_BOX = 110; // px round a foe its field covers

/**
 * Which way `u` closes with `foe`, to fight it from `R` px (middle to middle): straight at it
 * from close by, or down the crowd map to whichever side of it is still open. Null further off,
 * or with no way there.
 */
export function wayToFoe(g, u, foe, R, surf, zone = '', shut = null) {
  const dx = foe.x - u.x, dy = foe.y - u.y, d = Math.hypot(dx, dy) || 1;
  if (d <= R + 6) return { x: dx / d, y: dy / d };
  if (d > FOE_BOX - 12) return null;
  const f = crowdField(g, u, `foe:${foe.id}:${zone}`, { x0: foe.x - FOE_BOX, y0: foe.y - FOE_BOX, x1: foe.x + FOE_BOX, y1: foe.y + FOE_BOX },
    (x, y) => Math.hypot(x - foe.x, y - foe.y) < R + 6, shut, surf, foe);
  return downField(f, u.x, u.y, u._wantX || 0, u._wantY || 0);
}
