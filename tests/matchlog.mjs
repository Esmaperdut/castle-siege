// Read a match recorded in local play (js/matchLog.js + server.cjs).
//   node tests/matchlog.mjs                       list recorded matches
//   node tests/matchlog.mjs <id>                  summary + pacing/stacking report around every pause mark
//   node tests/matchlog.mjs <id> unit <uid> [t0 t1]   one unit's timeline
//   node tests/matchlog.mjs <id> at <t> [x y r]   everything near (x,y) at game time t
// Logs are looked up in logs/matches of this checkout and of sibling checkouts (main, worktrees).
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';

const here = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dirs = [path.join(here, 'logs', 'matches'),
  ...fs.readdirSync(path.dirname(here)).map((d) => path.join(path.dirname(here), d, 'logs', 'matches'))]
  .filter((d, i, a) => a.indexOf(d) === i && fs.existsSync(d));

const [id, cmd, ...args] = process.argv.slice(2);

if (!id) {
  const all = dirs.flatMap((d) => fs.readdirSync(d).filter((f) => f.endsWith('.jsonl.gz'))
    .map((f) => ({ f, d, t: fs.statSync(path.join(d, f)).mtime })));
  all.sort((a, b) => b.t - a.t);
  for (const a of all) console.log(a.f.replace('.jsonl.gz', '').padEnd(40), a.t.toISOString().slice(0, 19), a.d);
  process.exit(0);
}

