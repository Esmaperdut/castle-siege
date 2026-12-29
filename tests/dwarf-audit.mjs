// tests/dwarf-audit.mjs
// The dwarfs' own rules (js/sim/dwarfs.js), on every castle, in plain Node, a process each:
//   D1  a Great Cannon rolls to a clear spot back from its wall, shoots it down, and turns to the next
//   D7  it goes for walls and gates while its side has any, and for the tower its warlord wants when he wants one
//   D2  it is silent without its crew, and the nearest free crewman takes it over
//   D3  no cannon keeps a match from ending
//   D4  a Tunneller sets his keg at the wall, runs, and it goes off; shot on the way, it hurts his friends
//   D5  a Hammer Guard's third blow throws its man back, onto ground he can stand on
//   D6  the king writes down the dwarfs killed near him, and the others hit harder
//
//   node tests/dwarf-audit.mjs [castle]
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { G, STEP, CONFIG } from './lab/headless.mjs';
import { grudgeMul } from '../js/sim/dwarfs.js';
import { damageInvader } from '../js/sim/combat.js';
import { isOnBattlefield, invaderSolidAt } from '../js/sim/movement.js';

const DT = 1 / 60;
const CASTLE_IDS = ['stonekeep', 'ironcrag', 'riverwatch', 'emberhold', 'frostmarch', 'greyhorn'];
const castle = process.argv[2];
if (!castle) {
  const all = await Promise.all(CASTLE_IDS.map((c) => new Promise((done) => {
    const p = spawn(process.execPath, [fileURLToPath(import.meta.url), c]);
    let out = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { out += d; });
    p.on('close', (code) => done({ out, code }));
  })));
  for (const r of all) process.stdout.write(r.out);
  const bad = all.some((r) => r.code);
  console.log(bad ? 'DWARF AUDIT FAILED' : 'ALL DWARF CHECKS PASSED');
  process.exit(bad ? 1 : 0);
}
const fails = [];
const check = (id, ok, what) => { if (!ok) fails.push(`${id} ${what}`); };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const alive = (u) => u.state !== 'death' && !u.remove;
function field() {
  const g = G.createGame({ castleId: castle, difficultyId: 'siege', directorId: 'brunna', seed: 5, garrison: 'ready' });
  g.director.update = () => {};
  g.defenders.length = 0;
  return g;
}
const run = (g, secs, until = () => false) => {
  for (let t = 0; t < secs; t += DT) { STEP.stepGameSeconds(g, DT); if (until(t)) return true; }
  return false;
};

