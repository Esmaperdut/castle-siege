// tests/walking-wood-audit.mjs
// The Walking Wood's own rules, on every castle, in plain Node, one process for each part:
//   A1  an owl shot down before it is over the yard drops nothing; one that gets there drops one acorn, where it meant to
//   A2  30 of the player's seconds later an Old Birch stands there, not sooner; from every such place it gets to work
//   A3  a sapling stays where it is, whoever pushes; the Commander cuts it down in time, and so does a Shieldbearer posted near it
//   A4  the Birch falls backwards: whoever is behind it is hurt, whoever is before it is not
//   M1  the Mother Root comes to stand, all of her on the map, and her root goes up a wall with a wall-walk
//   M2  they climb it onto real floor; no bow can hurt it; cut by hand, it starts again, at another place if there is one
//   M3  the tree broken, or the wall under it fallen, her root goes too, and nobody is left in the air
//   H1  a hedge stops a shot from the front at a man behind it, until it is shot to pieces; none from the side, none at others
//   H2  a Gardener plants before Far Bows who shoot, never in a rock
//   T1  oil sends Twiglings running, nobody else
//   W1  a whole match of Lady Rowan's: never more acorns than the assault allows, nobody in masonry, and it ends
//   Y1  a wood walks to every wall, while the Commander is in the yard; with him on that wall it does not move a pixel
//   Y2  it takes root there, and everybody in it gets up onto real floor
//   Y3  felled on its way, everybody who was in it stands on open ground, and nobody is lost or made up
//   Y4  its roots cut, or the wall under them fallen, the rest stand at the foot of it, nobody in the air
//   Y5  a whole match of Old Yew's: he comes, he never moves while he is looked at, nobody in masonry, and it ends
//   H3  the White Stag goes where no bow reaches, turns away while the hunt is not called, and stays once it is
//   H4  no blow takes more than a third of it: twice it runs to another wall, the third time it falls
//   H5  whoever is outside runs after it and gets there, with the ladders; whoever is on one, up or inside, does not
//   H6  a whole match of Hern's: three stags in the last assault, he comes on foot, nobody in masonry, and it ends
//
//   node tests/walking-wood-audit.mjs [castle] [acorn|root|hedge|rowan|wood|yew|stag|hern]
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { G, STEP, CONFIG } from './lab/headless.mjs';
import { damageInvader, damageSegment, damageSiege, fireProjectile } from '../js/sim/combat.js';
import { invaderSolidAt, layer1Walkable, inCourtyard } from '../js/sim/movement.js';
import { tryStation } from '../js/sim/defenders.js';
import { GROW, saplings, sown, hedgeBefore, scareTwigs } from '../js/sim/grove.js';
import { gaze, plantWood, hidden, woods } from '../js/sim/woods.js';
import { bowsAt, callHunt, joinHunt, leadLadders, stags } from '../js/sim/hunt.js';
import { dist } from '../js/utils.js';

const DT = 1 / 60;
const CASTLE_IDS = ['stonekeep', 'ironcrag', 'riverwatch', 'emberhold', 'frostmarch', 'greyhorn'], PARTS = ['acorn', 'root', 'hedge', 'rowan', 'wood', 'yew', 'stag', 'hern'];
const castle = process.argv[2], part = process.argv[3], does = (p) => !part || p === part;
if (!castle) {
  const jobs = CASTLE_IDS.flatMap((c) => PARTS.map((q) => [c, q])), all = [];
  await Promise.all(Array.from({ length: 12 }, async () => {
    while (jobs.length) {
      const [c, q] = jobs.shift();
      all.push(await new Promise((done) => {
        const p = spawn(process.execPath, [fileURLToPath(import.meta.url), c, q]);
        let out = '';
        p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
        p.on('close', (code) => done({ out, code }));
      }));
    }
  }));
  for (const r of all.sort((a, b) => (a.out < b.out ? -1 : 1))) process.stdout.write(r.out);
  const bad = all.some((r) => r.code);
  console.log(bad ? 'WALKING WOOD AUDIT FAILED' : 'ALL WALKING WOOD CHECKS PASSED');
  process.exit(bad ? 1 : 0);
}
const fails = [], told = [];
const check = (id, ok, what) => { if (!ok) fails.push(`${id} ${castle}: ${what}`); };
const alive = (u) => u && u.state !== 'death' && !u.remove && !u.dead;
const field = (seed = 5) => {
  const g = G.createGame({ castleId: castle, difficultyId: 'siege', directorId: 'rowan', seed, garrison: 'ready' });
  g.director.update = () => {};
  g.defenders.length = 0;
  Object.assign(g.commander, { x: -500, y: -500 }); // (out of the way)
  return g;
};
const run = (g, secs, until = () => false) => { for (let t = 0; t < secs; t += DT) { STEP.stepGameSeconds(g, DT); if (until(t)) return true; } return false; };
const come = (g, type, at, more = {}) => Object.assign(g.spawnInvader(type, g.castle.approachRoads[0].id, 'assault'), { x: at.x, y: at.y, _x0: at.x, _y0: at.y, layer: 0, entered: true, ...more });
const away = (g) => { const z = g.castle.zones.find((q) => q.layer === 1), p = z.guardPts[0]; Object.assign(g.commander, { x: p.x, y: p.y, layer: 1 }); };
const sapling = (g, p) => come(g, 'grove_sapling', p, { inCourt: true, growT: 0 });

