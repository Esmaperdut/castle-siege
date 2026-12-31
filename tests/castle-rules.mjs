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
    if (all.some((s) => s.maxHp !== Math.round(full(c, s.id) * R.planks)) || shut.some((s) => g.segmentHp[s.id] !== s.maxHp)) say('planks of another strength');
    if (g.gold !== CONFIG.START_GOLD + R.gold) say(`gold ${g.gold}`);
    const towers = g.castle.plan.towers.length - g.castle.towers.length; if (towers !== R.ruins.towers) say(`${towers} towers gone`);
    if (g.stats.breaches) say('counted as breaches');
  }
  ok(`Orks begin with ${R.ruins.towers} tower down, ${R.ruins.open} stretch open, ${R.ruins.planks} shut with planks, on every castle`, off); ok('... others every siege', seen.size > IDS.length * SEEDS.length * 0.7, `${seen.size} of ${IDS.length * SEEDS.length}`); }
if (want('ork')) { const a = war('ork', 'emberhold', 3), b = war('ork', 'emberhold', 3); ok('... the same ones for the same seed', [...a.breached].join() === [...b.breached].join() && Object.keys(a.patched).join() === Object.keys(b.patched).join()); }
if (want('ork')) { const off = []; for (const c of IDS) { const g = war('ork', c, 2), n = g.breached.size; g.gold = 9999; for (let i = 0; i < 3; i++) DEF.tryStation(g, 'defender_ork_mason'); run(g, 240); if (g.breached.size) off.push(`${c}: ${[...g.breached].join()} still open of ${n}`); } ok('... and masons can close and raise all of it', off); }
if (want('ork')) { const off = []; for (const c of IDS) for (const seed of [1, 2]) { const g = war('ork', c, seed, { garrison: 'ready' }); const lost = g.defenders.filter((d) => d.layer === 1 && [...g.breached].some((id) => { const s = g.segmentById.get(id); return d.x > s.x + 14 && d.x < s.x + s.w - 14 && d.y > s.y + 14 && d.y < s.y + s.h - 14; })); if (lost.length) off.push(`${c} ${seed}: ${lost.length}`); } ok('... a garrison that is there from the start does not stand on air', off); }

if (want('ork')) { // what falls goes up in half the time, and stays of planks
  const own = CONFIG.GARRISONS.ork.castle, off = [], time = (rule, id) => { CONFIG.GARRISONS.ork.castle = rule ? { planks: own.planks, close: own.close } : undefined; const g = war('ork'), s = g.segmentById.get(id), was = s.maxHp; g.gold = 9999; Object.assign(g.commander, { x: 540, y: 440 }); DEF.tryStation(g, 'defender_ork_mason'); run(g, 12);
    let last = 0; for (let n = 1; n <= 2; n++) { damageSegment(g, id, 1e6); let a = 0, b = 0; run(g, 60, () => { if (!a && g.rebuildProgress[id] > 0) a = g.time; if (!b && !g.breached.has(id)) b = g.time; }); last = b && b - a; run(g, 100); if (rule && (s.maxHp !== Math.round(was * own.planks) || g.segmentHp[id] !== s.maxHp || g.patched[id] !== true)) off.push(`${id} time ${n}: ${g.segmentHp[id]} of ${s.maxHp}, ${g.patched[id]}`); } CONFIG.GARRISONS.ork.castle = own; return last; };
  const [q, p] = [time(false, 'tower_sw'), time(true, 'tower_sw')]; time(true, 'S520'); ok('... what falls is of planks from then on, however often', off); ok('... and goes up in half the time', p > 0 && q / p > 1.7 && q / p < 2.4, `${q.toFixed(1)} -> ${p.toFixed(1)} s`); }

// ---- the Dynasty
if (want('tomb')) { const R = CONFIG.GARRISONS.tomb.castle, off = [], sealed = [];
  for (const c of IDS) { const g = war('tomb', c); for (const s of g.castle.segments) { if (s.sealed) { sealed.push(c); if (s.kind !== 'wall') off.push(`${c}: still a gate`); continue; } if (s.maxHp !== Math.round(full(c, s.id) * R.wall) || g.segmentHp[s.id] !== s.maxHp) off.push(`${c} ${s.id}: ${s.maxHp}`); } if (!g.castle.segments.some((s) => s.kind === 'gate')) off.push(`${c}: no gate left`); }
  ok('Dynasty walls, gates and towers are a quarter stronger', off); ok('... the north gate is sealed where there is another', sealed.join() === 'stonekeep,emberhold,frostmarch', sealed.join()); }
