// How a match LOOKS, judged on matches a person really played: their recorded start and key presses
// (logs/matches, js/matchLog.js) are played again on this checkout's code, headless, and every unit
// is watched for what a viewer would call a fault (tests/lab/viewer.mjs: only positions, legs and blows).
// What had a reason a viewer sees as well (its ladder fell, its foe died, ...: tests/lab/reasons.mjs) is counted apart.
//   node tests/viewer-audit.mjs                 the 12 matches below, with two seeds each (~1.5 min)
//   node tests/viewer-audit.mjs <id> [...]      only these matches
//   ... --events                                also list the first moments of each fault
//   ... --causes                                also rank the faults by what the unit was doing
// (body spacing is the game's default, whatever the match was played with)
// (tests/stuck-audit.mjs plays a bot with a handful of defenders and skips units that wait by the
// game's own flags: it finds crashes of movement, not whether a crowd looks right.)
import os from 'os';
import path from 'path';
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
import { fileURLToPath } from 'url';

const MATCHES = ['stonekeep-8765-20261222-153042-3251', 'stonekeep-8765-20261222-190445-d834', 'stonekeep-8769-20261221-231859-41eb',
  'stonekeep-8770-20261221-233924-4bb5', 'stonekeep-8765-20261221-235515-b364', 'stonekeep-8765-20261222-190647-d2f2',
  'greyhorn-8767-20261219-214920-fb80', 'greyhorn-8767-20261219-230725-1a0d', 'greyhorn-8767-20261219-231529-cb89',
  'greyhorn-8767-20261220-094812-4e39', 'greyhorn-8769-20261221-222942-bfc5', 'riverwatch-8769-20261221-231435-c36f'];
const KINDS = ['any', 'jam', 'gap ahead', 'nervous', 'aimless', 'yoyo', 'treadmill', 'slides', 'overlap', 'ignores foe', 'looks on', 'jump', 'frozen', 'long wait'];
const MAX_T = 240;

async function play({ id, off }) {
  const { G, CONFIG } = await import('./lab/headless.mjs');
  const { Eye } = await import('./lab/viewer.mjs');
  const { Reasons, Frozen } = await import('./lab/reasons.mjs');
  const NAV = await import('../js/sim/nav.js');
  const { readLog } = await import('./replay.mjs');
  const { lines } = readLog(id);
  const h = lines.find((l) => l.kind === 'header');
  const acts = lines.filter((l) => l.kind === 'in');
  const endN = Math.max(0, ...lines.filter((l) => l.kind === 'sum').map((l) => l.n), ...acts.map((a) => a.n));
  const g = G.createGame({ ...h.opts, rules: { ...h.opts.rules, bodyGap: CONFIG.BATTLE_RULES.bodyGap }, seed: (h.opts.seed + off) >>> 0 });
  const eye = new Eye({ segments: g.castle.segments, radius: (u) => CONFIG.bodyRadius({ type: u.type }) });
  // (free ground means ground it can walk: not over a wall's corner)
  eye.clear = (u, q) => { const d = Math.hypot(q.x - u.x, q.y - u.y) || 1, k = Math.max(0, 1 - 24 / d); return u.layer === 1 || NAV.hasGridLOS(g.nav.invGround, u.x, u.y, u.x + (q.x - u.x) * k, u.y + (q.y - u.y) * k); };
  const reasons = new Reasons(g, { CONFIG, NAV }), frozen = new Frozen(), why = {}, bare = [], last = new Map();
  const hit = eye.hit.bind(eye);
  eye.hit = (kind, u, t, extra) => {
    hit(kind, u, t, extra);
    if (kind === 'long wait' || last.get(u.id) === t) return;
    last.set(u.id, t);
    const r = reasons.why(kind, u) || '';
    why[r] = (why[r] || 0) + 0.2;
    if (!r) bare.push([kind, u.side, u.dbg || '-'].join(' '));
  };
  const row = (side) => (u) => ({ id: u.id, side, type: u.type, x: u.x, y: u.y, layer: u.layer, state: u.state, dbg: u.dbg, seg: side === 'a' ? (/hack|stand-walk/.test(u.dbg || '') ? u._hackSeg || u.segId : null) : undefined,
    climb: !!(u.climbing || u.descending || u.insideTower || u._fall || u.route?.[0]?.stair), flees: u.fleeT > 0, carry: !!(u.carrying || (u.ladderId && u.role === 'carrier')), atk: !!u.attacking });
  let ai = 0, next = 0, breach = null, postT = -1, posts = 0, tight = 0;
  for (let n = 0; n < endN && g.time < MAX_T && g.phase === 'playing'; n++) {
    while (ai < acts.length && acts[ai].n === n) {
      const a = acts[ai++];
      if (a.k === 'move') { const i = g.input; i.up = !!(a.v & 1); i.down = !!(a.v & 2); i.left = !!(a.v & 4); i.right = !!(a.v & 8); }
      else if (a.k === 'station') G.tryStation(g, a.type);
      else if (a.k === 'pace') g.worldPace = a.v;
      else if (a.k === 'rule' && a.key !== 'bodyGap') G.setBattleRule(g, a.key, a.value);
    }
    G.stepGame(g, h.fixedDt);
    if (breach == null && g.breached.size) breach = g.time;
    if (g.time < next) continue;
    next = Math.max(next + 0.2, g.time);
    reasons.feed();
    eye.feed(g.time, [...g.invaders.filter((u) => !u.remove).map(row('a')), ...g.defenders.filter((u) => !u.remove).map(row('d'))], g.breached,
      g.sieges.filter((s) => !s.remove && s.kind !== 'ladder' && s.state !== 'destroyed'));
    for (const d of g.defenders) if (!d.remove && frozen.check(g, d) > 3) { const u = row('d')(d); u.h = eye.H.get(d.id); if (u.h) eye.hit('frozen', u, g.time, ''); }
    // the placement rule: two posts are never nearer than their bodies are wide
    if (Math.floor(g.time) !== postT) {
      postT = Math.floor(g.time);
      const D = g.defenders.filter((d) => d.state !== 'death' && !d.remove);
      for (let i = 0; i < D.length; i++) for (let j = i + 1; j < D.length; j++) if (D[i].postLayer === D[j].postLayer) {
        posts++;
        if (Math.hypot(D[i].postX - D[j].postX, D[i].postY - D[j].postY) < (CONFIG.bodyRadius(D[i]) + CONFIG.bodyRadius(D[j])) * 0.98) tight++;
      }
    }
  }
  const pct = (a, f) => 100 * a.reduce((s, k) => s + Math.max(0, f(k)), 0) / (a.reduce((s, k) => s + k.maxHp, 0) || 1);
  return { id, off, us: eye.us.a + eye.us.d, sec: eye.sec, by: eye.by, ev: eye.ev, why, bare, posts, tight, end: g.phase, breach: breach ?? g.time, keep: pct(g.keeps || [], (k) => k.hp), walls: pct(g.castle.segments, (s) => g.segmentHp[s.id] ?? 0) };
}

