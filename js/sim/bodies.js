// KEEP & RAMPART - one place decides where every attacker's body ends a tick.
//
// The AI only says where a unit wants to go (its steer moves it there, as a wish). This pass
// takes all the wishes of the tick and settles them together:
//   1. bodies never overlap (one gap, the BODY SPACING rule);
//   2. a unit held up stands behind the one ahead (the way round is the crowd map's to find,
//      sim/crowd.js); two that wait for one another turn their shoulders and pass;
//   3. where the two sides meet it is one contest per front: all who press on it, however deep,
//      against all who stand in it, and the line as a whole gives ground by the difference;
//   4. the legs follow the body: walking or standing by its real pace, whatever the AI says.
import { bodyRadius, unitMass, MOVE } from '../config.js';
import { resolveDefenderMovement, isOnCourtyardFloor, isOnRampartSurface, isPointInZone, getZoneById } from '../castles.js';
const hypot = (x, y) => Math.sqrt(x * x + y * y);
import { crowdMayPlace, roomOf } from './movement.js';
import { openFor } from './flow.js';
import { homeOf, standsOff } from './state.js';
import { folding } from './flight.js';

export const BODY = {
  gap: 3,          // px always kept between two bodies (g.rules.bodyGap overrides it)
  comfort: 5,      // px more a unit leaves when it stops behind another in the open
  stopAt: 0.35,    // held below this share of its pace, it stops behind the body ahead
  restart: 8,      // px that must open ahead before it walks on
  sweeps: 4,
  standPush: 0.3,  // px a tick a standing body gives way, at most
  shoulder: 4,     // a walker this many times heavier goes through the others, at rest or fighting (trolls and giants among goblins, an Old Birch among its Guards)
};
// The weight a crowd passes forward, body to body, onto its own fighters. Weights are UNIT_MASS.
export const SHOVE = {
  pass: 0.97,      // share passed on at each body
  speed: 6,        // px/s a fighter is driven on for each unit of push beyond its own mass, per unit of mass
  max: 22,         // px/s at most
};
// The contest at a front (see frontsOf)
export const FRONT = {
  speed: 18,       // px/s a line would give before a horde it couldn't resist at all
  pass: 0.95,      // what each rank further back adds to the push, of the one before
  foot: 1.5,         // a soldier's footing: his mass x this x brace
  together: 3,   // how much a soldier goes the way of his whole front, against the push he himself feels
  second: 0.5,     // share of it lent by a friend in the line who isn't pressed himself
  brace: { defender_shieldbearer: 1.5, defender_halberdier: 1.2, defender_commander: 3, defender_ork_boyz: 1.4, defender_ork_black: 1.5, defender_ork_troll: 1.3, defender_ork_giant: 1.5,
    defender_undead_swordsman: 1.4, defender_undead_hulk: 1.4, defender_dwarf_warrior: 1.6, defender_dwarf_hammer: 1.5, defender_dwarf_ancestor: 1.6, defender_tomb_lidbearer: 1.5, defender_tomb_mummy: 1.3, defender_tomb_colossus: 1.6, defender_lily_footman: 1.5, defender_lily_knight: 1.4, defender_grove_guard: 1.5, defender_grove_birch: 1.6 },
};
const AHEAD = 0.7; // within 45 degrees of its way
const WEDGED = 0.3; // ... of one that makes no headway: two bodies either side of its way stop it too
const LEAVING = new Set(['stair-up-walk', 'ladder-walk']);
const SWAP = 0.45; // share of the usual distance two changing places keep

export function bodyGap(g) { return g.rules && g.rules.bodyGap != null ? g.rules.bodyGap : BODY.gap; }

/** Where every body stands before the AI moves it: the tick's wish is the difference. */
export function rememberStarts(g) {
  for (const u of g.invaders) { u._x0 = u.x; u._y0 = u.y; }
  for (const d of g.defenders) { d._x0 = d.x; d._y0 = d.y; }
}

/** Off the ground on a ladder, or in a tower (one whose turn it is, and still walks to the foot, isn't). */
const onRungs = (u) => u.climbing && (u.climbT > 0 || u.insideTower);
const overhead = (u) => !u.insideTower && u.layer === 0 && u.climbT > 1 / 3;
const settles = (u) => !(u.state === 'death' || u.remove || !u.entered || onRungs(u) || u.descending || u.insideTower || u._fall || u._drive);

// ---------------------------------------------------------------- the two sides
// What differs between them; how bodies stand, queue, go round and pass is the same (settleSide).
//   gap:      px kept between two of them
//   want:     px between the middles of two that stand (default: touching, plus the gap)
//   place:    may it stand there?
//   comfort:  px more it leaves when it stops behind another
//   firm:     standing, it is never moved by the others
//   unstick:  held up for `t` s: true = it goes on regardless (see each)
//   swaps:    two of them held up face to face change places, brushing past each other
//   stall:    walking `t` s without getting `d` px on, it is stuck, whatever its steps say

const attackers = (g) => ({
  gap: bodyGap(g),
  want: null,
  place: (u, x, y) => crowdMayPlace(g, u, x, y),
  comfort: (u) => BODY.comfort * roomOf(g, u),
  firm: (u) => !!u.firm || folding(g, u), // (one just down from the air stands where it landed)
  speed: (u) => u.speed,
  stall: { t: 0.7, d: 5 },
  swaps: true,
  // bound for a stair or a ladder and boxed in by those waiting here: they let it out
  unstick(u, t) {
    if (!LEAVING.has(u.dbg) || t < 1.5) return false;
    u._outUntil = g.time + 4;
    return true;
  },
});

