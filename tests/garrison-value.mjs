// What each defender is worth for his price: the same siege held by one kind of defender (with a
// few of the line to stand before the bowmen), bought with the same gold, race against race.
//   node tests/garrison-value.mjs [--mixed] [--seeds 1,2,3] [--castles stonekeep,frostmarch] [--diff siege] [--race undead,dwarf,lily,drowned,grove] [--price dwarf_hammer=110,...] [--plan "lily:footman,bowman"]
//   --king 0x30,0.5x20: the Commander fights too; those the Late King kills get up with that part of a spearman's health
//   (0: he raises nobody), and his own blow does so much
//   --no-castle: without what is an army's own about its castle (js/sim/castleRules.js), to see what that is worth
//   --set '{"wall":0.8}': other numbers for the castle rules of every army that has them
// Prints how long each held, how much of the keep and walls was left, and what was killed per gold spent.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { cpus } from 'node:os';

if (!isMainThread) {
  const { G, STEP, DEF, CONFIG, DT } = await import('./lab/headless.mjs');
  const job = workerData;
  const race = (/^defender_(ork|undead|dwarf|lily|tomb|drowned|grove)_/.exec(job.plan[0]) || [0, 'human'])[1];
  for (const p of job.price.split(',').filter(Boolean)) { const [k, v] = p.split('='); CONFIG.DEFENDERS[`defender_${k}`].cost = +v; }
  for (const [k, v] of Object.entries(job.set)) for (const r of Object.values(CONFIG.GARRISONS)) if (r.castle) (k in r.castle ? r.castle : r.castle.dead || {})[k] = v;
  if (job.bare) for (const r of Object.values(CONFIG.GARRISONS)) delete r.castle;
  const g = G.createGame({ castleId: job.castle, difficultyId: job.diff, directorId: job.dir, seed: job.seed, defenderRace: race });
  const fights = job.king !== null, raises = CONFIG.GARRISONS.undead.raises;
  const [health, own] = (job.king || '').split('x').map(Number);
  if (fights) CONFIG.GARRISONS.undead.blade = own || CONFIG.COMMANDER.dmg;
  if (health) raises.health = health; else if (fights) delete CONFIG.GARRISONS.undead.raises;
  const c = g.commander, zones = g.castle.zones;
  let i = 0, spent = 0;
  // the Commander goes round the walls and the yard, buying what the plan says as soon as he can
  while (g.phase === 'playing' && g.time < 400) {
    const type = job.plan[i % job.plan.length];
    if (g.gold >= CONFIG.DEFENDERS[type].cost && !c.dead) {
      const z = zones[(i * 7 + job.seed) % zones.length], p = (z.guardPts || [])[(i * 3) % Math.max(1, (z.guardPts || []).length)];
      const yard = zones.find((q) => q.layer === 0);
      const at = p && !(i % 3 === 0) ? { x: p.x, y: p.y, layer: z.layer } : { x: yard.guardPts[i % yard.guardPts.length].x, y: yard.guardPts[i % yard.guardPts.length].y, layer: 0 };
      const was = [c.x, c.y, c.layer], gold = g.gold;
      c.x = at.x; c.y = at.y; c.layer = at.layer;
      if (DEF.tryStation(g, type)) spent += gold - g.gold;
      [c.x, c.y, c.layer] = was;
      i++;
    }
    // he goes where the enemy is thickest inside the castle, every 5 s; hurt, back to the keep's door
    if (fights && !c.dead && g.tick % Math.round(5 / DT) === 0) {
      let best = null, most = 0;
      if (c.hp > c.maxHp * 0.4) for (const z of zones) for (const p of z.guardPts || []) {
        const n = g.invaders.filter((u) => u.state !== 'death' && u.layer === z.layer && u.entered && Math.hypot(u.x - p.x, u.y - p.y) < 60).length;
        if (n > most) { most = n; best = { x: p.x, y: p.y, layer: z.layer, zoneId: z.id }; }
      }
      Object.assign(c, best || { x: g.castle.commanderStart?.x ?? c.x, y: g.castle.commanderStart?.y ?? c.y });
    }
    STEP.stepGameSeconds(g, DT);
  }
  let wall = 0, max = 0;
  for (const s of g.castle.segments) { wall += Math.max(0, g.segmentHp[s.id]); max += s.maxHp; }
  parentPort.postMessage({ name: job.name, win: g.phase === 'victory' ? 1 : 0, t: g.time, keep: g.keepHp / g.keepMaxHp, wall: wall / max, slain: g.stats.slain, dmg: g.stats.damageDealt, spent, lost: g.stats.defendersLost, n: g.stats.stationed, raised: g.stats.raised || 0 });
} else {
  const a = process.argv, opt = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
  const H = (x) => `defender_${x}`, O = (x) => `defender_ork_${x}`, of = (r) => (x) => `defender_${r}_${x}`;
  const LINE = { ork: 'boyz', undead: 'swordsman', dwarf: 'warrior', lily: 'footman', tomb: 'lidbearer', drowned: 'blade', grove: 'guard' }; // (who stands before the shooters)
  const ALL = a.includes('--mixed') ? {
    'human mix': ['shieldbearer', 'longbowman', 'longbowman', 'shieldbearer', 'halberdier', 'crossbowman'].map(H),
    'human mix + mason': ['shieldbearer', 'longbowman', 'longbowman', 'mason', 'halberdier', 'shieldbearer', 'crossbowman', 'longbowman'].map(H),
    'ork cheap mix': ['boyz', 'forest_goblin', 'forest_goblin', 'night_goblin', 'night_goblin', 'savage', 'shaman'].map(O),
    'ork mix': ['boyz', 'forest_goblin', 'forest_goblin', 'mason', 'black', 'shaman', 'boyz', 'forest_goblin', 'troll'].map(O),
    'undead mix': ['swordsman', 'archer', 'archer', 'skeleton', 'wraith', 'zombie'].map(of('undead')),
    'undead mix + digger': ['swordsman', 'archer', 'archer', 'gravedigger', 'wraith', 'skeleton', 'zombie', 'archer', 'hulk'].map(of('undead')),
    'dwarf mix': ['warrior', 'gunner', 'gunner', 'berserker', 'miner', 'hammer'].map(of('dwarf')),
    'dwarf mix + mason': ['warrior', 'gunner', 'gunner', 'mason', 'miner', 'berserker', 'hammer', 'gunner', 'ancestor'].map(of('dwarf')),
    'lily mix': ['footman', 'bowman', 'bowman', 'peasant', 'peasant', 'knight', 'maiden'].map(of('lily')),
    'lily mix + mason': ['footman', 'bowman', 'bowman', 'mason', 'knight', 'maiden', 'footman', 'bowman', 'tourney'].map(of('lily')),
    'tomb mix': ['lidbearer', 'bowman', 'bowman', 'mummy', 'mummy', 'lidbearer', 'embalmer'].map(of('tomb')),
    'tomb mix + mason': ['lidbearer', 'bowman', 'bowman', 'mason', 'mummy', 'embalmer', 'lidbearer', 'chariot', 'mummy', 'colossus'].map(of('tomb')),
    'court mix': ['blade', 'spiner', 'spiner', 'dancer', 'headsman'].map(of('drowned')),
    'court mix + wright': ['blade', 'spiner', 'spiner', 'wright', 'headsman', 'dancer', 'drake', 'spiner', 'wyrm'].map(of('drowned')),
    'grove mix': ['guard', 'archer', 'archer', 'twigling', 'guard', 'owl'].map(of('grove')),
    'grove mix + gardener': ['guard', 'archer', 'archer', 'gardener', 'owl', 'guard', 'fox', 'archer', 'birch'].map(of('grove')),
    'ork heavy mix': ['boyz', 'forest_goblin', 'troll', 'forest_goblin', 'black', 'giant'].map(O),
  } : Object.fromEntries([
    ...['shieldbearer', 'longbowman', 'crossbowman', 'halberdier'].map((x) => [x, H(x)]),
    ...['night_goblin', 'forest_goblin', 'boyz', 'savage', 'black', 'shaman', 'troll', 'giant'].map((x) => [x, O(x)]),
    ...['zombie', 'skeleton', 'archer', 'swordsman', 'wraith', 'rider', 'hulk'].map((x) => [`undead ${x}`, of('undead')(x)]),
    ...['warrior', 'berserker', 'gunner', 'miner', 'hammer', 'ancestor'].map((x) => [`dwarf ${x}`, of('dwarf')(x)]),
    ...['peasant', 'footman', 'bowman', 'knight', 'maiden', 'tourney'].map((x) => [`lily ${x}`, of('lily')(x)]),
    ...['mummy', 'lidbearer', 'bowman', 'embalmer', 'chariot', 'colossus'].map((x) => [`tomb ${x}`, of('tomb')(x)]),
    ...['guard', 'archer', 'twigling', 'fox', 'owl', 'birch'].map((x) => [`grove ${x}`, of('grove')(x)]),
    ...['blade', 'spiner', 'dancer', 'headsman', 'drake', 'wyrm'].map((x) => [`court ${x}`, of('drowned')(x)]),
  ].map(([n, t]) => [n, /bow|forest|shaman|archer|gunner|maiden|spiner/.test(n) ? [LINE[t.split('_')[1]] ? of(t.split('_')[1])(LINE[t.split('_')[1]]) : H('shieldbearer'), t, t, t] : [t]]));
  const only = opt('--race', '').split(',').filter(Boolean);
  const PLANS = only.length ? Object.fromEntries(Object.entries(ALL).filter(([, p]) => only.some((r) => p[0].startsWith(`defender_${r}_`) || (r === 'human' && !LINE[p[0].split('_')[1]])))) : ALL;
  // --plan "lily:footman,bowman,maiden human:mason,...": these mixes only
  if (opt('--plan', '')) { for (const k in PLANS) delete PLANS[k]; for (const p of opt('--plan').split(' ')) { const [r, l] = p.split(':'); PLANS[p] = l.split(',').map(r === 'human' ? H : of(r)); } }
  const jobs = [];
  for (const [name, plan] of Object.entries(PLANS)) for (const castle of opt('--castles', 'stonekeep,frostmarch').split(',')) for (const dir of opt('--dirs', 'ironmaw,gorgrak,vaelith').split(','))
    for (const king of opt('--king', '') ? opt('--king').split(',') : [null]) for (const seed of opt('--seeds', '1,2').split(',').map(Number)) jobs.push({ name: king === null ? name : `${name} king ${king}`, plan, castle, dir, seed, bare: a.includes('--no-castle'), set: JSON.parse(opt('--set', '{}')), diff: opt('--diff', 'siege'), price: opt('--price', ''), king });
  const out = [];
  await Promise.all(Array.from({ length: Math.max(1, cpus().length - 2) }, async () => {
    while (jobs.length) { const j = jobs.shift(); await new Promise((r) => { const w = new Worker(new URL(import.meta.url), { workerData: j }); w.on('message', (m) => out.push(m)); w.on('error', (e) => console.error(j.name, j.castle, j.dir, e)); w.on('exit', r); }); }
  }));
  console.log('plan               wins  held(s)  keep  walls  slain  dmg/gold  bought  lost  raised'.replace('plan  ', 'plan      '));
  for (const name of new Set(out.map((x) => x.name).sort())) {
    const r = out.filter((x) => x.name === name), m = (k) => r.reduce((s, x) => s + x[k], 0) / r.length;
    if (r.length) console.log(name.padEnd(22), `${r.filter((x) => x.win).length}/${r.length}`.padStart(5), m('t').toFixed(0).padStart(7), m('keep').toFixed(2).padStart(6), m('wall').toFixed(2).padStart(6), m('slain').toFixed(0).padStart(6), (m('dmg') / m('spent')).toFixed(2).padStart(8), m('n').toFixed(0).padStart(7), m('lost').toFixed(0).padStart(6), m('raised').toFixed(0).padStart(6));
  }
}
