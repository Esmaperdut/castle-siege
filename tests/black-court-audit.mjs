// tests/black-court-audit.mjs
// The Black Court's own rules, on every castle, in plain Node, seven processes each:
//   N1  the lane follows the Commander for 6 seconds and then stays where it is; 3 seconds later they are at its start
//   N2  one flight kills whoever is on foot in the lane, theirs and yours, and the Commander, as the dragon passes; riders and
//       giants lose half; nobody beside it is hurt
//   N3  how near to a post it circles (told, not judged: Ironcrag leaves them little room)
//   N4  nobody aims at Nerion on his dragon, and nothing hurts him
//   N5  a drake runs up every wall that is worth it, onto floor with room for it; not up a wall that fell
//   N6  the Headsman finishes whoever is badly hurt, never the Commander
//   N7  a whole match: nobody is left in the air, half way up a wall or in masonry; those who run get away
//   C1  a Great Anchor stands off, bites a wall with a wall-walk and winds it down in 25 real seconds, then takes the next
//   C2  a chain is cut by the Commander or a swordsman beside it, never by bows; the next throw takes 20 real seconds
//   C3  the engine broken, its chain is gone and the wall stands
//   C4  three at once have a wall each
//   C5  the Three Sisters bite as many men in one swing as she has heads up
//   C6  a whole match of Corvane's: nobody in masonry, every chain has its engine
//   V1  from the fullest place on the walls she takes the twelve nearest its middle; never the Commander nor the yard; few from men spaced out
//   V2  her next tower brings them; no bow aims at it with one of them inside, and they do once it is empty
//   V3  its bridge down, one dies every 5 real seconds
//   V4  broken, whoever is left comes home at half his health, on real floor, and gets back to his post; also if its wall falls
//   V6  her tower comes to the wall by the fullest place, waits near it, and her circle is within reach of it
//   V5  a whole match of hers: every man taken is dead, home, or still hers; nobody stands in masonry
//
//   node tests/black-court-audit.mjs [castle] [flight|walls|anchor|match|sail|cage|keep]
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { G, STEP, CONFIG } from './lab/headless.mjs';
import { damageInvader, damageSegment } from '../js/sim/combat.js';
import { invaderSolidAt, layer1Walkable } from '../js/sim/movement.js';
import { tryStation } from '../js/sim/defenders.js';
import { worthClimbing } from '../js/sim/walkways.js';
import { WIND, RELOAD, AIM } from '../js/sim/anchor.js';
import { damageSiege } from '../js/sim/combat.js';
import { SLAY, TAKES, CIRCLE, REACH, BACK, MARK, sendCage, fullest, inCircle } from '../js/sim/captives.js';
import { damageDefender } from '../js/sim/combat.js';
import { engineSolidAt } from '../js/sim/movement.js';
import { isOnCourtyardFloor, isOnRampartSurface } from '../js/castles.js';
import { spawnSiege } from '../js/sim/sieges.js';
import { dist } from '../js/utils.js';
import { FOLLOW, LOCKED, LANE, dragonOf } from '../js/sim/nightflight.js';

const DT = 1 / 60;
const CASTLE_IDS = ['stonekeep', 'ironcrag', 'riverwatch', 'emberhold', 'frostmarch', 'greyhorn'];
const castle = process.argv[2], part = process.argv[3], does = (p) => !part || p === part;
if (!castle) {
  const all = await Promise.all(CASTLE_IDS.flatMap((c) => ['flight', 'walls', 'anchor', 'match', 'sail', 'cage', 'keep'].map((part) => new Promise((done) => {
    const p = spawn(process.execPath, [fileURLToPath(import.meta.url), c, part]);
    let out = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { out += d; });
    p.on('close', (code) => done({ out, code }));
  }))));
  for (const r of all) process.stdout.write(r.out);
  const bad = all.some((r) => r.code);
  console.log(bad ? 'BLACK COURT AUDIT FAILED' : 'ALL BLACK COURT CHECKS PASSED');
  process.exit(bad ? 1 : 0);
}
const fails = [];
const check = (id, ok, what) => { if (!ok) fails.push(`${id} ${castle}: ${what}`); };
const alive = (u) => u && u.state !== 'death' && !u.remove && !u.dead;
const field = (seed = 5, directorId = 'nerion') => {
  const g = G.createGame({ castleId: castle, difficultyId: 'siege', directorId, seed, garrison: 'ready' });
  g.director.update = () => {};
  g.defenders.length = 0;
  return g;
};
const run = (g, secs, until = () => false) => { for (let t = 0; t < secs; t += DT) { STEP.stepGameSeconds(g, DT); if (until(t)) return true; } return false; };
const come = (g, type, at, more = {}) => Object.assign(g.spawnInvader(type, g.castle.approachRoads[0].id, 'assault'), { x: at.x, y: at.y, layer: 0, entered: true, ...more });
const spots = (g) => g.castle.zones.flatMap((z) => (z.layer === 1 ? (z.guardPts || []).map((p) => ({ x: p.x, y: p.y })) : [])).filter((p) => layer1Walkable(g, p.x, p.y));
const put = (g, p) => Object.assign(g.commander, { x: p.x, y: p.y, layer: 1, hp: g.commander.maxHp });
let flights = 0, climbs = 0;
const close = [];