if (does('acorn')) {
  const g0 = field();
  away(g0);
  g0.sowMost = 1;
  const owl = come(g0, 'grove_owl', { x: 640, y: -40 }, { layer: 2 });
  run(g0, 30, () => owl.seed);
  check('A1', !!owl.seed, 'an owl without an acorn');
  const spots = g0._yardSpots || [], want = { ...owl.seed };
  check('A1', spots.length > 12, `only ${spots.length} places in the yard`);
  run(g0, 40, () => saplings(g0).length);
  const s = saplings(g0)[0];
  check('A1', s && dist(s.x, s.y, want.x, want.y) < 3, 'the acorn did not fall where it was meant to');
  { // shot down on its way
    const g = field();
    away(g); g.sowMost = 1;
    const o = come(g, 'grove_owl', { x: 640, y: -40 }, { layer: 2 });
    run(g, 30, () => o.seed);
    run(g, 1.5);
    damageInvader(g, o, 1e6, 'defender_longbowman');
    run(g, 6);
    check('A1', !saplings(g).length && !sown(g), 'shot down, it still dropped its acorn');
  }
  if (s) { // how long it takes
    s.growT = 0;
    const t0 = g0.time;
    owl.remove = true;
    run(g0, 60, () => g0.invaders.some((u) => u.type === 'grove_birch'));
    check('A2', Math.abs(CONFIG.realSeconds(g0.time - t0) - 30) < 0.2, `it wakes after ${CONFIG.realSeconds(g0.time - t0).toFixed(1)} s`);
  }
  let worked = 0, tried = 0;
  for (let i = 0; i < spots.length; i += Math.ceil(spots.length / 10)) {
    const g = field(), p = spots[i];
    away(g);
    check('A2', inCourtyard(g, p.x, p.y) && !invaderSolidAt(g, p.x, p.y), `a place in masonry ${p.x},${p.y}`);
    const u = sapling(g, p), hp = g.keepHp + g.keeps.reduce((n, k) => n + k.hp, 0) + Object.values(g.segmentHp).reduce((a, b) => a + b, 0);
    u.growT = GROW - 0.1; tried++;
    if (run(g, 75, () => g.keepHp + g.keeps.reduce((n, k) => n + k.hp, 0) + Object.values(g.segmentHp).reduce((a, b) => a + b, 0) < hp - 1)) worked++;
    else { const b = g.invaders[0]; check('A2', false, `the Birch from ${p.x},${p.y} does nothing: at ${b && [b.x | 0, b.y | 0, b.state, b.dbg]}`); }
  }
  told.push(`${worked}/${tried} birches at work`);
  let slow = 0;
  for (let i = 1; i < spots.length; i += Math.ceil(spots.length / 6)) {
    const p = spots[i];
    { const g = field(), u = sapling(g, p); Object.assign(g.commander, { x: p.x + 26, y: p.y, layer: 0 }); const t0 = g.time; run(g, 21, () => !alive(u)); check('A3', !alive(u) && !g.invaders.some((q) => q.type === 'grove_birch'), `the Commander does not cut it down at ${p.x},${p.y}`); slow = Math.max(slow, CONFIG.realSeconds(g.time - t0)); }
    { const g = field(), u = sapling(g, p); g.gold = 500; Object.assign(g.commander, { x: spots[0].x, y: spots[0].y, layer: 0 });
      const near = spots.filter((q) => dist(q.x, q.y, p.x, p.y) > 40 && dist(q.x, q.y, p.x, p.y) < 90)[0];
      if (near) { Object.assign(g.commander, near); tryStation(g, 'defender_shieldbearer'); const d = g.defenders[0]; Object.assign(g.commander, { x: -500, y: -500 }); if (d) { run(g, 21, () => !alive(u)); check('A3', !alive(u), `a Shieldbearer ${dist(near.x, near.y, p.x, p.y) | 0} px off lets it grow at ${p.x},${p.y}`); } } }
    { const g = field(), u = sapling(g, p); away(g); for (let k = 0; k < 8; k++) come(g, 'grove_guard', { x: p.x + Math.cos(k) * 20, y: p.y + Math.sin(k) * 20 }, { inCourt: true }); run(g, 5); check('A3', dist(u.x, u.y, p.x, p.y) < 1, 'pushed out of its place'); }
  }
  told.push(`Commander cuts one in ${slow.toFixed(0)} s at most`);
  { // which way it falls
    const g = field(), p = spots.find((q) => [-60, -30, 30, 60].every((x) => inCourtyard(g, q.x + x, q.y))) || spots[0];
    away(g);
    const b = come(g, 'grove_birch', p, { inCourt: true, facing: 1 }), back = come(g, 'grove_guard', { x: p.x - 45, y: p.y }, { inCourt: true }), front = come(g, 'grove_guard', { x: p.x + 45, y: p.y }, { inCourt: true });
    damageInvader(g, b, 1e6, 'defender_longbowman');
    check('A4', back.hp < back.maxHp && front.hp === front.maxHp, `it falls on ${back.hp} behind, ${front.hp} before`);
  }
}