const HOME = 14; // px from his post a soldier at rest may be moved (it marches back from HOME_RADIUS, sim/defenders.js)
const DEF_REST = 1.52, DEF_LINE = 1.18, DEF_BOW = 1.1; // room soldiers at rest / in line / beside a bowman keep, x their bodies
const defendersSide = (g) => ({
  gap: bodyGap(g),
  want(a, b, touch) {
    const least = touch + bodyGap(g);
    if (a.cfg.repair || b.cfg.repair) return Math.max(least, touch * DEF_LINE);
    if (a.cfg.ranged || b.cfg.ranged) return Math.max(least, touch * DEF_BOW);
    return Math.max(least, touch * (a.layer === 0 && !(a.zoneTarget && b.zoneTarget) ? DEF_REST : DEF_LINE));
  },
  place(d, x, y) {
    const to = resolveDefenderMovement(g.castle, d._x0, d._y0, d.layer, x, y, g.breached);
    if (to.layer !== d.layer || Math.abs(to.x - x) + Math.abs(to.y - y) > 0.01) return false;
    if (d.layer === 0 ? !isOnCourtyardFloor(g.castle, x, y, 8) : !isOnRampartSurface(g.castle, x, y, g.breached, 5)) return false;
    if (d.route && d.route.length) return true;
    const zone = d.zoneId ? getZoneById(g.castle, d.zoneId) : null;
    if (zone && !(d.zoneTarget && d.zoneTarget.crossSeam) && !isPointInZone(g.castle, zone, x, y, 12) && isPointInZone(g.castle, zone, d._x0, d._y0, 12)) return false;
    const t = d.attacking && d._combatTargetPt;
    // at rest the line spreads out only as far as each still counts as at his post
    const h = homeOf(d);
    if (!t && !d.zoneTarget && hypot(x - h.x, y - h.y) > Math.max(HOME, hypot(d._x0 - h.x, d._y0 - h.y))) return false;
    return !t || hypot(x - t.x, y - t.y) <= Math.max(t.maxR, hypot(d._x0 - t.x, d._y0 - t.y));
  },
  comfort: () => 0,
  firm: (d) => !!(d.cfg.ranged || d.cfg.repair), // at his post, or at work on a wall
  speed: (d) => (d.cfg && d.cfg.marchSpeed) || 78,
  stall: { t: 0.5, d: 12 },
  // a friend in the way on a narrow wall-walk, or of a guard going to his place: he squeezes past
  // (one cut off from his post has nowhere to get past them to)
  unstick(d, t) {
    if (d.route && d.route.target) return false;
    if (t < 0.35 || (d.zoneTarget && d.zoneTarget.kind !== 'guard' && !(d.route && d.route.length))) return false; // (in the line he waits behind the others)
    d._squeezeT = g.time + 0.4;
    return true;
  },
});

const INV_US = [];
const DEF_US = [];

export function solveBodies(g, dt) {
  const us = INV_US;
  us.length = 0;
  for (const u of g.invaders) { if (settles(u)) us.push(u); else u._held = false; }
  // One on a ladder or a tower's bridge goes where that leads, and a cannon stands where it stands:
  // bodies nobody moves, that the others make way for (on a ladder they close up: no gap is kept; through a walking wood they walk)
  // (between the lowest rungs and the top of the wall he is over their heads: they pass under the ladder)
  for (const u of g.invaders) if (onRungs(u) && !overhead(u) && u.state !== 'death' && !u.remove && (!u.insideTower || u.bridgeOf)) us.push(firmBody(u, u.type));
  for (const s of g.sieges) if (standsOff(s.kind) && s.kind !== 'wood' && s.state !== 'destroyed') us.push(firmBody(s, 'cannon'));
  // (and nobody steps where a flyer is coming down)
  for (const u of g.invaders) if (u.air && u.air.down && u.state !== 'death') us.push(firmBody(Object.assign(u.air.down, u.air.to, { id: u.id, layer: u.air.floor }), u.type));
  if (us.length) { settleSide(g, us, attackers(g), dt, true); us.length = 0; }
}

function firmBody(of, type) {
  const b = of.body || (of.body = { id: of.id, type, firm: true, attacking: true, role: 'archer', cfg: { range: 0 } });
  b.x = b._x0 = of.x; b.y = b._y0 = of.y;
  b.layer = of.layer || 0;
  return b;
}

/** The garrison among itself (the player's Commander goes where he is sent). */
export function solveDefenders(g, dt) {
  const us = DEF_US;
  us.length = 0;
  for (const d of g.defenders) {
    if (d.state !== 'death' && !d.remove && d.cfg && !(d.route && d.route.length && d.route[0].stair) && !d._drive && !d.scale && d.layer !== 2 && !(d.gate && !d.route.length)) us.push(d); else d._held = false;
  }
  if (us.length) { settleSide(g, us, defendersSide(g), dt, false); us.length = 0; }
}