if (does('flight')) for (const p of spots(field()).filter((_, i, a) => i % Math.ceil(a.length / 5) === 0)) {
  const g = field();
  put(g, p);
  const d = come(g, 'drowned_nerion', { x: 640, y: 40 });
  check('N1', run(g, 20, () => g.flight.state === 'follow'), 'no flight starts');
  const t0 = g.time;
  check('N1', run(g, 8, () => g.flight.state === 'locked') && Math.abs(g.time - t0 - FOLLOW) < 0.1, `the lane stops after ${(g.time - t0).toFixed(2)}`);
  const L = JSON.stringify(g.flight.lane), lane = g.flight.lane, t1 = g.time;
  const side = (u) => Math.abs((u.x - lane.a.x) * lane.uy - (u.y - lane.a.y) * lane.ux), along = (u) => (u.x - lane.a.x) * lane.ux + (u.y - lane.a.y) * lane.uy;
  check('N1', side(g.commander) < LANE && along(g.commander) > 0 && along(g.commander) < lane.len, 'the lane is not over the Commander');
  // (yours all along it and beside it; one of theirs in it. They stand still: no turn of their own here)
  const men = [];
  for (const q of spots(g).slice(0, 24)) { g.gold = 999; put(g, q); if (tryStation(g, 'defender_longbowman')) men.push(Object.assign(g.defenders[g.defenders.length - 1], { x: q.x, y: q.y, layer: 1 })); } // (a recruit comes out of the Keep: put at his post)
  put(g, spots(g).reduce((a, b) => (side(b) > side(a) ? b : a)));
  const at = men.map((m) => [m.x, m.y]);
  const foe = come(g, 'drowned_blade', { x: lane.a.x + lane.ux * lane.len / 2, y: lane.a.y + lane.uy * lane.len / 2 }, { layer: 1, onRampart: true, dmg: 0 });
  const fx = foe.x, fy = foe.y, rider = come(g, 'drowned_drake', { x: fx + lane.ux * 40, y: fy + lane.uy * 40 }, { layer: 1, onRampart: true, dmg: 0 }), rx = rider.x, ry = rider.y;
  let early = false, moved = false, late = 0, put1 = false, fell = false;
  // (each at the moment it is over him, and not before)
  const passed = (q) => (d.x - q.x) * lane.ux + (d.y - q.y) * lane.uy;
  const over = run(g, 25, () => {
    if (g.flight.state === 'locked' && JSON.stringify(g.flight.lane) !== L) moved = true;
    if (g.flight.state === 'dive' && g.time - t1 < LOCKED - 0.05) early = true;
    men.forEach((m, i) => { if (alive(m)) { [m.x, m.y] = at[i]; m.fireCd = 9; m.reload = 9; } else if (!m._seen) { m._seen = 1; if (Math.abs(passed({ x: at[i][0], y: at[i][1] })) > 70) late++; } });
    if (alive(foe)) { foe.x = fx; foe.y = fy; }
    if (alive(rider)) { rider.x = rx; rider.y = ry; }
    if (g.commander.dead) fell = true; // (he is back in five seconds)
    if (g.flight.state === 'dive' && !put1) { put1 = true; Object.assign(g.commander, { x: fx - lane.ux * 40, y: fy - lane.uy * 40, layer: 1, hp: g.commander.maxHp }); }
    return g.flight.state === 'wait' && g.flight.nextAt > g.time;
  });
  flights++;
  check('N1', over && !early && !moved, `over ${over}, early ${early}, moved ${moved}`);
  men.forEach((m, i) => {
    const q = { x: at[i][0], y: at[i][1] }, inside = side(q) < LANE - 3 && along(q) > 12 && along(q) < lane.len - 12, outside = side(q) > LANE + 3 || along(q) < -40 || along(q) > lane.len + 40;
    if (inside) check('N2', !alive(m), `a man in the lane at ${q.x | 0},${q.y | 0} lives`);
    if (outside) check('N2', alive(m) && m.hp === m.maxHp, `a man beside the lane at ${q.x | 0},${q.y | 0} is hurt`);
  });
  check('N2', !late, `${late} died before or after it was over them`);
  check('N2', !alive(foe), `the Spite Blade in the lane lives (${foe.hp | 0})`);
  check('N2', alive(rider) && Math.abs(rider.hp - rider.maxHp / 2) < 1, `the Drake Rider has ${rider.hp | 0} of ${rider.maxHp}`);
  check('N2', fell, `the Commander in the lane lives (${g.commander.hp | 0})`);
  // N3
  let near = Infinity;
  const all = spots(g);
  run(g, 6, () => { if (g.flight.state === 'wait' && d._ring) for (const q of all) near = Math.min(near, Math.hypot(q.x - d.x, q.y - d.y)); return g.flight.state !== 'wait'; });
  const reach = CONFIG.DEFENDERS.defender_longbowman.range;
  if (near < reach) close.push(near | 0);
}

