// tests/lily-audit.mjs
// The Lily Kingdom's three warlords, on every castle, in plain Node, one process each:
//   L1  every wall, tower and gate has a course a wedge of lances can ride, from off the map to inside it
//   L2  Valmont: one charge an assault at most, 5, 7, 9 and 12 lances; none while the walls stand, but for the last, which he leads
//   L3  one lance, one man: nobody but the Commander is struck twice, and he stops every lance that comes his way
//   L4  a wall that stands takes the lances itself; one that is down lets them through, as far as the Keep if nobody is in the way
//   L5  after the ride nobody is left in masonry or at the gallop
//   J1  Jehanne: every assault goes to one wall, and she is in it; the next one goes to another
//   J2  she falls: every peasant outside runs off the map; those inside fight on
//   J3  in the last assault she gets up again once, and only once
//   J4  a peasant behind her banner climbs twice as fast
//   P1  Perrin: 6, 10, 16 and 30 Pegasus Knights, and in the last assault three Griffins and himself, bound for the Commander
//   P2  all of them come down on a floor, and he goes on after the Commander after his first landing
//
//   node tests/lily-audit.mjs [castle] [valmont|jehanne|perrin]
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { G, STEP } from './lab/headless.mjs';
import { damageInvader, damageSegment } from '../js/sim/combat.js';
import { invaderSolidAt, layer1Walkable, inCourtyard } from '../js/sim/movement.js';
import { tryStation } from '../js/sim/defenders.js';
import { CHARGE, courseTo, soundCharge, stepCharge } from '../js/sim/charge.js';
import { climbRate } from '../js/sim/lily.js';
import { WORLD_W, WORLD_H } from '../js/castles.js';
import { rectDist } from '../js/utils.js';

const DT = 1 / 60;
const CASTLE_IDS = ['stonekeep', 'ironcrag', 'riverwatch', 'emberhold', 'frostmarch', 'greyhorn'];
const PARTS = ['valmont', 'jehanne', 'perrin'];
const castle = process.argv[2], part = process.argv[3], does = (p) => !part || p === part;
if (!castle) {
  const all = await Promise.all(CASTLE_IDS.flatMap((c) => PARTS.map((q) => new Promise((done) => {
    const p = spawn(process.execPath, [fileURLToPath(import.meta.url), c, q]);
    let out = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { out += d; });
    p.on('close', (code, signal) => done({ out: out || `${c} ${q}: died (${code ?? signal})\n`, code: code ?? 1 }));
  }))));
  for (const r of all) process.stdout.write(r.out);
  const bad = all.some((r) => r.code);
  console.log(bad ? 'LILY AUDIT FAILED' : 'ALL LILY CHECKS PASSED');
  process.exit(bad ? 1 : 0);
}
const fails = [];
const check = (id, ok, what) => { if (!ok) fails.push(`${id} ${castle}: ${what}`); };
const alive = (u) => u && u.state !== 'death' && !u.remove && !u.dead;
const start = (directorId, garrison = 'empty', seed = 5) => G.createGame({ castleId: castle, difficultyId: 'siege', directorId, seed, garrison });
/** A field with nobody on it but whom the check puts there. */
function quiet(id) { const g = start(id); g.director.update = () => {}; g.gold = 1e5; return g; }
const post = (g, type, x, y, layer = 0) => { const c = g.commander, was = [c.x, c.y, c.layer]; Object.assign(c, { x, y, layer }); tryStation(g, type); [c.x, c.y, c.layer] = was; return g.defenders.at(-1); };
const run = (g, s, each) => { for (let t = 0; t < s && g.phase === 'playing'; t += DT) { STEP.stepGameSeconds(g, DT); if (each && each() === false) return; } };
const lord = (g, type) => g.invaders.find((u) => u.type === type && !u.remove);