if (does('root')) for (const side of [...new Set(field().castle.segments.map((q) => q.side))].filter(Boolean)) {
  const g = field(), road = g.director.pickRoad(side);
  away(g);
  const s = g.spawnSiege('root', road.id, { side });
  if (!s) { check('M1', false, `no Mother Root for ${side}`); continue; }
  check('M1', run(g, 60, () => s.state === 'attack'), `${side}: never stands (${s.x | 0},${s.y | 0})`);
  check('M1', s.y > 70 && s.x > 20 && s.x < 1260 && s.y < 706, `${side}: off the map at ${s.x | 0},${s.y | 0}`);
  check('M1', run(g, 40, () => s.rampId), `${side}: no root`);
  const ramp = g.siegeById.get(s.rampId);
  if (!ramp) continue;
  check('M1', layer1Walkable(g, ramp.rampartX, ramp.rampartY), `${side}: up a wall without a wall-walk`);
  const men = Array.from({ length: 8 }, (_, i) => come(g, 'grove_guard', { x: ramp.x + (i % 4) * 14 - 21, y: ramp.y + (i > 3 ? 14 : 0) }));
  const up = new Set(); // (whoever was up there once: some are down in the yard again before the last is up)
  run(g, 25, () => { for (const u of men) if (u.layer === 1 && !u.climbing && !u.descending) { if (!up.has(u) && !layer1Walkable(g, u.x, u.y)) check('M2', false, `${side}: ${u.x | 0},${u.y | 0} is no floor`); up.add(u); } return up.size > 3; });
  check('M2', up.size > 3, `${side}: ${up.size} of 8 got up: ${men.map((u) => `${u.x | 0},${u.y | 0} ${u.dbg}`).join(' ')}`);
  for (const u of g.invaders) u.remove = true;
  run(g, 0.1);
  const slot = ramp.slotId, hp = ramp.hp, at = { x: ramp.rampartX, y: ramp.rampartY };
  g.gold = 500;
  Object.assign(g.commander, at); tryStation(g, 'defender_longbowman'); away(g);
  run(g, 5);
  check('M2', ramp.hp === hp, `${side}: a bow hurt the root`);
  g.defenders.length = 0;
  Object.assign(g.commander, { ...at, layer: 1 });
  const t0 = g.time;
  check('M2', run(g, 60, () => ramp.state === 'destroyed'), `${side}: the Commander does not cut it (${ramp.hp | 0} left)`);
  told.push(`${side} cut alone in ${CONFIG.realSeconds(g.time - t0).toFixed(0)} s`);
  away(g);
  check('M2', run(g, 40, () => s.rampId), `${side}: it does not start again`);
  const again = g.siegeById.get(s.rampId);
  if (!again) continue;
  told.push(again.slotId === slot ? 'same place' : 'another place');
  const climb = Array.from({ length: 6 }, (_, i) => come(g, 'grove_guard', { x: again.x + (i % 3) * 14 - 14, y: again.y + (i > 2 ? 14 : 0) }));
  run(g, 12, () => climb.filter((u) => u.climbing).length > 1);
  if (side === 'N' || side === 'E') damageSiege(g, s, 1e6, 'defender_longbowman'); else damageSegment(g, again.segId, 1e6);
  run(g, 3);
  check('M3', again.state === 'destroyed' || again.remove, `${side}: the root stays`);
  check('M3', !climb.some((u) => alive(u) && u.climbing), `${side}: somebody hangs in the air`);
}

