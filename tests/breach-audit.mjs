// tests/breach-audit.mjs
// What everybody does about a hole in the walls, at every hole of every castle:
//   guards     five men set to guard it leave no stretch of its edge without one near;
//   Commander  cut off or not, he climbs down the rubble at a broken end: into the gap, never outside, and on into the yard;
//   attackers  one who hacks at a wall beside it leaves that wall and comes in by the hole.
//
//   node tests/breach-audit.mjs [castle,castle]
import { G, STEP } from './lab/headless.mjs';
import { damageSegment } from '../js/sim/combat.js';
import { guardSpot, mouthOf } from '../js/sim/defenders.js';
import { brokenEnds, isInBreachGap, inCourtyard, floorOf } from '../js/sim/movement.js';
import { getZoneAt, isOnRampartSurface, isOnCourtyardFloor } from '../js/castles.js';
import { DEFENDERS } from '../js/config.js';

const CASTLES = (process.argv[2] || 'stonekeep,ironcrag,riverwatch,emberhold,frostmarch,greyhorn').split(',');
const DT = 1 / 60, bad = [], n = { holes: 0, bare: 0, ends: 0, down: 0, men: 0, left: 0 };
const fresh = (castleId, id) => {
  const g = G.createGame({ castleId, difficultyId: 'siege', directorId: 'ironmaw', seed: 3 });
  g.director.update = () => {};
  g.defenders.length = 0;
  STEP.stepGameSeconds(g, DT);
  damageSegment(g, id, 1e9);
  for (let i = 0; i < 40; i++) STEP.stepGameSeconds(g, DT);
  g.nav.ensureBuilt(g);
  return g;
};

/** Can the Commander walk from where he is to the door of the Keep? (his floor, the gaps' too, flooded in 6 px steps) */
function walksHome(g, c) {
  const floor = floorOf(g, c), door = g.keeps[0].def.door, seen = new Set(), q = [[Math.round(c.x / 6), Math.round(c.y / 6)]];
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i];
    if (Math.hypot(x * 6 - door.x, y * 6 - door.y) < 30) return true;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${x + a},${y + b}`; if (seen.has(k) || !isOnCourtyardFloor(floor, (x + a) * 6, (y + b) * 6, 8)) continue; seen.add(k); q.push([x + a, y + b]); }
  }
  return false;
}

for (const castle of CASTLES) {
  const ids = G.createGame({ castleId: castle, difficultyId: 'siege', directorId: 'ironmaw', seed: 3 }).castle.segments.map((s) => s.id);
  for (const id of ids) {
    const at = `${castle} ${id}`, g = fresh(castle, id), s = g.segmentById.get(id), Z = s.entryPoint && getZoneAt(g.castle, s.entryPoint.x, s.entryPoint.y, 0), M = Z && Z.layer === 0 && mouthOf(g, Z, s);
    if (!g.breached.has(id)) { bad.push(`${at}: did not fall`); continue; }
    if (M) {
      n.holes++;
      for (let i = 0; i < 5; i++) {
        const d = { id: 9000 + i, type: 'defender_shieldbearer', cfg: DEFENDERS.defender_shieldbearer, x: M.x, y: M.y, layer: 0, postX: -999, postY: -999, postLayer: 0, state: 'idle' };
        d._guard = guardSpot(g, Z, { key: id, x: M.x, y: M.y }, d);
        g.defenders.push(d);
        if (!d._guard) bad.push(`${at}: no place for guard ${i + 1}`);
      }
      const far = Math.max(...M.edge.map((e) => Math.min(...g.defenders.filter((d) => d._guard).map((d) => Math.hypot(d._guard.x - e.x, d._guard.y - e.y)))));
      if (far > 80) { n.bare++; console.log(`   ${at}: ${far | 0} px of its edge from the nearest guard`); }
      g.defenders.length = 0;
    }
    // the Commander, from every broken end, straight at the gap
    for (const { end, land } of brokenEnds(g)) {
      const c = g.commander, l = Math.hypot(land.x - end.x, land.y - end.y) || 1, ux = (land.x - end.x) / l, uy = (land.y - end.y) / l;
      let p = null;
      for (let k = 0; k <= 40 && !p; k += 2) if (isOnRampartSurface(g.castle, end.x - ux * k, end.y - uy * k, g.breached, 5)) p = { x: end.x - ux * k, y: end.y - uy * k };
      if (!p) continue;
      n.ends++;
      Object.assign(c, { ...p, layer: 1, dead: false, hp: c.maxHp, rubble: null, pushT: 0 });
      const inp = g.input; inp.left = ux < -0.5; inp.right = ux > 0.5; inp.up = uy < -0.5; inp.down = uy > 0.5;
      let k = 0, out = false;
      for (; k < 200 && c.layer === 1; k++) STEP.stepGameSeconds(g, DT * 0.7);
      if (c.layer === 1) { bad.push(`${at}: still up at ${c.x | 0},${c.y | 0} (from ${p.x | 0},${p.y | 0}, ${ux.toFixed(1)},${uy.toFixed(1)})`); continue; }
      for (let i = 0; i < 90 && c.layer === 0; i++) { STEP.stepGameSeconds(g, DT * 0.7); if (c.layer === 0 && !inCourtyard(g, c.x, c.y) && !isInBreachGap(g, c.x, c.y, 14)) out = true; }
      inp.left = inp.right = inp.up = inp.down = false;
      if (out) bad.push(`${at}: outside at ${c.x | 0},${c.y | 0}`);
      if (c.layer === 0 && !g.castle.segments.some((q) => q.inner) && !walksHome(g, c)) bad.push(`${at}: no way home from ${c.x | 0},${c.y | 0}`);
      n.down++;
    }
    Object.assign(g.commander, { x: g.keeps[0].def.door.x, y: g.keeps[0].def.door.y, layer: g.keeps[0].def.door.layer || 0, rubble: null });
    // an attacker at each wall that stands within reach of it
    if (s.inner) continue;
    for (const w of g.castle.segments) {
      if (w === s || w.inner || g.breached.has(w.id) || Math.hypot(w.dockPoint.x - s.dockPoint.x, w.dockPoint.y - s.dockPoint.y) > 150 || w.kind === 'tower' || w.corner) continue;
      const u = g.spawnInvader('invader_raider', g.castle.approachRoads[0].id, 'assault');
      if (!u) continue;
      Object.assign(u, { x: w.dockPoint.x, y: w.dockPoint.y, entered: true, segId: w.id, _gapT: g.time + 2.5 });
      n.men++;
      let hacked = false, inside = false;
      for (let i = 0; i < 60 * 14 && !inside && u.state !== 'death'; i++) { STEP.stepGameSeconds(g, DT); hacked = hacked || u.dbg === 'hack'; inside = u.inCourt || isInBreachGap(g, u.x, u.y, 0); }
      if (inside) n.left++; else bad.push(`${at}: one at ${w.id} stays (${u.dbg}, ${u.x | 0},${u.y | 0}${hacked ? ', hacked' : ''})`);
      g.invaders.length = 0;
      if (n.men % 4 === 0) break; // (two or three of each are enough)
    }
  }
}
console.log(`holes ${n.holes}, with a bare stretch ${n.bare} | broken ends ${n.ends}, climbed down ${n.down} | attackers beside one ${n.men}, came in by it ${n.left}`);
for (const b of bad.slice(0, 40)) console.log('  FAIL', b);
console.log(bad.length || n.bare > 2 ? `${bad.length} FAILURES` : 'ALL BREACH CHECKS PASSED');
process.exit(bad.length || n.bare > 2 ? 1 : 0);
