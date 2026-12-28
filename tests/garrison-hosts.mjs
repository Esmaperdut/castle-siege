// What the Undead, dwarf and Lily garrisons can do, one check each, headless:  node tests/garrison-hosts.mjs
import { G, STEP, DEF, CONFIG, DT } from './lab/headless.mjs';
import { damageDefender, damageInvader, fireProjectile } from '../js/sim/combat.js';
let bad = 0;
const ok = (name, yes, note = '') => { if (!yes) bad++; console.log(`${yes ? 'ok  ' : 'FAIL'} ${name}${note !== '' ? `  (${note})` : ''}`); };
const war = (race, castleId = 'stonekeep', seed = 5) => {
  const g = G.createGame({ castleId, difficultyId: 'siege', directorId: 'ironmaw', seed, defenderRace: race });
  g.director.update = () => {}; // (nobody comes but those a check calls)
  return g;
};
const run = (g, s, each) => { for (let t = 0; t < s; t += DT) { STEP.stepGameSeconds(g, DT); if (each) each(g); } };
const post = (g, type) => { g.gold = 9999; return DEF.tryStation(g, `defender_${g.defenderRace}_${type}`) ? g.defenders.at(-1) : null; };
/** An attacker of `type` beside defender d. */
const foe = (g, d, type = 'invader_knight', dx = 24) => {
  const u = g.spawnInvader(type, g.castle.approachRoads[0].id, 'assault');
  Object.assign(u, { x: d.x + dx, y: d.y, layer: d.layer, entered: true, inCourt: d.layer === 0 });
  return u;
};
/** The Commander goes off to the far wall, so that every blow is the one under test. */
const alone = (g, d) => { const z = g.castle.zones.filter((q) => q.layer === 1), p = z.flatMap((q) => q.guardPts.map((r) => ({ ...r, z: q.id }))).sort((a, b) => Math.hypot(b.x - d.x, b.y - d.y) - Math.hypot(a.x - d.x, a.y - d.y))[0]; Object.assign(g.commander, { x: p.x, y: p.y, layer: 1, zoneId: p.z }); };
const wall = (g) => { const z = g.castle.zones.find((q) => q.layer === 1), p = z.guardPts[0]; Object.assign(g.commander, { x: p.x, y: p.y, layer: 1, zoneId: z.id }); };
const CASTLES = ['stonekeep', 'ironcrag', 'riverwatch', 'emberhold', 'frostmarch', 'greyhorn'];

for (const race of ['undead', 'dwarf', 'lily']) {
  const order = CONFIG.GARRISONS[race].order;
  for (const type of order.filter((t) => CONFIG.DEFENDERS[t].yard)) {
    const off = CASTLES.filter((c) => { const g = war(race, c); wall(g); const d = post(g, type.split('_').pop()); run(g, 12); return !(d && d.postLayer === 0 && d.layer === 0 && !d.route.length); });
    ok(`${type} called from a wall stands in the yard of every castle`, !off.length, off.join());
  }
  { const g = war(race), b = order.find((t) => CONFIG.DEFENDERS[t].repair).split('_').pop(); post(g, b); const s = g.castle.segments[0]; G.devDamageSegment(g, s.id, 1e6); run(g, 50); ok(`${race}: the ${b} closes a breach`, !g.breached.has(s.id), Math.round(g.segmentHp[s.id])); }
  { const g = G.createGame({ castleId: 'greyhorn', difficultyId: 'siege', directorId: 'ironmaw', seed: 1, garrison: 'ready', defenderRace: race }); ok(`Greyhorn opens with ${race} on the walls`, g.defenders.length > 15 && g.defenders.every((d) => d.type.includes(`_${race}_`)), g.defenders.length); }
  const play = () => { const g = G.createGame({ castleId: 'emberhold', difficultyId: 'siege', directorId: 'gorgrak', seed: 9, defenderRace: race }); let i = 0; run(g, 60, () => { if (g.tick % 200 === 0) { g.gold += 200; DEF.tryStation(g, order[i++ % order.length]); } }); return JSON.stringify([...g.defenders, ...g.invaders].map((u) => [u.id, u.x, u.y, u.hp])); };
  ok(`${race}: the same match plays out the same twice`, play() === play());
}