const CS = 48, CW = 64, FIRST = new Int32Array(CW * CW * 3).fill(-1); // cells to find neighbours by: px, how many across, the first body in each (by layer)
let SCR_CAP = 0;
const SCR = {
  X: null, Y: null, X0: null, Y0: null, R: null, M: null, W: null, HX: null, HY: null, LEN: null, CMF: null,
  LX: null, LY: null, stand: null, SQ: null, LAD: null, next: null, dirty: null,
  near: [], PA: [], PB: [],
};
function ensureScratch(n) {
  if (n <= SCR_CAP) return SCR;
  const cap = Math.max(256, SCR_CAP * 2, n);
  SCR_CAP = cap;
  SCR.X = new Float64Array(cap); SCR.Y = new Float64Array(cap);
  SCR.X0 = new Float64Array(cap); SCR.Y0 = new Float64Array(cap);
  SCR.R = new Float64Array(cap); SCR.M = new Float64Array(cap);
  SCR.W = new Float64Array(cap); SCR.HX = new Float64Array(cap); SCR.HY = new Float64Array(cap);
  SCR.LEN = new Float64Array(cap); SCR.CMF = new Float64Array(cap);
  SCR.LX = new Float64Array(cap); SCR.LY = new Float64Array(cap);
  SCR.stand = new Uint8Array(cap); SCR.SQ = new Uint8Array(cap); SCR.LAD = new Uint8Array(cap);
  SCR.next = new Int32Array(cap);
  SCR.dirty = new Int32Array(cap);
  while (SCR.near.length < cap) SCR.near.push([]);
  return SCR;
}