if (does('valmont')) {
  let g = quiet('valmont');
  const walls = g.castle.segments.filter((s) => !s.inner);
  for (const s of walls) {
    const c = courseTo(g, s), p = c && c.pts[0];
    check('L1', c, `no course to ${s.id}`);
    if (c) check('L1', p.x < 0 || p.y < 0 || p.x > WORLD_W || p.y > WORLD_H, `the course to ${s.id} starts on the map`);
  }
  // L4, L5: at a wall that stands, and through each gate once it is down, with nobody in the way
  for (const s of walls.filter((w) => w.kind === 'gate')) for (const down of [false, true]) {
    g = quiet('valmont');
    g.commander.dead = true; g.commander.respawnT = 99;
    if (down) damageSegment(g, s.id, 1e9);
    const hp = g.segmentHp[s.id], keep = g.keepHp;
    soundCharge(g, s, Array(6).fill('lily_tourney'));
    let far = Infinity;
    const until = () => { stepCharge(g, DT); if (g.charge && g.charge.riders) for (const u of g.charge.riders) for (const k of g.keeps) far = Math.min(far, rectDist(u.x, u.y, k.def)); return !!g.charge; };
    until(); run(g, 12, until);
    check('L5', !g.charge, `they are still at the gallop 12 s after the horn, at ${s.id}`);
    const horses = g.invaders.filter(alive);
    check('L5', horses.length === 6 && horses.every((u) => !u._drive), `${horses.length} of 6 lances there at ${s.id}`);
    if (!down) check('L4', hp - g.segmentHp[s.id] >= CHARGE.wall * 6 * g.diff.dmgMul * 0.95 || g.breached.has(s.id), `the ${s.id} lost only ${(hp - g.segmentHp[s.id]).toFixed(0)}`);
    else if (!g.castle.innerWard) check('L4', far < 40 && g.keepHp < keep, `nobody in their way at ${s.id}, and they come no nearer to the Keep than ${far.toFixed(0)} px`);
    run(g, 3);
    for (const u of g.invaders) if (alive(u) && u.layer === 0 && invaderSolidAt(g, u.x, u.y)) check('L5', false, `one in masonry at ${u.x | 0},${u.y | 0}`);
  }
  // L3: a knot of men behind the gap, the Commander among them
  {
    g = quiet('valmont');
    const s = walls.find((w) => w.kind === 'gate'), p = s.entryPoint, c = g.commander;
    damageSegment(g, s.id, 1e9);
    const men = [[-18, 0], [18, 0], [0, 22]].map(([x, y]) => post(g, 'defender_shieldbearer', p.x + x, p.y + y)).filter(Boolean);
    for (const m of men) { m.hp = m.maxHp = 5000; m.dmg = 0; }
    soundCharge(g, s, Array(9).fill('lily_tourney'));
    const C = g.charge, was = new Map();
    run(g, 12, () => {
      stepCharge(g, DT);
      Object.assign(c, { x: p.x, y: p.y, layer: 0, hp: c.maxHp });
      for (const m of men) { const lost = (was.get(m) ?? m.hp) - m.hp; if (lost > CHARGE.dmg * g.diff.dmgMul * 0.8) m.lances = (m.lances || 0) + 1; was.set(m, m.hp); }
      return !!g.charge;
    });
    check('L3', men.every((m) => (m.lances || 0) <= 1), `struck ${men.map((m) => m.lances || 0)} times`);
    check('L3', C.struck.has(c), 'the Commander in the gap stopped nobody');
  }
  // L2: whole matches, one with walls nobody can break and one where they fall
  for (const solid of [true, false]) {
    g = start('valmont', 'castle', 7);
    const rides = [];
    let had = null, k = 0;
    run(g, 300, () => {
      for (const q of g.keeps) q.hp = q.maxHp;
      g.keepHp = g.keepMaxHp;
      if (solid) for (const s of g.castle.segments) g.segmentHp[s.id] = s.maxHp;
      if (!solid && ++k % 45 === 0) { g.gold += 40; const q = g.castle.zones[0].guardPts[k % g.castle.zones[0].guardPts.length]; post(g, 'defender_halberdier', q.x, q.y, g.castle.zones[0].layer); }
      if (g.charge && g.charge !== had) rides.push({ at: g.director.elapsed, n: g.charge.types.length, first: g.charge.types[0], gap: g.breached.has(g.charge.seg.id) });
      had = g.charge;
      return g.director.elapsed < 215;
    });
    const nth = (r) => [36, 88, 140, 190].filter((a) => r.at >= a).length;
    check('L2', new Set(rides.map(nth)).size === rides.length, `more than one in an assault: ${rides.map((r) => r.at | 0)}`);
    for (const r of rides) check('L2', r.n === [5, 7, 9, 12][nth(r) - 1] && (r.first === 'lily_valmont') === (nth(r) === 4), `${r.n} lances, ${r.first} in front, in assault ${nth(r)}`);
    if (solid) check('L2', rides.length === 1 && nth(rides[0]) === 4, `the walls stand, and ${rides.length} charges ride`);
    else check('L2', rides.every((r) => r.gap || nth(r) === 4), 'a charge before the last with no gap to ride through');
  }
}

