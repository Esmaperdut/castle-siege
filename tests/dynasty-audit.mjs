// tests/dynasty-audit.mjs
// The Patient Dynasty's own rules, on every castle, in plain Node, a process each:
//   T1  who falls lies there until he is woken: once, at half health, on floor he can stand on; paid for once. With Nebamun only
//   T9  an Embalmer stops before the wall, in reach of it, and holds one rite: his Mummies get up at once, pay nothing and leave
//       nothing; killed before it is done, nobody gets up
//   T10 no bow, crossbow or gun shoots a ladder; whoever carries it and climbs it, yes
//   T2  burnt with oil he stays where he is, and oil on the ground burns those who lie in it
//   T3  the Great Hourglass stops where its wall's bowmen can't reach it, turns, and all who lie get up; broken, none do
//   T4  the Collector gets to his gate, waits, and leaves; the Commander on that gate pays, once, if he can
//   T5  the ramp gets built, four go up it side by side, and it stays: no mason takes it down, and it outlasts its wall
//   T6  a Grave Beetle comes up in the yard, on open ground
//   T7  a Soul Bird brings the soul of a man of yours to one who lies there; shot down it does not
//   T8  nobody is left in the air, in masonry or without a turn when a match is over
//
//   node tests/dynasty-audit.mjs [castle]
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { G, STEP, CONFIG, CASTLES } from './lab/headless.mjs';
import { damageInvader, damageDefender, damageSegment } from '../js/sim/combat.js';
import { invaderSolidAt, layer1Walkable } from '../js/sim/movement.js';
import { sendCollector, WAITS, payPoint } from '../js/sim/rent.js';
import { glassRoom } from '../js/sim/hourglass.js';
import { rampSite, startRamp } from '../js/sim/ramp.js';
import { burnFallen, wake } from '../js/sim/tomb.js';
import { tryStation } from '../js/sim/defenders.js';
import { hasGridLOS } from '../js/sim/nav.js';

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
  console.log(bad ? 'DYNASTY AUDIT FAILED' : 'ALL DYNASTY CHECKS PASSED');
  process.exit(bad ? 1 : 0);
}
const fails = [];
const check = (id, ok, what) => { if (!ok) fails.push(`${id} ${castle}: ${what}`); };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const alive = (u) => u && u.state !== 'death' && !u.remove && !u.dead;
const field = (dir = 'nebamun', seed = 5) => {
  const g = G.createGame({ castleId: castle, difficultyId: 'siege', directorId: dir, seed, garrison: 'ready' });
  g.director.update = () => {};
  g.defenders.length = 0;
  Object.assign(g.commander, { x: g.castle.keep.x + g.castle.keep.w / 2, y: g.castle.keep.y + g.castle.keep.h + 20, layer: 0 });
  return g;
};
const run = (g, secs, until = () => false) => { for (let t = 0; t < secs; t += DT) { STEP.stepGameSeconds(g, DT); if (until(t)) return true; } return false; };
const come = (g, type, at, more = {}) => Object.assign(g.spawnInvader(type, g.castle.approachRoads[0].id, 'assault'), { x: at.x, y: at.y, layer: 0, entered: true, ...more });
/** Open ground before wall `s`, d px out. */
const before = (g, s, d) => { const v = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[s.approachDir]; return { x: s.dockPoint.x - v[0] * d, y: s.dockPoint.y - v[1] * d }; };
const walls = (g) => g.castle.segments.filter((s) => !s.inner && !s.corner && s.kind !== 'tower');

