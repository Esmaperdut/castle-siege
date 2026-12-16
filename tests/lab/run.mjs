// KEEP & RAMPART lab: runs scenario jobs headless in parallel and prints one row per variant.
//
//   node tests/lab/run.mjs <scenario> [--variants base,stairs,r20+morale] [--castles greyhorn]
//        [--diffs siege,laststand] [--dirs ironmaw,gorgrak,vaelith] [--seeds 777,778] [--json out.json]
//
// scenarios: platform | control | capacity | columns  (see tests/lab/scenarios.mjs)
import { Worker } from 'node:worker_threads';
import { cpus } from 'node:os';
import { writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const scenario = args[0];
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const list = (k, d) => opt(k, d).split(',').filter(Boolean);
const variants = list('variants', 'base');
const castles = list('castles', 'greyhorn');
const diffs = list('diffs', 'siege');
const dirs = list('dirs', 'ironmaw,gorgrak,vaelith');
const seeds = list('seeds', '777').map(Number);
const maxT = opt('maxT', null);
const threads = +opt('threads', Math.max(1, cpus().length - 1));

const jobs = [];
for (const variant of variants) for (const castle of castles) for (const diff of diffs) {
  if (scenario === 'capacity') { jobs.push({ scenario, variant, castle, diff, seed: 1 }); continue; }
  for (const dir of dirs) for (const seed of seeds) jobs.push({ scenario, variant, castle, diff, dir, seed, ...(maxT ? { maxT: +maxT } : {}) });
}

const results = [];
let next = 0;
const t0 = Date.now();
await new Promise((resolve) => {
  let running = 0;
  const launch = () => {
    if (next >= jobs.length && running === 0) { resolve(); return; }
    while (running < threads && next < jobs.length) {
      const job = jobs[next++];
      running++;
      const w = new Worker(new URL('./worker.mjs', import.meta.url), { workerData: job });
      w.once('message', (m) => { results.push(m); });
      w.once('error', (e) => { results.push({ ok: false, job, err: String(e) }); });
      w.once('exit', () => { running--; launch(); });
    }
  };
  launch();
});

const fails = results.filter((r) => !r.ok);
for (const f of fails) console.error('JOB FAILED', JSON.stringify(f.job), f.err.split('\n').slice(0, 4).join(' | '));
const ok = results.filter((r) => r.ok);
const key = (j) => `${j.variant} | ${j.castle} ${j.diff}`;
const groups = new Map();
for (const r of ok) { const k = key(r.job); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
const avg = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN);
const order = (k) => variants.indexOf(k.split(' | ')[0]);
const rows = [...groups.entries()].sort((a, b) => order(a[0]) - order(b[0]) || a[0].localeCompare(b[0]));
for (const [k, rs] of rows) {
  const R = rs.map((r) => r.res);
  if (scenario === 'capacity') {
    console.log(`${k.padEnd(40)} total=${R[0].total}  ${Object.entries(R[0].zones).map(([z, n]) => `${z}:${n}`).join(' ')}`);
  } else if (scenario === 'columns') {
    console.log(`${k.padEnd(40)} spawned=${Math.round(avg(R.map((r) => r.spawned)))} groupSpawnSpread=${avg(R.map((r) => r.spawnSpreadS)).toFixed(2)}s columnDepth=${Math.round(avg(R.map((r) => r.depth)))}px width=${Math.round(avg(R.map((r) => r.width)))}px`);
  } else {
    const wins = R.filter((r) => r.phase === 'victory').length;
    const losses = R.filter((r) => r.phase === 'defeat').length;
    const stalls = R.length - wins - losses;
    const cell = (r) => `${r.phase === 'victory' ? 'W' : r.phase === 'defeat' ? 'L' : '-'}${r.t}`;
    console.log(`${k.padEnd(40)} win ${wins}/${R.length}${stalls ? ` (${stalls} unfinished)` : ''}  [${R.map(cell).join(' ')}]  keepHP ${Math.round(avg(R.map((r) => r.keepHpPct)))}%  lost ${Math.round(avg(R.map((r) => r.lost)))}  kills ${Math.round(avg(R.map((r) => r.kills)))}${R[0].climbers != null ? `  climbers ${Math.round(avg(R.map((r) => r.climbers)))}` : ''}${R[0].morale != null ? `  morale ${avg(R.map((r) => r.morale)).toFixed(2)}` : ''}  earned ${Math.round(avg(R.map((r) => r.earned)))}`);
  }
}
console.log(`${ok.length} jobs in ${((Date.now() - t0) / 1000).toFixed(0)}s on ${threads} threads`);
const jsonOut = opt('json', null);
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(results, null, 1));
