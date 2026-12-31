// What is an army's own about the castle it holds (js/sim/castleRules.js), headless:  node tests/castle-rules.mjs [only=rest|ork|tomb|grove|undead|dwarf|lily|drowned|siege]
import { G, STEP, DEF, CASTLES, CONFIG, DT } from './lab/headless.mjs';
import { damageDefender, damageSegment } from '../js/sim/combat.js';
import { touch } from '../js/sim/collapse.js';
import { inGap } from '../js/sim/holdGap.js';
const IDS = CASTLES.CASTLE_LIST.map((c) => c.id), SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const ONLY = (process.argv.find((a) => a.startsWith('only=')) || '').slice(5), want = (part) => !ONLY || ONLY === part;
let bad = 0;
const ok = (name, off, note = '') => { const yes = Array.isArray(off) ? !off.length : off; if (!yes) bad++; console.log(`${yes ? 'ok  ' : 'FAIL'} ${name}${note !== '' || (Array.isArray(off) && off.length) ? `  (${note}${Array.isArray(off) ? off.slice(0, 5).join('; ') : ''})` : ''}`); };
const war = (race, castleId = 'stonekeep', seed = 5, more = {}) => { const g = G.createGame({ castleId, difficultyId: 'siege', directorId: 'ironmaw', seed, defenderRace: race, ...more }); g.director.update = () => {}; return g; };
const run = (g, s, each) => { for (let t = 0; t < s; t += DT) { STEP.stepGameSeconds(g, DT); if (each) each(g); } };
const plain = Object.fromEntries(IDS.map((c) => [c, war('human', c)])), full = (c, id) => plain[c].segmentById.get(id).maxHp;
const S = CONFIG.WORLD_SPEED;

// ---- everybody else's castle is as it was
if (want('rest')) { const off = []; for (const race of ['human']) for (const c of IDS) { const g = war(race, c); if (g.breached.size || Object.keys(g.patched).length || g.gold !== CONFIG.START_GOLD || g.castle.segments.some((s) => s.maxHp !== CASTLES.getCastle(c).segments.find((q) => q.id === s.id).maxHp || g.segmentHp[s.id] !== s.maxHp)) off.push(`${race} ${c}`); } ok('the Castle Garrison holds a castle that is whole and as strong as ever', off); }