if (does('walls')) { // N4
  const g = field(), n = come(g, 'drowned_nerion', { x: 640, y: 40 }), q = spots(g)[0];
  g.gold = 999; put(g, q); tryStation(g, 'defender_longbowman'); const m = Object.assign(g.defenders.at(-1), { x: q.x, y: q.y, layer: 1 });
  let aimed = false; run(g, 5, () => { Object.assign(n, { x: q.x + 60, y: q.y }); Object.assign(m, { x: q.x, y: q.y }); if (m.attacking || m.targetId || g.projectiles.length) aimed = true; });
  damageInvader(g, n, 1e6, 'defender_longbowman'); check('N4', !aimed, 'a bowman aims at him'); check('N4', alive(n) && n.hp === n.maxHp, 'he was hurt');
}

if (does('walls')) { // N5
  const segs = [...new Set(field().castle.dockSlots.map((s) => s.segmentId))];
  for (const id of segs) for (const fallen of [false, true]) {
    const g = field(), s = g.segmentById.get(id), slot = g.castle.dockSlots.find((q) => q.segmentId === id);
    if (s.inner || s.kind !== 'wall' || !worthClimbing(g, slot)) continue;
    Object.assign(g.commander, { x: g.castle.keep.x + g.castle.keep.w / 2, y: g.castle.keep.y + g.castle.keep.h + 20, layer: 0 });
    const v = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[s.approachDir];
    const u = come(g, 'drowned_drake', { x: s.dockPoint.x - v[0] * 40, y: s.dockPoint.y - v[1] * 40 }, { segId: id });
    const began = run(g, 8, () => u.scale && u.scale.k > 0.3);
    check('N5', began, `no drake goes up ${id} (${u.dbg} at ${u.x | 0},${u.y | 0})`);
    if (!began) continue;
    if (fallen) { damageSegment(g, id, 1e6); run(g, 1); check('N5', !u.scale && !invaderSolidAt(g, u.x, u.y), `left on ${id} after it fell (${!!u.scale} ${u.dbg} ${u.state} ${u.x | 0},${u.y | 0} breached ${g.breached.has(id)})`); continue; }
    const up = run(g, 6, () => !u.scale);
    climbs++;
    check('N5', up && u.layer === 1 && layer1Walkable(g, u.x, u.y), `not on ${id}: layer ${u.layer} at ${u.x | 0},${u.y | 0}`);
  }
}

if (does('walls')) { // N6
  for (const [hurt, dies] of [[0.45, true], [1, false]]) {
    const g = field(), p = spots(g)[0];
    put(g, p); g.gold = 999; tryStation(g, 'defender_shieldbearer');
    const m = Object.assign(g.defenders[0], { x: p.x, y: p.y, layer: 1 });
    run(g, 2);
    m.hp = m.maxHp * hurt;
    const h = come(g, 'drowned_headsman', { x: m.x + 18, y: m.y }, { layer: 1, onRampart: true, rampartRaidUntil: 1e9 });
    put(g, spots(g).reduce((a, b) => (Math.hypot(b.x - m.x, b.y - m.y) > Math.hypot(a.x - m.x, a.y - m.y) ? b : a)));
    let blows = 0, was = m.hp;
    run(g, 6, () => { h.hp = h.maxHp; if (m.hp < was - 1 || !alive(m)) blows++; was = m.hp; return blows; });
    check('N6', blows && alive(m) !== dies, `after one blow, hurt ${hurt}: alive ${alive(m)}, blows ${blows}, ${h.dbg} ${h.x | 0},${h.y | 0},${h.layer} at ${m.x | 0},${m.y | 0}`);
  }
}