function settleSide(g, us, side, dt, presses) {
  const B = BODY;
  const GAP = side.gap;
  const n = us.length;
  const S = ensureScratch(n);
  const { X, Y, X0, Y0, R, M, W, HX, HY, LEN, CMF, stand, SQ, LAD, next, dirty, near, PA, PB } = S;
  W.fill(0, 0, n);
  let maxR = 0;
  for (let i = 0; i < n; i++) {
    const u = us[i];
    const x0 = u._x0 ?? u.x, y0 = u._y0 ?? u.y;
    let dx = u.x - x0, dy = u.y - y0;
    let len = hypot(dx, dy);
    if (len > 6) { dx = dy = len = 0; X0[i] = u.x; Y0[i] = u.y; } else { X0[i] = x0; Y0[i] = y0; }
    X[i] = u.x; Y[i] = u.y; R[i] = u.firm && u.type !== 'cannon' ? Math.max(3, bodyRadius(u) - GAP) : bodyRadius(u); M[i] = unitMass(u);
    if (R[i] > maxR) maxR = R[i];
    LEN[i] = len > 0.04 && !u.attacking ? len : 0;
    if (LEN[i]) { HX[i] = dx / len; HY[i] = dy / len; } else { HX[i] = 0; HY[i] = 0; }
    CMF[i] = side.comfort(u);
    SQ[i] = g.time < (u._squeezeT || 0) ? 1 : 0;
    LAD[i] = u.carrying && u.ladderId ? 1 : 0;
    if (!SQ[i]) u._past = null;
    if (!u._held) u._waitFor = null;
  }

  // neighbours, found once a tick
  // (in each cell a chain of those in it, lowest first)
  next.fill(-1, 0, n);
  let dirtyCount = 0;
  const across = (v) => Math.max(0, Math.min(CW - 1, ((v / CS) | 0) + 8));
  for (let i = n - 1; i >= 0; i--) {
    const k = across(X[i]) + (across(Y[i]) + us[i].layer * CW) * CW;
    if (FIRST[k] === -1) dirty[dirtyCount++] = k;
    next[i] = FIRST[k];
    FIRST[k] = i;
  }
  for (let i = 0; i < n; i++) near[i].length = 0;
  PA.length = 0;
  PB.length = 0;
  const reach = Math.max(0, GAP) + B.restart + B.comfort + 2;
  const touch = (i, j) => R[i] + R[j] + GAP;
  for (let i = 0; i < n; i++) {
    const cx = across(X[i]), cy = across(Y[i]);
    const rr = Math.min(2, Math.ceil((R[i] + maxR + reach) / CS));
    const y1 = Math.min(CW - 1, cy + rr), x1 = Math.min(CW - 1, cx + rr);
    for (let yy = Math.max(0, cy - rr); yy <= y1; yy++) for (let xx = Math.max(0, cx - rr); xx <= x1; xx++) {
      for (let j = FIRST[xx + (yy + us[i].layer * CW) * CW]; j >= 0; j = next[j]) {
        if (j <= i || (us[j].firm && us[i].towerId === us[j].id)) continue; // (a cannon's crew stands at it)
        const lim = R[i] + R[j] + reach;
        const dx = X[i] - X[j], dy = Y[i] - Y[j];
        if (dx * dx + dy * dy > lim * lim) continue;
        near[i].push(j); near[j].push(i); PA.push(i); PB.push(j);
      }
    }
  }
  for (let i = 0; i < dirtyCount; i++) FIRST[dirty[i]] = -1;
  for (let i = 0; i < n; i++) stand[i] = us[i]._held || !LEN[i] ? 1 : 0;
  // who may shoulder j aside: a much heavier walker, even where j fights (the front is where the great ones are wanted), and one let out of a crowd (below)
  const great = (i, j) => M[i] >= M[j] * B.shoulder && !us[j].firm;
  const shoulders = (i, j) => great(i, j) || (!us[j].attacking && g.time < (us[i]._outUntil || 0));

  // (one on its way through a knot of others at work passes them all, not only the first)
  const through = (i, j) => SQ[i] && us[i]._past != null && us[j].attacking;
  const opposed = (i, j) => through(i, j) || through(j, i) || LEN[i] && LEN[j] && (HX[i] * HX[j] + HY[i] * HY[j] < -0.3 || us[i]._past === us[j].id || us[j]._past === us[i].id);
  // does the one i waits for wait, in the end, for i? Then neither would ever move
  const waitsOnMe = (i, a) => {
    let u = us[a];
    for (let k = 0; u && u._held && k < 12; k++) { if (u === us[i]) return true; u = u._waitFor; }
    return false;
  };

  // the bodies ahead of i that stand, or are held up themselves, within `more` px of touching
  const ahead = (i, more, cone = AHEAD) => {
    if (SQ[i] && !side.swaps) return -1;
    let best = -1, bd = Infinity;
    for (const j of near[i]) {
      if (us[j].type === 'cannon' || (!stand[j] && (us[j]._prog ?? 1) >= B.stopAt)) continue; // (nobody waits for a cannon: they slide past it)
      if (shoulders(i, j) || (SQ[i] && opposed(i, j))) continue;
      const dx = X[j] - X0[i], dy = Y[j] - Y0[i];
      const d = hypot(dx, dy) || 0.01;
      if ((dx * HX[i] + dy * HY[i]) / d < cone) continue;
      const e = d - R[i] - R[j] - GAP;
      if (e > more) continue;
      if (e < bd) { bd = e; best = j; }
    }
    return best;
  };

  // ground i may step aside onto: open to it, and not a place its own route would turn back from
  const mayStep = (i, x, y) => side.place(us[i], x, y) && (openFor(g, us[i], x, y) || !openFor(g, us[i], X0[i], Y0[i]));

  // someone walking the other way, about to meet i head on
  const oncoming = (i) => {
    for (const j of near[i]) {
      if (!LEN[j] || us[j]._held || HX[j] * HX[i] + HY[j] * HY[i] > -0.3) continue;
      const dx = X[j] - X0[i], dy = Y[j] - Y0[i];
      const f = dx * HX[i] + dy * HY[i];
      if (f > 0 && Math.abs(dx * HY[i] - dy * HX[i]) < R[i] + R[j] + GAP) return true;
    }
    return false;
  };

  for (let i = 0; i < n; i++) {
    const u = us[i];
    if (LAD[i]) { u._held = false; continue; }
    if (!LEN[i]) { u._held = false; u._prog = 1; u._netT = null; continue; }
    if (u._held) {
      const turned = u._hdx * HX[i] + u._hdy * HY[i] < 0.2;
      let a = turned ? -1 : ahead(i, B.restart + CMF[i], u._wedged ? WEDGED : AHEAD);
      u._waitFor = a >= 0 ? us[a] : null;
      const mutual = a >= 0 && g.time - u._heldT > 0.5 && waitsOnMe(i, a);
      if (mutual && !side.swaps) { u._squeezeT = g.time + 0.6; u._held = false; u._prog = 1; stand[i] = 0; SQ[i] = 1; a = -1; }
      // two crowds have met and stopped face to face, or two wait for one another: these two
      // turn their shoulders and swap
      // (and one stopped behind another at work there goes past him: a bowman, or anybody if it is
      // bound for a stair or a ladder)
      if (a >= 0 && side.swaps && (mutual || (g.time - u._heldT > 1 && (opposed(i, a) || (us[a].attacking && (LEAVING.has(u.dbg) || (us[a].role === 'archer' && u.role !== 'archer'))))))) {
        u._past = us[a].id;
        for (const q of [i, a]) { us[q]._squeezeT = g.time + 0.8; us[q]._held = false; us[q]._prog = 1; stand[q] = 0; SQ[q] = 1; }
        a = -1;
      }
      if (a >= 0 && side.unstick(u, g.time - u._heldT)) { u._held = false; u._prog = 1; stand[i] = 0; SQ[i] = g.time < (u._squeezeT || 0) ? 1 : 0; }
      if (a < 0) { u._held = false; u._prog = 1; stand[i] = 0; }
      if (u._held) {
        X[i] = X0[i]; Y[i] = Y0[i];
        continue;
      }
    }
    // Walking, but is it getting anywhere? Two that meet at an angle, or one bent off its way and
    // back again, can step on the spot for ever: judged by where it has got to
    if (u._netT == null || g.time - u._netT > side.stall.t + 0.1) { u._netT = g.time; u._netX = X0[i]; u._netY = Y0[i]; } else if (g.time - u._netT >= side.stall.t) {
      const stuck = hypot(X0[i] - u._netX, Y0[i] - u._netY) < side.stall.d && !SQ[i] && near[i].some((j) => hypot(X[j] - X0[i], Y[j] - Y0[i]) < touch(i, j) + 4);
      u._netT = g.time; u._netX = X0[i]; u._netY = Y0[i];
      if (stuck && !side.unstick(u, side.stall.t)) {
        u._held = u._wedged = true; u._heldT = g.time; u._hdx = HX[i]; u._hdy = HY[i];
        stand[i] = 1; X[i] = X0[i]; Y[i] = Y0[i];
        continue;
      } else if (stuck) SQ[i] = g.time < (u._squeezeT || 0) ? 1 : 0;
    }
    // walkers meeting head on both keep to their right, and pass
    if (oncoming(i)) {
      for (const s of [0.7, -0.7]) {
        const nx = X0[i] + (HX[i] * 0.714 - HY[i] * s) * LEN[i], ny = Y0[i] + (HX[i] * s + HY[i] * 0.714) * LEN[i];
        if (!mayStep(i, nx, ny) || !mayStep(i, X0[i] + (nx - X0[i]) / LEN[i] * 14, Y0[i] + (ny - Y0[i]) / LEN[i] * 14)) continue;
        X[i] = nx; Y[i] = ny;
        break;
      }
      continue;
    }
    // a standing body right ahead: bend round it, by the same side until clear
    const a = ahead(i, 3);
    if (a < 0) continue;
    const dx = X[a] - X0[i], dy = Y[a] - Y0[i];
    if (!u._side || g.time - (u._sideT || 0) > 0.4) u._side = HX[i] * dy - HY[i] * dx > 0 ? -1 : 1;
    u._sideT = g.time;
    const c = 0.5, s = 0.866 * u._side;
    const vx = HX[i] * c - HY[i] * s, vy = HX[i] * s + HY[i] * c;
    const nx = X0[i] + vx * LEN[i], ny = Y0[i] + vy * LEN[i];
    if (mayStep(i, nx, ny)) { X[i] = nx; Y[i] = ny; }
  }

  if (presses) lean(g, us, near, { X, Y, R, M, HX, HY, LEN, GAP });
  // One fighting a soldier is no doorpost: those pressing from behind drive it on, up against
  // its foe (and so the push reaches him) or round him, as long as its weapon still reaches
  for (let i = 0; presses && i < n; i++) {
    const u = us[i], a = u._meleeAnchor;
    if (!u.attacking || !a || a.kind !== 'unit' || u.role === 'archer') continue;
    const p = hypot(u._leanX, u._leanY);
    if (p < M[i] * 2) continue;
    const step = Math.min(SHOVE.max, SHOVE.speed * (p - M[i]) / M[i]) * dt / p;
    const nx = X0[i] + u._leanX * step, ny = Y0[i] + u._leanY * step;
    const d = hypot(a.x - nx, a.y - ny);
    if ((d < u.cfg.range - 2 || d < hypot(a.x - X0[i], a.y - Y0[i])) && mayStep(i, nx, ny)) { X[i] = nx; Y[i] = ny; }
  }
  const foes = presses ? shoveDefenders(g, dt, { us, X, Y, R, M, LEN, HX, HY, near, GAP }) : NO_FOES;

  for (let i = 0; i < n; i++) {
    const u = us[i];
    W[i] = LAD[i] || (stand[i] && side.firm(u)) ? 0 : 1 / (M[i] * (stand[i] ? 2 * MOVE.holdMul : 1));
  }
  const PX = X.slice(), PY = Y.slice();
  for (let s = 0; s < B.sweeps; s++) {
    for (let k = 0; k < PA.length; k++) {
      const i = PA[k], j = PB[k];
      let want = side.want && stand[i] && stand[j] ? side.want(us[i], us[j], R[i] + R[j]) : touch(i, j);
      if (SQ[i] || SQ[j]) {
        // (past one who stands or comes the other way, never into one going the same way)
        if (!side.swaps && !(LEN[i] && LEN[j] && HX[i] * HX[j] + HY[i] * HY[j] > 0.3)) continue;
        if (opposed(i, j)) want *= SWAP;
      }
      let dx = X[i] - X[j], dy = Y[i] - Y[j];
      const d2 = dx * dx + dy * dy;
      if (d2 >= want * want || want <= 0) continue;
      let d = Math.sqrt(d2);
      if (d < 0.05) { const t = (us[i].id * 1.618 + us[j].id * 2.718) % 6.283; dx = Math.cos(t); dy = Math.sin(t); d = 1; }
      let wi = W[i], wj = W[j];
      // (two at one and the same post make room for each other, however firm they stand)
      if (!wi && !wj && !us[i].firm && !us[j].firm && !LAD[i] && !LAD[j] && d < 0.6 * (R[i] + R[j])) { wi = W[i] = 1 / M[i]; wj = W[j] = 1 / M[j]; }
      if (!wi && !wj) continue;
      // a ladder comes through: men step aside for it, they aren't swept along before it
      if (LAD[i] !== LAD[j]) {
        const c = LAD[i] ? i : j, m = LAD[i] ? j : i;
        if (LEN[c]) {
          const rx = X[m] - X[c], ry = Y[m] - Y[c];
          const lat = ry * HX[c] - rx * HY[c], f = rx * HX[c] + ry * HY[c];
          const off = (Math.sqrt(want * want - f * f) - Math.abs(lat)) * (lat > 0 || (lat === 0 && us[m].id & 1) ? 1 : -1);
          X[m] -= HY[c] * off; Y[m] += HX[c] * off;
          continue;
        }
      }
      // a much heavier walker shoulders a standing one aside
      if (wj && LEN[i] && !us[i]._held && stand[j] && shoulders(i, j)) wj = Math.max(wj, 1 / M[j]);
      else if (wi && LEN[j] && !us[j]._held && stand[i] && shoulders(j, i)) wi = Math.max(wi, 1 / M[i]);
      // (... and is not held up by it)
      if (LEN[i] && !us[i]._held && great(i, j)) wi = 0; else if (LEN[j] && !us[j]._held && great(j, i)) wj = 0;
      if (!wi && !wj) continue;
      const ov = (want - Math.sqrt(d2)) / d / (wi + wj);
      X[i] += dx * ov * wi; Y[i] += dy * ov * wi;
      X[j] -= dx * ov * wj; Y[j] -= dy * ov * wj;
    }
    for (let k = 0; k < foes.I.length; k++) {
      const i = foes.I[k];
      if (!W[i]) continue;
      const dx = X[i] - foes.D[k].x, dy = Y[i] - foes.D[k].y;
      const d = hypot(dx, dy) || 0.05;
      if (d >= foes.S[k]) continue;
      X[i] = foes.D[k].x + (dx / d) * foes.S[k]; Y[i] = foes.D[k].y + (dy / d) * foes.S[k];
    }
  }

  const kP = Math.min(1, dt / 0.3);
  for (let i = 0; i < n; i++) {
    const u = us[i];
    if (u.firm) continue;
    if (W[i]) {
      // give way smoothly, never in a jump
      let cx = X[i] - PX[i], cy = Y[i] - PY[i];
      const cl = hypot(cx, cy);
      const cap = stand[i] ? B.standPush : LEN[i] * 1.5 + 0.5;
      if (cl > cap) { cx *= cap / cl; cy *= cap / cl; }
      if (cl < 0.03) cx = cy = 0;
      // a walker may be stopped or turned aside by the others, never carried backwards (but a
      // ladder's carriers, who don't stop, do clear their way)
      const onward = LEN[i] && !u._held && !near[i].some((j) => LAD[j]);
      if (onward) {
        const back = (PX[i] + cx - X0[i]) * HX[i] + (PY[i] + cy - Y0[i]) * HY[i];
        if (back < 0) { cx -= HX[i] * back; cy -= HY[i] * back; }
      }
      const px = PX[i], py = PY[i];
      u.x = X0[i]; u.y = Y0[i];
      const may = (x, y) => !(onward && (x - X0[i]) * HX[i] + (y - Y0[i]) * HY[i] < -0.02) && side.place(u, x, y);
      if (may(px + cx, py + cy)) { u.x = px + cx; u.y = py + cy; }
      else if (may(px + cx, py)) { u.x = px + cx; u.y = py; }
      else if (may(px, py + cy)) { u.x = px; u.y = py + cy; }
      else if (cl < 0.03) { u.x = px; u.y = py; }
      if (LEN[i]) {
        const pr = ((u.x - X0[i]) * HX[i] + (u.y - Y0[i]) * HY[i]) / LEN[i];
        if (!u._held) {
          u._prog = (u._prog ?? 1) + (Math.max(-0.5, pr) - (u._prog ?? 1)) * kP;
          if (u._prog < B.stopAt && (ahead(i, 3 + CMF[i]) >= 0 || (u._prog < 0.1 && ahead(i, 3, WEDGED) >= 0))) {
            u._wedged = ahead(i, 3 + CMF[i]) < 0;
            u._held = true; u._heldT = g.time; u._hdx = HX[i]; u._hdy = HY[i];
          }
        }
        if (u._held) u._steerAt = -1;
      }
    }
    // still among them: it isn't past yet
    if (SQ[i] && LEN[i] && !side.swaps && near[i].some((j) => hypot(u.x - X[j], u.y - Y[j]) < R[i] + R[j] - 1)) u._squeezeT = Math.max(u._squeezeT, g.time + 0.15);
    followLegs(u, X0[i], Y0[i], side.speed(u), dt);
  }
}
const NO_FOES = { I: [], D: [], S: [] };

