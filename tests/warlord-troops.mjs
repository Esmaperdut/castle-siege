// Counts what every warlord really sends in a whole siege, and writes it to js/warlordTroops.js for
// the start screen. Run it again after changing a warlord or a bounty:
//   node tests/warlord-troops.mjs
// Each attacker falls some time after he comes in, as in a siege that is held (the warlords answer
// to losses and to time); the castle never falls.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { cpus } from 'node:os';
import { writeFileSync } from 'node:fs';

if (!isMainThread) {
  const { G, STEP, DEF, CONFIG } = await import('./lab/headless.mjs');
  const { castle, dir, seed } = workerData, DT = 1 / 15;
  const g = G.createGame({ castleId: castle, difficultyId: 'siege', directorId: dir, seed });
  const born = new Map(), n = {}, engines = {}, seen = new Set();
  // (this garrison is too small to keep its walls worth climbing: what she was sent for counts all the same)
  const send = g.spawnSiege;
  g.spawnSiege = (kind, ...a) => { const s = send(kind, ...a); if (!s && kind === 'root') engines.root = (engines.root || 0) + 1; return s; };
  let next = 0, k = 0;
  for (let t = 0; t < CONFIG.FINAL_WAVE_SECONDS + 40 && g.phase === 'playing'; t += DT) {
    if (g.time > next && g.defenders.length < 12) { next = g.time + 8; g.gold = 500; DEF.tryStation(g, ['defender_shieldbearer', 'defender_longbowman', 'defender_halberdier'][k++ % 3]); }
    for (const q of g.keeps) q.hp = q.maxHp;
    g.keepHp = g.keepMaxHp;
    STEP.stepGameSeconds(g, DT);
    for (const u of [...g.invaders]) {
      if (!born.has(u.id)) { born.set(u.id, g.time); if (!u.woken) n[u.type] = (n[u.type] || 0) + 1; }
      else if (g.time - born.get(u.id) > 16 && u.state !== 'death') G.damageInvader(g, u, 1e6, u.id % 2 ? 'defender_shieldbearer' : 'defender_longbowman');
    }
    for (const s of g.sieges) if (!s.root && !seen.has(s.id)) { seen.add(s.id); engines[s.kind] = (engines[s.kind] || 0) + 1; }
  }
  parentPort.postMessage({ dir, n, engines });
} else {
  const { CONFIG } = await import('./lab/headless.mjs');
  const castles = ['stonekeep', 'riverwatch', 'emberhold'], seeds = [1];
  const dirs = CONFIG.DIRECTORS.filter((d) => d.id !== 'random').map((d) => d.id), jobs = [], out = [];
  for (const dir of dirs) for (const castle of castles) for (const seed of seeds) jobs.push({ castle, dir, seed });
  await Promise.all(Array.from({ length: Math.max(1, cpus().length - 3) }, async () => {
    while (jobs.length) { const j = jobs.shift(); await new Promise((r) => { const w = new Worker(new URL(import.meta.url), { workerData: j }); w.on('message', (m) => out.push(m)); w.on('error', (e) => { console.error(j, e); process.exitCode = 1; }); w.on('exit', r); }); }
  }));
  const mean = (rows, key) => { const sum = {}; for (const r of rows) for (const [k, v] of Object.entries(r[key])) sum[k] = (sum[k] || 0) + v / rows.length; return sum; };
  let src = '// js/warlordTroops.js\n// Written by tests/warlord-troops.mjs: what each warlord sends in a whole siege (average, difficulty Siege).\n// troops: [type, how many, share of all the gold they pay (%)], the biggest share first.\nexport const WARLORD_TROOPS = {\n';
  for (const dir of dirs) {
    const rows = out.filter((o) => o.dir === dir), n = mean(rows, 'n'), e = mean(rows, 'engines');
    const pays = (t) => n[t] * CONFIG.INVADERS[t].bounty, all = Object.keys(n).reduce((s, t) => s + pays(t), 0);
    // (one that comes in fewer than every other siege is left out)
    const list = Object.keys(n).filter((t) => n[t] >= 0.5).sort((a, b) => pays(b) - pays(a) || n[b] - n[a]);
    src += `  ${dir}: { troops: [${list.map((t) => `['${t}', ${Math.max(1, Math.round(n[t]))}, ${Math.round(pays(t) / all * 100)}]`).join(', ')}], engines: [${Object.keys(e).filter((x) => e[x] >= 0.5).sort((a, b) => e[b] - e[a]).map((x) => `['${x}', ${Math.max(1, Math.round(e[x]))}]`).join(', ')}] },\n`;
  }
  writeFileSync(new URL('../js/warlordTroops.js', import.meta.url), src + '};\n');
  console.log(src);
}