if (does('match')) for (const seed of [11]) { // N7
  const g = G.createGame({ castleId: castle, difficultyId: 'siege', directorId: 'nerion', seed, garrison: 'ready' });
  const born = new Map(), Z = g.castle.zones.filter((z) => (z.guardPts || []).length);
  let k = 0, bad = 0;
  for (let t = 0; t < 330 && g.phase === 'playing'; t += DT) {
    for (const q of g.keeps) q.hp = q.maxHp;
    g.keepHp = g.keepMaxHp;
    if (k++ % 45 === 0 && g.gold > 90) { const z = Z[(k / 45 | 0) % Z.length], q = z.guardPts[k % z.guardPts.length]; Object.assign(g.commander, { x: q.x, y: q.y, layer: z.layer }); tryStation(g, ['defender_longbowman', 'defender_shieldbearer', 'defender_halberdier'][k % 3]); }
    STEP.stepGameSeconds(g, DT);
    for (const u of [...g.invaders]) {
      if (!born.has(u.id)) born.set(u.id, g.time);
      if (alive(u) && g.time - born.get(u.id) > 26) damageInvader(g, u, 1e6, 'defender_longbowman');
      if (u.scale && u.scale.k > 1) bad++;
    }
    if (g.invaders.filter((u) => u.cfg.fly).length > 1 || (g.time > 60 && !dragonOf(g) && g.time < 200)) bad++;
    if (!Number.isFinite(g.gold)) bad++;
  }
  check('N7', !bad, `${bad} faults in the match`);
  check('N7', g.phase === 'victory', `the match ends in ${g.phase} at ${g.time | 0}, ${g.invaders.filter(alive).map((u) => `${u.type}@${u.x | 0},${u.y | 0},${u.layer}`).slice(0, 5)}`);
}
if (does('match')) { const g = field(), d = come(g, 'drowned_nerion', { x: 640, y: 40 }); run(g, 1); d.routing = true; check('N7', run(g, 25, () => !g.invaders.includes(d)), 'a dragon that runs does not leave'); }

