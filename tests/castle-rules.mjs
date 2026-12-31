// What is an army's own about the castle it holds (js/sim/castleRules.js), headless:  node tests/castle-rules.mjs
import { G, STEP, DEF, CASTLES, CONFIG, DT } from './lab/headless.mjs';
import { damageSegment } from '../js/sim/combat.js';
import { touch } from '../js/sim/collapse.js';
const IDS = CASTLES.CASTLE_LIST.map((c) => c.id), SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
let bad = 0;
const ok = (name, off, note = '') => { const yes = Array.isArray(off) ? !off.length : off; if (!yes) bad++; console.log(`${yes ? 'ok  ' : 'FAIL'} ${name}${note !== '' || (Array.isArray(off) && off.length) ? `  (${note}${Array.isArray(off) ? off.slice(0, 5).join('; ') : ''})` : ''}`); };
const war = (race, castleId = 'stonekeep', seed = 5, more = {}) => { const g = G.createGame({ castleId, difficultyId: 'siege', directorId: 'ironmaw', seed, defenderRace: race, ...more }); g.director.update = () => {}; return g; };
const run = (g, s, each) => { for (let t = 0; t < s; t += DT) { STEP.stepGameSeconds(g, DT); if (each) each(g); } };
const plain = Object.fromEntries(IDS.map((c) => [c, war('human', c)])), full = (c, id) => plain[c].segmentById.get(id).maxHp;
const S = CONFIG.WORLD_SPEED;

// ---- everybody else's castle is as it was
{ const off = []; for (const race of ['human', 'undead', 'dwarf', 'lily', 'drowned']) for (const c of IDS) { const g = war(race, c); if (g.breached.size || Object.keys(g.patched).length || g.gold !== CONFIG.START_GOLD || g.castle.segments.some((s) => s.maxHp !== CASTLES.getCastle(c).segments.find((q) => q.id === s.id).maxHp || g.segmentHp[s.id] !== s.maxHp)) off.push(`${race} ${c}`); } ok('the other armies hold a castle that is whole and as strong as ever', off); }

// ---- the Orks
{ const R = CONFIG.GARRISONS.ork.castle, off = [], seen = new Set();
  for (const c of IDS) for (const seed of SEEDS) {
    const g = war('ork', c, seed), open = [...g.breached].map((id) => g.segmentById.get(id)), shut = Object.keys(g.patched).map((id) => g.segmentById.get(id)), all = [...open, ...shut], say = (t) => off.push(`${c} ${seed}: ${t}`);
    seen.add(`${c} ${all.map((s) => s.id).join()}`);
    if (open.filter((s) => s.kind === 'tower').length !== R.ruins.towers || open.filter((s) => s.kind === 'wall').length !== R.ruins.open || shut.length !== R.ruins.planks) say(`down ${open.map((s) => s.id)}, shut ${shut.map((s) => s.id)}`);
    if (all.some((s) => s.kind === 'gate' || s.inner)) say('a gate');
    if (all.some((s) => all.some((o) => touch(s, o)))) say('two side by side');
    if (shut.some((s) => g.segmentHp[s.id] !== s.maxHp * R.ruins.left)) say('planks of another strength');
    if (g.gold !== CONFIG.START_GOLD + R.gold) say(`gold ${g.gold}`);
    const towers = g.castle.plan.towers.length - g.castle.towers.length; if (towers !== R.ruins.towers) say(`${towers} towers gone`);
    if (g.stats.breaches) say('counted as breaches');
  }
  ok(`Orks begin with ${R.ruins.towers} tower down, ${R.ruins.open} stretch open, ${R.ruins.planks} shut with planks, on every castle`, off); ok('... others every siege', seen.size > IDS.length * SEEDS.length * 0.7, `${seen.size} of ${IDS.length * SEEDS.length}`); }
{ const a = war('ork', 'emberhold', 3), b = war('ork', 'emberhold', 3); ok('... the same ones for the same seed', [...a.breached].join() === [...b.breached].join() && Object.keys(a.patched).join() === Object.keys(b.patched).join()); }
{ const off = []; for (const c of IDS) { const g = war('ork', c, 2), n = g.breached.size; g.gold = 9999; for (let i = 0; i < 3; i++) DEF.tryStation(g, 'defender_ork_mason'); run(g, 240); if (g.breached.size) off.push(`${c}: ${[...g.breached].join()} still open of ${n}`); } ok('... and masons can close and raise all of it', off); }
{ const off = []; for (const c of IDS) for (const seed of [1, 2]) { const g = war('ork', c, seed, { garrison: 'ready' }); const lost = g.defenders.filter((d) => d.layer === 1 && [...g.breached].some((id) => { const s = g.segmentById.get(id); return d.x > s.x + 14 && d.x < s.x + s.w - 14 && d.y > s.y + 14 && d.y < s.y + s.h - 14; })); if (lost.length) off.push(`${c} ${seed}: ${lost.length}`); } ok('... a garrison that is there from the start does not stand on air', off); }