const file = dirs.map((d) => path.join(d, `${id}.jsonl.gz`)).find((f) => fs.existsSync(f));
if (!file) { console.error('no log', id, 'in', dirs.join(', ')); process.exit(1); }
const lines = zlib.gunzipSync(fs.readFileSync(file)).toString('utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const meta = Object.assign({}, ...lines.filter((l) => l.kind === 'server' || l.kind === 'header'));
const snaps = lines.filter((l) => !l.kind);
const marks = lines.filter((l) => l.kind === 'mark' || l.kind === 'end');
const D = 'id type x y layer state hp postX postY postLayer zone zoneTarget targetId routeLen route0 attacking dbg'.split(' ');
const I = 'id type x y layer state hp dbg targetId segId ladderId climb attacking'.split(' ');
const obj = (cols, row) => Object.fromEntries(cols.map((c, k) => [c, row[k]]));
const short = (t) => t.replace(/^(defender|ork|undead|invader)_/, '');

console.log(`${meta.id}  ${meta.castle}  ${meta.director}  ${meta.difficulty}  seed ${meta.seed}  pace ${meta.worldPace}`);
// the code the page loaded (`code`, kept for replays) or, in older logs, what was on disk at the first upload
const code = lines.find((l) => l.kind === 'code') || meta;
console.log(`code: ${code.branch}@${code.commit}${code.dirty && code.dirty.length ? ` + ${code.dirty.length} uncommitted files` : ''}`
  + `${code.hash ? `  (js ${code.hash}: node tests/replay.mjs ${id})` : '  (no replay: recorded before code snapshots)'}  port ${meta.port}`);
console.log(`${snaps.length} snapshots, ${snaps.length ? snaps[0].t : 0}-${snaps.length ? snaps[snaps.length - 1].t : 0} s; marks: ${marks.map((m) => `${m.what || m.kind + ':' + m.result}@${m.t}`).join(', ') || 'none'}`);

// moments the player marked with N: "that sounded wrong"
for (const m of marks.filter((x) => x.what === 'sound')) {
  const n = {};
  for (const x of m.sounds || []) n[x.sound] = (n[x.sound] || 0) + 1;
  console.log(`sounded wrong @${m.t}  music ${m.mood}  speed ${m.speed}${m.night ? '  night' : ''}  beds ${JSON.stringify(m.beds)}`);
  console.log(`  ${(m.sounds || []).map((x) => `-${x.ago}s ${x.sound}`).join(', ')}`);
  console.log(`  counts ${JSON.stringify(n)}  volumes ${JSON.stringify(m.volumes)}`);
}

// per-unit track: [t, x, y, layer, row]
const tracks = new Map();
for (const s of snaps) {
  for (const r of s.d) { const u = obj(D, r); const k = 'd' + u.id; if (!tracks.has(k)) tracks.set(k, []); tracks.get(k).push([s.t, u]); }
  for (const r of s.i) { const u = obj(I, r); const k = 'i' + u.id; if (!tracks.has(k)) tracks.set(k, []); tracks.get(k).push([s.t, u]); }
}

const fmtD = (u) => `${short(u.type)}#${u.id} ${u.x},${u.y} L${u.layer} ${u.state}${u.attacking ? '*' : ''} post ${u.postX},${u.postY}L${u.postLayer} zone ${u.zone} zt ${u.zoneTarget} tid ${u.targetId} route ${u.routeLen}${u.route0 ? '→' + u.route0.join(',') : ''}${u.dbg ? ' ' + u.dbg : ''}`;
const fmtI = (u) => `${short(u.type)}#${u.id} ${u.x},${u.y} L${u.layer} ${u.state}${u.attacking ? '*' : ''} ${u.dbg || ''} seg ${u.segId} tid ${u.targetId}${u.climb ? ' climb' + u.climb : ''}`;
const fmt = (u) => (u.postX !== undefined ? fmtD(u) : fmtI(u));

// "pacing": walked > 30 px in a 3 s window but ended < 14 px from where it started
function pacers(t0, t1) {
  const out = [];
  for (const [k, tr] of tracks) {
    const w = tr.filter(([t]) => t >= t0 && t <= t1);
    for (let a = 0; a < w.length; a++) {
      let b = a; while (b + 1 < w.length && w[b + 1][0] - w[a][0] <= 3) b++;
      if (w[b][0] - w[a][0] < 2.8) continue;
      let p = 0; for (let j = a + 1; j <= b; j++) p += Math.hypot(w[j][1].x - w[j - 1][1].x, w[j][1].y - w[j - 1][1].y);
      const disp = Math.hypot(w[b][1].x - w[a][1].x, w[b][1].y - w[a][1].y);
      if (p > 30 && disp < 14 && !w[b][1].attacking) { out.push({ k, t: w[a][0], p: Math.round(p), disp: Math.round(disp), u: w[b][1] }); break; }
    }
  }
  return out;
}

function near(t, x, y, r) {
  const s = snaps.reduce((best, q) => (Math.abs(q.t - t) < Math.abs(best.t - t) ? q : best), snaps[0]);
  console.log(`-- at ${s.t} s, breached [${s.brk}]`);
  const inR = (u) => x === undefined || Math.hypot(u.x - x, u.y - y) <= r;
  for (const r2 of s.d) { const u = obj(D, r2); if (inR(u)) console.log('  D', fmtD(u)); }
  for (const r2 of s.i) { const u = obj(I, r2); if (inR(u)) console.log('  I', fmtI(u)); }
  for (const g of s.s) if (x === undefined || Math.hypot(g[3] - x, g[4] - y) <= r) console.log('  S', g.join(' '));
}

if (cmd === 'unit') {
  const [uid, t0 = -1, t1 = 1e9] = args.map(Number);
  const tr = tracks.get('d' + uid) || tracks.get('i' + uid) || [];
  for (const [t, u] of tr) if (t >= t0 && t <= t1) console.log(String(t).padStart(6), fmt(u));
} else if (cmd === 'at') {
  const [t, x, y, r = 60] = args.map(Number);
  near(t, x, y, r);
} else {
  const focus = marks.filter((m) => m.what === 'pause').map((m) => m.t);
  const windows = focus.length ? focus.map((t) => [t - 20, t + 0.5]) : [[0, 1e9]];
  for (const [t0, t1] of windows) {
    console.log(`\n== pacing units, ${Math.max(0, t0)}-${t1} s ==`);
    const ps = pacers(t0, t1);
    if (!ps.length) console.log('  none');
    for (const p of ps) console.log(`  from ${p.t} s  walked ${p.p} px, moved ${p.disp} px:  ${fmt(p.u)}`);
    // units sharing a spot at the mark
    const s = snaps.filter((q) => q.t <= t1).pop();
    if (!s) continue;
    const units = [...s.d.map((r) => obj(D, r)), ...s.i.map((r) => obj(I, r))];
    const pairs = [];
    for (let a = 0; a < units.length; a++) for (let b = a + 1; b < units.length; b++) {
      const A = units[a], B = units[b];
      if (A.layer === B.layer && Math.hypot(A.x - B.x, A.y - B.y) < 6 && (A.postX !== undefined) === (B.postX !== undefined)) pairs.push([A, B]);
    }
    console.log(`== stacked pairs (< 6 px) at ${s.t} s ==`);
    if (!pairs.filter(([A]) => A.postX !== undefined).length) console.log('  no defender pairs');
    for (const [A, B] of pairs.filter(([X]) => X.postX !== undefined)) console.log(`  ${fmt(A)}\n  ${fmt(B)}\n`);
  }
}