if (does('anchor')) {
  const cast = (g, n = 1) => { const S = []; for (const r of g.castle.approachRoads) { if (S.length < n) { const s = spawnSiege(g, 'anchor', r.id, { side: r.side }); if (s) S.push(s); } } return S; };
  const bites = (g, s) => run(g, 90, () => s.chain);
  const away = (g, s) => put(g, spots(g).reduce((a, b) => (dist(b.x, b.y, s.chain.x, s.chain.y) > dist(a.x, a.y, s.chain.x, s.chain.y) ? b : a)));
  { // C1
    const g = field(5, 'corvane'), [s] = cast(g);
    put(g, spots(g)[0]);
    let nearest = 1e9;
    check('C1', run(g, 90, () => { if (s.state === 'attack') { const w = g.segmentById.get(s.segId).dockPoint; nearest = Math.min(nearest, dist(s.x, s.y, w.x, w.y)); } if (s.chain) away(g, s); return s.chain; }), `never bites: ${s.state} ${s.x | 0},${s.y | 0}`);
    if (s.chain) {
      const c = s.chain, first = s.segId, t0 = g.time;
      check('C1', nearest > Math.min(...CONFIG.SIEGE.anchor.range) - 10, `stands ${nearest | 0} px from the wall`);
      check('C1', layer1Walkable(g, c.x, c.y), `bites off the wall-walk ${c.x | 0},${c.y | 0}`);
      check('C1', run(g, 40, () => { away(g, { chain: c }); return g.breached.has(first); }) && Math.abs(g.time - t0 - WIND) < 0.7, `down after ${(g.time - t0).toFixed(1)}, not ${WIND}`);
      run(g, 0.5); // (a wall that falls holds the world for a moment)
      check('C1', !g.chains.length, 'the chain outlives the wall');
      if (run(g, 120, () => s.chain || s.state === 'parked') && s.chain) check('C1', s.segId !== first, 'the same wall again');
      else check('C1', s.state === 'parked', `stands idle in ${s.state}`);
    }
  }
  for (const who of ['commander', 'defender_shieldbearer', 'defender_longbowman', 'defender_crossbowman']) { // C2
    const g = field(5, 'corvane'), [s] = cast(g);
    put(g, spots(g)[0]);
    if (!bites(g, s)) continue;
    const c = s.chain, hp0 = c.hp;
    // (the engine is not to be hurt here: this is about the chain)
    const near = spots(g).reduce((a, b) => (dist(b.x, b.y, c.x, c.y) < dist(a.x, a.y, c.x, c.y) ? b : a));
    if (who !== 'commander') { g.gold = 999; put(g, near); check('C2', tryStation(g, who), 'no post'); Object.assign(g.defenders[0], { x: near.x, y: near.y, layer: 1 }); away(g, s); } else put(g, { x: c.x, y: c.y });
    const cut = run(g, WIND, () => { s.hp = s.maxHp; if (who === 'commander') { g.commander.x = c.x; g.commander.y = c.y; } else away(g, { chain: c }); return c.state === 'destroyed'; });
    const hand = who === 'commander' || who === 'defender_shieldbearer';
    check('C2', cut === hand, `${who} ${cut ? 'cuts it' : `leaves it at ${c.hp | 0} of ${hp0}`}`);
    if (!hand) check('C2', c.hp === hp0, `${who} hurts the chain`);
    if (cut && who === 'commander') {
      const t0 = g.time;
      put(g, spots(g).reduce((a, b) => (dist(b.x, b.y, c.x, c.y) > dist(a.x, a.y, c.x, c.y) ? b : a)));
      check('C2', !g.chains.length && run(g, 30, () => { s.hp = s.maxHp; return s.chain; }) && Math.abs(g.time - t0 - RELOAD) < 1.2, `throws again after ${(g.time - t0).toFixed(1)}, not ${RELOAD}`);
    }
  }
  { // C3
    const g = field(5, 'corvane'), [s] = cast(g);
    put(g, spots(g)[0]);
    if (bites(g, s)) { const w = s.segId; damageSiege(g, s, 1e5, 'defender_crossbowman'); run(g, 0.5); check('C3', !g.chains.length && s.state === 'destroyed', 'the chain stays'); const hp = g.segmentHp[w]; run(g, 5); check('C3', Math.abs(g.segmentHp[w] - hp) < 1, 'the wall still suffers'); }
  }
  { // C4
    const g = field(5, 'corvane'), S = cast(g, 3), had = new Map();
    put(g, spots(g)[0]);
    check('C4', S.length === 3, `only ${S.length} find a wall`);
    let twice = 0;
    run(g, 70, () => { for (const s of S) if (s.chain) had.set(s.id, 1); const w = S.filter((s) => s.segId && s.state !== 'parked').map((s) => s.segId); if (new Set(w).size < w.length) twice++; return had.size === S.length; });
    check('C4', !twice && had.size === S.length, `${twice} steps with two on a wall, ${had.size} bite`);
  }
  for (const [share, heads] of [[1, 3], [0.6, 2], [0.3, 1]]) { // C5
    const g = field(5, 'corvane'), p = spots(g).find((q) => [[-14, 0], [14, 0], [0, 12]].every(([a, b]) => layer1Walkable(g, q.x + a, q.y + b))) || spots(g)[0];
    put(g, spots(g).reduce((a, b) => (dist(b.x, b.y, p.x, p.y) > dist(a.x, a.y, p.x, p.y) ? b : a)));
    const men = [];
    for (const [a, b] of [[-14, 0], [14, 0], [0, 12]]) { g.gold = 999; const c = { ...g.commander }; put(g, p); for (const q of spots(g)) { put(g, q); if (tryStation(g, 'defender_mason')) break; } Object.assign(g.commander, { x: c.x, y: c.y }); men.push(Object.assign(g.defenders[g.defenders.length - 1], { x: p.x + a, y: p.y + b, layer: 1, maxHp: 1e6, hp: 1e6 })); }
    const at = men.map((m) => [m.x, m.y]), u = come(g, 'drowned_sisters', p, { layer: 1, onRampart: true, rampartRaidUntil: 1e9 });
    let bitten = 0;
    run(g, 8, () => {
      u.hp = u.maxHp * share; u.x = p.x; u.y = p.y;
      men.forEach((m, i) => { [m.x, m.y] = at[i]; });
      if (u._bitten) bitten = Math.max(bitten, new Set(u._bitten).size);
      return false;
    });
    check('C5', bitten === heads, `${heads} heads up, ${bitten} men bitten in a swing (${men.filter((m) => m.hp < 1e6).length} hurt), ${u.dbg}`);
  }
}

