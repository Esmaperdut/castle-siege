// tests/black-court-audit.mjs
// The Black Court's own rules, on every castle, in plain Node, three processes each:
//   N1  the lane follows the Commander for 6 seconds and then stays where it is; 3 seconds later they are at its start
//   N2  one flight poisons whoever is in the lane, theirs and yours, and nobody else. A Longbowman lives, a Spite Blade does not
//   N3  how near to a post they circle (told, not judged: Ironcrag leaves them little room)
//   N4  Nerion's dragon shot down, he stands on real floor and fights on
//   N5  a drake runs up every wall that is worth it, onto floor with room for it; not up a wall that fell
//   N6  the Headsman finishes whoever is badly hurt, never the Commander
//   N7  a whole match: nobody is left in the air, half way up a wall or in masonry; those who run get away
//
//   node tests/black-court-audit.mjs [castle]
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { G, STEP, CONFIG } from './lab/headless.mjs';
import { damageInvader, damageSegment } from '../js/sim/combat.js';
import { invaderSolidAt, layer1Walkable } from '../js/sim/movement.js';
import { tryStation } from '../js/sim/defenders.js';
import { worthClimbing } from '../js/sim/walkways.js';
import { FOLLOW, LOCKED, LANE, dragonsOf } from '../js/sim/nightflight.js';

const DT = 1 / 60;
const CASTLE_IDS = ['stonekeep', 'ironcrag', 'riverwatch', 'emberhold', 'frostmarch', 'greyhorn'];
const castle = process.argv[2], part = process.argv[3], does = (p) => !part || p === part;
if (!castle) {
  const all = await Promise.all(CASTLE_IDS.flatMap((c) => ['flight', 'walls', 'match'].map((part) => new Promise((done) => {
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
const field = (seed = 5) => {
  const g = G.createGame({ castleId: castle, difficultyId: 'siege', directorId: 'nerion', seed, garrison: 'ready' });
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
  const d = come(g, 'drowned_dragon', { x: 640, y: 40 });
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
  const fx = foe.x, fy = foe.y, wet = new Set();
  let early = false, moved = false;
  const over = run(g, 25, () => {
    if (g.flight.state === 'locked' && JSON.stringify(g.flight.lane) !== L) moved = true;
    if (g.flight.state === 'dive' && g.time - t1 < LOCKED - 0.05) early = true;
    men.forEach((m, i) => { if (alive(m)) { [m.x, m.y] = at[i]; m.fireCd = 9; m.reload = 9; } if (m.poisonT > 0) wet.add(m); });
    if (alive(foe)) { foe.x = fx; foe.y = fy; }
    d.hp = d.maxHp;
    return g.flight.state === 'wait' && g.flight.nextAt > g.time;
  });
  run(g, 9, () => { d.hp = d.maxHp; men.forEach((m, i) => { if (alive(m)) [m.x, m.y] = at[i]; }); if (alive(foe)) { foe.x = fx; foe.y = fy; } return false; });
  flights++;
  check('N1', over && !early && !moved, `over ${over}, early ${early}, moved ${moved}`);
  men.forEach((m, i) => {
    const q = { x: at[i][0], y: at[i][1] }, inside = side(q) < LANE - 3 && along(q) > 12 && along(q) < lane.len - 12, outside = side(q) > LANE + 3 || along(q) < -40 || along(q) > lane.len + 40;
    if (inside) check('N2', wet.has(m), `a man in the lane at ${q.x | 0},${q.y | 0} is not poisoned`);
    if (inside) check('N2', alive(m), 'one flight killed a Longbowman');
    if (outside) check('N2', !wet.has(m), `a man beside the lane at ${q.x | 0},${q.y | 0} is poisoned`);
  });
  check('N2', !alive(foe), `the Spite Blade in the lane lives (${foe.hp | 0})`);
  // N3
  let near = Infinity;
  const all = spots(g);
  run(g, 6, () => { if (g.flight.state === 'wait' && d._ring) for (const q of all) near = Math.min(near, Math.hypot(q.x - d.x, q.y - d.y)); return g.flight.state !== 'wait'; });
  const reach = CONFIG.DEFENDERS.defender_longbowman.range;
  if (near < reach) close.push(near | 0);
}

if (does('walls')) { // N4: over the yard, over a wall, over open ground
  for (const p of [{ x: 640, y: 360 }, spots(field())[0], { x: 60, y: 60 }, { x: 1240, y: 300 }]) {
    const g = field(), n = come(g, 'drowned_nerion', p);
    run(g, 0.3);
    Object.assign(n, p);
    damageInvader(g, n, 1e6, 'defender_longbowman');
    let him = null;
    run(g, 2, () => (him = g.invaders.find((u) => u.type === 'drowned_prince')));
    check('N4', him, 'no Prince after his dragon fell');
    if (him) check('N4', him.layer === 1 ? layer1Walkable(g, him.x, him.y) : !invaderSolidAt(g, him.x, him.y), `the Prince stands in masonry at ${him.x | 0},${him.y | 0}`);
    run(g, 6);
    check('N4', him && (alive(him) && g.invaders.filter((u) => u.type === 'drowned_prince').length === 1), 'not one Prince');
  }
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
    if (dragonsOf(g).length > 4) bad++;
    if (!Number.isFinite(g.gold)) bad++;
  }
  check('N7', !bad, `${bad} faults in the match`);
  check('N7', g.phase === 'victory', `the match ends in ${g.phase} at ${g.time | 0}, ${g.invaders.filter(alive).map((u) => `${u.type}@${u.x | 0},${u.y | 0},${u.layer}`).slice(0, 5)}`);
}
if (does('match')) { const g = field(), d = come(g, 'drowned_dragon', { x: 640, y: 40 }); run(g, 1); d.routing = true; check('N7', run(g, 25, () => !g.invaders.includes(d)), 'a dragon that runs does not leave'); }

for (const f of [...new Set(fails)].slice(0, 12)) console.log(`  FAIL ${f}`);
console.log(`${castle} ${part || ''}: ${flights} flights, ${climbs} walls climbed, ${fails.length ? `${fails.length} FAILED` : 'ok'}${close.length ? ` (within ${Math.min(...close)} px of a post as they circle)` : ''}`);
process.exit(fails.length ? 1 : 0);