for (const road of field().castle.approachRoads) {
  const g = field();
  const s = G.spawnSiege(g, 'cannon', road.id);
  const who = `${castle} ${road.id}`;
  check('D1', !!s && s.carrierIds.length === 2, `${who}: came without its two men`);
  if (!s) continue;
  const t0 = g.segmentById.get(s.segId), wall = g.castle.segments.some((q) => !q.inner && q.side === t0.side && q.kind !== 'tower');
  check('D7', !(wall && t0.kind === 'tower'), `${who}: goes for ${t0.id} with walls left there`);
  check('D1', run(g, 80, () => s.state === 'attack'), `${who}: never got to its place (${s.state} at ${s.x | 0},${s.y | 0})`);
  check('D1', isOnBattlefield(s.x, s.y, 8) && !invaderSolidAt(g, s.x, s.y), `${who}: stands where it can't`);
  const seg = g.segmentById.get(s.segId);
  check('D1', run(g, 260, () => g.breached.has(seg.id)), `${who}: ${seg.id} still stands`);
  check('D1', run(g, 90, () => s.state === 'parked' || (s.state === 'attack' && s.segId && s.segId !== seg.id)), `${who}: didn't turn to the next wall (${s.state} ${s.segId})`);
}
{
  const g = field(), t = g.castle.segments.find((q) => q.kind === 'tower' && !q.inner);
  if (t) {
    g.director.prey = t.id;
    const s = [0, 1, 2].map(() => G.spawnSiege(g, 'cannon', g.castle.approachRoads.find((r) => r.side === t.side)?.id || g.castle.approachRoads[0].id));
    check('D7', s.every((q) => q && q.segId === t.id), `${castle}: not at the tower she wants`);
    check('D7', run(g, 220, () => g.breached.has(t.id)), `${castle}: three cannons never felled ${t.id} (${g.segmentHp[t.id] | 0} left)`);
    g.director.prey = null;
    run(g, 1);
    check('D7', s.every((q) => q.segId !== t.id), `${castle}: still at a fallen tower`);
  }
}
{
  const g = field();
  const s = G.spawnSiege(g, 'cannon', g.castle.approachRoads[0].id);
  run(g, 80, () => s.state === 'attack');
  run(g, 4);
  for (const id of s.carrierIds.slice()) damageInvader(g, g.invaders.find((u) => u.id === id), 999, 'defender_commander');
  let shots = 0;
  run(g, 4);
  run(g, 20, () => { if (g.projectiles.some((p) => p.kind === 'ball')) shots++; return false; });
  check('D2', shots === 0, `${castle}: fired with nobody at it`);
  const u = G.spawnInvader(g, 'dwarf_crew', s.roadId);
  check('D2', run(g, 60, () => g.projectiles.some((p) => p.kind === 'ball')), `${castle}: the new man never got it to fire (${u.dbg} ${dist(u, s) | 0}px off)`);
  g.director.elapsed = 400;
  g.time = 400;
  damageInvader(g, u, 999, 'defender_commander');
  g.director.surges.forEach((x) => { x.launched = x.done = true; });
  check('D3', run(g, 30, () => g.phase === 'victory'), `${castle}: a cannon with nobody left holds the match open (${g.phase})`);
}
{
  const g = field();
  const u = G.spawnInvader(g, 'dwarf_miner', g.castle.approachRoads[0].id);
  check('D4', run(g, 70, () => u.kegSet), `${castle}: never set his keg (${u.dbg} at ${u.x | 0},${u.y | 0})`);
  const at = { x: u.x, y: u.y }, keg = g.projectiles.find((p) => p.kind === 'keg');
  check('D4', !!keg, `${castle}: no keg on the ground`);
  run(g, 2.4);
  check('D4', dist(u, at) > 45, `${castle}: he didn't run (${dist(u, at) | 0}px)`);
  run(g, 1);
  check('D4', alive(u) && !g.projectiles.includes(keg), `${castle}: the keg never went off, or took him`);
  const [a, b] = [0, 1].map(() => G.spawnInvader(g, 'dwarf_miner', g.castle.approachRoads[0].id));
  run(g, 3);
  b.x = a.x + 22; b.y = a.y;
  const was = b.hp;
  damageInvader(g, a, 999, 'defender_longbowman');
  check('D4', b.hp < was || !alive(b), `${castle}: his keg hurt nobody beside him`);
}
{
  const g = field();
  g.gold = 9999;
  G.tryStation(g, 'defender_shieldbearer');
  const d = g.defenders[0], u = G.spawnInvader(g, 'dwarf_hammer', g.castle.approachRoads[0].id);
  d.hp = d.maxHp = 1e5; u.hp = u.maxHp = 1e5;
  run(g, 14); // (he has marched to his post)
  let far = 0, thrown = false;
  u.entered = true; u.layer = d.layer; u.inCourt = true; u.x = d.x + 26; u.y = d.y;
  run(g, 14, () => { if (g.knocks && g.knocks.length) { thrown = true; far = Math.max(far, dist(d, u)); } return false; });
  check('D5', thrown && far > 34, `${castle}: nobody was thrown back (${far | 0}px)`);
}
{
  const g = field();
  const k = G.spawnInvader(g, 'dwarf_king', g.castle.approachRoads[0].id), w = G.spawnInvader(g, 'dwarf_warrior', g.castle.approachRoads[0].id);
  const far = grudgeMul(g, w);
  for (let i = 0; i < 4; i++) { const o = G.spawnInvader(g, 'dwarf_warrior', g.castle.approachRoads[0].id); o.x = k.x; o.y = k.y; damageInvader(g, o, 999, 'defender_commander'); }
  check('D6', far === 1 && Math.abs(grudgeMul(g, w) - 1 - 4 * CONFIG.INVADERS.dwarf_king.grudge.each) < 1e-9, `${castle}: x${grudgeMul(g, w)} after four`);
  damageInvader(g, k, 9999, 'defender_commander');
  check('D6', grudgeMul(g, w) === 1, `${castle}: the book outlives him`);
}
console.log(`${castle.padEnd(11)} ${fails.length ? 'FAILED' : 'ok'}`);
for (const f of fails) console.log('   ', f);
process.exit(fails.length ? 1 : 0);