if (want('tomb')) { // the same mason at the same gap, with the rule and without
  const time = (slow) => { const own = CONFIG.GARRISONS.tomb.castle; CONFIG.GARRISONS.tomb.castle = slow ? own : undefined; const g = war('tomb'), s = g.castle.segments.find((q) => q.id === 'S520'); g.gold = 9999; Object.assign(g.commander, { x: 540, y: 440 }); DEF.tryStation(g, 'defender_tomb_mason'); run(g, 12); damageSegment(g, s.id, 1e6); let a = 0, b = 0; run(g, 160, () => { if (!a && g.rebuildProgress[s.id] > 0) a = g.time; if (!b && !g.breached.has(s.id)) b = g.time; }); CONFIG.GARRISONS.tomb.castle = own; return b && b - a; };
  const quick = time(false), slow = time(true); ok('... and a fallen stretch takes about twice as long to close', quick > 0 && slow / quick > 1.7 && slow / quick < 2.4, `${quick.toFixed(1)} -> ${slow.toFixed(1)} s`); }

// ---- the Wood
if (want('grove')) { const { wall, grows } = CONFIG.GARRISONS.grove.castle, off = [], late = [], times = []; for (const c of IDS) { const g = war('grove', c); for (const s of g.castle.segments) if (s.maxHp !== Math.round(full(c, s.id) * wall)) off.push(`${c} ${s.id}`); } ok('Wood walls, gates and towers are weaker', off);
  const g = war('grove'), s = g.segmentById.get('S520'), h = damageSegment(g, s.id, s.maxHp * 0.7) || g.segmentHp[s.id]; let k = 0, dealt = 0;
  run(g, 20 * S, () => { if (k++ % 60 === 0) { damageSegment(g, s.id, 1); dealt++; } }); const got = (g.segmentHp[s.id] + dealt - h) / s.maxHp; ok('... but grow back all the time, even while they are struck', Math.abs(got - 20 * grows) < 0.02, got.toFixed(3));
  run(g, 100 / grows / 100 * S); ok('... up to their full strength, no more', g.segmentHp[s.id] === s.maxHp && !Object.keys(g.growing).length);
  for (const c of IDS) for (const kind of ['wall', 'tower', 'gate']) { const h = war('grove', c), q = h.castle.segments.find((x) => x.kind === kind); run(h, 1); damageSegment(h, q.id, 1e6); const t0 = h.time; let shut = 0; run(h, (0.5 / grows + 5) * S, () => { if (!shut && !h.breached.has(q.id)) shut = (h.time - t0) / S; }); times.push(shut); if (Math.abs(shut - CONFIG.BREACH_SHUT / grows) > 1.5 || h.patched[q.id]?.hedge === undefined) late.push(`${c} ${q.id}: ${shut.toFixed(1)}`); run(h, 0.9 / grows * S); if (h.patched[q.id] || h.segmentHp[q.id] < q.maxHp) late.push(`${c} ${q.id}: not whole`); }
  ok('... what has fallen grows shut by itself, and then whole, on every castle', late, `${Math.min(...times).toFixed(0)} to ${Math.max(...times).toFixed(0)} s `);
  { const h = war('grove'), q = h.segmentById.get('S520'); damageSegment(h, q.id, 1e6); h.commander.x = h.castle.keep.x; const u = h.spawnInvader('invader_knight', h.castle.approachRoads[0].id, 'assault'); run(h, 60, () => Object.assign(u, { x: q.entryPoint.x, y: q.entryPoint.y - 8, layer: 0, hp: u.maxHp, state: 'move' })); ok('... but not with an enemy in it', h.breached.has(q.id) && !(h.rebuildProgress[q.id] > 0)); } }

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
if (want('dwarf')) { const R = CONFIG.GARRISONS.dwarf.castle, off = [], order = [], top = (g, s) => Math.round(s.built * (1 + R.better.by));
  for (const c of IDS) { const g = war('dwarf', c); if (g.gold !== CONFIG.START_GOLD + R.gold) off.push(`${c}: gold ${g.gold}`);
    g.gold = 9999; DEF.tryStation(g, 'defender_dwarf_mason'); const seen = []; run(g, 150, () => { for (const id in g.bettered) if (!seen.includes(id)) seen.push(id); });
    const done = seen.map((id) => g.segmentById.get(id)).filter((s) => g.bettered[s.id] >= 1); order.push(done.length);
    if (done.length < 2) off.push(`${c}: only ${done.length} built stronger`); if (done.some((s) => s.maxHp !== top(g, s) || g.segmentHp[s.id] !== s.maxHp || s.built !== full(c, s.id))) off.push(`${c}: not by ${R.better.by}`); if (seen.length && g.segmentById.get(seen[0]).kind === 'tower') off.push(`${c}: a tower first`);
    // the first of them is struck, then falls
    const s = done[0]; if (!s) continue; damageSegment(g, s.id, s.maxHp * 0.4); run(g, 40); if (g.segmentHp[s.id] < s.maxHp * 0.97) off.push(`${c} ${s.id}: not mended first`);
    damageSegment(g, s.id, 1e6); if (s.maxHp !== s.built || g.bettered[s.id]) off.push(`${c} ${s.id}: fell and kept it`); }
  ok('Dwarfs begin with less gold; a mason with nothing to mend makes the walls stronger, mends first what is hurt, and what falls loses it, on every castle', off, `${order.join()} done in 150 s `);
  { const g = war('dwarf'), s = g.segmentById.get('S520'), was = s.maxHp; g.gold = 9999; Object.assign(g.commander, { x: 540, y: 440 }); DEF.tryStation(g, 'defender_dwarf_mason'); damageSegment(g, s.id, was * 0.6); let k = 0; run(g, 40, () => { if (k++ % 60 === 0) damageSegment(g, s.id, 8); }); ok('... while it is being struck, too', s.maxHp > was * 1.1, `${was} -> ${s.maxHp.toFixed(0)}`); }
  { const g = war('dwarf'); g.gold = 9999; DEF.tryStation(g, 'defender_dwarf_mason'); damageSegment(g, 'N520', 1e6); let early = false; run(g, 60, () => { if (g.breached.size && Object.keys(g.bettered).length) early = true; }); ok('... and a gap comes before any of that', !early && !g.breached.size); } }