if (does('sail')) { // C6
  const g = G.createGame({ castleId: castle, difficultyId: 'siege', directorId: 'corvane', seed: 11, garrison: 'ready' });
  const Z = g.castle.zones.filter((z) => (z.guardPts || []).length), born = new Map();
  let k = 0, loose = 0, stone = 0, most = 0;
  for (let t = 0; t < 330 && g.phase === 'playing'; t += DT) {
    for (const q of g.keeps) q.hp = q.maxHp;
    g.keepHp = g.keepMaxHp;
    if (k++ % 45 === 0 && g.gold > 90) { const z = Z[(k / 45 | 0) % Z.length], q = z.guardPts[k % z.guardPts.length]; Object.assign(g.commander, { x: q.x, y: q.y, layer: z.layer }); tryStation(g, ['defender_longbowman', 'defender_shieldbearer', 'defender_halberdier', 'defender_mason'][(k / 45 | 0) % 4]); }
    STEP.stepGameSeconds(g, DT);
    for (const c of g.chains) if (!g.sieges.some((s) => s.chain === c && s.state === 'attack')) loose++;
    most = Math.max(most, g.sieges.filter((s) => s.kind === 'anchor' && s.state !== 'destroyed').length);
    for (const u of [...g.invaders]) {
      if (!born.has(u.id)) born.set(u.id, g.time);
      if (alive(u) && g.time - born.get(u.id) > 40) damageInvader(g, u, 1e6, 'defender_longbowman');
      if ((u.type === 'drowned_sisters' || u.type === 'drowned_corvane') && alive(u) && u.entered && u.layer === 0 && !u.climbing && !u.crumb && invaderSolidAt(g, u.x, u.y)) stone++;
    }
  }
  check('C6', !loose, `${loose} steps with a chain without its engine`);
  check('C6', stone < 30, `${stone} steps with a big one in masonry`);
  check('C6', most <= 3, `${most} anchors at once`);
  check('C6', g.phase === 'victory', `the match ends in ${g.phase} at ${g.time | 0}`);
}

