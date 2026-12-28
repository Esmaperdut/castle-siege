// What each defender is worth for his price: the same siege held by one kind of defender (with a
// few of the line to stand before the bowmen), bought with the same gold, race against race.
//   node tests/garrison-value.mjs [--mixed] [--seeds 1,2,3] [--castles stonekeep,frostmarch] [--diff siege] [--race undead,dwarf,lily] [--price dwarf_hammer=110,...] [--plan "lily:footman,bowman"]
// Prints how long each held, how much of the keep and walls was left, and what was killed per gold spent.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { cpus } from 'node:os';

if (!isMainThread) {
  const { G, STEP, DEF, CONFIG, DT } = await import('./lab/headless.mjs');
  const job = workerData;
  const race = (/^defender_(ork|undead|dwarf|lily)_/.exec(job.plan[0]) || [0, 'human'])[1];
  for (const p of job.price.split(',').filter(Boolean)) { const [k, v] = p.split('='); CONFIG.DEFENDERS[`defender_${k}`].cost = +v; }
  const g = G.createGame({ castleId: job.castle, difficultyId: job.diff, directorId: job.dir, seed: job.seed, defenderRace: race });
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
    STEP.stepGameSeconds(g, DT);
  }
  let wall = 0, max = 0;
  for (const s of g.castle.segments) { wall += Math.max(0, g.segmentHp[s.id]); max += s.maxHp; }
  parentPort.postMessage({ name: job.name, win: g.phase === 'victory' ? 1 : 0, t: g.time, keep: g.keepHp / g.keepMaxHp, wall: wall / max, slain: g.stats.slain, dmg: g.stats.damageDealt, spent, lost: g.stats.defendersLost, n: g.stats.stationed });
} else {
  const a = process.argv, opt = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
  const H = (x) => `defender_${x}`, O = (x) => `defender_ork_${x}`, of = (r) => (x) => `defender_${r}_${x}`;
  const LINE = { ork: 'boyz', undead: 'swordsman', dwarf: 'warrior', lily: 'footman' }; // (who stands before the shooters)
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
    'ork heavy mix': ['boyz', 'forest_goblin', 'troll', 'forest_goblin', 'black', 'giant'].map(O),
  } : Object.fromEntries([
    ...['shieldbearer', 'longbowman', 'crossbowman', 'halberdier'].map((x) => [x, H(x)]),
    ...['night_goblin', 'forest_goblin', 'boyz', 'savage', 'black', 'shaman', 'troll', 'giant'].map((x) => [x, O(x)]),
    ...['zombie', 'skeleton', 'archer', 'swordsman', 'wraith', 'rider', 'hulk'].map((x) => [`undead ${x}`, of('undead')(x)]),
    ...['warrior', 'berserker', 'gunner', 'miner', 'hammer', 'ancestor'].map((x) => [`dwarf ${x}`, of('dwarf')(x)]),
    ...['peasant', 'footman', 'bowman', 'knight', 'maiden', 'tourney'].map((x) => [`lily ${x}`, of('lily')(x)]),
  ].map(([n, t]) => [n, /bow|forest|shaman|archer|gunner|maiden/.test(n) ? [LINE[t.split('_')[1]] ? of(t.split('_')[1])(LINE[t.split('_')[1]]) : H('shieldbearer'), t, t, t] : [t]]));
  const only = opt('--race', '').split(',').filter(Boolean);
  const PLANS = only.length ? Object.fromEntries(Object.entries(ALL).filter(([, p]) => only.some((r) => p[0].startsWith(`defender_${r}_`) || (r === 'human' && !LINE[p[0].split('_')[1]])))) : ALL;
  // --plan "lily:footman,bowman,maiden human:mason,...": these mixes only
  if (opt('--plan', '')) { for (const k in PLANS) delete PLANS[k]; for (const p of opt('--plan').split(' ')) { const [r, l] = p.split(':'); PLANS[p] = l.split(',').map(r === 'human' ? H : of(r)); } }
  const jobs = [];
  for (const [name, plan] of Object.entries(PLANS)) for (const castle of opt('--castles', 'stonekeep,frostmarch').split(',')) for (const dir of opt('--dirs', 'ironmaw,gorgrak,vaelith').split(','))
    for (const seed of opt('--seeds', '1,2').split(',').map(Number)) jobs.push({ name, plan, castle, dir, seed, diff: opt('--diff', 'siege'), price: opt('--price', '') });
  const out = [];
  await Promise.all(Array.from({ length: Math.max(1, cpus().length - 2) }, async () => {
    while (jobs.length) { const j = jobs.shift(); await new Promise((r) => { const w = new Worker(new URL(import.meta.url), { workerData: j }); w.on('message', (m) => out.push(m)); w.on('error', (e) => console.error(j.name, j.castle, j.dir, e)); w.on('exit', r); }); }
  }));
  console.log('plan               wins  held(s)  keep  walls  slain  dmg/gold  bought  lost'.replace('plan  ', 'plan      '));
  for (const name of Object.keys(PLANS)) {
    const r = out.filter((x) => x.name === name), m = (k) => r.reduce((s, x) => s + x[k], 0) / r.length;
    if (r.length) console.log(name.padEnd(22), `${r.filter((x) => x.win).length}/${r.length}`.padStart(5), m('t').toFixed(0).padStart(7), m('keep').toFixed(2).padStart(6), m('wall').toFixed(2).padStart(6), m('slain').toFixed(0).padStart(6), (m('dmg') / m('spent')).toFixed(2).padStart(8), m('n').toFixed(0).padStart(7), m('lost').toFixed(0).padStart(6));
  }
}
