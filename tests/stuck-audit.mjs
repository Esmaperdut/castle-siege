// tests/stuck-audit.mjs
// Stuck & "dance" audit: plays full matches on every castle against one warlord of each
// faction (the hold is kept standing so every phase gets played) with a growing defence,
// and watches every unit on both sides for the two ways a unit looks broken:
//   frozen — it wants to walk (state 'walk') but stays within 5 px for 4 s;
//   dance  — it walks a lot (80+ px in 4 s) yet never leaves a 20 px circle and never
//            strikes: it paces back and forth without doing anything.
//   on air: for 2 s it stands on wall-walk that a breach has taken away.
//   outside: 15 s after it was sent it still hasn't come onto the map (the match could never end).
// Units that are waiting by design (queued for a ladder, a full breach or a hack spot,
// carrying an engine, climbing...) are not watched while they wait.
//
//   node tests/stuck-audit.mjs
//   CASTLES=greyhorn DIRS=gorgrak SECS=200 SEEDS=777,778 node tests/stuck-audit.mjs

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = 8793;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

const server = createServer(async (req, res) => {
  // the game's local match recorder (js/matchLog.js): accept and drop, audits are not logged
  if (req.method === 'POST' && req.url.startsWith('/__')) { req.resume(); res.writeHead(204); res.end(); return; }
  try {
    const path = normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^([.][.][/\\])+/, '');
    const rel = (path === '/' || path === '\\' || path === '') ? 'index.html' : path;
    const file = join(ROOT, rel);
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404); res.end('nope');
  }
});
await new Promise((r) => server.listen(PORT, r));

const CASTLES = (process.env.CASTLES || 'stonekeep,ironcrag,riverwatch,emberhold,frostmarch,greyhorn').split(',');
const DIRS = (process.env.DIRS || 'ironmaw,gorgrak,vaelith,perrin,brunna').split(',');
const SEEDS = (process.env.SEEDS || '777').split(',').map(Number);
const SECS = +(process.env.SECS || 200);
const WORKERS = +(process.env.WORKERS || 4);

const jobs = [];
for (const c of CASTLES) for (const d of DIRS) for (const s of SEEDS) jobs.push({ c, d, s });

const browser = await chromium.launch();
const consoleErrors = [];
const results = [];