if (does('hedge')) {
  const g = field();
  away(g);
  const open = []; // ground outside with room round it
  for (let x = 60; x < 1220; x += 20) for (let y = 90; y < 640; y += 20) if (!inCourtyard(g, x, y) && [0, 1, 2, 3, 4, 5, 6, 7].every((k) => !invaderSolidAt(g, x + Math.cos(k * 0.8) * 60, y + Math.sin(k * 0.8) * 60))) open.push({ x, y });
  const p = open[open.length >> 1], h = { id: 1, x: p.x, y: p.y, x0: p.x - 39, y0: p.y, x1: p.x + 39, y1: p.y, hp: 60, maxHp: 60, k: 1, flash: 0 };
  g.hedges.push(h);
  const bow = come(g, 'grove_archer', { x: p.x, y: p.y + 24 }, { hp: 1000, maxHp: 1000 }), far = come(g, 'grove_archer', { x: p.x, y: p.y + 90 }, { hp: 1000, maxHp: 1000 });
  const shot = (from, u) => { const a = u.hp, b = h.hp; fireProjectile(g, from, { x: u.x, y: u.y, entity: u, kind: 'unit' }, 'arrow', 15, { faction: 'defender', ownerType: 'defender_longbowman' }); for (const q of g.projectiles) { q.dur = 0.01; } STEP.stepGameSeconds(g, DT * 2); return { u: a - u.hp, h: b - h.hp }; };
  const N = { x: p.x, y: p.y - 180 }, E = { x: p.x + 180, y: p.y + 24 };
  let r = shot(N, bow); check('H1', r.u === 0 && r.h > 0, `from the front: ${r.u} to him, ${r.h} to the hedge`);
  r = shot(E, bow); check('H1', r.u > 0 && r.h === 0, `from the side: ${r.u} to him, ${r.h} to the hedge`);
  r = shot(N, far); check('H1', r.u > 0 && r.h === 0, `one far behind it: ${r.u} to him, ${r.h} to the hedge`);
  for (let i = 0; i < 6; i++) shot(N, bow);
  check('H1', !g.hedges.length, 'it never falls');
  r = bow.hp; shot(N, bow); check('H1', bow.hp < r, 'it still hides him when it is gone');
  let planted = 0;
  for (const road of ['N', 'E', 'S', 'W']) { // a real line of them before a wall
    const q = field(7), z = q.castle.zones.find((o) => o.layer === 1 && o.side === road) || q.castle.zones.find((o) => o.layer === 1);
    q.gold = 900;
    for (let i = 0; i < 3; i++) { const gp = z.guardPts[i % z.guardPts.length]; Object.assign(q.commander, { x: gp.x, y: gp.y, layer: 1 }); tryStation(q, 'defender_shieldbearer'); }
    for (let i = 0; i < 4; i++) q.spawnInvader('grove_archer', q.director.pickRoad(road).id, 'archer');
    q.spawnInvader('grove_gardener', q.director.pickRoad(road).id, 'archer');
    for (const d of q.defenders) d.hp = d.maxHp = 1e5;
    run(q, 45, () => q.hedges.length);
    for (const o of q.hedges) { planted++; check('H2', !invaderSolidAt(q, o.x, o.y), `planted in a rock at ${o.x | 0},${o.y | 0}`); const only = { hedges: [{ ...o, k: 1 }] }; check('H2', q.invaders.some((u) => u.type === 'grove_archer' && q.defenders.some((d) => hedgeBefore(only, d.x, d.y, u))), 'it hides none of them from any of yours'); }
  }
  check('H2', planted > 1, `${planted} hedges in four tries`);
  told.push(`${planted} hedges in 4 tries`);
  const t = field(), T = [0, 1, 2].map((i) => come(t, 'grove_twigling', { x: p.x + i * 16, y: p.y })), G2 = come(t, 'grove_guard', { x: p.x - 16, y: p.y });
  t.nav.ensureBuilt(t);
  STEP.stepGameSeconds(t, DT);
  scareTwigs(t, p.x, p.y, 40);
  const d0 = T.map((u) => dist(u.x, u.y, p.x, p.y));
  run(t, 1.5);
  check('T1', T.every((u, i) => dist(u.x, u.y, p.x, p.y) > d0[i] + 25), `they do not run: ${T.map((u, i) => (dist(u.x, u.y, p.x, p.y) - d0[i]) | 0)}`);
  check('T1', !(G2.fleeT > 0), 'a Leaf Guard runs');
}

