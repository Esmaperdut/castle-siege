// KEEP & RAMPART lab: runs scenario jobs headless in parallel and prints one row per variant.
//
//   node tests/lab/run.mjs <scenario> [--variants base,stairs,r20+morale] [--castles greyhorn]
//        [--diffs siege,laststand] [--dirs ironmaw,gorgrak,vaelith] [--seeds 777,778] [--json out.json]
//
// scenarios: platform | control | capacity | columns | stuck  (see tests/lab/scenarios.mjs)
//   stuck: the browser stuck audit (tests/stuck-audit.mjs), headless; defaults to every castle.
//          --trace <unitId> with one castle/dir/seed prints that unit's movement.
import { Worker } from 'node:worker_threads';
import { cpus } from 'node:os';
import { writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const scenario = args[0];
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const list = (k, d) => opt(k, d).split(',').filter(Boolean);
const variants = list('variants', 'base');
const castles = list('castles', scenario === 'stuck' || scenario === 'motion' ? 'stonekeep,ironcrag,riverwatch,emberhold,frostmarch,greyhorn' : 'greyhorn');
const diffs = list('diffs', 'siege');
const dirs = list('dirs', 'ironmaw,gorgrak,vaelith');
const seeds = list('seeds', '777').map(Number);
const maxT = opt('maxT', null);
const traceId = opt('trace', null);
const race = opt('race', null); // who defends (config GARRISONS): only for `stuck`
const threads = +opt('threads', Math.max(1, cpus().length - 1));

const jobs = [];
for (const variant of variants) for (const castle of castles) for (const diff of diffs) {
  if (scenario === 'capacity') { jobs.push({ scenario, variant, castle, diff, seed: 1 }); continue; }
  for (const dir of dirs) for (const seed of seeds) jobs.push({ scenario, variant, castle, diff, dir, seed, ...(maxT ? { maxT: +maxT } : {}), ...(race ? { race } : {}), ...(traceId ? { trace: +traceId } : {}) });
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
if (scenario === 'stuck') {
  // same report as tests/stuck-audit.mjs
  let total = 0;
  let bad = 0;
  const byVariant = new Map();
  const sorted = ok.sort((a, b) => variants.indexOf(a.job.variant) - variants.indexOf(b.job.variant) || castles.indexOf(a.job.castle) - castles.indexOf(b.job.castle) || dirs.indexOf(a.job.dir) - dirs.indexOf(b.job.dir) || a.job.seed - b.job.seed);
  for (const r of sorted) {
    const { job, res } = r;
    const tag = `${variants.length > 1 ? job.variant + ' ' : ''}${job.dir}@${job.castle}#${job.seed}`;
    for (const p of res.trace) console.log(`  ${p.t} (${p.x},${p.y}) ${p.dbg} ${p.st}${p.cw ? ' cw' : ''} tgt=${p.tgt ?? '-'}${p.push ? ` push=${p.push}` : ''}`);
    const v = byVariant.get(job.variant) || { n: 0, inc: 0, bad: 0, dance: 0, frozen: 0, danceS: 0, jitterS: 0 };
    byVariant.set(job.variant, v);
    v.n++;
    v.danceS += res.danceS || 0;
    v.jitterS += res.jitterS || 0;
    if (!res.incidents.length) { console.log(`ok   ${tag} (${res.t}s)`); continue; }
    total += res.incidents.length; bad++; v.inc += res.incidents.length; v.bad++;
    for (const i of res.incidents) v[i.kind]++;
    const groups = {};
    for (const i of res.incidents) {
      const k = `${i.side} ${i.kind} ${i.type} L${i.layer} near (${Math.round(i.x / 40) * 40},${Math.round(i.y / 40) * 40}) [${i.dbg}] #${i.id}@${i.t}s`;
      groups[k] = (groups[k] || 0) + 1;
    }
    console.log(`FAIL ${tag} (${res.t}s): ${res.incidents.length} incident(s)`);
    for (const [k, n] of Object.entries(groups)) console.log(`       ${n}x ${k}`);
  }
  for (const [v, s] of byVariant) {
    console.log(`${v}: ${s.inc} incident(s) (${s.dance} dance, ${s.frozen} frozen) in ${s.bad}/${s.n} matches`);
    console.log(`${v}: attackers pacing in place ${s.danceS} unit-s (strong) / ${s.jitterS} unit-s (mild), all matches`);
  }
  console.log(`${ok.length} jobs in ${((Date.now() - t0) / 1000).toFixed(0)}s on ${threads} threads`);
  if (fails.length || total) process.exitCode = 1;
  const jo = opt('json', null);
  if (jo) writeFileSync(jo, JSON.stringify(results, null, 1));
  process.exit();
}
if (scenario === 'motion') {
  for (const v of variants) {
    const R = ok.filter((r) => r.job.variant === v).map((r) => r.res.m); const sum = (k) => R.reduce((s, m) => s + (m[k] || 0), 0);
    const us = sum('us'); const sid = {}; for (const r of ok) if (r.job.variant === v) for (const [k, n] of Object.entries(r.res.strandedIds)) sid[k] = (sid[k] || 0) + n;
    const ip = {}; for (const r of ok) if (r.job.variant === v) for (const [k, n] of Object.entries(r.res.ip)) ip[k] = (ip[k] || 0) + n;
    if (args.includes('--ip')) console.log('  in place by state: ' + Object.entries(ip).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, n]) => `${k} ${Math.round(n)}`).join(', '));
    console.log(`${v.padEnd(10)} waste ${(sum('waste') / us).toFixed(2)} px/s | walking in place ${(100 * sum('inPlace') / sum('walkS')).toFixed(1)}% | reversals ${(60 * sum('rev') / us).toFixed(1)}/min | walk-idle flips ${(60 * sum('flick') / us).toFixed(1)}/min | overlaps ${(sum('pairs') / sum('samples')).toFixed(1)} deep ${(sum('deep') / sum('samples')).toFixed(1)} | stood 25s in a crowd ${sum('queued')}, alone ${sum('stranded')} ${JSON.stringify(sid)} | ${(sum('ms') / sum('ticks')).toFixed(2)} ms/step | first breach ${(sum('breach1') / R.length).toFixed(0)}s breaches ${(sum('breaches') / R.length).toFixed(2)} kills ${(sum('kills') / R.length).toFixed(0)} wallHP ${(sum('hp') / R.length).toFixed(0)} n=${R.length}`);
  }
  console.log(`${ok.length} jobs in ${((Date.now() - t0) / 1000).toFixed(0)}s`); process.exit();
}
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
