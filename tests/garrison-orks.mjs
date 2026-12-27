// What the Ork garrison can do, one check each, headless:  node tests/garrison-orks.mjs
import { G, STEP, DEF, CONFIG, DT } from './lab/headless.mjs';
const O = (x) => `defender_ork_${x}`;
let bad = 0;
const ok = (name, yes, note = '') => { if (!yes) bad++; console.log(`${yes ? 'ok  ' : 'FAIL'} ${name}${note !== '' ? `  (${note})` : ''}`); };
const war = (castleId = 'stonekeep', seed = 5) => {
  const g = G.createGame({ castleId, difficultyId: 'siege', directorId: 'ironmaw', seed, defenderRace: 'ork' });
  g.director.update = () => {}; // (nobody comes but those a check calls)
  return g;
};
const run = (g, s, each) => { for (let t = 0; t < s; t += DT) { STEP.stepGameSeconds(g, DT); if (each) each(g); } };
const post = (g, type, n = 1) => { for (let i = 0; i < n; i++) { g.gold = 9999; if (!DEF.tryStation(g, O(type))) return null; } return g.defenders.at(-1); };
/** An attacker of `type` in the yard beside defender d. */
const foe = (g, d, type = 'invader_knight', dx = 24) => {
  const u = g.spawnInvader(type, g.castle.approachRoads[0].id, 'assault');
  Object.assign(u, { x: d.x + dx, y: d.y, layer: d.layer, entered: true, inCourt: d.layer === 0 });
  return u;
};
const wall = (g) => { const z = g.castle.zones.find((q) => q.layer === 1), p = z.guardPts[0]; Object.assign(g.commander, { x: p.x, y: p.y, layer: 1, zoneId: z.id }); };

for (const type of ['troll', 'giant']) for (const c of ['stonekeep', 'ironcrag', 'riverwatch', 'emberhold', 'frostmarch', 'greyhorn']) {
  const g = war(c); wall(g);
  const d = post(g, type);
  run(g, 12);
  ok(`${type} called from a wall of ${c} stands in the yard`, d && d.postLayer === 0 && d.layer === 0 && !d.route.length);
}
{ const g = war(), d = post(g, 'troll'); run(g, 6); d.hp = 100; run(g, 5); ok('the Troll grows back', Math.abs(d.hp - 145) < 3, Math.round(d.hp)); }
{ const g = war(), d = post(g, 'savage'); run(g, 6); d.hp = d.maxHp * 0.25; run(g, 0.1); ok('a Savage Ork strikes faster when hurt', d.rage > 1.5, d.rage.toFixed(2)); }
{ const g = war(), d = post(g, 'forest_goblin'); run(g, 6); const u = foe(g, d, 'ork_giant', 90), hp = u.hp; let p = 0; run(g, 4, () => { p = Math.max(p, u.poisonT || 0); }); ok('a Forest Goblin poisons', p > 3 && u.hp < hp, `${Math.round(hp - u.hp)} lost`); }
{ const g = war(), d = post(g, 'shaman'); const b = post(g, 'boyz'); run(g, 6); d.postX = b.x + 40; d.postY = b.y; d.x = d.postX; d.y = b.y; const u = foe(g, b, 'ork_giant', 30); let r = 1; run(g, 10, () => { u.hp = 900; r = Math.max(r, b.rage); }); ok('a Shaman rouses those round him', r >= 1.3, r); }
{ const g = war(), d = post(g, 'giant'); run(g, 8); const us = [22, 30, 38].map((x) => foe(g, d, 'invader_raider', x)); us.forEach((u) => { u.hp = u.maxHp = 400; }); run(g, 3); ok('the Giant stomps more than one', us.filter((u) => u.hp < 400).length > 1); const v = foe(g, d, 'invader_raider', 60 * d.facing); v.hp = 65; d.hp = 0.1; G.damageInvader(g, us[0], 1); const { damageDefender } = await import('../js/sim/combat.js'); damageDefender(g, d, 50, 'invader_knight'); ok('... and falls on the enemy', v.state === 'death'); }
{ const g = war(), d = post(g, 'black'); const { damageDefender } = await import('../js/sim/combat.js'); const h = d.hp; damageDefender(g, d, 100, 'invader_archer'); const a = h - d.hp; damageDefender(g, d, 100, 'invader_knight'); ok('Black Ork armour', Math.round(a) === 55 && Math.round(h - a - d.hp) === 80, `${Math.round(a)} from an arrow, ${Math.round(h - a - d.hp)} from a blade`); }
{ const g = war(), d = post(g, 'mason'), s = g.castle.segments[0]; G.devDamageSegment(g, s.id, 1e6); run(g, 45); ok('the Scrap Mason closes a breach', !g.breached.has(s.id), `wall at ${Math.round(g.segmentHp[s.id])}`); }
{ const g = G.createGame({ castleId: 'greyhorn', difficultyId: 'siege', directorId: 'ironmaw', seed: 1, garrison: 'ready', defenderRace: 'ork' }); ok('Greyhorn opens with orks on the walls', g.defenders.length > 18 && g.defenders.every((d) => d.type.includes('_ork_')), g.defenders.length); }
{
  const play = () => { const g = G.createGame({ castleId: 'emberhold', difficultyId: 'siege', directorId: 'gorgrak', seed: 9, defenderRace: 'ork' }); let i = 0; run(g, 45, () => { if (g.tick % 200 === 0) { g.gold += 200; DEF.tryStation(g, CONFIG.GARRISONS.ork.order[i++ % 9]); } }); return JSON.stringify([...g.defenders, ...g.invaders].map((u) => [u.id, u.x, u.y, u.hp])); };
  ok('the same match plays out the same twice', play() === play());
}
process.exit(bad ? 1 : 0);