if (does('rowan')) {
  const g = G.createGame({ castleId: castle, difficultyId: 'siege', directorId: 'rowan', seed: 11, garrison: 'ready' });
  const Z = g.castle.zones.filter((z) => (z.guardPts || []).length), born = new Map(), N = { fell: 0, woke: 0, up: 0, stone: 0, over: 0, moved: 0 };
  g.events.on('acornFell', () => N.fell++); g.events.on('treeWoke', () => N.woke++); g.events.on('rootUp', () => N.up++);
  let k = 0;
  for (let t = 0; t < 330 && g.phase === 'playing'; t += DT) {
    for (const q of g.keeps) q.hp = q.maxHp;
    g.keepHp = g.keepMaxHp;
    if (k++ % 45 === 0 && g.gold > 90) { const z = Z[(k / 45 | 0) % Z.length], q = z.guardPts[k % z.guardPts.length]; Object.assign(g.commander, { x: q.x, y: q.y, layer: z.layer }); tryStation(g, ['defender_longbowman', 'defender_shieldbearer', 'defender_halberdier'][k % 3]); }
    STEP.stepGameSeconds(g, DT);
    if (sown(g) > g.sowMost) N.over++;
    for (const u of [...g.invaders]) {
      if (!born.has(u.id)) born.set(u.id, g.time);
      if (alive(u) && g.time - born.get(u.id) > 40 && u.type !== 'grove_owl') damageInvader(g, u, 1e6, 'defender_longbowman');
      if ((u.type === 'grove_birch' || u.type === 'grove_sapling' || u.type === 'grove_lady') && alive(u) && u.entered && u.layer === 0 && !u.climbing && !u.crumb && invaderSolidAt(g, u.x, u.y)) N.stone++;
    }
  }
  check('W1', N.fell > 1 && N.over === 0, `${N.fell} acorns fell, ${N.over} steps with too many`);
  check('W1', N.stone < 30, `${N.stone} steps in masonry`);
  check('W1', g.phase === 'victory', `the match ends in ${g.phase} at ${g.time | 0}`);
  told.push(`${N.fell} acorns, ${N.woke} woke, ${N.up} roots up, over at ${g.time | 0}`);
}

// ------------------------------------------------------------------ Old Yew
/** The Commander on the wall of `w` ('N', 'E', ...), or in the yard. */
const look = (g, w) => {
  if (!w) { const q = g.castle.zones.find((z) => z.layer === 0).guardPts[0]; Object.assign(g.commander, { x: q.x, y: q.y, layer: 0, zoneId: 'courtyard', hp: 1e6, maxHp: 1e6 }); return; }
  const z = g.castle.zones.find((q) => q.layer === 1 && q.side === w), p = z.guardPts[0];
  Object.assign(g.commander, { x: p.x, y: p.y, layer: 1, zoneId: z.id, hp: 1e6, maxHp: 1e6 });
};
const guards = (g) => g.invaders.filter((u) => alive(u) && u.type === 'grove_guard');
const badFloor = (g, u) => !u.climbing && !u.descending && !u.crumb && !u._fall && (u.layer === 0 ? invaderSolidAt(g, u.x, u.y) : u.layer === 1 && !layer1Walkable(g, u.x, u.y));