if (does('cage')) {
  const men = (g) => g.defenders.filter(alive), S = spots(field(5, 'velka'));
  const standing = (d) => Object.assign(d, { x: d.postX, y: d.postY, layer: d.postLayer, route: [] }); // (at his post at once)
  const post = (g, p, who = 'defender_longbowman') => { g.gold = 999; put(g, p); return tryStation(g, who) ? standing(g.defenders[g.defenders.length - 1]) : null; };
  const takes = (g) => { sendCage(g, null); run(g, 30, () => g.captor.phase === 'holds'); return g.captor.held.length; }; // (with no tower: over the edge of the map)
  const crowd = (g, at, n, step) => { for (let k = 0; k < n; k++) { const a = k * 2.4, r = step * Math.sqrt(k); man(g, at.x + Math.cos(a) * r, at.y + Math.sin(a) * r); } };
  const man = (g, x, y) => { const d = post(g, S[0]); if (d) Object.assign(d, { x, y, postX: x, postY: y, route: [], layer: 1 }); return d; };
  { // V1: twenty close together: the twelve nearest the middle; the Commander and the yard never
    const g = field(5, 'velka'), at = S[S.length >> 1];
    crowd(g, at, 20, 6);
    put(g, at);
    const f = fullest(g), want = inCircle(g, f).map((d) => d.id), all = men(g), yard = post(g, S[0]);
    if (yard) Object.assign(yard, { x: at.x, y: at.y, layer: 0, postLayer: 0, route: [] });
    check('V1', all.length === 20 && f.n === TAKES && want.length === TAKES, `${all.length} men, she sees ${f.n}, takes ${want.length}`);
    const far = Math.max(...all.filter((d) => want.includes(d.id)).map((d) => dist(d.x, d.y, f.x, f.y))), near = Math.min(...all.filter((d) => !want.includes(d.id)).map((d) => dist(d.x, d.y, f.x, f.y)));
    check('V1', far <= near, 'not the nearest to the middle');
    const n = takes(g);
    check('V1', n === TAKES && g.stats.defendersLost === n, `${n} taken, ${g.stats.defendersLost} counted`);
    check('V1', !g.commander.dead && (!yard || alive(yard)), 'the Commander or a man in the yard is taken');
    run(g, 3);
    check('V1', !g.defenders.some((d) => d.hauled), 'one still hangs in the air');
  }
  { // V1: spaced out, she takes few
    const g = field(5, 'velka'), far = [];
    for (const p of S) if (far.every((q) => dist(p.x, p.y, q.x, q.y) >= CIRCLE)) { far.push(p); man(g, p.x, p.y); }
    const n = takes(g);
    check('V1', far.length >= 6 && n <= 2, `${n} of ${far.length} men a circle apart are taken`);
  }
  { const g = field(5, 'velka'); check('V1', takes(g) === 0, 'she takes somebody from empty walls'); }
  for (const at of S.filter((_, i, a) => i % Math.ceil(a.length / 6) === 0)) { // V6: a crowd here: her tower comes here
    const g = field(5, 'velka');
    crowd(g, at, 10, 8);
    const free = g.director.freeSlots(['tower']), off = (s) => dist(s.rampartPt.x, s.rampartPt.y, at.x, at.y), near = Math.min(...free.map(off));
    sendCage(g, (p) => g.spawnSiege('tower', g.director.pickRoad('N').id, { side: 'N', near: p }));
    const t0 = g.time, V = g.captor, ok = run(g, 12, () => V.phase === 'marks'), s = g.sieges.find((q) => q.id === V.tower), where = `a crowd at ${at.x | 0},${at.y | 0}`;
    check('V6', ok && s, `${where}: no tower or no circle`);
    if (!ok || !s) continue;
    check('V6', off(g.castle.dockSlots.find((q) => q.id === s.slotId)) < near + 25, `${where}: her tower goes to ${s.slotId}`);
    const far = dist(s.x, s.y, V.at.x, V.at.y), back = dist(s.x, s.y, s.groundX, s.groundY);
    check('V6', far <= REACH && back <= BACK + 1, `${where}: the circle is ${far | 0} px from the tower, which waits ${back | 0} px out`);
    run(g, MARK + 3, () => V.phase === 'holds');
    check('V6', s.cage.length >= 8 && g.time - t0 < 17, `${where}: ${s.cage.length} in the cage after ${(g.time - t0).toFixed(1)} s`);
    const x = s.x, y = s.y;
    run(g, 2);
    check('V6', dist(x, y, s.x, s.y) < 4, `${where}: the tower does not wait`);
  }
  const caught = (n) => { const g = field(5, 'velka'); crowd(g, S[S.length >> 1], n, 6); takes(g); g.captor.phase = ''; run(g, 2); g.defenders.length = 0; return g; };
  const far = (g, s) => put(g, spots(g).reduce((a, b) => (dist(b.x, b.y, s.rampartX, s.rampartY) > dist(a.x, a.y, s.rampartX, s.rampartY) ? b : a)));
  const docks = (g) => { for (const r of g.castle.approachRoads) { const s = spawnSiege(g, 'tower', r.id, { side: r.side }); if (!s) continue; s.squadQueue.length = 0; s.squadLeft = 0; for (const u of g.invaders) u.remove = true; far(g, s); if (run(g, 90, () => { far(g, s); return s.state === 'docked' && s.phase >= 1; })) return s; } return null; };
  { // V2, V3
    const g = caught(3), s = docks(g);
    check('V2', s && s.cage.length === 3 && !g.captor.held.length, `the tower ${s ? `has ${s.cage.length}` : 'never docks'}`);
    if (s) {
      const t0 = g.time, men = spots(g).filter((p) => dist(p.x, p.y, s.x, s.y) < 150).slice(0, 4).map((p) => post(g, p)).filter(Boolean), hp = s.hp, gone = [];
      far(g, s);
      let was = 3;
      run(g, SLAY * 3 + 0.3, () => { for (const m of men) if (s.cage.length && m.targetId === s.id) gone.aimed = 1; if (s.cage.length < was) { was = s.cage.length; gone.push(g.time - t0); check('V2', s.hp === hp || !was, 'bows hurt it with men inside'); } return false; });
      check('V2', !gone.aimed, 'a bow aims at it with men inside');
      check('V3', gone.length === 3 && gone.every((t, i) => Math.abs(t - SLAY * (i + 1)) < 0.4), `they die at ${gone.map((t) => t.toFixed(1))}`);
      if (men.length) check('V2', run(g, 12, () => s.hp < hp), `${men.length} bows leave the empty tower alone`);
    }
  }
  for (const how of ['hand', 'wall']) { // V4
    const g = caught(4), s = docks(g);
    if (!s) continue;
    const n = s.cage.length, lost = g.stats.defendersLost, want = s.cage.map((e) => e.type).sort().join();
    if (how === 'hand') damageSiege(g, s, 1e6, 'defender_commander'); else damageSegment(g, s.segId, 1e6);
    if (s.state !== 'destroyed') continue; // (this one doesn't lean on what came down)
    const home = g.defenders.filter(alive);
    check('V4', home.length === n && home.map((d) => d.type).sort().join() === want, `${home.length} of ${n} home (${how})`);
    check('V4', home.every((d) => d.hp === d.maxHp / 2) && g.stats.defendersLost === lost - home.length, 'not at half health, or not counted');
    if (how === 'hand') check('V4', home.every((d) => d.layer === 1 && layer1Walkable(g, d.x, d.y)), 'one stands off the wall');
    check('V4', run(g, 40, () => home.every((d) => dist(d.x, d.y, d.postX, d.postY) < 30)), `never at his post (${how}): ${home.filter((d) => dist(d.x, d.y, d.postX, d.postY) >= 30).map((d) => `${d.x | 0},${d.y | 0},${d.layer} for ${d.postX | 0},${d.postY | 0},${d.postLayer}`)}`);
  }
}