{ // T1, T2
  const g = field(), at = before(g, walls(g).find((s) => { const p = before(g, s, 60), q = before(g, s, 90); return !invaderSolidAt(g, p.x, p.y) && !invaderSolidAt(g, q.x, q.y) && (g.nav.ensureBuilt(g), hasGridLOS(g.nav.invGround, p.x, p.y, p.x + 30, p.y)); }), 60), a = come(g, 'tomb_lidbearer', at), n0 = g.gold;
  damageInvader(g, a, 1e6, 'defender_longbowman');
  const paid = g.gold - n0;
  run(g, 3);
  check('T1', g.fallen.length === 1 && !g.invaders.some(alive), `${g.fallen.length} lie there`);
  check('T1', g.fallen[0] && wake(g, g.fallen[0]) && run(g, 2, () => g.invaders.some((u) => u.woken && alive(u))), 'he did not get up');
  const w = g.invaders.find((u) => u.woken);
  if (w) {
    check('T1', w.hp === Math.round(w.maxHp / 2) && !g.fallen.length && !invaderSolidAt(g, w.x, w.y), `${w.hp} of ${w.maxHp}, at ${w.x | 0},${w.y | 0}`);
    const n1 = g.gold; damageInvader(g, w, 1e6, 'defender_longbowman');
    check('T1', paid > 0 && g.gold - n1 === 0, `paid ${paid}, then ${g.gold - n1}`);
    run(g, 4); check('T1', !g.fallen.length, 'lies there a second time');
  }
  damageInvader(g, come(g, 'tomb_mummy', at), 1e6, 'oil'); run(g, 3); check('T2', !g.fallen.length, 'burnt with oil, and still there');
  damageInvader(g, come(g, 'tomb_mummy', at), 1e6, 'defender_longbowman'); run(g, 2); const f = g.fallen[0]; if (f) burnFallen(g, f.x + 10, f.y, 30); check('T2', f && !g.fallen.length, 'oil did not burn him');
}
for (const seg of walls(field())) for (const stopped of [false, true]) { // T9
  const g = field('tiaret'), s = g.castle.segments.find((q) => q.id === seg.id), at = [100, 70, 50].map((d) => before(g, s, d)).find((p) => p.x > 20 && p.y > 20 && p.x < 1260 && p.y < 700);
  if (!at || invaderSolidAt(g, at.x, at.y)) continue;
  const c = CONFIG.INVADERS.tomb_embalmer.rite, e = come(g, 'tomb_embalmer', at, { segId: s.id }), who = `before ${s.id}${stopped ? ', stopped' : ''}`;
  const began = run(g, 20, () => !!e._rite), d = dist(e, s.dockPoint), n = began ? e._rite.graves.length : 0, near = Math.hypot(e.x - s.rampartPoint.x, e.y - s.rampartPoint.y);
  check('T9', began && d > 40 && n >= c.count - 2 && e._rite.graves.every((q) => !invaderSolidAt(g, q.x, q.y)), `${who}: ${began ? 'began' : 'never began'}, ${d | 0} px out, ${n} graves`);
  if (d < 112) check('T9', near < 190, `${who}: ${near | 0} px from the middle of the wall-walk`);
  if (stopped) { run(g, c.time * 0.8); damageInvader(g, e, 1e6, 'defender_longbowman'); }
  run(g, c.time + 2);
  const up = g.invaders.filter((u) => u.woken && alive(u)), n0 = g.gold;
  check('T9', up.length === (stopped ? 0 : n), `${who}: ${up.length} of ${n} got up`);
  for (const u of up) damageInvader(g, u, 1e6, 'defender_longbowman');
  check('T9', g.gold === n0 && !g.fallen.length, `${who}: paid ${g.gold - n0}, ${g.fallen.length} lie there`);
  run(g, c.time + 8); check('T9', !g.invaders.some((u) => u.woken && alive(u)), `${who}: a second rite`);
}
{ // T9: two at the same wall don't hold their rites on top of each other (the causeway up to Greyhorn's citadel has room for one)
  const close = walls(field()).filter((w) => { const g = field('tiaret'), s = g.castle.segments.find((q) => q.id === w.id), two = [0, 1].map(() => come(g, 'tomb_embalmer', before(g, s, 60), { segId: s.id })); run(g, 0.1); return dist(two[0]._works, two[1]._works) < 58; });
  check('T9', close.every((w) => w.id === 'citadel_gate'), `two rites in one place before ${close.map((w) => w.id)}`);
}
{ // T10
  const g = field('tiaret'), slot = g.castle.dockSlots.find((q) => !q.inner), seg = g.castle.segments.find((q) => q.id === slot.segmentId), home = { x: g.commander.x, y: g.commander.y, layer: 0 };
  Object.assign(g.commander, { x: seg.rampartPoint.x, y: seg.rampartPoint.y, layer: 1 }); g.gold = 5000;
  for (const k of ['longbowman', 'crossbowman', 'longbowman']) { tryStation(g, `defender_${k}`); run(g, 1); }
  Object.assign(g.commander, home);
  const n = g.defenders.length, road = g.castle.approachRoads.find((r) => r.side === slot.side) || g.castle.approachRoads[0], lad = g.spawnSiege('ladder', road.id, { slotId: slot.id });
  let shot = 0, hurt = 0; const hp = lad && lad.hp;
  run(g, 45, () => { if (g.defenders.some((d) => d.targetId === lad.id)) shot++; if (lad.state !== 'destroyed') hurt = Math.max(hurt, (lad.state === 'docked' ? hp * CONFIG.SIEGE.ladder.dockedHpMul : hp) - lad.hp); return false; });
  check('T10', n === 3 && lad && !shot && !hurt, `${n} shooters: aimed at the ladder ${shot} times, ${hurt} of its ${hp} health gone`);
}
{ // T3
  const g = field(), room = Math.max(...['N', 'S', 'W', 'E'].map((s) => glassRoom(g, s))); check('T3', room >= CONFIG.DEFENDERS.defender_crossbowman.range, `no side has room for the glass (${room})`);
}
for (const side of [...new Set(walls(field()).map((s) => s.side))].filter((s) => glassRoom(field(), s) >= 130)) { // (he sends it nowhere else)
  for (const broken of [false, true]) {
    const g = field(), road = g.castle.approachRoads.find((r) => r.side === side) || g.castle.approachRoads[0], s = G.spawnSiege(g, 'hourglass', road.id), who = `the glass from ${road.id}`;
    if (!s) { check('T3', false, `${who} did not come`); continue; }
    check('T3', run(g, 60, () => s.state === 'attack'), `${who} never got there (${s.x | 0},${s.y | 0})`);
    check('T3', !invaderSolidAt(g, s.x, s.y), `${who} stands in masonry`);
    const seg = g.segmentById.get(s.segId), out = Math.min(...[[seg.x, seg.y], [seg.x + seg.w, seg.y], [seg.x, seg.y + seg.h], [seg.x + seg.w, seg.y + seg.h]].map(([x, y]) => dist(s, { x, y })));
    check('T3', out > Math.min(CONFIG.DEFENDERS.defender_crossbowman.range, glassRoom(g, seg.side) - 10), `${who} stops ${out | 0} px from its wall`);
    const at = walls(g).filter((q) => q.side === seg.side).map((q) => before(g, q, 50)).filter((p) => !invaderSolidAt(g, p.x, p.y)).slice(0, 4);
    at.forEach((p) => damageInvader(g, come(g, 'tomb_mummy', p), 1e6, 'defender_longbowman'));
    run(g, 4); const n = g.fallen.length;
    if (broken) { G.damageSiege ? G.damageSiege(g, s, 1e6, 'defender_longbowman') : (s.hp = 0, s.state = 'destroyed'); }
    let up = 0; g.events.on('woken', () => { up++; });
    run(g, CONFIG.SIEGE.hourglass.sand + 6);
    check('T3', n > 0 && up === (broken ? 0 : n), `${who}${broken ? ', broken' : ''}: ${up} of ${n} got up`);
  }
}
for (const side of ['N', 'S', 'W', 'E']) { // T4
  for (const [pays, gold] of [[true, 500], [true, 50], [false, 500]]) {
    const g = field('tiaret'); g.gold = gold; let said = null; const who = `the Collector on the ${side} side (${pays ? `pays, ${gold}g` : 'nobody comes'})`;
    const c = sendCollector(g, side, 140, [['tomb_chariot', 3]], (p) => { said = p; return ['', '']; });
    if (!c) { check('T4', false, `${who} found no way`); continue; }
    check('T4', run(g, 30, () => c.state === 'waits') && c.t < 1, `${who} never got to ${c.seg.id}`);
    check('T4', dist(c, c.seg.dockPoint) < 75 && !invaderSolidAt(g, c.x, c.y), `${who} waits ${dist(c, c.seg.dockPoint) | 0} px from ${c.seg.id}`);
    const p = payPoint(c.seg); check('T4', CASTLES.isOnRampartSurface(g.castle, p.x, p.y, g.breached, 4), `${who}: nobody can stand on ${c.seg.id}`);
    if (pays) Object.assign(g.commander, { x: p.x, y: p.y, layer: 1 });
    const g0 = g.gold, t0 = g.time; run(g, WAITS + 2, () => { if (gold < 140) g.gold = gold; return said !== null; });
    const lost = g0 - g.gold, ok = pays && gold >= 140;
    check('T4', said === ok && (!ok || (lost > 100 && g.time - t0 < 3)), `${who}: ${said}, ${Math.round(lost)} gold less after ${(g.time - t0).toFixed(1)} s`);
    check('T4', run(g, 30, () => !g.collector), `${who} never left`);
  }
}
{ // T5
  const slots = field('senu').castle.dockSlots.filter((s) => !s.inner), n = slots.map((s) => rampSite(field('senu'), s)).filter((s) => s.free >= 0.85).length;
  check('T5', n >= 2, `room for a ramp at ${n} of ${slots.length} places`);
  const done = [];
  for (const id of slots.map((s) => s.id)) {
    const g = field('senu'), slot = g.castle.dockSlots.find((s) => s.id === id);
    if (rampSite(g, slot).free < 0.85 || done.length >= 3) continue;
    const r = startRamp(g, slot, 12, null), who = `the ramp at ${id}`;
    check('T5', r.stones.length > 0, `${who}: no blocks to be had`);
    for (let i = 0; i < 14; i++) { const q = r.stones[i % r.stones.length], u = come(g, 'tomb_mummy', { x: q.x + (i % 4) * 14 - 21, y: q.y + (i >> 2) * 12 }); u.crew = true; u.segId = r.segId; u.block = u.cfg.hauls; u.maxHp = u.hp = 1e5; }
    const built = run(g, 70, () => r.state === 'docked'); check('T5', built, `${who}: ${r.laid} of ${r.need} blocks after 70 s`);
    if (!built) continue;
    let most = 0; const tops = new Set(); run(g, 25, () => { most = Math.max(most, r.climberIds.length); g.invaders.forEach((u) => { if (u.layer === 1 && !u.climbing) { tops.add(u.id); check('T5', layer1Walkable(g, u.x, u.y), `${who}: ${u.type} off the wall-walk`); } }); });
    check('T5', most >= 4 && tops.size >= 8, `${who}: ${tops.size} got up, ${most} at once`);
    for (const u of g.invaders) u.remove = true;
    run(g, 1); g.gold = 999; Object.assign(g.commander, { x: r.rampartX, y: r.rampartY, layer: 1, zoneId: CASTLES.getZoneAt(g.castle, r.rampartX, r.rampartY, 1)?.id });
    G.tryStation(g, 'defender_mason'); run(g, 15);
    check('T5', r.laid === r.need && r.state === 'docked', `${who}: a mason took it down to ${r.laid.toFixed(1)}`);
    damageSegment(g, r.segId, 1e6); const u = come(g, 'tomb_lidbearer', r.foot); run(g, 1);
    check('T5', g.ramps.includes(r) && !u.climbing, `${who}: ${g.ramps.includes(r) ? 'climbed with its wall down' : 'gone with its wall'}`);
    done.push(id);
  }
}
for (const s of walls(field('senu'))) { // T6
  const g = field('senu'), u = come(g, 'tomb_beetle', before(g, s, 40)); u.segId = s.id; u.maxHp = u.hp = 1e5;
  const up = run(g, 45, () => u.inCourt);
  check('T6', up && !invaderSolidAt(g, u.x, u.y) && CASTLES.isInCourtyardArea(g.castle, u.x, u.y, 0) && !g.breached.size, `the beetle at ${s.id}: ${up ? `came up at ${u.x | 0},${u.y | 0}` : `is at ${u.x | 0},${u.y | 0} (${u.dbg})`}`);
}
for (const shot of [false, true]) { // T7
  const g = field(), at = before(g, walls(g)[0], 60), b = come(g, 'tomb_soulbird', before(g, walls(g)[0], 150));
  damageInvader(g, come(g, 'tomb_mummy', at), 1e6, 'defender_longbowman'); run(g, 3);
  const z = g.castle.zones.find((q) => q.layer === 1), p = z.guardPts[0]; Object.assign(g.commander, { x: p.x, y: p.y, layer: 1, zoneId: z.id }); g.gold = 999; G.tryStation(g, 'defender_shieldbearer');
  const d = g.defenders[0]; run(g, 1); damageDefender(g, d, 1e6, 'invader_knight');
  const took = run(g, 20, () => b.soul); check('T7', took, 'it took no soul');
  if (shot) damageInvader(g, b, 1e6, 'defender_longbowman');
  const up = run(g, 20, () => g.invaders.some((u) => u.woken)); check('T7', up === !shot, shot ? 'shot down, and he got up all the same' : 'nobody got up');
}
for (const dir of ['tiaret', 'nebamun', 'senu']) { // T8
  const g = G.createGame({ castleId: castle, difficultyId: 'siege', directorId: dir, seed: 3, garrison: 'ready' }), bad = new Map(); let k = 0;
  while (g.phase === 'playing' && g.time < 330) {
    for (const q of g.keeps) q.hp = q.maxHp; g.keepHp = g.keepMaxHp;
    STEP.stepGameSeconds(g, DT);
    if (k++ % 30) continue;
    if (g.time > CONFIG.FINAL_WAVE_SECONDS) for (const u of g.invaders.filter(alive).slice(0, 10)) damageInvader(g, u, 60, 'defender_longbowman');
    for (const u of g.invaders) {
      if (!alive(u) || !u.entered || u.climbing || u.descending || u.insideTower || u.layer === 2 || u.riseT > 0 || u._dig) continue;
      const off = u.layer === 1 ? !layer1Walkable(g, u.x, u.y) : invaderSolidAt(g, u.x, u.y);
      const n = off ? (bad.get(u.id) || 0) + 1 : 0; bad.set(u.id, n);
      if (n === 4) check('T8', false, `${dir}: ${u.type} in masonry at ${u.x | 0},${u.y | 0} L${u.layer} (${u.dbg}, ${g.time | 0} s)`);
    }
  }
  check('T8', g.phase !== 'playing', `${dir}: not over after ${g.time | 0} s, ${g.invaders.filter(alive).length} left`);
}
for (const f of [...new Set(fails)].slice(0, 30)) console.log(f);
console.log(`${castle.padEnd(12)}${fails.length ? `${fails.length} FAILED` : 'ok'}`);
process.exit(fails.length ? 1 : 0);