if (does('wood')) {
  const walls = [...new Set(field().castle.dockSlots.filter((q) => !q.inner).map((q) => q.zoneGroup || q.side))], sides = [...new Set(field().castle.dockSlots.filter((q) => !q.inner).map((q) => q.side))];
  let n = 0;
  for (const side of sides) for (let seed = 1; seed <= 3; seed++) {
    const g = field(seed); look(g, null);
    const s = plantWood(g, Array(12).fill('grove_guard'), side);
    check('Y1', !!s, `no wood for ${side}`); if (!s) continue;
    check('Y1', walls.includes(s.watch), `nobody can look at ${s.watch}`);
    run(g, 20, () => s.entered);
    check('Y1', s.entered && s.x > 40 && s.x < 1240 && s.y > 60 && s.y < 712, `${side}: not all of it is on the map (${s.x | 0}, ${s.y | 0})`);
    look(g, s.watch); check('Y1', gaze(g) === s.watch, `he looks at ${gaze(g)}, not at ${s.watch}`);
    const x = s.x, y = s.y; run(g, 6);
    check('Y1', s.x === x && s.y === y, `${side}: it moved ${dist(x, y, s.x, s.y) | 0} px while he looked`);
    look(g, null);
    const t0 = g.time;
    check('Y1', run(g, 40, () => s.state === 'attack'), `${side}: never at the wall (${s.x | 0}, ${s.y | 0})`);
    check('Y1', g.time - t0 > 4, `${side}: there in ${(g.time - t0).toFixed(1)} s`);
    let worst = 0; const ups = new Set();
    run(g, 40, () => { worst = Math.max(worst, guards(g).filter((u) => badFloor(g, u)).length); for (const u of guards(g)) if (u.layer === 1 || u.inCourt) ups.add(u.id); return s.remove; });
    const up = ups.size;
    check('Y2', up >= 11, `${side}: ${up} of 12 got up`);
    check('Y2', s.remove && !s.inside.length, `${side}: it is still there with ${s.inside.length} in it`);
    check('Y2', worst === 0, `${side}: ${worst} in masonry`);
    n++;
  }
  told.push(`${n} woods up ${sides.join('')}`);
  for (const side of sides) for (const how of ['far', 'cut', 'wall']) {
    const g = field(4); look(g, null);
    const s = plantWood(g, Array(18).fill('grove_guard'), side); if (!s) continue;
    if (how === 'far') { run(g, 20, () => s.entered); run(g, 3); damageSiege(g, s, 1e6, 'defender_longbowman'); }
    else {
      run(g, 60, () => s.state === 'attack' && s.inside.length < 14);
      if (how === 'cut') for (const o of g.sieges.filter((q) => q.root === s.id)) damageSiege(g, o, 1e6, 'defender_halberdier');
      else damageSegment(g, s.segId, 1e6);
    }
    run(g, 0.2);
    const id = how === 'far' ? 'Y3' : 'Y4', all = g.invaders.filter((u) => u.type === 'grove_guard').length;
    check(id, all + s.inside.length === 18, `${side} ${how}: ${all} of 18`);
    const stands = g.sieges.some((q) => q.root === s.id && q.state === 'docked'); // (the wall may fall under one root only: the rest go up the other)
    if (how !== 'wall' || !stands) check(id, !s.inside.length && !hidden(g), `${side} ${how}: ${s.inside.length} still in it`);
    run(g, 2.5);
    const air = guards(g).filter((u) => badFloor(g, u));
    check(id, !air.length, `${side} ${how}: ${air.length} on no floor (${air.slice(0, 3).map((u) => `${u.x | 0},${u.y | 0},${u.layer}`).join(' ')})`);
    if (how !== 'wall') check(id, !g.sieges.some((q) => q.root === s.id && q.state === 'docked'), `${side} ${how}: a root still stands`);
  }
}

if (does('yew')) {
  const g = G.createGame({ castleId: castle, difficultyId: 'siege', directorId: 'yew', seed: 11, garrison: 'ready' });
  const Z = g.castle.zones.filter((z) => (z.guardPts || []).length), born = new Map(), N = { woods: 0, up: 0, stone: 0, moved: 0, him: 0, still: 0, most: 0 }, was = new Map();
  g.events.on('woodComes', () => N.woods++); g.events.on('woodRooted', () => N.up++);
  let k = 0;
  for (let t = 0; t < 330 && g.phase === 'playing'; t += DT) {
    for (const q of g.keeps) q.hp = q.maxHp;
    g.keepHp = g.keepMaxHp; g.commander.hp = g.commander.maxHp;
    if (k++ % 240 === 0) { const z = Z[(k / 240 | 0) % Z.length], q = z.guardPts[k % z.guardPts.length]; Object.assign(g.commander, { x: q.x, y: q.y, layer: z.layer, zoneId: z.id }); }
    if (k % 45 === 0 && g.gold > 90) tryStation(g, ['defender_longbowman', 'defender_shieldbearer', 'defender_halberdier'][(k / 45 | 0) % 3]);
    const eye = gaze(g);
    for (const s of woods(g)) was.set(s.id, s.state === 'approach' && s.entered && s.watch === eye ? [s.x, s.y] : null);
    STEP.stepGameSeconds(g, DT);
    N.most = Math.max(N.most, woods(g).length);
    for (const s of woods(g)) { const p = was.get(s.id); if (p && gaze(g) === eye && dist(p[0], p[1], s.x, s.y) > 0.01) N.moved++; }
    for (const u of [...g.invaders]) {
      if (!born.has(u.id)) born.set(u.id, g.time);
      if (u.type === 'grove_yew') { N.him = 1; if (u.still && alive(u) && !g.routing) { N.still++; if (u._sx !== undefined && dist(u._sx, u._sy, u.x, u.y) > 1) N.moved++; u._sx = u.x; u._sy = u.y; } else u._sx = undefined; }
      if (alive(u) && g.time - born.get(u.id) > 40 && u.type !== 'grove_yew') damageInvader(g, u, 1e6, 'defender_longbowman');
      if (alive(u) && u.entered && u.layer === 0 && !u.climbing && !u.descending && !u.crumb && !u._fall && invaderSolidAt(g, u.x, u.y)) N.stone++;
      if (alive(u) && u.type === 'grove_yew' && g.time - born.get(u.id) > 70) damageInvader(g, u, 1e6, 'defender_longbowman');
    }
  }
  check('Y5', N.woods > 12 && N.up > 5 && N.most <= 7, `${N.woods} woods, ${N.up} at a wall, ${N.most} at once`);
  check('Y5', N.moved === 0, `something moved in ${N.moved} steps while he looked`);
  check('Y5', N.him === 1, 'he never came himself');
  check('Y5', N.stone < 30, `${N.stone} steps in masonry`);
  check('Y5', g.phase === 'victory', `the match ends in ${g.phase} at ${g.time | 0}`);
  told.push(`${N.woods} woods, ${N.up} rooted, ${N.most} at once, he stood still ${N.still / 60 | 0} s, over at ${g.time | 0}`);
}