/** Walk or stand by the body's real pace, with a little memory so the pose never flickers. */
function followLegs(u, x0, y0, speed, dt) {
  if (u.attacking) { u._pace = 0; return; }
  const full = speed * dt, pace = hypot(u.x - x0, u.y - y0) / full, slow = 46 / speed;
  // (where it gets to: jostled to and fro on the spot is no walking)
  const k = Math.min(1, dt / 0.3);
  u._paceX = (u._paceX || 0) * (1 - k) + (u.x - x0) / full * k;
  u._paceY = (u._paceY || 0) * (1 - k) + (u.y - y0) / full * k;
  u._pace = hypot(u._paceX, u._paceY);
  const on = u._pace > (u._legs ? 0.15 : 0.3) * slow && !(u.state === 'idle' && pace < 0.15 * slow); // (one that has arrived stops at once)
  if (u.state === 'walk' && on) u.animT -= dt * Math.min(2.1, Math.max(0.7, speed / 46)) * (1 - Math.min(1, u._pace));
  u._legs = on;
  if (u.state === 'walk' || u.state === 'idle') u.state = on ? 'walk' : 'idle';
}

/**
 * How hard each attacker presses, and which way: its own weight along the way it wants to go
 * (or into the foe it strikes), plus what those behind lean on it. Passed on one body a tick.
 */