// ---- the Dynasty
{ const R = CONFIG.GARRISONS.tomb.castle, off = [], sealed = [];
  for (const c of IDS) { const g = war('tomb', c); for (const s of g.castle.segments) { if (s.sealed) { sealed.push(c); if (s.kind !== 'wall') off.push(`${c}: still a gate`); continue; } if (s.maxHp !== Math.round(full(c, s.id) * R.wall) || g.segmentHp[s.id] !== s.maxHp) off.push(`${c} ${s.id}: ${s.maxHp}`); } if (!g.castle.segments.some((s) => s.kind === 'gate')) off.push(`${c}: no gate left`); }
  ok('Dynasty walls, gates and towers are a quarter stronger', off); ok('... the north gate is sealed where there is another', sealed.join() === 'stonekeep,emberhold,frostmarch', sealed.join()); }
{ // the same mason at the same gap, with the rule and without
  const time = (slow) => { const own = CONFIG.GARRISONS.tomb.castle; CONFIG.GARRISONS.tomb.castle = slow ? own : undefined; const g = war('tomb'), s = g.castle.segments.find((q) => q.id === 'S520'); g.gold = 9999; Object.assign(g.commander, { x: 540, y: 440 }); DEF.tryStation(g, 'defender_tomb_mason'); run(g, 12); damageSegment(g, s.id, 1e6); let a = 0, b = 0; run(g, 160, () => { if (!a && g.rebuildProgress[s.id] > 0) a = g.time; if (!b && !g.breached.has(s.id)) b = g.time; }); CONFIG.GARRISONS.tomb.castle = own; return b && b - a; };
  const quick = time(false), slow = time(true); ok('... and a fallen stretch takes about twice as long to close', quick > 0 && slow / quick > 1.7 && slow / quick < 2.4, `${quick.toFixed(1)} -> ${slow.toFixed(1)} s`); }

// ---- the Wood
{ const { wall, heal } = CONFIG.GARRISONS.grove.castle, off = []; for (const c of IDS) { const g = war('grove', c); for (const s of g.castle.segments) if (s.maxHp !== Math.round(full(c, s.id) * wall)) off.push(`${c} ${s.id}`); } ok('Wood walls, gates and towers are a fifth weaker', off);
  const g = war('grove'), s = g.castle.segments.find((q) => q.id === 'S520'); damageSegment(g, s.id, s.maxHp * 0.5); const h = g.segmentHp[s.id];
  run(g, heal.after * S - 0.5); ok('... a struck one waits', g.segmentHp[s.id] === h); run(g, 0.5 + 20 * S); const got = (g.segmentHp[s.id] - h) / s.maxHp; ok('... then grows back', Math.abs(got - 20 * heal.rate) < 0.01, got.toFixed(3));
  damageSegment(g, s.id, 1); const k = g.segmentHp[s.id]; run(g, heal.after * S - 0.5); ok('... and waits again after the next blow', g.segmentHp[s.id] === k); run(g, 300); ok('... up to its full strength, no more', g.segmentHp[s.id] === s.maxHp);
  damageSegment(g, s.id, 1e6); run(g, 120); ok('... what has fallen stays down', g.breached.has(s.id) && g.segmentHp[s.id] === 0); }

// ---- a whole siege each
{ const off = [], play = (race, c) => { const g = G.createGame({ castleId: c, difficultyId: 'siege', directorId: 'gorgrak', seed: 9, defenderRace: race }), order = CONFIG.GARRISONS[race].order; let i = 0; run(g, 90, () => { if (g.tick % 240 === 0) { g.gold += 100; DEF.tryStation(g, order[i++ % order.length]); } }); return [g.gold, g.keepHp, g.stats.slain, g.breached.size, ...g.castle.segments.map((s) => g.segmentHp[s.id])].join(); };
  for (const race of ['ork', 'tomb', 'grove']) for (const c of ['stonekeep', 'greyhorn']) if (play(race, c) !== play(race, c)) off.push(`${race} ${c}`); ok('the same siege plays out the same twice', off); }
console.log(bad ? `${bad} FAILED` : 'ALL CASTLE RULES HOLD'); process.exit(bad ? 1 : 0);