if (does('jehanne')) {
  let g = start('jehanne', 'castle', 3);
  const sides = [];
  g.events.on('surgeLaunch', (s) => { sides.push(s.sides.join('+')); check('J1', s.waves.some((w) => w.type === 'lily_jehanne'), 'she is not in it'); });
  let k = 0, two = 0;
  run(g, 200, () => { // (every one of them is struck down before long: the match is played to its last assault)
    for (const q of g.keeps) q.hp = q.maxHp;
    g.keepHp = g.keepMaxHp;
    if (++k % 60 === 0) for (const u of [...g.invaders]) if (alive(u) && u.type !== 'lily_jehanne' && (u.bornT ??= g.time) < g.time - 25) damageInvader(g, u, 1e6, 'defender_halberdier');
    if (g.invaders.filter((u) => u.type === 'lily_jehanne' && alive(u)).length > 1) two++;
    return g.director.elapsed < 193;
  });
  check('J1', !two, 'there are two of her');
  check('J1', sides.length === 4 && sides.every((s, i) => !s.includes('+') && (s !== sides[i - 1] || g.director.allSides.length < 2)), `the assaults go to ${sides}`);
  // J2: struck down before the wall
  g = start('jehanne', 'empty', 3);
  run(g, 60, () => g.director.elapsed < 47);
  const b = lord(g, 'lily_jehanne');
  check('J4', b && climbRate(g, g.invaders.find((u) => u.type === 'lily_peasant')) === 2, 'they climb no faster behind her');
  damageInvader(g, b, 1e6, 'defender_halberdier');
  check('J4', climbRate(g, g.invaders.find((u) => u.type === 'lily_peasant')) === 1, 'they climb as fast with her down');
  const crowd = g.invaders.filter((u) => u.type === 'lily_peasant' && alive(u)), out = crowd.filter((u) => u.layer === 0 && !u.climbing && !inCourtyard(g, u.x, u.y));
  check('J2', out.length > 10 && out.every((u) => u.routing), `${out.filter((u) => u.routing).length} of the ${out.length} outside run`);
  run(g, 22, () => { for (const q of g.keeps) q.hp = q.maxHp; g.keepHp = g.keepMaxHp; });
  const left = out.filter((u) => alive(u) && u.routing);
  check('J2', !left.length, `${left.length} of ${out.length} are still on the map 22 s later: ${left.slice(0, 3).map((u) => `${u.x | 0},${u.y | 0}`)}`);
  // J3
  g = quiet('jehanne');
  const e = g.castle.approachRoads[0].id, u = g.spawnInvader('lily_jehanne', e, 'assault');
  g.banner = u; u.rises = 1;
  run(g, 3);
  damageInvader(g, u, 1e6, 'defender_halberdier');
  check('J3', u.downT > 0 && !u.remove, 'she stays down');
  run(g, 6);
  check('J3', alive(u) && u.hp > 0, 'she does not get up');
  damageInvader(g, u, 1e6, 'defender_halberdier');
  check('J3', !alive(u) && !(u.downT > 0), 'she gets up a second time');
}

if (does('perrin')) {
  const g = start('perrin', 'castle', 4), N = [], all = new Set(), landed = new Set();
  let lordAt = null, again = false, bad = 0;
  g.events.on('surgeLaunch', (s) => { const n = (t) => s.waves.filter((w) => w.type === t).reduce((a, w) => a + w.count, 0); N.push([n('lily_pegasus'), n('lily_griffin'), n('lily_perrin')]); });
  run(g, 320, () => {
    for (const q of g.keeps) q.hp = q.maxHp;
    g.keepHp = g.keepMaxHp;
    for (const u of g.invaders) {
      if (!u.cfg.fly || !alive(u)) continue;
      all.add(u.id);
      if (u._landed) landed.add(u.id);
      if (u.layer === 1 && !layer1Walkable(g, u.x, u.y) && !g.breached.size) bad++;
      if (u.type === 'lily_perrin') { if (u._landed && !lordAt) lordAt = [u.x, u.y]; if (lordAt && (u.air || u.land)) again = again || !!(u.land && u.land.at === 'commander'); u.hp = Math.max(u.hp, 200); }
      else if (u._landed && g.time - (u.landT ?? 0) > 9) damageInvader(g, u, 1e6, 'defender_longbowman');
    }
    return g.director.elapsed < 226;
  });
  check('P1', JSON.stringify(N) === JSON.stringify([[6, 0, 0], [10, 0, 0], [16, 0, 0], [30, 3, 1]]), `the assaults bring ${JSON.stringify(N)}`);
  check('P2', landed.size >= all.size * 0.7, `${landed.size} of ${all.size} come down`);
  check('P2', lordAt && again, lordAt ? 'he forgets the Commander once he has landed' : 'he never lands');
  check('P2', bad < 60, `${bad} steps off the wall-walk`);
}

for (const f of [...new Set(fails)].slice(0, 12)) console.log(`  FAIL ${f}`);
console.log(`${castle} ${part || ''}: ${fails.length ? `${fails.length} FAILED` : 'ok'}`);
process.exit(fails.length ? 1 : 0);