if (!isMainThread) {
  parentPort.on('message', async (job) => { try { parentPort.postMessage(await play(job)); } catch (e) { parentPort.postMessage({ ...job, error: e.message }); } });
} else {
  const args = process.argv.slice(2);
  const ids = args.filter((a) => !a.startsWith('--'));
  const jobs = (ids.length ? ids : MATCHES).flatMap((id) => [{ id, off: 0 }, { id, off: 1 }]);
  const res = [];
  await Promise.all(Array.from({ length: Math.min(jobs.length, Math.max(1, Math.floor(os.cpus().length * 0.75))) }, () => new Promise((done) => {
    const w = new Worker(fileURLToPath(import.meta.url));
    const go = () => { const j = jobs.shift(); if (j) w.postMessage(j); else { w.terminate(); done(); } };
    w.on('message', (r) => { res.push(r); go(); });
    go();
  })));
  for (const r of res.filter((q) => q.error)) console.log(`could not play ${r.id}: ${r.error}`);
  const ok = res.filter((r) => !r.error);
  const us = ok.reduce((s, r) => s + r.us, 0) || 1;
  const av = (f) => ok.reduce((s, r) => s + f(r), 0) / (ok.length || 1);
  console.log(`${ok.length} matches, ${Math.round(us / 60)} unit-minutes. Share of unit time that looks wrong:`);
  for (const k of KINDS) console.log(`  ${k.padEnd(12)} ${(100 * ok.reduce((s, r) => s + (r.sec[k] || 0), 0) / us).toFixed(2)} %${k === 'long wait' ? '   (queueing over 20 s behind others who fight: not a fault, not in "any")' : ''}`);
  const why = {};
  for (const r of ok) for (const [k, v] of Object.entries(r.why)) why[k] = (why[k] || 0) + v;
  console.log(`of it with no reason a viewer could see: ${(100 * (why[''] || 0) / us).toFixed(2)} %. The rest:`);
  for (const [k, v] of Object.entries(why).sort((a, b) => b[1] - a[1])) if (k) console.log(`  ${(100 * v / us).toFixed(2)} %  ${k}`);
  console.log(`first breach ${av((r) => r.breach).toFixed(0)} s, walls left ${av((r) => r.walls).toFixed(0)} %, hold left ${av((r) => r.keep).toFixed(0)} %, won ${ok.filter((r) => r.end === 'victory').length}, lost ${ok.filter((r) => r.end === 'defeat').length}`);
  console.log(`posts closer than the placement rule allows: ${ok.reduce((s, r) => s + r.tight, 0)} of ${ok.reduce((s, r) => s + r.posts, 0)} pairs looked at`);
  if (args.includes('--causes')) {
    const by = {}; // (those without a visible reason)
    for (const r of ok) for (const k of r.bare) by[k] = (by[k] || 0) + 0.2;
    for (const [k, v] of Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 20)) console.log(`  ${(100 * v / us).toFixed(3)} %  ${k}`);
  }
  if (args.includes('--events')) for (const r of ok) for (const e of r.ev) if (e.kind !== 'long wait') console.log(path.basename(r.id), r.off, `${e.t}s`, e.kind, e.side, e.type, `#${e.id}`, `@${e.x},${e.y} L${e.layer}`, e.dbg || '', e.extra);
}