function lean(g, us, near, { X, Y, R, M, HX, HY, LEN, GAP }) {
  const n = us.length;
  const S = ensureScratch(n);
  const { LX, LY } = S;
  LX.fill(0, 0, n);
  LY.fill(0, 0, n);
  for (let i = 0; i < n; i++) {
    const u = us[i];
    const a = u._meleeAnchor;
    if (u.role === 'archer') continue;
    if (LEN[i]) { LX[i] = HX[i] * M[i]; LY[i] = HY[i] * M[i]; }
    else if (u.attacking && a && a.kind === 'unit') {
      const d = hypot(a.x - X[i], a.y - Y[i]) || 1;
      LX[i] = (a.x - X[i]) / d * M[i]; LY[i] = (a.y - Y[i]) / d * M[i];
    }
  }
  for (let j = 0; j < n; j++) {
    const px = us[j]._leanX || 0, py = us[j]._leanY || 0;
    const p = hypot(px, py);
    if (p < 0.2) continue;
    let sum = 0;
    const on = [];
    for (const i of near[j]) {
      const dx = X[i] - X[j], dy = Y[i] - Y[j];
      const d = hypot(dx, dy) || 0.01;
      if (d > R[i] + R[j] + GAP + BODY.comfort + 4) continue; // (as far as one stops behind another)
      const c = (dx * px + dy * py) / d / p;
      if (c < 0.5) continue;
      on.push(i, c); sum += c;
    }
    for (let k = 0; k < on.length; k += 2) {
      const f = SHOVE.pass * on[k + 1] / sum;
      LX[on[k]] += f * px; LY[on[k]] += f * py;
    }
  }
  for (let i = 0; i < n; i++) { us[i]._leanX = LX[i]; us[i]._leanY = LY[i]; }
}