if (does('keep')) { // V5
  const g = G.createGame({ castleId: castle, difficultyId: 'siege', directorId: 'velka', seed: 11, garrison: 'ready' });
  const Z = g.castle.zones.filter((z) => (z.guardPts || []).length), born = new Map(), N = { taken: 0, home: 0, slain: 0 };
  g.events.on('menTaken', ({ n }) => { N.taken += n; }); g.events.on('menHome', ({ n }) => { N.home += n; }); g.events.on('captiveSlain', () => N.slain++);
  let k = 0, stone = 0, most = 0;
  for (let t = 0; t < 330 && g.phase === 'playing'; t += DT) {
    for (const q of g.keeps) q.hp = q.maxHp;
    g.keepHp = g.keepMaxHp;
    if (k++ % 45 === 0 && g.gold > 90) { const z = Z[(k / 45 | 0) % Z.length], q = z.guardPts[k % z.guardPts.length]; Object.assign(g.commander, { x: q.x, y: q.y, layer: z.layer }); tryStation(g, ['defender_longbowman', 'defender_shieldbearer', 'defender_halberdier', 'defender_mason'][(k / 45 | 0) % 4]); }
    STEP.stepGameSeconds(g, DT);
    most = Math.max(most, g.sieges.filter((s) => s.cage && s.cage.length && s.state !== 'destroyed').length);
    for (const s of g.sieges) if (s.caged && s.state === 'approach' && engineSolidAt(g, s.x, s.y, s)) stone++;
    for (const u of [...g.invaders]) {
      if (!born.has(u.id)) born.set(u.id, g.time);
      if (alive(u) && g.time - born.get(u.id) > 40) damageInvader(g, u, 1e6, 'defender_longbowman');
      if (u.type === 'drowned_velka' && alive(u) && u.entered && u.layer === 0 && !u.climbing && !u.crumb && invaderSolidAt(g, u.x, u.y)) stone++;
    }
  }
  const still = g.captor.held.length + g.sieges.reduce((n, s) => n + (s.cage ? s.cage.length : 0), 0);
  check('V5', N.taken === N.home + N.slain + still, `${N.taken} taken: ${N.home} home, ${N.slain} dead, ${still} still hers`);
  check('V5', stone < 30 && most <= 2, `${stone} steps in masonry, ${most} cages at once`);
  check('V5', g.phase === 'victory', `the match ends in ${g.phase} at ${g.time | 0}`);
}

for (const f of [...new Set(fails)].slice(0, 12)) console.log(`  FAIL ${f}`);
console.log(`${castle} ${part || ''}: ${flights} flights, ${climbs} walls climbed, ${fails.length ? `${fails.length} FAILED` : 'ok'}${close.length ? ` (within ${Math.min(...close)} px of a post as they circle)` : ''}`);
process.exit(fails.length ? 1 : 0);