// ---- the Lily
if (want('lily')) { const R = CONFIG.GARRISONS.lily.castle.banners, A = CONFIG.AURA_RADIUS * R.circle, off = [], up = [];
  for (const c of IDS) { const g = war('lily', c), k = g.commander, go = (t) => { Object.assign(k, { x: t.x, y: t.y, layer: 1 }); run(g, 0.2); }; g.gold = 9999; if (g.castle.segments.some((s) => s.maxHp !== full(c, s.id))) off.push(`${c}: walls`); if (g.banners.length) off.push(`${c}: begins with one`);
    for (const t of g.castle.towers) { go(t); if (g.banners.at(-1) !== t.id || g.banners.length > R.n) off.push(`${c} ${t.id}: ${g.banners}`); } up.push(g.castle.towers.length); go(g.castle.towers[0]); const n = g.banners.join(); go(g.castle.towers[0]); if (g.banners.join() !== n) off.push(`${c}: twice on one tower`); }
  ok('Lady Marshal plants a banner on every tower she steps onto, the last two stay, on every castle', off, `${up.join()} towers `);
  const g = war('lily'), k = g.commander, [t, t2] = g.castle.towers, tw = g.castle.segments.find((s) => s.takes?.tower === t.id), yard = () => { Object.assign(k, { x: 640, y: 440, layer: 0 }); };
  g.gold = 9999; DEF.tryStation(g, 'defender_lily_knight'); const d = g.defenders.at(-1), helped = (x, y) => { Object.assign(d, { x, y, ward: 0 }); STEP.stepGameSeconds(g, DT); return d.buffed; };
  yard(); run(g, 1); ok('... her own circle is a quarter smaller than the others\'', helped(k.x + A - 5, k.y) && !helped(k.x + A + 6, k.y) && Math.abs(g.auraRadius - A) < 1, g.auraRadius.toFixed(0));
  const before = helped(t.x + 60, t.y); Object.assign(k, { x: t.x, y: t.y, layer: 1 }); run(g, 0.2); yard(); run(g, 0.5); const near = helped(t.x + A - 6, t.y), far = helped(t.x + A + 8, t.y); let ward = 0; run(g, 7, () => { Object.assign(d, { x: t.x + 50, y: t.y }); ward = Math.max(ward, d.ward || 0); });
  ok('... a banner has a circle as large as her own, with all she does in it, and keeps it when she has gone', !before && near && !far && ward === CONFIG.GARRISONS.lily.auraWard.ward && d.speedMul > 1, `ward ${ward}`);
  k.dead = true; k.respawnT = 99; run(g, 0.2); ok('... and when she is down', helped(t.x + 60, t.y)); k.dead = false; k.hp = k.maxHp;
  damageSegment(g, tw.id, 1e6); run(g, 0.2); ok('... it falls with its tower', !g.banners.length && !helped(t.x + 60, t.y)); g.defenders = []; yard(); DEF.tryStation(g, 'defender_lily_mason'); let shut = 0, back = 0, early = false;
  run(g, 400, () => { if (g.breached.has(tw.id) || back) return; shut ||= g.time; Object.assign(k, { x: t.x, y: t.y, layer: 1 }); if (g.banners.includes(t.id)) { back = g.time; early = !!g.patched[tw.id]; } }); ok('... and she can plant one there again when it is stone again, not before', shut > 0 && back > shut && !early, `shut ${shut.toFixed(0)} s, planted ${back.toFixed(0)} s`); }