const footing = (d) => unitMass(d) * (FRONT.brace[d.type] || 1) * FRONT.foot;

/**
 * The fronts: soldiers who stand together, and all who press on them, rank behind rank. Each
 * front gives ground at one pace, by how badly it is outweighed (below 0: it is the stronger).
 * Nobody is pushed, or not, on his own account: a push split between many soldiers would stay
 * below what each can stand, and a few would plug a gate against any horde.
 * `line` holds the soldiers in contact, `foes` the contacts. Returns soldier -> { A, D, v, x, y: the way it is pushed }.
 */
function frontsOf(g, line, foes, { us, X, Y, R, M, LEN, HX, HY, near }) {
  const of = new Map();
  if (!line.size) return of;
  const F = FRONT;
  const all = DEF_US;
  all.length = 0;
  for (let i = 0; i < g.defenders.length; i++) {
    const d = g.defenders[i];
    if (d.state !== 'death' && !d.remove && d.layer === 0 && !(d.route && d.route.length)) all.push(d);
  }
  if (g.commander && !g.commander.dead && g.commander.layer === 0) all.push(g.commander);
  for (const d of line.keys()) {
    if (of.has(d)) continue;
    const front = { A: 0, D: 0, v: 0, x: 0, y: 0 };
    const row = [d];
    of.set(d, front);
    for (let q = 0; q < row.length; q++) {
      const a = row[q], pressed = line.has(a);
      front.D += footing(a) * (pressed ? 1 : F.second);
      if (!pressed) continue;
      for (const f of all) {
        if (of.has(f) || hypot(f.x - a.x, f.y - a.y) >= bodyRadius(a) + bodyRadius(f) + 12) continue;
        of.set(f, front); row.push(f);
      }
    }
    const seen = new Set();
    let ring = [];
    for (let k = 0; k < foes.I.length; k++) {
      const i = foes.I[k];
      if (of.get(foes.D[k]) === front && !seen.has(i) && us[i].role !== 'archer') { seen.add(i); ring.push(i); }
    }
    for (let w = 1; ring.length; w *= F.pass) {
      const behind = [];
      for (const i of ring) {
        front.A += M[i] * w;
        for (const j of near[i]) {
          if (seen.has(j) || us[j].role === 'archer' || !(LEN[j] || us[j].attacking)) continue;
          const dx = X[i] - X[j], dy = Y[i] - Y[j], dd = hypot(dx, dy) || 0.01;
          if (dd > R[i] + R[j] + 12 || (LEN[j] && (dx * HX[j] + dy * HY[j]) / dd < 0.2)) continue; // (not pressing this way)
          seen.add(j); behind.push(j);
        }
      }
      ring = behind;
    }
    front.v = F.speed * (front.A - front.D) / (front.A + front.D || 1);
  }
  return of;
}

/**
 * Drives the fronts that are outweighed back; the attackers pressing them follow. Returns the
 * attacker-defender contacts, for the no-overlap pass.
 */