async function worker() {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => consoleErrors.push(String(e.stack || e.message)));
  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__KR_AUDIT_API__, null, { timeout: 15000 });
  while (jobs.length) {
    const job = jobs.shift();
    const r = await page.evaluate(async ({ c, d, s, SECS }) => {
      const A = window.__KR_AUDIT_API__;
      const { layer1Walkable } = await import('/js/sim/movement.js');
      const { onKeepPlatform } = await import('/js/castles.js');
      const DT = 1 / 60;
      const WIN = 4;
      const g = A.createGame({ castleId: c, difficultyId: 'siege', directorId: d, seed: s, garrison: 'ready' });
      // the defence grows through the match, like a player spending income
      const ROSTER = ['defender_shieldbearer', 'defender_halberdier', 'defender_longbowman', 'defender_crossbowman',
        'defender_shieldbearer', 'defender_halberdier', 'defender_mason', 'defender_longbowman'];
      let ri = 0;
      const waiting = (u) => u.climbing || u.descending || u.insideTower || u.ramId || u.towerId
        || (u.ladderId && u.role === 'carrier') || u.waitClimb || u.crowdWait || u.hackWait
        || !u.entered || (u.air && (u.x < 0 || u.y < 0 || u.x > 1280 || u.y > 720)); // (a copter loads its bombs off the map)
      const hist = new Map();
      const lastFlag = new Map();
      const sentAt = new Map(); // attacker not on the map yet -> since when
      const airSince = new Map(); // on fallen wall-walk -> since when
      const incidents = [];
      let t = 0;
      for (; t < SECS; t += DT) {
        const tick = Math.round(t / DT);
        if (tick % 600 === 0 && g.defenders.filter((x) => x.state !== 'death').length < 22) {
          g.gold = Math.max(g.gold, 400);
          A.station(g, ROSTER[ri++ % ROSTER.length]);
        }
        // keep the hold standing so the whole script gets played
        if (g.keeps) for (const k of g.keeps) k.hp = Math.max(k.hp, k.maxHp * 0.4);
        g.keepHp = Math.max(g.keepHp, 1);
        A.stepGameSeconds(g, DT);
        if (g.phase !== 'playing') break;
        if (tick % 6 !== 0) continue;
        for (const u of g.invaders) {
          if (u.entered || u.air || u._flyAt != null || u.state === 'death') { sentAt.delete(u.id); continue; } // (a copter goes out again to load)
          if (!sentAt.has(u.id)) sentAt.set(u.id, t);
          if (t - sentAt.get(u.id) < 15) continue;
          sentAt.set(u.id, Infinity);
          incidents.push({ t: +t.toFixed(1), kind: 'outside', side: 'attacker', id: u.id, type: u.type, x: Math.round(u.x), y: Math.round(u.y), layer: u.layer, dbg: u.roadId || '-', path: 0, span: 0 });
        }
        const watch = [];
        for (const u of g.invaders) watch.push([u, 'attacker', waiting(u)]);
        for (const u of g.defenders) watch.push([u, 'defender', false]);
        for (const [u, side] of watch) {
          if (u.layer !== 1 || u.climbing || u.descending || u.insideTower || u.air || u.state === 'death' || u.remove || !g.breached.size || layer1Walkable(g, u.x, u.y) || onKeepPlatform(g.castle, u.x, u.y, 12)) { airSince.delete(u.id); continue; }
          if (!airSince.has(u.id)) airSince.set(u.id, t);
          if (t - airSince.get(u.id) < 2) continue;
          airSince.set(u.id, Infinity);
          incidents.push({ t: +t.toFixed(1), kind: 'on air', side, id: u.id, type: u.type, x: Math.round(u.x), y: Math.round(u.y), layer: 1, dbg: u.dbg || '-', path: 0, span: 0 });
        }
        for (const [u, side, skip] of watch) {
          if (skip || u.state === 'death' || u.remove) { hist.delete(u.id); continue; }
          let h = hist.get(u.id);
          if (!h) { h = []; hist.set(u.id, h); }
          h.push({ t, x: u.x, y: u.y, a: !!u.attacking, w: u.state === 'walk' });
          while (h.length > 2 && t - h[0].t > WIN) h.shift();
          if (t - h[0].t < WIN - 0.05 || h.some((p) => p.a)) continue;
          let path = 0;
          let span = 0;
          for (let i = 1; i < h.length; i++) {
            path += Math.hypot(h[i].x - h[i - 1].x, h[i].y - h[i - 1].y);
            span = Math.max(span, Math.hypot(h[i].x - h[0].x, h[i].y - h[0].y));
          }
          let kind = null;
          if (path >= 80 && span < 20) kind = 'dance';
          else if (h.every((p) => p.w) && span < 5) kind = 'frozen';
          if (!kind) continue;
          if (t - (lastFlag.get(u.id) ?? -99) < 8) continue;
          lastFlag.set(u.id, t);
          incidents.push({
            t: +t.toFixed(1), kind, side, id: u.id, type: u.type, x: Math.round(u.x), y: Math.round(u.y),
            layer: u.layer, dbg: u.dbg || '-', path: Math.round(path), span: Math.round(span),
          });
        }
      }
      return { castle: c, director: d, seed: s, end: g.phase, t: Math.round(t), incidents };
    }, { ...job, SECS });
    results.push(r);
    const tag = `${r.director}@${r.castle}#${r.seed}`;
    if (!r.incidents.length) { console.log(`ok   ${tag} (${r.t}s)`); continue; }
    const groups = {};
    for (const i of r.incidents) {
      const k = `${i.side} ${i.kind} ${i.type} L${i.layer} near (${Math.round(i.x / 40) * 40},${Math.round(i.y / 40) * 40}) [${i.dbg}]`;
      groups[k] = (groups[k] || 0) + 1;
    }
    console.log(`FAIL ${tag} (${r.t}s): ${r.incidents.length} incident(s)`);
    for (const [k, n] of Object.entries(groups).sort((a, b) => b[1] - a[1])) console.log(`       ${n}x ${k}`);
  }
  await ctx.close();
}

await Promise.all(Array.from({ length: Math.min(WORKERS, jobs.length) }, worker));
await browser.close();
server.close();

const total = results.reduce((s, r) => s + r.incidents.length, 0);
if (consoleErrors.length) { console.error('CONSOLE ERRORS:', consoleErrors.slice(0, 5)); process.exit(1); }
if (total > 0) { console.error(`STUCK AUDIT: ${total} incident(s) in ${results.filter((r) => r.incidents.length).length}/${results.length} matches`); process.exit(1); }
console.log(`STUCK AUDIT PASSED (${results.length} matches)`);