// the Undead
{ const g = war('undead'), d = post(g, 'swordsman'); run(g, 6); alone(g, d); damageDefender(g, d, 999, 'invader_knight'); const fell = d.state === 'death'; run(g, 3); const lies = d.state === 'death'; run(g, 2.5); ok('a skeleton gets up once, at half health', fell && lies && d.state !== 'death' && !d.remove && Math.abs(d.hp - d.maxHp / 2) < 2, Math.round(d.hp)); damageDefender(g, d, 999, 'invader_knight'); run(g, 8); ok('... and not twice', !g.defenders.includes(d)); }
{ const g = war('undead'), d = post(g, 'zombie'); run(g, 6); alone(g, d); const u = foe(g, d, 'invader_raider'); u.hp = 5; const n = g.defenders.length; run(g, 4); const z = g.defenders.find((x) => x.lifeT > 0); ok('whoever a zombie kills joins you', u.state === 'death' || u.remove ? g.defenders.length === n + 1 && z && z.state !== 'death' : false, g.defenders.length - n); run(g, 24); ok('... for a while', g.defenders.length === n); }
{ const g = war('undead'), d = post(g, 'hulk'); run(g, 8); damageDefender(g, d, 5000, 'invader_knight'); run(g, 2); ok('the Hulk bursts into three zombies', g.defenders.filter((x) => x.lifeT > 0 && x.state !== 'death').length === 3); }
{ const g = war('undead'), d = post(g, 'archer'); run(g, 6); alone(g, d); const u = foe(g, d, 'ork_giant', 100); let c = 0; run(g, 4, () => { c = Math.max(c, u.chillT || 0); }); ok('a Barrow Bowman chills', c > 2, c.toFixed(1)); run(g, 0.1); d.remove = true; g.defenders.length = 0; run(g, 4); ok('... and it wears off', !(u.chillT > 0)); }
{ const g = war('undead'), d = post(g, 'wraith'); run(g, 6); alone(g, d); d.hp = 60; const us = [22, 28, 34].map((x) => foe(g, d, 'invader_raider', x)); us.forEach((u) => { u.hp = u.maxHp = 900; }); run(g, 3); ok('the Reaper takes three', us.filter((u) => u.hp < 900).length === 3); d.hp = 60; let up = 0, h0 = d.hp; run(g, 3, () => { up = Math.max(up, d.hp - h0); h0 = d.hp; }); ok('... and their life', up > 10, `+${Math.round(up)}`); const h = d.hp; damageDefender(g, d, 20, 'invader_archer'); ok('... and arrows pass through him', Math.abs(h - d.hp - 8) < 0.01); }
for (const [race, type] of [['undead', 'rider'], ['lily', 'tourney']]) {
  const g = war(race), d = post(g, type); run(g, 8); alone(g, d); d._runDist = 200; d._stillT = 0; const u = foe(g, d, 'ork_giant', 34); u.hp = u.maxHp = 5000; const hits = []; let h = u.hp;
  run(g, 4, () => { if (u.hp < h) hits.push(h - u.hp); h = u.hp; });
  ok(`the ${type}'s first blow after a gallop`, hits.length > 1 && Math.abs(hits[0] / hits[1] - 2.4) < 0.05, hits.map(Math.round).join());
}
for (const type of ['invader_raider', 'ork_giant', 'undead_zombie']) {
  const g = war('undead'), c = g.commander; run(g, 1); const u = foe(g, c, type, 26); u.hp = 5; run(g, 2.5);
  const d = g.defenders[0]; ok(`the Late King raises the ${type} he kills`, g.defenders.length === 1 && d.type === 'defender_undead_skeleton' && d.state !== 'death' && d.maxHp === 68, d && d.maxHp);
  run(g, 60); ok('... for good', g.defenders.length === 1 && d.hp === 68); damageDefender(g, d, 999, 'invader_knight'); run(g, 6); ok('... until he falls, once', !g.defenders.length);
}
{ const g = war('undead'), c = g.commander; run(g, 1); const u = foe(g, c, 'invader_raider', 26); u.hp = 5; damageInvader(g, u, 50, 'defender_undead_archer'); run(g, 2); ok('... but not one an arrow kills', !g.defenders.length); }
{ const g = war('dwarf'), c = g.commander; run(g, 1); const u = foe(g, c, 'invader_raider', 26); u.hp = 5; run(g, 2.5); ok('... and no other Commander does', !g.defenders.length); }
// the dwarfs
{ const g = war('dwarf'), d = post(g, 'berserker'); run(g, 6); alone(g, d); d.hp = d.maxHp * 0.25; run(g, 0.1); ok('an Oathless strikes faster when hurt', d.rage > 1.5, d.rage.toFixed(2)); }
{ const g = war('dwarf'), d = post(g, 'gunner'); run(g, 6); alone(g, d); const u = foe(g, d, 'ork_black', 60); const h = u.hp; damageInvader(g, u, 50, d.type); ok('no armour stops a Handgunner', Math.abs(h - u.hp - 50) < 0.01, h - u.hp); }
{ const g = war('dwarf'), d = post(g, 'miner'); run(g, 6); alone(g, d); const us = [40, 50, 60].map((x) => foe(g, d, 'invader_raider', x)); us.forEach((u) => { u.hp = u.maxHp = 900; u.cfg = { ...u.cfg, dmg: 0, speed: 0 }; }); fireProjectile(g, d, { x: d.x + 50, y: d.y, entity: null, kind: 'ground' }, 'powder', 32, { faction: 'defender', splash: 54, arc: 0.4 }); run(g, 0.6); ok('a keg hits everyone in it', us.every((u) => u.hp <= 868), us.map((u) => Math.round(u.hp)).join()); }
{ // (from the wall, as oil: in the yard he has his pick)
  const g = war('dwarf'), z = g.castle.zones.find((q) => q.id === 'wall_n'), o = g.castle.outerRect; Object.assign(g.commander, { x: z.guardPts[0].x, y: z.guardPts[0].y, layer: 1 });
  const d = post(g, 'miner'); run(g, 6); alone(g, d); d.oilCd = 0;
  const us = [-14, 0, 14].map((x) => Object.assign(foe(g, d, 'invader_raider', x), { y: o.y - 16, layer: 0, inCourt: false })); us.forEach((u) => { u.hp = u.maxHp = 900; });
  let k = false; run(g, 3, () => { k = k || g.projectiles.some((p) => p.kind === 'powder'); }); ok('the Powder Miner drops a keg on a crowd under his wall', d.layer === 1 && k);
}
{ const g = war('dwarf'), d = post(g, 'hammer'); run(g, 6); alone(g, d); const u = foe(g, d, 'invader_raider', 26); u.hp = u.maxHp = 5000; let far = 0; run(g, 6, () => { far = Math.max(far, Math.hypot(u.x - d.x, u.y - d.y)); }); ok('every third blow of a Hammer Guard throws his man back', far > 36, Math.round(far)); }
{ const g = war('dwarf'), d = post(g, 'ancestor'); run(g, 10); const h = d.hp; damageDefender(g, d, 100, 'invader_archer'); ok('a Stone Ancestor hardly feels arrows', Math.abs(h - d.hp - 40) < 0.01); }
// the Lily
{ const g = war('lily'), m = post(g, 'maiden'), d = post(g, 'footman'); run(g, 6); alone(g, d); alone(g, d); m.x = m.postX = d.x + 40; m.y = m.postY = d.y; const u = foe(g, d, 'invader_raider', 30); u.cfg = { ...u.cfg, dmg: 0 }; u.hp = 9000; let w = 0; run(g, 3, () => { w = Math.max(w, d.ward || 0); }); ok('a Maiden wards those round her', w === 50, w); d.ward = 40; const h = d.hp; damageDefender(g, d, 50, 'invader_knight'); ok('... and the ward takes the blow first', Math.abs(h - d.hp - 10) < 0.01 && !d.ward); }
{ const g = war('lily'); let d; for (let i = 0; i < 5; i++) d = post(g, 'peasant'); run(g, 8); alone(g, d); const u = foe(g, d, 'ork_giant', 22); u.hp = u.maxHp = 9000; const hits = new Set(); let h = u.hp; run(g, 5, () => { if (u.hp < h) hits.add((h - u.hp).toFixed(1)); h = u.hp; }); ok('peasants hit harder in a crowd', [...hits].some((x) => +x >= 10.7), [...hits].join()); }
process.exit(bad ? 1 : 0);