function shoveDefenders(g, dt, A) {
  const foes = { I: [], D: [], S: [] };
  const { us, X, Y, R, GAP } = A;
  const line = new Map(); // defender -> { x, y: push on it, on: attackers pressing, face: attackers it walks into }
  const c = g.commander;
  for (let i = 0; i < us.length; i++) {
    const u = us[i];
    if (u.firm) continue;
    const meet = (d) => {
      if (d.state === 'death' || d.remove || d.dead || d.layer !== u.layer) return;
      const sep = Math.min(R[i] + bodyRadius(d) + GAP, u.cfg.range - 4);
      const dx = d.x - X[i], dy = d.y - Y[i];
      const dd = hypot(dx, dy) || 0.05;
      if (dd > sep + 6) return;
      foes.I.push(i); foes.D.push(d); foes.S.push(sep);
      if (u.layer !== 0) return;
      let l = line.get(d);
      if (!l) line.set(d, l = { x: 0, y: 0, on: [], face: [] });
      // a soldier's own step into it, in the line of battle (one on the march to its post, a
      // bowman, a mason and the player's commander make their way through)
      if (d !== c && d.cfg && !d.cfg.ranged && !d.cfg.repair && !(d.route && d.route.length) && (d.x - d._x0) * dx + (d.y - d._y0) * dy < -0.05) { l.face.push(-dx / dd, -dy / dd); }
      const push = ((u._leanX || 0) * dx + (u._leanY || 0) * dy) / dd;
      if (push <= 0) return;
      l.x += dx / dd * push; l.y += dy / dd * push; l.on.push(i);
    };
    g.defenderGrid.forEachInRadius(X[i], Y[i], R[i] + 26, meet);
    if (c) meet(c);
  }
  const fronts = frontsOf(g, line, foes, A);
  for (const [d, l] of line) { const f = fronts.get(d); f.x += l.x; f.y += l.y; }
  for (const f of new Set(fronts.values())) { const p = hypot(f.x, f.y) || 1; f.x /= p; f.y /= p; }
  for (const [d, l] of line) {
    const p = hypot(l.x, l.y);
    const front = fronts.get(d);
    // the way it is pushed, evened out: who presses on it changes from blow to blow
    const fresh = g.time - (d._shoveT ?? -9) > 0.5 || p < 0.01;
    const even = fresh ? 1 : Math.min(1, dt / 0.5);
    // (mostly the way his whole front is pushed: a line falls back together, it isn't picked apart)
    let ox = l.x / (p || 1) + front.x * FRONT.together, oy = l.y / (p || 1) + front.y * FRONT.together;
    const ol = hypot(ox, oy);
    let nx = p < 0.01 || ol < 0.01 ? d._shoveX || 0 : ox / ol, ny = p < 0.01 || ol < 0.01 ? d._shoveY || 0 : oy / ol;
    nx = d._shoveX = (d._shoveX || 0) * (1 - even) + nx * even;
    ny = d._shoveY = (d._shoveY || 0) * (1 - even) + ny * even;
    if (front.v > 0) d._yieldT = g.time;
    if (l.face.length) {
      // walking into the enemy: it gains ground only as far as its front is the stronger, and slips
      // along them (by the same side until clear) with the rest of its step
      const k = Math.min(1, Math.max(0, -front.v) / FRONT.speed);
      let wx = d.x - d._x0, wy = d.y - d._y0;
      const fx = l.face[0], fy = l.face[1];
      const into0 = wx * fx + wy * fy;
      if (into0 > 0) {
        if (!d._slipSide || g.time - (d._slipT || -9) > 0.4) d._slipSide = wx * -fy + wy * fx >= 0 ? 1 : -1;
        d._slipT = g.time;
        const s = into0 * (1 - k) * d._slipSide;
        wx += -fy * s; wy += fx * s;
      }
      for (let q = 0; q < l.face.length; q += 2) {
        const into = wx * l.face[q] + wy * l.face[q + 1];
        if (into > 0) { wx -= l.face[q] * into * (1 - k); wy -= l.face[q + 1] * into * (1 - k); }
      }
      const at = resolveDefenderMovement(g.castle, d._x0, d._y0, d.layer, d._x0 + wx, d._y0 + wy, g.breached);
      if (at.layer === d.layer) { d.x = at.x; d.y = at.y; }
    }
    const v = p > 0.01 ? Math.max(0, front.v) : 0;
    d._shoveV = (g.time - (d._shoveT ?? -9) > 0.1 ? 0 : d._shoveV || 0);
    d._shoveV += (v - d._shoveV) * Math.min(1, dt / 0.25);
    d._shoveT = g.time;
    if (d._shoveV < 0.3) continue;
    const step = d._shoveV * dt;
    // the friends he is up against go back with him, step for step, or he stays where he is
    const file = [d];
    let mx = nx * step, my = ny * step;
    for (let i = 0; i < file.length && i < 6; i++) {
      const q = file[i];
      const to = resolveDefenderMovement(g.castle, q.x, q.y, q.layer, q.x + mx, q.y + my, g.breached);
      if (to.layer !== q.layer) { mx = my = 0; break; }
      mx = to.x - q.x; my = to.y - q.y;
      g.defenderGrid.forEachInRadius(q.x, q.y, 34, (f) => {
        if (f.state === 'death' || f.remove || f.layer !== q.layer || file.includes(f)) return;
        const dx = f.x - q.x, dy = f.y - q.y;
        if (dx * nx + dy * ny > 0 && hypot(dx - mx, dy - my) < bodyRadius(q) + bodyRadius(f)) file.push(f);
      });
    }
    if (Math.abs(mx) + Math.abs(my) < 0.01) continue;
    for (const q of file) { q.x += mx; q.y += my; }
    // the fighters pressing it keep their place against it
    for (const i of l.on) if (us[i].attacking && crowdMayPlace(g, us[i], X[i] + mx, Y[i] + my)) { X[i] += mx; Y[i] += my; }
  }
  return foes;
}