// ------------------------------------------------------------------ Hern
/** A bowman at each guard point of these walls. */
const bows = (g, zones) => {
  g.gold = 1e5;
  for (const z of zones) for (const p of z.guardPts) { Object.assign(g.commander, { x: p.x, y: p.y, layer: 1, zoneId: z.id }); tryStation(g, 'defender_longbowman'); }
  Object.assign(g.commander, { x: -500, y: -500 });
  for (const d of g.defenders) d.cfg = { ...d.cfg, dmg: 0 }; // (they only stand there)
};
const stagAt = (g) => { const s = g.spawnInvader('grove_stag', g.director.pickRoad(null).id, 'assault'); run(g, 40, () => s._stands); return s; };

if (does('stag')) {
  const walls = field().castle.zones.filter((z) => z.layer === 1 && (z.guardPts || []).length), took = [];
  for (const z of walls) {
    const g = field(6), w = g.castle.zones.filter((q) => q.layer === 1 && (q.guardPts || []).length);
    if (w.length > 1) bows(g, w.filter((q) => q.id !== z.id));
    const s = stagAt(g), least = Math.min(...g._stagSpots.map((p) => bowsAt(g, p.x, p.y)));
    check('H3', s._stands && !invaderSolidAt(g, s.x, s.y), `${z.id}: it does not get to its place (${s.x | 0}, ${s.y | 0})`);
    check('H3', bowsAt(g, s.lair.x, s.lair.y) <= least + 1, `${z.id}: ${bowsAt(g, s.lair.x, s.lair.y)} bows reach it, elsewhere ${least}`);
    took.push(s.lair.id);
    // bows where it stands: it goes, till it is called
    const first = s.lair.id, near = w.reduce((a, q) => { const d = Math.min(...q.guardPts.map((p) => dist(p.x, p.y, s.x, s.y))); return d < a.d ? { q, d } : a; }, { d: 1e9 }).q;
    bows(g, [near]); bows(g, [near]);
    const more = bowsAt(g, s.x, s.y), could = Math.min(...g._stagSpots.map((p) => bowsAt(g, p.x, p.y)));
    run(g, 3);
    if (more > could + 2) check('H3', s.lair.id !== first, `${z.id}: ${more} bows and it stays, ${could} elsewhere`);
    run(g, 20, () => s._stands);
    callHunt(g, s); const at = s.lair.id; bows(g, [near]);
    run(g, 5);
    check('H3', s.lair.id === at, `${z.id}: called, and it goes all the same`);
  }
  for (let seed = 1; seed <= 3; seed++) {
    const g = field(seed), s = stagAt(g); callHunt(g, s);
    for (const q of g.keeps) q.hp = q.maxHp = 1e7;
    g.keepHp = g.keepMaxHp = 1e7;
    const all = [], road = g.freeRoads.reduce((a, q) => (dist(q.waypoints[1].x, q.waypoints[1].y, s.x, s.y) < dist(a.waypoints[1].x, a.waypoints[1].y, s.x, s.y) ? q : a));
    for (let i = 0; i < 24; i++) { const u = g.spawnInvader(i % 8 === 7 ? 'grove_archer' : i % 6 === 5 ? 'grove_fox' : 'grove_guard', road.id, i % 8 === 7 ? 'archer' : 'assault'); joinHunt(g, u, s); all.push(u); run(g, 0.2); }
    for (let i = 0; i < 2; i++) g.spawnSiege('ladder', road.id, { side: s.lair.side });
    run(g, 0.1); leadLadders(g);
    const lads = g.sieges.filter((q) => q.kind === 'ladder');
    check('H5', lads.every((q) => q.pack === s.id), 'a ladder that is nobody\'s');
    run(g, 16, () => { leadLadders(g); return lads.some((q) => q.state === 'docked' && q.dockT > 3); });
    check('H5', lads.some((q) => q.state === 'docked'), 'no ladder gets to the wall');
    for (let n = 1; n <= 2; n++) {
      const wall = s.lair.wall, hp = s.hp, busy = all.filter((u) => alive(u) && (u.layer === 1 || u.inCourt || (u.climbing && u.climbT > 0)));
      damageInvader(g, s, 1e6, 'defender_longbowman');
      check('H4', alive(s) && Math.abs(hp - s.hp - s.maxHp / 3) < 1, `wound ${n}: ${hp | 0} to ${s.hp | 0}`);
      if (new Set(g._stagSpots.map((p) => p.wall)).size > 1) check('H4', s.lair.wall !== wall, `wound ${n}: it stays at ${wall}`);
      check('H5', !busy.some((u) => u.trail), 'one on the wall or inside runs after it');
      const run1 = all.filter((u) => alive(u) && u.trail);
      if (n === 1) check('H5', run1.length > 5, `only ${run1.length} run after it`);
      const t0 = g.time; run(g, 25, () => { leadLadders(g); return s._stands; });
      check('H4', s._stands && g.time - t0 < 14, `wound ${n}: ${(g.time - t0).toFixed(1)} s to its new place`);
      run(g, 16, () => { leadLadders(g); return !all.some((u) => u.trail); });
      const there = run1.filter((u) => alive(u) && !u.carrying), far = there.filter((u) => u.layer === 0 && !u.inCourt && dist(u.x, u.y, s.x, s.y) > 260);
      check('H5', far.length <= there.length * 0.25, `wound ${n}: ${far.length} of ${there.length} are not there (${far.slice(0, 3).map((u) => `${u.x | 0},${u.y | 0} ${u.dbg}`).join('; ')} for ${s.x | 0},${s.y | 0})`);
      run(g, 12, () => { leadLadders(g); return false; });
      const lost = g.sieges.filter((q) => q.kind === 'ladder' && q.state === 'approach' && !q.carrierIds.some((id) => alive(g.invaders.find((u) => u.id === id))));
      check('H5', !lost.length, `${lost.length} ladders with nobody at them`);
    }
    damageInvader(g, s, 1e6, 'defender_longbowman');
    check('H4', !alive(s), 'the third time, and it stands');
  }
  told.push(`stands at ${[...new Set(took)].join(' ')}`);
}