// ---- the Orks
if (want('ork')) { const R = CONFIG.GARRISONS.ork.castle, off = [], seen = new Set();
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
if (want('ork')) { const a = war('ork', 'emberhold', 3), b = war('ork', 'emberhold', 3); ok('... the same ones for the same seed', [...a.breached].join() === [...b.breached].join() && Object.keys(a.patched).join() === Object.keys(b.patched).join()); }
if (want('ork')) { const off = []; for (const c of IDS) { const g = war('ork', c, 2), n = g.breached.size; g.gold = 9999; for (let i = 0; i < 3; i++) DEF.tryStation(g, 'defender_ork_mason'); run(g, 240); if (g.breached.size) off.push(`${c}: ${[...g.breached].join()} still open of ${n}`); } ok('... and masons can close and raise all of it', off); }
if (want('ork')) { const off = []; for (const c of IDS) for (const seed of [1, 2]) { const g = war('ork', c, seed, { garrison: 'ready' }); const lost = g.defenders.filter((d) => d.layer === 1 && [...g.breached].some((id) => { const s = g.segmentById.get(id); return d.x > s.x + 14 && d.x < s.x + s.w - 14 && d.y > s.y + 14 && d.y < s.y + s.h - 14; })); if (lost.length) off.push(`${c} ${seed}: ${lost.length}`); } ok('... a garrison that is there from the start does not stand on air', off); }

// ---- the Dynasty
if (want('tomb')) { const R = CONFIG.GARRISONS.tomb.castle, off = [], sealed = [];
  for (const c of IDS) { const g = war('tomb', c); for (const s of g.castle.segments) { if (s.sealed) { sealed.push(c); if (s.kind !== 'wall') off.push(`${c}: still a gate`); continue; } if (s.maxHp !== Math.round(full(c, s.id) * R.wall) || g.segmentHp[s.id] !== s.maxHp) off.push(`${c} ${s.id}: ${s.maxHp}`); } if (!g.castle.segments.some((s) => s.kind === 'gate')) off.push(`${c}: no gate left`); }
  ok('Dynasty walls, gates and towers are a quarter stronger', off); ok('... the north gate is sealed where there is another', sealed.join() === 'stonekeep,emberhold,frostmarch', sealed.join()); }
if (want('tomb')) { // the same mason at the same gap, with the rule and without
  const time = (slow) => { const own = CONFIG.GARRISONS.tomb.castle; CONFIG.GARRISONS.tomb.castle = slow ? own : undefined; const g = war('tomb'), s = g.castle.segments.find((q) => q.id === 'S520'); g.gold = 9999; Object.assign(g.commander, { x: 540, y: 440 }); DEF.tryStation(g, 'defender_tomb_mason'); run(g, 12); damageSegment(g, s.id, 1e6); let a = 0, b = 0; run(g, 160, () => { if (!a && g.rebuildProgress[s.id] > 0) a = g.time; if (!b && !g.breached.has(s.id)) b = g.time; }); CONFIG.GARRISONS.tomb.castle = own; return b && b - a; };
  const quick = time(false), slow = time(true); ok('... and a fallen stretch takes about twice as long to close', quick > 0 && slow / quick > 1.7 && slow / quick < 2.4, `${quick.toFixed(1)} -> ${slow.toFixed(1)} s`); }

// ---- the Wood
if (want('grove')) { const { wall, heal } = CONFIG.GARRISONS.grove.castle, off = []; for (const c of IDS) { const g = war('grove', c); for (const s of g.castle.segments) if (s.maxHp !== Math.round(full(c, s.id) * wall)) off.push(`${c} ${s.id}`); } ok('Wood walls, gates and towers are a fifth weaker', off);
  const g = war('grove'), s = g.castle.segments.find((q) => q.id === 'S520'); damageSegment(g, s.id, s.maxHp * 0.5); const h = g.segmentHp[s.id];
  run(g, heal.after * S - 0.5); ok('... a struck one waits', g.segmentHp[s.id] === h); run(g, 0.5 + 20 * S); const got = (g.segmentHp[s.id] - h) / s.maxHp; ok('... then grows back', Math.abs(got - 20 * heal.rate) < 0.01, got.toFixed(3));
  damageSegment(g, s.id, 1); const k = g.segmentHp[s.id]; run(g, heal.after * S - 0.5); ok('... and waits again after the next blow', g.segmentHp[s.id] === k); run(g, 300); ok('... up to its full strength, no more', g.segmentHp[s.id] === s.maxHp);
  damageSegment(g, s.id, 1e6); run(g, 120); ok('... what has fallen stays down', g.breached.has(s.id) && g.segmentHp[s.id] === 0); }

// ---- the Undead
if (want('undead')) { const R = CONFIG.GARRISONS.undead.castle, off = [], sizes = {}, dead = (g, s) => g.defenders.filter((d) => d.gate?.dead && d.gate.id === s.id && d.state !== 'death'), still = (g) => Object.assign(g.commander, { x: g.castle.keep.x, y: g.castle.keep.y + g.castle.keep.h + 30 });
  for (const c of IDS) for (const { id } of war('undead', c).castle.segments) {
    const g = war('undead', c), s = g.segmentById.get(id), say = (t) => off.push(`${c} ${id}: ${t}`);
    if (s.maxHp !== Math.round(full(c, id) * R.wall)) say(`${s.maxHp}`);
    if (s.inner) continue;
    still(g); damageSegment(g, id, 1e6); run(g, R.dead.after + 1);
    const up = dead(g, s), at = up.map((d) => [d.x, d.y]); (sizes[s.corner ? 'corner' : s.kind] ||= new Set()).add(up.length);
    if (up.length < 2 || up.length > R.dead.most) say(`${up.length} up`);
    if (up.some((d) => !inGap(s, d.x, d.y, 0))) say('one outside the gap');
    if (up.some((a) => up.some((b) => a !== b && Math.hypot(a.x - b.x, a.y - b.y) < R.dead.apart * 0.7))) say('two in one place');
    run(g, 5); if (dead(g, s).some((d, i) => d.x !== at[i][0] || d.y !== at[i][1])) say('one has walked');
  }
  ok('Undead walls are weaker, and in every stretch that falls the dead stand up, inside the gap and spread along it, and stay there', off, Object.entries(sizes).map(([k, v]) => `${k} ${[...v].sort().join('/')}`).join(', ') + ' ');
  const g = war('undead'), s = g.segmentById.get('S520'); g.gold = 9999; still(g); damageSegment(g, s.id, 1e6); run(g, 4); const n = dead(g, s).length;
  DEF.tryStation(g, 'defender_undead_gravedigger'); let begun = 0, gone = 0, left = 0; run(g, 60, () => { const k = dead(g, s).length; if (!begun && g.rebuildProgress[s.id] > 0) begun = g.time; if (g.breached.has(s.id) ? k !== n : k) left++; if (!gone && !k) gone = g.time; });
  ok('... while a Gravedigger works on it, and till it is shut: then all of them are stones again', begun && gone > begun && !left && !g.breached.has(s.id) && !dead(g, s).length, `${n} stood`);
  damageSegment(g, s.id, 1e6); let again = 0; run(g, 3, () => { again = Math.max(again, dead(g, s).length); }); ok('... and every time it falls they stand up again', again === n, again);
  const f = war('undead'), q = f.segmentById.get('S520'), foes = []; still(f); damageSegment(f, q.id, 1e6); run(f, 3); const men = dead(f, q); // six knights come through that gap
  for (let i = 0; i < 6; i++) { const u = f.spawnInvader('invader_knight', f.castle.approachRoads[0].id, 'assault'); Object.assign(u, { x: q.x + 10 + i * 12, y: q.y + q.h + 34, layer: 0, entered: true, inCourt: false }); foes.push(u); }
  let past = 0, first = 0; run(f, 40, () => { if (!first && men.some((d) => d.hp < d.maxHp)) first = f.time; past = Math.max(past, foes.filter((u) => u.state !== 'death' && u.y < q.y - 4 && men.some((d) => d.state !== 'death')).length); });
  const cut = men.filter((d) => d.state === 'death').length, slain = foes.filter((u) => u.state === 'death' || u.remove).length; ok('... those who come through have to fight them', first > 0 && (cut || slain), `${slain} of 6 knights slain, ${cut} of ${men.length} dead cut down, ${past} got past while they stood`); }

// ---- the Dwarfs
if (want('dwarf')) { const R = CONFIG.GARRISONS.dwarf.castle, off = [], hp = [];
  { const g = war('dwarf'); if (g.gold !== CONFIG.START_GOLD + R.gold) off.push(`gold ${g.gold}`); }
  for (const c of IDS) for (const kind of ['wall', 'tower', 'gate']) { const g = war('dwarf', c), near = (q) => Math.hypot(q.entryPoint.x - g.commander.x, q.entryPoint.y - g.commander.y), s = g.castle.segments.filter((q) => q.kind === kind && !q.inner).sort((a, b) => near(a) - near(b))[0], was = s.maxHp; if (c === 'greyhorn' && kind === 'gate') continue; // (its yard is not the one the masons are called to)
    g.gold = 9999; for (let i = 0; i < 3; i++) DEF.tryStation(g, 'defender_dwarf_mason'); run(g, 6);
    for (let n = 1; n <= 3; n++) { damageSegment(g, s.id, 1e6); for (let t = 0; t < 40 && (g.breached.has(s.id) || g.patched[s.id]); t++) run(g, 10); const want = Math.round(was * (1 + Math.min(n, R.better.most) * R.better.by)); if (Math.abs(s.maxHp - want) > 1 || g.segmentHp[s.id] < s.maxHp * 0.99) off.push(`${c} ${s.id} time ${n}: ${g.segmentHp[s.id]} of ${s.maxHp}, not ${want}`); if (c === 'stonekeep' && kind === 'wall') hp.push(s.maxHp); } }
  ok('Dwarfs begin with less gold, and what fell and is whole again is stronger, twice at most, on every castle', off, `${hp.join()} `); }

// ---- the Lily
if (want('lily')) { const R = CONFIG.GARRISONS.lily.castle, off = [];
  for (const c of IDS) for (const s of war('lily', c).castle.segments) { const t = s.kind === 'tower' || s.takes?.tower; if (s.maxHp !== (t ? Math.round(full(c, s.id) * R.tower) : full(c, s.id))) off.push(`${c} ${s.id}: ${s.maxHp}`); }
  ok('Lily towers are a quarter weaker, and nothing else is', off);
  const g = war('lily'), t = g.castle.towers[0], tw = g.castle.segments.find((s) => s.takes?.tower === t.id), hurt = (d) => { d.ward = 0; d.hp = d.maxHp; damageDefender(g, d, 50, null); const n = d.maxHp - d.hp; d.hp = d.maxHp; return Math.round(n * 10) / 10; };
  g.gold = 9999; DEF.tryStation(g, 'defender_lily_knight'); const d = g.defenders.at(-1), put = (r) => Object.assign(d, { x: t.x + r, y: t.y }); put(R.banners.reach + 4); const away = hurt(d); put(R.banners.reach - 4); const near = hurt(d);
  ok('... a banner shields who is near it, and nobody further off', near === 40 && away === 50, `${near} of ${away}`);
  damageSegment(g, tw.id, 1e6); put(60); ok('... it falls with its tower', hurt(d) === 50); g.defenders = []; DEF.tryStation(g, 'defender_lily_mason'); let shut = 0, back = 0; const flies = () => g.castle.towers.some((q) => q.id === t.id && !q.timber);
  run(g, 400, () => { if (!shut && !g.breached.has(tw.id)) { shut = g.time; if (flies()) shut = -1; } if (!back && flies()) back = g.time; }); ok('... and flies again when the tower is stone again, not before', shut > 0 && back > shut, `shut ${shut.toFixed(0)} s, back ${back.toFixed(0)} s`); }

// ---- the Black Court
if (want('drowned')) { const R = CONFIG.GARRISONS.drowned.castle, off = []; for (const c of IDS) for (const s of war('drowned', c).castle.segments) if (s.maxHp !== Math.round(full(c, s.id) * R.wall)) off.push(`${c} ${s.id}`); ok('Court walls, gates and towers are weaker', off);
  const climb = (race, type, director = 'skabnatch') => { const g = G.createGame({ castleId: 'stonekeep', difficultyId: 'siege', directorId: director, seed: 4, defenderRace: race }), out = {}; const seen = new Map(); run(g, 150, () => { g.keepHp = g.keepMaxHp; for (const k of g.keeps) k.hp = k.maxHp; g.commander.hp = g.commander.maxHp; Object.assign(g.commander, { x: 640, y: 440, layer: 0 }); for (const u of g.invaders) { const w = seen.get(u.id); if (w && w.up && !u.climbing && u.layer === 1 && u.state !== 'death') { const k = w.tower ? 'tower' : 'ladder'; (out[k] ||= []).push((w.hp - u.hp) / u.maxHp); } const s = u.ladderId && g.siegeById.get(u.ladderId); seen.set(u.id, { up: !!u.climbing, hp: u.hp, tower: !!s && s.kind === 'tower' }); } }); return out; };
  const mean = (a) => (a && a.length ? a.reduce((x, y) => x + y, 0) / a.length : -1), a = climb('drowned'), b = climb('human');
  ok('... who comes over them by ladder loses a quarter of his health', a.ladder?.length > 3 && Math.min(...a.ladder) >= 0.249 && mean(a.ladder) < 0.3 && mean(b.ladder) < 0.05, `${a.ladder?.length} men: ${mean(a.ladder).toFixed(3)}; from a castle without blades ${mean(b.ladder).toFixed(3)}`);
  const T = ['gorgrak', 'ironmaw', 'vesper'].flatMap((d) => climb('drowned', 'x', d).tower || []); ok('... and who comes by siege tower none', T.length > 3 && mean(T) < 0.05, `${T.length} men: ${mean(T).toFixed(3)}`); }

// ---- a whole siege each
if (want('siege')) { const off = [], play = (race, c) => { const g = G.createGame({ castleId: c, difficultyId: 'siege', directorId: 'gorgrak', seed: 9, defenderRace: race }), order = CONFIG.GARRISONS[race].order; let i = 0; run(g, 90, () => { if (g.tick % 240 === 0) { g.gold += 100; DEF.tryStation(g, order[i++ % order.length]); } }); return [g.gold, g.keepHp, g.stats.slain, g.breached.size, ...g.castle.segments.map((s) => g.segmentHp[s.id])].join(); };
  for (const race of ['ork', 'tomb', 'grove', 'undead', 'dwarf', 'lily', 'drowned']) for (const c of ['stonekeep', 'greyhorn']) if (play(race, c) !== play(race, c)) off.push(`${race} ${c}`); ok('the same siege plays out the same twice', off); }
console.log(bad ? `${bad} FAILED` : 'ALL CASTLE RULES HOLD'); process.exit(bad ? 1 : 0);