// ---- the Black Court
if (want('drowned')) { const R = CONFIG.GARRISONS.drowned.castle, off = []; for (const c of IDS) for (const s of war('drowned', c).castle.segments) if (s.maxHp !== Math.round(full(c, s.id) * R.wall)) off.push(`${c} ${s.id}`); ok('Court walls, gates and towers are weaker', off);
  const climb = (race, type, director = 'skabnatch') => { const g = G.createGame({ castleId: 'stonekeep', difficultyId: 'siege', directorId: director, seed: 4, defenderRace: race }), out = {}; const seen = new Map(); run(g, 150, () => { g.keepHp = g.keepMaxHp; for (const k of g.keeps) k.hp = k.maxHp; g.commander.hp = g.commander.maxHp; Object.assign(g.commander, { x: 640, y: 440, layer: 0 }); for (const u of g.invaders) { const w = seen.get(u.id); if (w && w.up && !u.climbing && u.layer === 1 && u.state !== 'death' && u.hp > 1) { /* (the blades leave him 1) */ const k = w.tower ? 'tower' : 'ladder'; (out[k] ||= []).push((w.hp - u.hp) / u.maxHp); } const s = u.ladderId && g.siegeById.get(u.ladderId); seen.set(u.id, { up: !!u.climbing, hp: u.hp, tower: !!s && s.kind === 'tower' }); } }); return out; };
  const mean = (a) => (a && a.length ? a.reduce((x, y) => x + y, 0) / a.length : -1), a = climb('drowned'), b = climb('human');
  ok('... who comes over them by ladder loses a quarter of his health', a.ladder?.length > 3 && Math.min(...a.ladder) >= 0.249 && mean(a.ladder) < 0.3 && mean(b.ladder) < 0.05, `${a.ladder?.length} men: ${mean(a.ladder).toFixed(3)}; from a castle without blades ${mean(b.ladder).toFixed(3)}`);
  const T = ['gorgrak', 'ironmaw', 'vesper'].flatMap((d) => climb('drowned', 'x', d).tower || []); ok('... and so does who comes by siege tower', T.length > 3 && Math.min(...T) >= 0.249 && mean(T) < 0.35, `${T.length} men: ${mean(T).toFixed(3)}`); }

// ---- a whole siege each
if (want('siege')) { const off = [], play = (race, c) => { const g = G.createGame({ castleId: c, difficultyId: 'siege', directorId: 'gorgrak', seed: 9, defenderRace: race }), order = CONFIG.GARRISONS[race].order; let i = 0; run(g, 90, () => { if (g.tick % 240 === 0) { g.gold += 100; DEF.tryStation(g, order[i++ % order.length]); } }); return [g.gold, g.keepHp, g.stats.slain, g.breached.size, ...g.castle.segments.map((s) => g.segmentHp[s.id])].join(); };
  for (const race of ['ork', 'tomb', 'grove', 'undead', 'dwarf', 'lily', 'drowned']) for (const c of ['stonekeep', 'greyhorn']) if (play(race, c) !== play(race, c)) off.push(`${race} ${c}`); ok('the same siege plays out the same twice', off); }
console.log(bad ? `${bad} FAILED` : 'ALL CASTLE RULES HOLD'); process.exit(bad ? 1 : 0);