if (does('hern')) {
  const g = G.createGame({ castleId: castle, difficultyId: 'siege', directorId: 'hern', seed: 11, garrison: 'ready' });
  const Z = g.castle.zones.filter((z) => (z.guardPts || []).length), born = new Map(), N = { calls: 0, runs: 0, foot: 0, stone: 0, most: 0, lost: 0 };
  g.events.on('huntCalled', () => N.calls++); g.events.on('stagRuns', () => N.runs++); g.events.on('hernOnFoot', () => N.foot++);
  let k = 0;
  for (let t = 0; t < 330 && g.phase === 'playing'; t += DT) {
    for (const q of g.keeps) q.hp = q.maxHp;
    g.keepHp = g.keepMaxHp; g.commander.hp = g.commander.maxHp;
    if (k++ % 45 === 0 && g.gold > 90) { const z = Z[(k / 45 | 0) % Z.length], q = z.guardPts[k % z.guardPts.length]; Object.assign(g.commander, { x: q.x, y: q.y, layer: z.layer, zoneId: z.id }); tryStation(g, ['defender_longbowman', 'defender_shieldbearer', 'defender_halberdier'][(k / 45 | 0) % 3]); }
    STEP.stepGameSeconds(g, DT);
    N.most = Math.max(N.most, stags(g).length);
    for (const u of [...g.invaders]) {
      if (!born.has(u.id)) born.set(u.id, g.time);
      if (alive(u) && g.time - born.get(u.id) > 40 && !u.cfg.leads) damageInvader(g, u, 1e6, 'defender_longbowman');
      if (alive(u) && u.entered && u.layer === 0 && !u.climbing && !u.descending && !u.crumb && !u._fall && !u.routing && invaderSolidAt(g, u.x, u.y)) N.stone++;
    }
  }
  check('H6', N.calls >= 4 && N.most === 3, `${N.calls} calls, ${N.most} stags at most`);
  check('H6', N.foot === 1, `he got off ${N.foot} times`);
  check('H6', N.stone < 30, `${N.stone} steps in masonry`);
  check('H6', g.phase === 'victory', `the match ends in ${g.phase} at ${g.time | 0}`);
  told.push(`${N.calls} calls, ran ${N.runs} times, over at ${g.time | 0}`);
}

for (const f of [...new Set(fails)].slice(0, 12)) console.log(`  FAIL ${f}`);
console.log(`${castle} ${part || ''}: ${told.join(', ')}: ${fails.length ? `${fails.length} FAILED` : 'ok'}`);
process.exit(fails.length ? 1 : 0);
