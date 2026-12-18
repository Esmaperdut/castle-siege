// tests/ork-audit.mjs
// Headless checks for the Ork Horde and its two warlords (Gorgrak, Skabnatch).
// Fast-forwards full matches on every castle through window.__KR_AUDIT_API__ and
// verifies: no runtime errors, invariant sweeps stay clean, each warlord fields
// its signature army, and the unit gimmicks actually fire (frenzy, flight, regen,
// stupor, giant smash + topple, feints, bellows, troll leash).
//
//   node tests/ork-audit.mjs

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = 8791;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

const server = createServer(async (req, res) => {
  // the game's local match recorder (js/matchLog.js): accept and drop, audits are not logged
  if (req.method === 'POST' && req.url.startsWith('/__matchlog/')) { req.resume(); res.writeHead(204); res.end(); return; }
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

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const consoleErrors = [];
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
page.on('pageerror', (e) => consoleErrors.push(String(e.stack || e.message)));
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__KR_AUDIT_API__, null, { timeout: 15000 });

const DIRS = (process.env.DIRS || 'gorgrak,skabnatch').split(',');
const CASTLES = (process.env.CASTLES || 'stonekeep,ironcrag,riverwatch,emberhold,frostmarch').split(',');
const SECS = +(process.env.SECS || 240);
const HOLD = !!process.env.HOLD;
const report = await page.evaluate(({ DIRS, CASTLES, SECS, HOLD }) => {
  const A = window.__KR_AUDIT_API__;
  const DT = 1 / 60;
  const out = { matches: {}, scenarios: {} };
  const tele = A.teleportTracker();

  const runMatch = (castleId, directorId, seconds, seed) => {
    const g = A.createGame({ castleId, difficultyId: 'siege', directorId, seed });
    g.gold = 900;
    for (const k of ['defender_shieldbearer', 'defender_longbowman', 'defender_halberdier', 'defender_crossbowman', 'defender_longbowman']) A.station(g, k);
    const idle = A.idleTracker(3);
    const viol = [];
    const types = {};
    const engines = {};
    const seenI = new Set();
    const seenS = new Set();
    const barks = new Set();
    let frenzied = 0; let fled = 0; let dazed = 0; let burned = 0; let feints = 0; let bellows = 0;
    let maxAlive = 0;
    g.events.on('bark', (b) => barks.add(b.text));
    g.events.on('surgeLaunch', (s) => { if (s.feint) feints++; });
    g.events.on('sfx', (e) => { if (e.name === 'orkRoar' && e.args && e.args[0]) bellows++; });
    for (let t = 0; t < seconds; t += DT) {
      if (HOLD) g.keepHp = Math.max(g.keepHp, 1000); // observe the full 4:00 script
      A.stepGameSeconds(g, DT);
      let alive = 0;
      for (const inv of g.invaders) {
        if (!seenI.has(inv.id)) { seenI.add(inv.id); types[inv.type] = (types[inv.type] || 0) + 1; }
        if (inv.state === 'death') continue;
        alive++;
        if (inv.frenzyT > 0 && !inv._cf) { inv._cf = 1; frenzied++; }
        if (inv.fleeT > 0 && !inv._cfl) { inv._cfl = 1; fled++; }
        if (inv.dazeT > 0 && !inv._cd) { inv._cd = 1; dazed++; }
        if (inv.burnT > 0 && !inv._cb) { inv._cb = 1; burned++; }
      }
      maxAlive = Math.max(maxAlive, alive);
      for (const s of g.sieges) {
        if (!seenS.has(s.id)) { seenS.add(s.id); const k = `${s.faction}:${s.kind}${s.trollPush ? '+troll' : ''}`; engines[k] = (engines[k] || 0) + 1; }
      }
      if (Math.round(t / DT) % 6 === 0) {
        for (const v of A.violations(g)) viol.push({ t: +t.toFixed(1), ...v });
        for (const v of idle(g, g.time)) viol.push({ t: +t.toFixed(1), ...v });
        for (const v of tele(g)) viol.push({ t: +t.toFixed(1), ...v });
      }
      if (g.phase !== 'playing') break;
    }
    const census = {};
    for (const v of viol) census[`${v.kind}:${v.type}`] = (census[`${v.kind}:${v.type}`] || 0) + 1;
    return {
      phase: g.phase, time: +g.time.toFixed(1), keep: Math.round(g.keepHp), breaches: g.stats.breaches,
      slain: g.stats.slain, types, engines, maxAlive, frenzied, fled, dazed, burned, feints,
      barkCount: barks.size, sampleBarks: [...barks].slice(0, 4), ejects: g.ejectCount,
      violations: census, firstViol: viol.slice(0, 3), meterOk: !!g.director.personaMeter(), bellows,
    };
  };

  for (const dir of DIRS) {
    for (const c of CASTLES) {
      try {
        out.matches[`${dir}@${c}`] = runMatch(c, dir, SECS, 777);
      } catch (e) {
        out.matches[`${dir}@${c}`] = { error: String(e.stack || e) };
      }
    }
  }

  // ---- Giant: smashes a wall hard, swats rampart defenders, topples forward on death
  try {
    const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', directorId: 'gorgrak', seed: 5 });
    g.director.nextTrickle = 1e9; g.director.pending.length = 0;
    for (const s of g.director.surges) { s.telegraphed = true; s.launched = true; }
    const giant = A.spawnInvader(g, 'ork_giant', 'road_n', 'assault');
    const seg = g.segmentById.get(giant.segId);
    const hp0 = g.segmentHp[seg.id];
    let t = 0;
    for (; t < 60 && giant.state !== 'death'; t += DT) A.stepGameSeconds(g, DT);
    const wallLoss = hp0 - g.segmentHp[seg.id];
    // now kill it and see what the fall crushes
    const near = A.spawnInvader(g, 'ork_night_goblin', 'road_n', 'assault');
    near.x = giant.x + giant.facing * 40; near.y = giant.y; near.entered = true;
    const nearHp0 = near.hp;
    const segHpBefore = { ...g.segmentHp };
    giant.hp = 1;
    // fire a lethal hit through the public damage path
    let toppled = false;
    g.events.on('invaderDeath', ({ inv }) => { if (inv === giant) toppled = true; });
    const damageInvader = A.damageInvader;
    if (damageInvader) damageInvader(g, giant, 50, 'defender_crossbowman');
    const crushed = near.hp < nearHp0;
    const wallHitByFall = Object.keys(segHpBefore).some((k) => g.segmentHp[k] < segHpBefore[k]);
    out.scenarios.giant = { wallLoss: Math.round(wallLoss), seconds: +t.toFixed(1), toppled, crushed, wallHitByFall, hasHook: !!damageInvader };
  } catch (e) { out.scenarios.giant = { error: String(e.stack || e) }; }

  // ---- Troll: regenerates, but not while scalded
  try {
    const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', directorId: 'skabnatch', seed: 6 });
    g.director.nextTrickle = 1e9; g.director.pending.length = 0;
    for (const s of g.director.surges) { s.telegraphed = true; s.launched = true; }
    const tr = A.spawnInvader(g, 'ork_troll', 'road_s', 'assault');
    tr.hp = 200;
    for (let t = 0; t < 2; t += DT) A.stepGameSeconds(g, DT);
    const regen = tr.hp - 200;
    tr.burnT = 5;
    const hpB = tr.hp;
    for (let t = 0; t < 2; t += DT) A.stepGameSeconds(g, DT);
    out.scenarios.troll = { regen2s: Math.round(regen), burnedGain: Math.round(tr.hp - hpB) };
  } catch (e) { out.scenarios.troll = { error: String(e.stack || e) }; }

  return out;
}, { DIRS, CASTLES, SECS, HOLD });

console.log(JSON.stringify(report, null, 2));
console.log('CONSOLE ERRORS:', consoleErrors.slice(0, 10));
await browser.close();
server.close();
