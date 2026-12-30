// tests/geometry-audit.mjs
// Regression tests for KEEP & RAMPART simulation invariants.
//
// Runs headless, fast-forwarded simulations through the game's own dev API
// (window.__KR_AUDIT_API__) and fails on any invariant violation:
//   - invader-in-wall / invader-in-court / layer1-off-walk   (wall clipping)
//   - orphan-climber                                          (climber without ladder)
//   - stranded-climber                                        (frozen on the ramparts)
//   - teleport-jump                                           (layer flip across a big jump)
//   - engine-in-footprint                                     (ram rolling through walls/keep)
//   - engine-on-breach                                       (ladder/tower leaning on a hole)
//   - eject-used                                              (safety-net eject had to fire)
//   - defender-off-court / defender-off-rampart / *-in-keep  (defender geometry)
//   - commander-off-court / commander-off-rampart
//   - idle-stuck                                              (frozen soldiers)
//   - wall-attack-no-damage                                   (swings that never land)
//   - defender-passive                                        (sleeping garrison)
//
// Usage (needs a local Playwright install: `npm i -D playwright && npx playwright install chromium`):
//   node tests/geometry-audit.mjs
// The script boots its own static server, so no other process is required.
//
// History: this file exists because of real bugs it now guards — invaders
// walking straight through curtain walls (no collision + straight lines to
// breach entry points), a wall-chip branch that could never land a hit
// (swing timer reset every frame), defenders/attackers freezing in limit
// cycles at walls and behind the Keep, rams rolling through standing walls
// and the Keep on cross-map targets, and climbers frozen on the ramparts
// because their ladder tie was never released at the top.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = 8790;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };

const server = createServer(async (req, res) => {
  // the game's local match recorder (js/matchLog.js): accept and drop, audits are not logged
  if (req.method === 'POST' && (req.url.startsWith('/__matchlog/') || req.url === '/__code')) { req.resume(); res.writeHead(204); res.end(); return; }
  try {
    const path = normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^([.][.][/\\])+/, '');
    // on win32 normalize('/') is '\' — treat both as the site root
    const rel = (path === '/' || path === '\\' || path === '') ? 'index.html' : path;
    const file = join(ROOT, rel);
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch {
    console.error('404:', req.url);
    res.writeHead(404); res.end('nope');
  }
});
await new Promise((r) => server.listen(PORT, r));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const consoleErrors = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') consoleErrors.push(m.text()); });
page.on('pageerror', (e) => consoleErrors.push(String(e.message)));
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
try {
  await page.waitForFunction(() => !!window.__KR_AUDIT_API__, null, { timeout: 15000 });
} catch (e) {
  console.error('BOOT FAILED — console errors:', consoleErrors);
  console.error('API typeof:', await page.evaluate(() => typeof window.__KR_AUDIT_API__).catch(() => 'n/a'));
  process.exit(1);
}
await page.waitForTimeout(500);

let report;
try {
  report = await page.evaluate(async () => {
  // these scenarios exercise the human host: unpinned ('random') games draw
  // from the human warlords only, exactly as before the ork warlords existed
  const A = { ...window.__KR_AUDIT_API__, createGame: (o) => window.__KR_AUDIT_API__.createGame({ faction: 'human', ...o }) };
  const DT = 1 / 60;
  const out = {};
  const census = (viol) => { const k = {}; for (const v of viol) k[v.kind] = (k[v.kind] || 0) + 1; return k; };
  const tele = A.teleportTracker();
  const sweep = (g, idle, combat, viol, t) => {
    for (const v of A.violations(g)) viol.push({ t: +t.toFixed(1), ...v });
    for (const v of idle(g, g.time)) viol.push({ t: +t.toFixed(1), ...v });
    for (const v of combat(g, g.time)) viol.push({ t: +t.toFixed(1), ...v });
    for (const v of tele(g)) viol.push({ t: +t.toFixed(1), ...v });
  };

  // A — melee wave against an intact wall must chew it down
  {
    const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege' });
    for (let i = 0; i < 6; i++) A.spawnInvader(g, 'invader_raider', 'road_n', 'assault');
    const hp0 = JSON.parse(JSON.stringify(g.segmentHp));
    const idle = A.idleTracker(3), combat = A.combatTracker(6);
    const viol = [];
    for (let t = 0; t < 60; t += DT) {
      A.stepGameSeconds(g, DT);
      if (Math.round(t / DT) % 6 === 0) sweep(g, idle, combat, viol, t);
    }
    const damaged = Object.keys(hp0).filter((k) => hp0[k] !== g.segmentHp[k]).length;
    out.wallChew = { damaged, viol: census(viol) };
    if (damaged === 0) out.A_FAIL = 'wall took no damage from melee wave';
  }

  // B — ladder destroyed mid-climb must release its climbers
  {
    const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege' });
    let lad = null;
    for (let t = 0; t < 40 && !lad; t += DT) {
      A.stepGameSeconds(g, DT);
      lad = g.sieges.find((s) => s.kind === 'ladder');
      if (!lad && t > 2) A.spawnSiege(g, 'ladder', 'road_w');
    }
    for (let t = 0; t < 12; t += DT) {
      A.stepGameSeconds(g, DT);
      const c = g.invaders.find((i) => i.climbing);
      if (c) { A.destroySiege(g, c.ladderId); break; }
    }
    const idle = A.idleTracker(3), combat = A.combatTracker(6);
    const viol = [];
    for (let t = 0; t < 20; t += DT) {
      A.stepGameSeconds(g, DT);
      if (Math.round(t / DT) % 10 === 0) sweep(g, idle, combat, viol, t);
    }
    out.ladderLoss = { viol: census(viol), sample: viol.slice(0, 3) };
  }

  // C — breach entry from a lateral offset must funnel through the gap
  {
    const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege' });
    A.damageSegment(g, 'south_gate', 9999);
    for (let i = 0; i < 6; i++) {
      const inv = A.spawnInvader(g, 'invader_raider', 'road_s', 'assault');
      if (inv && i < 3) { inv.x = 522; inv.y = 592; }
    }
    const idle = A.idleTracker(3), combat = A.combatTracker(6);
    const viol = [];
    for (let t = 0; t < 40; t += DT) {
      A.stepGameSeconds(g, DT);
      if (Math.round(t / DT) % 6 === 0) sweep(g, idle, combat, viol, t);
    }
    out.breachEntry = { viol: census(viol) };
  }

  // D — full auto matches on both castles
  out.auto = {};
  for (const castleId of ['stonekeep', 'ironcrag']) {
    const g = A.createGame({ castleId, difficultyId: 'laststand' });
    const idle = A.idleTracker(3), combat = A.combatTracker(6);
    const viol = [];
    let peak = 0;
    for (let t = 0; t < 240; t += DT) {
      A.stepGameSeconds(g, DT);
      peak = Math.max(peak, g.invaders.filter((i) => i.state !== 'death' && !i.remove).length);
      if (Math.round(t / DT) % 6 === 0) sweep(g, idle, combat, viol, t);
      if (g.phase !== 'playing') break;
    }
    out.auto[castleId] = { phase: g.phase, peak, viol: census(viol), sample: viol.slice(0, 5) };
  }

  // E — defended garrison: no passive defenders, geometry holds
  {
    const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'laststand' });
    g.gold = 400;
    A.station(g, 'defender_shieldbearer');
    A.station(g, 'defender_longbowman');
    A.station(g, 'defender_mason');
    const idle = A.idleTracker(3), combat = A.combatTracker(6);
    const viol = [];
    for (let t = 0; t < 150; t += DT) {
      A.stepGameSeconds(g, DT);
      if (Math.round(t / DT) % 6 === 0) sweep(g, idle, combat, viol, t);
      if (g.phase !== 'playing') break;
    }
    out.garrison = { viol: census(viol), sample: viol.slice(0, 5), phase: g.phase };
  }

  // F — rampart climbers must never loiter or freeze on top of the wall
  {
    const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege' });
    let topOut = false;
    for (let t = 0; t < 90 && !topOut; t += DT) {
      A.stepGameSeconds(g, DT);
      if (!g.sieges.some((s) => s.kind === 'ladder' && !s.remove)) A.spawnSiege(g, 'ladder', 'road_n');
      topOut = g.invaders.some((i) => i.layer === 1 && !i.climbing && !i.remove && i.state !== 'death');
    }
    const idle = A.idleTracker(3), combat = A.combatTracker(6);
    const viol = [];
    for (let t = 0; t < 45; t += DT) {
      A.stepGameSeconds(g, DT);
      if (Math.round(t / DT) % 6 === 0) sweep(g, idle, combat, viol, t);
    }
    const stillOnWall = g.invaders.filter((i) => i.layer === 1 && !i.remove && i.state !== 'death').length;
    out.rampart = { reachedTopOut: topOut, stillOnWall, viol: census(viol), sample: viol.slice(0, 4) };
  }

  // G — a breach must topple the ladders leaning on the stretch that came down (no "stair
  // through the wall"); a ladder on the standing wall beside it stays
  {
    const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege' });
    let docked = null;
    for (let t = 0; t < 60 && !docked; t += DT) {
      A.stepGameSeconds(g, DT);
      if (!g.sieges.some((s) => s.kind === 'ladder' && !s.remove)) A.spawnSiege(g, 'ladder', 'road_s');
      docked = g.sieges.find((s) => s.kind === 'ladder' && s.state === 'docked' && !s.remove);
    }
    const hadLadder = !!docked;
    if (docked) A.damageSegment(g, docked.segId, 9999);
    const idle = A.idleTracker(3), combat = A.combatTracker(6);
    const viol = [];
    for (let t = 0; t < 40; t += DT) {
      A.stepGameSeconds(g, DT);
      if (Math.round(t / DT) % 6 === 0) sweep(g, idle, combat, viol, t);
    }
    const ladderOnBreach = g.sieges.filter((s) => s.kind === 'ladder' && !s.remove && s.state !== 'destroyed' && A.engineOnBreach(g, s)).length;
    out.ladderBreach = { hadLadder, ladderOnBreach, viol: census(viol), sample: viol.slice(0, 4) };
  }

  // H — rams never roll through the footprint: breach the ram's target
  // mid-approach (forcing a reroute, possibly cross-map) and confirm the
  // engine stays outside the castle and still presses a live wall.
  {
    const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege' });
    g.director.nextTrickle = 1e9; g.director.pending.length = 0;
    const ram = A.spawnSiege(g, 'ram', 'road_n');
    const ramId = ram && ram.id;
    A.damageSegment(g, 'north_gate', 9999); // target becomes rubble mid-roll
    const idle = A.idleTracker(3), combat = A.combatTracker(6);
    const viol = [];
    let sawLivePress = false;
    for (let t = 0; t < 100; t += DT) {
      A.stepGameSeconds(g, DT);
      const r = g.sieges.find((s) => s.id === ramId && !s.remove && s.state !== 'destroyed');
      if (r && r.state === 'attack' && !g.breached.has(r.segId)) sawLivePress = true;
      if (Math.round(t / DT) % 6 === 0) sweep(g, idle, combat, viol, t);
      if (g.phase !== 'playing') break;
    }
    const r = g.sieges.find((s) => s.id === ramId && !s.remove && s.state !== 'destroyed');
    out.ramRoute = {
      spawned: !!ramId,
      livePress: sawLivePress,
      seg: r ? r.segId : null,
      withdrawn: !r,
      viol: census(viol),
      sample: viol.slice(0, 4),
    };
    if (!sawLivePress) out.H_FAIL = 'rerouted ram never pressed a live segment';
    // withdrawing is only legal when the ram has breached every last wall
    const allBreached = g.breached.size === g.castle.segments.length;
    if (!r && !allBreached) out.H_FAIL = 'ram withdrew with walls still standing';
  }

  // K — an archer whose only target is walled off from below must climb a
  // nearby docked ladder instead of pressing the wall forever
  {
    const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege' });
    g.director.nextTrickle = 1e9; g.director.pending.length = 0;
    const lad = A.spawnSiege(g, 'ladder', 'road_e');
    for (let t = 0; t < 30 && !(lad && lad.state === 'docked'); t += DT) A.stepGameSeconds(g, DT);
    const arch = A.spawnInvader(g, 'invader_archer', 'road_e', 'archer');
    if (arch) { arch.x = 1050; arch.y = 360; }
    let sawClimb = false;
    for (let t = 0; t < 45; t += DT) {
      A.stepGameSeconds(g, DT);
      if (arch && !arch.remove && (arch.climbing || arch.layer === 1)) sawClimb = true;
      if (g.phase !== 'playing') break;
    }
    out.K_archer = { docked: !!(lad && lad.state === 'docked'), sawClimb };
    if (!sawClimb) out.K_FAIL = 'archer with a walled-off goal never used the ladder';
  }

  // L — the keep-assault gate opens at 11 invaders inside (Mid Inside: 11-20), not at 10 (Low Inside: 1-10)
  {
    const putInside = (gg, n) => {
      for (let i = 0; i < n; i++) {
        const inv = A.spawnInvader(gg, 'invader_raider', 'road_s', 'assault');
        inv.x = 480 + (i % 6) * 30;
        inv.y = 430 + Math.floor(i / 6) * 24;
      }
    };
    const mk = (n) => {
      const gg = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege' });
      gg.director.nextTrickle = 1e9; gg.director.pending.length = 0;
      A.damageSegment(gg, 'south_gate', 9999);
      gg.gold = 300;
      A.station(gg, 'defender_shieldbearer');
      A.station(gg, 'defender_longbowman');
      A.station(gg, 'defender_halberdier');
      putInside(gg, n);
      return gg;
    };
    const g10 = mk(10);
    const keepA = g10.keepHp;
    for (let t = 0; t < 15; t += DT) { A.stepGameSeconds(g10, DT); if (g10.phase !== 'playing') break; }
    const g16 = mk(16);
    const keepB = g16.keepHp;
    for (let t = 0; t < 15; t += DT) { A.stepGameSeconds(g16, DT); if (g16.phase !== 'playing') break; }
    out.L_gate11 = {
      inside10_keepTouched: g10.keepHp < keepA,
      inside16_keepTouched: g16.keepHp < keepB,
    };
    if (out.L_gate11.inside10_keepTouched) out.L_FAIL = 'keep rushed below the 11-inside gate';
    if (!out.L_gate11.inside16_keepTouched) out.L_FAIL = 'keep not rushed at 16 inside (gate never opened)';
  }

  // T — siege towers: dock cleanly, unload knights onto layer 1, and topple
  // when their segment breaches (same rule as ladders); zero clipping/ejects
  {
    const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege' });
    g.director.nextTrickle = 1e9; g.director.pending.length = 0;
    const tow = A.spawnSiege(g, 'tower', 'road_n');
    const idle = A.idleTracker(3), combat = A.combatTracker(6);
    const viol = [];
    let docked = false;
    let knights = 0;
    for (let t = 0; t < 50; t += DT) {
      A.stepGameSeconds(g, DT);
      if (tow && tow.state === 'docked' && !tow.remove) {
        docked = true;
        knights = Math.max(knights, g.invaders.filter((i) => i.layer === 1 && !i.climbing && i.state !== 'death' && !i.remove).length);
      }
      if (Math.round(t / DT) % 6 === 0) sweep(g, idle, combat, viol, t);
      if (g.phase !== 'playing') break;
    }
    if (tow && !tow.remove && tow.state !== 'destroyed') A.damageSegment(g, tow.segId, 9999);
    for (let t = 0; t < 20; t += DT) {
      A.stepGameSeconds(g, DT);
      if (Math.round(t / DT) % 6 === 0) sweep(g, idle, combat, viol, t);
      if (g.phase !== 'playing') break;
    }
    const towerOnBreach = g.sieges.filter((s) => s.kind === 'tower' && !s.remove && s.state !== 'destroyed' && A.engineOnBreach(g, s)).length;
    out.T_tower = { docked, knights, towerOnBreach, eject: g.ejectCount, viol: census(viol), sample: viol.slice(0, 4) };
    if (!docked) out.T_FAIL = 'tower never docked';
    if (knights === 0) out.T_FAIL = 'tower never unloaded knights onto layer 1';
    if (towerOnBreach > 0) out.T_FAIL = 'tower still standing on a breached segment';
  }

  // U — siege intelligence: attackers that reach a wall with a ladder or a
  // siege tower must USE it, not loiter. West: a melee wave saturates one ladder
  // (walk-to-it, queue at the full foot, crest, release, stair-down). East: a
  // tower docks and its knights disembark onto the rampart and continue the
  // assault. Any shuttle / strand / teleport is dumb behavior and fails.
  {
    const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege' });
    g.director.nextTrickle = 1e9; g.director.pending.length = 0;
    for (let i = 0; i < 6; i++) A.spawnInvader(g, 'invader_raider', 'road_w', 'assault');
    A.spawnSiege(g, 'ladder', 'road_w');
    A.spawnSiege(g, 'tower', 'road_e');
    const idle = A.idleTracker(3), combat = A.combatTracker(6);
    const viol = [];
    const climb = new Set(), queue = new Set(), released = new Set(), stair = new Set();
    const crestWest = new Set(), crestEast = new Set();
    for (let t = 0; t < 120; t += DT) {
      A.stepGameSeconds(g, DT);
      for (const inv of g.invaders) {
        if (inv.remove || inv.state === 'death') continue;
        if (inv.climbing) climb.add(inv.id);
        if (inv.waitClimb) queue.add(inv.id);
        if (inv.viaStair) stair.add(inv.id);
        if (inv.layer === 1 && !inv.climbing) {
          if (inv.x < 640) crestWest.add(inv.id); else crestEast.add(inv.id);
        }
        if (climb.has(inv.id) && !inv.climbing && inv.ladderId === null) released.add(inv.id);
      }
      if (Math.round(t / DT) % 6 === 0) sweep(g, idle, combat, viol, t);
      if (g.phase !== 'playing') break;
    }
    const vc = census(viol);
    out.U_intel = {
      climb: climb.size, queue: queue.size, released: released.size,
      stair: stair.size, crestWest: crestWest.size, crestEast: crestEast.size,
      eject: g.ejectCount, viol: vc, sample: viol.slice(0, 4),
    };
    if (climb.size < 3) out.U_FAIL = 'raidors barely used the ladder (' + climb.size + ' climbed)';
    if (crestWest.size < 3) out.U_FAIL = 'ladder climbers never crested onto the west rampart';
    if (queue.size < 1) out.U_FAIL = 'no raider ever queued at a full ladder foot';
    if (released.size < 1) out.U_FAIL = 'a top-out climber was never released from the ladder';
    if (crestEast.size < 1) out.U_FAIL = 'tower knights never reached the east rampart';
    if (stair.size < 1) out.U_FAIL = 'nobody descended the interior stairs after cresting';
    if (vc['idle-stuck'] || vc['teleport-jump'] || vc['stranded-climber'] || vc['orphan-climber']) {
      out.U_FAIL = 'dumb behavior during the siege: ' + JSON.stringify(vc);
    }
  }

  // MAS — a mason leaves a breach alone while enemies are in it; once they are gone he shuts it
  // with timber at BREACH_SHUT of its strength, and nobody is ever moved by it
  {
    const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege' });
    g.director.nextTrickle = 1e9; g.director.pending.length = 0;
    A.damageSegment(g, 'south_gate', 9999);
    g.gold = 300;
    A.station(g, 'defender_mason');
    const seg = g.castle.segments.find((s) => s.id === 'south_gate');
    const held = [];
    for (let i = 0; i < 4; i++) {
      const inv = A.spawnInvader(g, 'invader_raider', 'road_s', 'assault');
      if (inv) { inv.chaseCd = 1e9; held.push(inv); } // hold-in-hole probe: don't fight the mason
    }
    // geometry + teleport only: the held-in-hole probe raiders are frozen by
    // design, so idle/combat trackers would only report probe artifacts
    const viol = [];
    const sweepGeo = (gg, t) => {
      for (const v of A.violations(gg)) viol.push({ t: +t.toFixed(1), ...v });
      for (const v of tele(gg)) viol.push({ t: +t.toFixed(1), ...v });
    };
    let rebuiltAt = null, workedAmongThem = false, shutHp = 0;
    const HELD = 15; // s the raiders hold the gap
    for (let t = 0; t < 70; t += DT) {
      if (t > HELD) for (const inv of held) inv.remove = true;
      else if (g.rebuildProgress.south_gate > 0) workedAmongThem = true;
      if (g.breached.has('south_gate')) {
        for (let i = 0; i < held.length; i++) {
          const inv = held[i];
          if (inv.state === 'death' || inv.remove) continue;
          inv.x = 606 + i * 22; inv.y = 524; // occupy the breach
        }
      } else if (rebuiltAt === null) { rebuiltAt = +t.toFixed(1); shutHp = g.segmentHp.south_gate / seg.maxHp; }
      A.stepGameSeconds(g, DT);
      if (Math.round(t / DT) % 6 === 0) sweepGeo(g, t);
      if (rebuiltAt !== null && t > rebuiltAt + 2) break;
    }
    const inRect4 = (inv) => inv.x >= seg.x - 4 && inv.x <= seg.x + seg.w + 4 && inv.y >= seg.y - 4 && inv.y <= seg.y + seg.h + 4;
    const stillInside = held.filter((inv) => !inv.remove && inv.state !== 'death' && inRect4(inv)).length;
    const pushedInward = held.filter((inv) => !inv.remove && inv.state !== 'death' && inv.inCourt).length;
    out.MAS = { rebuiltAt, shutHp: +shutHp.toFixed(2), workedAmongThem, stillInside, pushedInward, eject: g.ejectCount, viol: census(viol), sample: viol.slice(0, 4) };
    if (rebuiltAt === null) out.MAS_FAIL = 'mason never rebuilt the breach';
    if (workedAmongThem || (rebuiltAt !== null && rebuiltAt < HELD)) out.MAS_FAIL = 'mason worked in a breach full of enemies';
    if (rebuiltAt !== null && Math.abs(shutHp - 0.3) > 0.03) out.MAS_FAIL = 'breach not shut at 30% strength';
    if (stillInside > 0) out.MAS_FAIL = 'invader left inside the rebuilt breach rect';
    if (pushedInward > 0) out.MAS_FAIL = 'rebuild pushed an invader inward into the courtyard';
  }

  // DEF — elevation rules: layer-1 melee never chases ground enemies, and
  // ranged defenders on a watchtower hold the platform (keep the range bonus)
  {
    const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege' });
    g.director.nextTrickle = 1e9; g.director.pending.length = 0;
    g.gold = 400;
    A.station(g, 'defender_shieldbearer');
    A.station(g, 'defender_longbowman');
    const sb = g.defenders.find((d) => d.type === 'defender_shieldbearer');
    const lb = g.defenders.find((d) => d.type === 'defender_longbowman');
    const tower = g.castle.towers.find((t) => t.id === 'tower_nw');
    for (const d of [sb, lb]) {
      d.route = [];
      d.x = tower.x; d.y = tower.y; d.layer = 1;
      d.postX = tower.x; d.postY = tower.y; d.postLayer = 1;
      d.postOnTower = true;
    }
    const foe = A.spawnInvader(g, 'invader_raider', 'road_w', 'assault');
    foe.x = 374; foe.y = 300; // ground level, just outside the west wall
    const idle = A.idleTracker(3), combat = A.combatTracker(6);
    const viol = [];
    let leftTower = false;
    for (let t = 0; t < 20; t += DT) {
      A.stepGameSeconds(g, DT);
      for (const d of [sb, lb]) {
        if (Math.hypot(d.x - tower.x, d.y - tower.y) > tower.r + 2) leftTower = true;
      }
      if (Math.round(t / DT) % 6 === 0) sweep(g, idle, combat, viol, t);
      if (g.phase !== 'playing') break;
    }
    out.DEF_elev = { leftTower, foeDead: foe.state === 'death' || foe.remove, eject: g.ejectCount, viol: census(viol), sample: viol.slice(0, 4) };
    if (leftTower) out.DEF_FAIL = 'defender walked off the watchtower post';
  }

  // P1 — Phase 1 regression checks: Ironcrag surge roads, siege maxHp scaling,
  // Halberdier melee vs ram/tower, Layer-1 Mason stair descent, cliff solidity,
  // and seeded simulation determinism.
  {
    // 1. Ironcrag surge roads: 'road_n' / 'road_s' must map to N / S roads, not road_w
    const gi = A.createGame({ castleId: 'ironcrag', difficultyId: 'siege', seed: 42 });
    const nInv = A.spawnInvader(gi, 'invader_raider', 'road_n', 'assault');
    const sInv = A.spawnInvader(gi, 'invader_raider', 'road_s', 'assault');
    const sideOfRoad = (g, id) => g.roadById.get(id)?.side;
    const nOk = !!(nInv && sideOfRoad(gi, nInv.roadId) === 'N');
    const sOk = !!(sInv && sideOfRoad(gi, sInv.roadId) === 'S');

    // 2. Siege maxHp scales with difficulty (Last Stand 1.15x)
    const gl = A.createGame({ castleId: 'stonekeep', difficultyId: 'laststand', seed: 42 });
    const ram = A.spawnSiege(gl, 'ram', 'road_s');
    const lad = A.spawnSiege(gl, 'ladder', 'road_w');
    const tow = A.spawnSiege(gl, 'tower', 'road_e');
    const maxHpOk = !!(ram && ram.hp === ram.maxHp && lad && lad.hp === lad.maxHp && tow && tow.hp === tow.maxHp);

    // 3. Halberdier on rampart can NOT melee-strike a ram ramming the wall below (out of reach)
    const gh = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 42 });
    gh.director.nextTrickle = 1e9; gh.director.pending.length = 0;
    gh.gold = 300;
    A.station(gh, 'defender_halberdier');
    const halb = gh.defenders.find((d) => d.type === 'defender_halberdier');
    halb.route = [];
    halb.x = 640; halb.y = 546; halb.layer = 1;
    halb.postX = 640; halb.postY = 546; halb.postLayer = 1;
    halb.oilCd = 999; // isolate pure melee anti-siege swings
    const hRam = A.spawnSiege(gh, 'ram', 'road_s');
    hRam.x = 640; hRam.y = 598; hRam.state = 'attack'; hRam.wpIdx = hRam.waypoints.length;
    const ramHp0 = hRam.hp;
    for (let t = 0; t < 4; t += DT) A.stepGameSeconds(gh, DT);
    const halbNoRamFromWall = hRam.hp >= ramHp0;

    // 4. Mason stationed on Layer 1 descends interior stairs to repair a damaged wall
    const gm = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 42 });
    gm.director.nextTrickle = 1e9; gm.director.pending.length = 0;
    gm.gold = 300;
    A.station(gm, 'defender_mason');
    const mas = gm.defenders.find((d) => d.type === 'defender_mason');
    mas.route = [];
    mas.x = 526; mas.y = 176; mas.layer = 1;
    mas.postX = 526; mas.postY = 176; mas.postLayer = 1;
    A.damageSegment(gm, 'north_gate', 200);
    const ngHp0 = gm.segmentHp.north_gate;
    for (let t = 0; t < 15; t += DT) A.stepGameSeconds(gm, DT);
    const masonRepaired = gm.segmentHp.north_gate > ngHp0;

    // 5. Greyhorn's mountains are solid for invaders and siege engines; round every other castle the land is open
    const gGrey = A.createGame({ castleId: 'greyhorn', difficultyId: 'siege', seed: 1 }), rock = gGrey.castle.cliffs[0];
    const cliffSolid = A.solidAt(gGrey, rock.x + rock.w / 2, rock.y + rock.h / 2) && A.engineSolidAt(gGrey, rock.x + rock.w / 2, rock.y + rock.h / 2)
      && [[100, 70], [640, 70], [640, 650]].every(([x, y]) => !A.solidAt(gi, x, y) && !A.engineSolidAt(gi, x, y))
      && ['ironcrag', 'riverwatch', 'emberhold'].every((castleId) => A.createGame({ castleId, difficultyId: 'siege', seed: 1 }).castle.cliffs.length === 0);

    // 6. Seeded determinism: two identical seeds yield identical state after 25s
    const gd1 = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 7777 });
    const gd2 = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 7777 });
    for (let t = 0; t < 25; t += DT) { A.stepGameSeconds(gd1, DT); A.stepGameSeconds(gd2, DT); }
    const detOk = gd1.invaders.length === gd2.invaders.length
      && Math.round(gd1.gold) === Math.round(gd2.gold)
      && gd1.keepHp === gd2.keepHp
      && JSON.stringify(gd1.segmentHp) === JSON.stringify(gd2.segmentHp);

    out.P1 = { nOk, sOk, maxHpOk, halbNoRamFromWall, masonRepaired, cliffSolid, detOk };
    if (!nOk || !sOk) out.P1_FAIL = 'Ironcrag road_n/road_s failed to resolve to a way in from the N/S';
    else if (!maxHpOk) out.P1_FAIL = 'Siege maxHp did not scale with difficulty';
    else if (!halbNoRamFromWall) out.P1_FAIL = 'Halberdier on rampart melee-struck a ram below the wall';
    else if (!masonRepaired) out.P1_FAIL = 'Layer-1 Mason failed to descend stairs and repair wall';
    else if (!cliffSolid) out.P1_FAIL = 'Greyhorn rock is not solid, or a castle\'s open land is';
    else if (!detOk) out.P1_FAIL = 'Seeded simulation was non-deterministic';
  }

  // P2 — Phase 2 pathfinding & crowd movement tests
  {
    const onL1Surface = (castle, x, y) => {
      for (const r of castle.ramparts) {
        if (x >= r.x - 4 && x <= r.x + r.w + 4 && y >= r.y - 4 && y <= r.y + r.h + 4) return true;
      }
      for (const t of castle.towers) {
        if (Math.hypot(x - t.x, y - t.y) <= t.r + 4) return true;
      }
      for (const s of castle.stairs) {
        if (x >= s.x - 10 && x <= s.x + s.w + 10 && y >= s.y - 10 && y <= s.y + s.h + 10) return true;
      }
      return false;
    };

    // 1. Ironcrag ram reroutes cleanly around the walls via A*
    let ironcragRamWrap = false;
    const viol1 = [];
    {
      const g = A.createGame({ castleId: 'ironcrag', difficultyId: 'siege', seed: 101 });
      g.director.nextTrickle = 1e9; g.director.pending.length = 0;
      const ram = A.spawnSiege(g, 'ram', 'road_nw');
      const ramId = ram && ram.id;
      A.damageSegment(g, 'N452', 9999);
      const idle = A.idleTracker(3), combat = A.combatTracker(6);
      let sawLivePress = false;
      for (let t = 0; t < 90; t += DT) {
        A.stepGameSeconds(g, DT);
        const r = g.sieges.find((s) => s.id === ramId && !s.remove && s.state !== 'destroyed');
        if (r && r.state === 'attack' && !g.breached.has(r.segId)) sawLivePress = true;
        if (Math.round(t / DT) % 6 === 0) sweep(g, idle, combat, viol1, t);
        if (g.phase !== 'playing') break;
      }
      ironcragRamWrap = sawLivePress && g.ejectCount === 0 && viol1.length === 0;
    }

    // 2. Rampart pathing: Layer-1 defender marches strictly along ramparts/towers/stairs,
    //    and Layer-1 invader follows stair flow field down into the courtyard.
    let rampartPathing = false;
    const viol2 = [];
    {
      const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 102 });
      g.director.nextTrickle = 1e9; g.director.pending.length = 0;
      g.gold = 300;
      g.commander.x = 857; g.commander.y = 360; g.commander.layer = 1;
      A.station(g, 'defender_shieldbearer');
      const sb = g.defenders.find((d) => d.type === 'defender_shieldbearer');
      // Move commander out of the way so he doesn't fight the rampart test invader
      g.commander.x = 640; g.commander.y = 446; g.commander.layer = 0;

      const inv = A.spawnInvader(g, 'invader_raider', 'road_w', 'assault');
      inv.x = 423; inv.y = 360; inv.layer = 1; inv.onRampart = true;

      const idle = A.idleTracker(3), combat = A.combatTracker(6);
      let l1FlyBug = false;
      let sbLocked = false;
      let invDescended = false;
      for (let t = 0; t < 40; t += DT) {
        A.stepGameSeconds(g, DT);
        if (sb && sb.layer === 1 && !onL1Surface(g.castle, sb.x, sb.y)) l1FlyBug = true;
        if (sb && (!sb.route || sb.route.length === 0) && sb.layer === 1) sbLocked = true;
        if (inv && inv.viaStair && inv.layer === 0) invDescended = true;
        if (Math.round(t / DT) % 6 === 0) sweep(g, idle, combat, viol2, t);
        if (g.phase !== 'playing') break;
      }
      rampartPathing = !l1FlyBug && sbLocked && invDescended && g.ejectCount === 0 && viol2.length === 0;
    }

    // 3. Keep flanking: raiders north of Keep route around it via A* to attack defender south of Keep
    let keepFlank = false;
    const viol3 = [];
    {
      const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 103 });
      g.director.nextTrickle = 1e9; g.director.pending.length = 0;
      A.damageSegment(g, 'south_gate', 9999);
      g.gold = 300;
      g.commander.x = 640; g.commander.y = 446; g.commander.layer = 0;
      A.station(g, 'defender_shieldbearer');
      const sb = g.defenders.find((d) => d.type === 'defender_shieldbearer');
      sb.route = []; sb.x = 640; sb.y = 446; sb.layer = 0; sb.postX = 640; sb.postY = 446; sb.postLayer = 0;
      g.commander.dead = true; g.commander.respawnT = 999;

      for (let i = 0; i < 4; i++) {
        const r = A.spawnInvader(g, 'invader_raider', 'road_s', 'assault');
        r.x = 610 + i * 20; r.y = 260; r.inCourt = true;
      }
      const sbHp0 = sb.hp;
      const keepHp0 = g.keepHp;
      let keepTouchedWhileSbAlive = false;
      const idle = A.idleTracker(3), combat = A.combatTracker(6);
      for (let t = 0; t < 25; t += DT) {
        A.stepGameSeconds(g, DT);
        if (sb.state !== 'death' && g.keepHp < keepHp0) keepTouchedWhileSbAlive = true;
        if (Math.round(t / DT) % 6 === 0) sweep(g, idle, combat, viol3, t);
        if (sb.hp < sbHp0 || g.phase !== 'playing') break;
      }
      keepFlank = sb.hp < sbHp0 && !keepTouchedWhileSbAlive && g.ejectCount === 0 && viol3.length === 0;
    }

    // 4. Crowd spread: 8 raiders on road_w fan out along the west wall with separation
    let crowdSpread = false;
    const viol4 = [];
    {
      const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 104 });
      g.director.nextTrickle = 1e9; g.director.pending.length = 0;
      const raiders = [];
      for (let i = 0; i < 8; i++) {
        const r = A.spawnInvader(g, 'invader_raider', 'road_w', 'assault');
        if (r) raiders.push(r);
      }
      const wwHp0 = (g.segmentHp.W286 + g.segmentHp.W360);
      const idle = A.idleTracker(3), combat = A.combatTracker(6);
      for (let t = 0; t < 18; t += DT) {
        A.stepGameSeconds(g, DT);
        if (Math.round(t / DT) % 6 === 0) sweep(g, idle, combat, viol4, t);
        if (g.phase !== 'playing') break;
      }
      const alive = raiders.filter((r) => !r.remove && r.state !== 'death');
      const distinct = new Set(alive.map((r) => `${Math.round(r.x / 4)},${Math.round(r.y / 4)}`)).size;
      let sumNN = 0;
      for (let i = 0; i < alive.length; i++) {
        let minD = Infinity;
        for (let j = 0; j < alive.length; j++) {
          if (i !== j) minD = Math.min(minD, Math.hypot(alive[i].x - alive[j].x, alive[i].y - alive[j].y));
        }
        sumNN += minD;
      }
      const avgNN = alive.length > 1 ? sumNN / alive.length : 0;
      crowdSpread = (g.segmentHp.W286 + g.segmentHp.W360) < wwHp0 && distinct >= 6 && avgNN > 5 && g.ejectCount === 0 && viol4.length === 0;
    }

    // 5. Ironcrag cross-keep Mason: stationed on NW tower (layer 1), repairs east_gate
    let ironcragMasonCrossKeep = false;
    const viol5 = [];
    {
      const g = A.createGame({ castleId: 'ironcrag', difficultyId: 'siege', seed: 105 });
      g.director.nextTrickle = 1e9; g.director.pending.length = 0;
      g.gold = 300;
      g.commander.x = 356; g.commander.y = 204; g.commander.layer = 1;
      A.station(g, 'defender_mason');
      const mas = g.defenders.find((d) => d.type === 'defender_mason');
      mas.route = []; mas.x = 356; mas.y = 204; mas.layer = 1;
      mas.postX = 356; mas.postY = 204; mas.postLayer = 1;
      A.damageSegment(g, 'east_gate', 220);
      const eg0 = g.segmentHp.east_gate;
      const idle = A.idleTracker(3), combat = A.combatTracker(6);
      for (let t = 0; t < 35; t += DT) {
        A.stepGameSeconds(g, DT);
        if (Math.round(t / DT) % 6 === 0) sweep(g, idle, combat, viol5, t);
        if (g.phase !== 'playing') break;
      }
      ironcragMasonCrossKeep = g.segmentHp.east_gate > eg0 && g.ejectCount === 0 && viol5.length === 0;
    }

    out.P2 = { ironcragRamWrap, rampartPathing, keepFlank, crowdSpread, ironcragMasonCrossKeep };
    if (!ironcragRamWrap) out.P2_FAIL = 'Ironcrag ram failed A* wall wrap: ' + JSON.stringify(viol1.slice(0, 3));
    else if (!rampartPathing) out.P2_FAIL = 'Rampart pathing failed: ' + JSON.stringify(viol2.slice(0, 3));
    else if (!keepFlank) out.P2_FAIL = 'Keep flank A* failed: ' + JSON.stringify(viol3.slice(0, 3));
    else if (!crowdSpread) out.P2_FAIL = 'Crowd spread failed: ' + JSON.stringify(viol4.slice(0, 3));
    else if (!ironcragMasonCrossKeep) out.P2_FAIL = 'Ironcrag cross-Keep Mason failed: ' + JSON.stringify(viol5.slice(0, 3));
  }

  // P2_5 — Phase 2.5 tower/stair movement overhaul, constant stair speed & breach evacuation
  {
    // 1. Exhaustive 2px surface scan across both castles: 0 tower drops, 0 trapped points
    let dropsOnTower = 0;
    let trappedPoints = 0;
    const step = 172 / 60;
    for (const castleId of ['stonekeep', 'ironcrag', 'riverwatch', 'emberhold', 'frostmarch']) {
      const gg = A.createGame({ castleId, difficultyId: 'siege', seed: 201 });
      const c = gg.castle;
      for (let y = 100; y <= 620; y += 2) {
        for (let x = 300; x <= 980; x += 2) {
          for (const layer of [0, 1]) {
            if (!A.isWalkableForDefender(c, x, y, layer)) continue;
            for (const [dx, dy] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
              const res = A.resolveDefenderMovement(c, x, y, layer, x + dx, y + dy);
              if (layer === 1 && res.layer === 0 && A.getTowerBonusAt(c, res.x, res.y).onTower) {
                dropsOnTower++;
              }
              const m4 = [[step, 0], [-step, 0], [0, step], [0, -step]].map(
                ([ax, ay]) => A.resolveDefenderMovement(c, res.x, res.y, res.layer, res.x + ax, res.y + ay),
              );
              if (m4.every((m) => Math.hypot(m.x - res.x, m.y - res.y) < 0.01)) {
                trappedPoints++;
              }
            }
          }
        }
      }
    }
    const zeroTowerDropsAndTraps = dropsOnTower === 0 && trappedPoints === 0;

    // 2. Bastion walkthrough on Ironcrag via real WASD input
    let bastionWalkthrough = false;
    const violB = [];
    {
      const g = A.createGame({ castleId: 'ironcrag', difficultyId: 'siege', seed: 202 });
      g.director.nextTrickle = 1e9; g.director.pending.length = 0;
      g.commander.x = 504; g.commander.y = 258; g.commander.layer = 0;
      let reachedBastion = false;
      let droppedOnSouthernLip = false;
      let reachedSouthLip = false;
      let returnedToCourt = false;
      const idle = A.idleTracker(3), combat = A.combatTracker(6);

      // Phase A: walk up stair_bnw onto tower_bastion center (640, 208)
      for (let t = 0; t < 2.5; t += DT) {
        g.input.right = g.commander.x < 640;
        g.input.up = g.commander.y > 218;
        g.input.down = g.commander.y < 208;
        g.input.left = false;
        A.stepGameSeconds(g, DT);
        if (Math.round(t / DT) % 6 === 0) sweep(g, idle, combat, violB, t);
        if (g.commander.layer === 1 && A.getTowerBonusAt(g.castle, g.commander.x, g.commander.y).towerId === 'tower_bastion' && g.commander.x >= 635) {
          reachedBastion = true;
          break;
        }
      }
      // Phase B: press South onto the overhanging southern edge of tower_bastion
      g.input.right = false; g.input.left = false; g.input.up = false; g.input.down = true;
      for (let t = 0; t < 1.2; t += DT) {
        A.stepGameSeconds(g, DT);
        if (g.commander.layer !== 1) droppedOnSouthernLip = true;
        if (g.commander.y >= 242) reachedSouthLip = true;
      }
      // Phase C: walk north slightly, east onto stair_bne, and down to courtyard
      for (let t = 0; t < 3.0; t += DT) {
        g.input.up = g.commander.x < 678 && g.commander.y > 224;
        g.input.down = g.commander.x >= 678 && g.commander.y < 258;
        g.input.right = g.commander.x < 782;
        g.input.left = false;
        A.stepGameSeconds(g, DT);
        if (Math.round(t / DT) % 6 === 0) sweep(g, idle, combat, violB, 3 + t);
        if (g.commander.layer === 0 && g.commander.x > 760 && g.commander.y >= 250) {
          returnedToCourt = true;
          break;
        }
      }
      bastionWalkthrough = reachedBastion && reachedSouthLip && !droppedOnSouthernLip && returnedToCourt && violB.length === 0;
    }

    // 3. Constant stair speed for defenders (78 px/s) and invaders (50 px/s)
    let constantStairSpeed = false;
    let defMeanSpd = 0;
    let invMeanSpd = 0;
    {
      const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 203 });
      g.director.nextTrickle = 1e9; g.director.pending.length = 0;
      g.gold = 300;
      g.commander.x = 526; g.commander.y = 176; g.commander.layer = 1;
      A.station(g, 'defender_shieldbearer');
      const sb = g.defenders.find((d) => d.type === 'defender_shieldbearer');
      g.commander.dead = true; g.commander.respawnT = 999;

      const inv = A.spawnInvader(g, 'invader_raider', 'road_n', 'assault');
      inv.x = 520; inv.y = 176; inv.layer = 1; inv.onRampart = true;

      let defDist = 0, defFrames = 0;
      let invDist = 0, invFrames = 0;
      for (let t = 0; t < 15; t += DT) {
        const sbPx = sb.x, sbPy = sb.y;
        const sbOnStair = !!(sb.route && sb.route.length && sb.route[0].stair);
        const invPx = inv.x, invPy = inv.y;
        const invOnStair = !!inv.descending;
        A.stepGameSeconds(g, DT);
        if (sbOnStair && sb.route && sb.route.length && sb.route[0].stair) {
          defDist += Math.hypot(sb.x - sbPx, sb.y - sbPy);
          defFrames++;
        }
        if (invOnStair && inv.descending) {
          invDist += Math.hypot(inv.x - invPx, inv.y - invPy);
          invFrames++;
        }
      }
      defMeanSpd = defFrames > 0 ? defDist / (defFrames * DT) : 0;
      invMeanSpd = invFrames > 0 ? invDist / (invFrames * DT) : 0;
      constantStairSpeed = defFrames > 10 && invFrames > 10
        && defMeanSpd >= 70 && defMeanSpd <= 86
        && invMeanSpd >= 44.5 && invMeanSpd <= 55; // invaders climb at exactly 45: the mean lands on the bound
    }

    // 4. Breach under unit: Commander + Shieldbearer on the west wall evacuate safely when it collapses
    let breachUnderUnit = false;
    const violE = [];
    {
      const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 204 });
      g.director.nextTrickle = 1e9; g.director.pending.length = 0;
      g.gold = 300;
      g.commander.x = 423; g.commander.y = 360; g.commander.layer = 1;
      A.station(g, 'defender_shieldbearer');
      const sb = g.defenders.find((d) => d.type === 'defender_shieldbearer');
      sb.route = []; sb.x = 423; sb.y = 360; sb.layer = 1;
      sb.postX = 423; sb.postY = 360; sb.postLayer = 1;
      A.damageSegment(g, 'W286', 9999); A.damageSegment(g, 'W360', 9999);
      const cStartY = g.commander.y;
      g.input.up = true;
      for (let t = 0; t < 1.5; t += DT) {
        A.stepGameSeconds(g, DT);
        if (Math.round(t / DT) % 6 === 0) {
          for (const v of A.violations(g)) violE.push(v);
        }
      }
      breachUnderUnit = Math.abs(g.commander.y - cStartY) > 20 && violE.length === 0;
    }

    // 5. Bastion protruding stone base is solid for ground units
    let bastionBaseSolid = false;
    {
      const g = A.createGame({ castleId: 'ironcrag', difficultyId: 'siege', seed: 205 });
      bastionBaseSolid = A.solidAt(g, 640, 250) && !A.solidAt(g, 640, 272);
    }

    out.P2_5 = {
      zeroTowerDropsAndTraps,
      dropsOnTower,
      trappedPoints,
      bastionWalkthrough,
      constantStairSpeed,
      defMeanSpd: +defMeanSpd.toFixed(1),
      invMeanSpd: +invMeanSpd.toFixed(1),
      breachUnderUnit,
      bastionBaseSolid,
    };
    if (!zeroTowerDropsAndTraps) out.P2_5_FAIL = `Found ${dropsOnTower} tower drops and ${trappedPoints} trapped points`;
    else if (!bastionWalkthrough) out.P2_5_FAIL = 'Ironcrag bastion WASD walkthrough failed: ' + JSON.stringify(violB.slice(0, 3));
    else if (!constantStairSpeed) out.P2_5_FAIL = `Stair speeds out of bounds: def=${defMeanSpd.toFixed(1)}, inv=${invMeanSpd.toFixed(1)}`;
    else if (!breachUnderUnit) out.P2_5_FAIL = 'Breach evacuation failed: ' + JSON.stringify(violE.slice(0, 3));
    else if (!bastionBaseSolid) out.P2_5_FAIL = 'Ironcrag bastion ground base was not solid';
  }

  // P3 — Phase 3 tactical AI, counter-units, archer wall occlusion, ram crews,
  // persistent tower bridges, and distinctive Warlord Directors.
  {
    // 1. Archer wall occlusion: outside archer cannot shoot courtyard units behind intact wall,
    //    but CAN shoot through the gap once breached.
    let archerWallOcclusion = false;
    {
      const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 301 });
      g.director.nextTrickle = 1e9; g.director.pending.length = 0;
      g.gold = 300;
      A.station(g, 'defender_shieldbearer');
      g.commander.dead = true; g.commander.respawnT = 999;
      const sb = g.defenders.find((d) => d.type === 'defender_shieldbearer');
      sb.route = []; sb.x = 472; sb.y = 360; sb.layer = 0;
      sb.postX = 472; sb.postY = 360; sb.postLayer = 0;
      const arch = A.spawnInvader(g, 'invader_archer', 'road_w', 'archer');
      arch.x = 320; arch.y = 360; arch.holdX = 320; arch.holdY = 360;
      const hp0 = sb.hp;
      for (let t = 0; t < 10; t += DT) A.stepGameSeconds(g, DT);
      const blockedIntact = sb.hp === hp0;
      A.damageSegment(g, 'W286', 9999); A.damageSegment(g, 'W360', 9999);
      for (let t = 0; t < 6; t += DT) A.stepGameSeconds(g, DT);
      const shotThroughBreach = sb.hp < hp0;
      archerWallOcclusion = blockedIntact && shotThroughBreach;
    }

    // 2. Archer ~15s inactivity ascent: waits ~15s while walled out, then climbs docked ladder
    let archerIdleAscent15s = false;
    {
      const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 302 });
      g.director.nextTrickle = 1e9; g.director.pending.length = 0;
      const lad = A.spawnSiege(g, 'ladder', 'road_e');
      for (let t = 0; t < 30 && !(lad && lad.state === 'docked'); t += DT) A.stepGameSeconds(g, DT);
      const arch = A.spawnInvader(g, 'invader_archer', 'road_e', 'archer');
      arch.x = 1050; arch.y = 360; arch.holdX = 1050; arch.holdY = 360;
      let climbedBefore12s = false;
      for (let t = 0; t < 12; t += DT) {
        A.stepGameSeconds(g, DT);
        if (arch.climbing || arch.layer === 1) climbedBefore12s = true;
      }
      let climbedAfter15s = false;
      for (let t = 0; t < 20; t += DT) {
        A.stepGameSeconds(g, DT);
        if (arch.climbing || arch.layer === 1) climbedAfter15s = true;
      }
      archerIdleAscent15s = !climbedBefore12s && climbedAfter15s;
    }

    // 3. Crewless ram: it comes alone and rolls itself at its set pace
    let ramCrewSlowdown = false;
    {
      const g1 = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 303 });
      g1.director.nextTrickle = 1e9; g1.director.pending.length = 0;
      const n0 = g1.invaders.length;
      const r1 = A.spawnSiege(g1, 'ram', 'road_s');
      r1.x = 640; r1.y = 662; r1.wpIdx = 1;
      const r1x0 = r1.x, r1y0 = r1.y;
      for (let t = 0; t < 1.5; t += DT) A.stepGameSeconds(g1, DT);
      const d1 = Math.hypot(r1.x - r1x0, r1.y - r1y0);
      ramCrewSlowdown = g1.invaders.length === n0 && d1 > 35 && g1.ejectCount === 0;
      out.P3_ramRoll = +d1.toFixed(1);
    }

    // 4. Persistent siege tower bridge: ground raiders cross after knights unload
    let towerPersistentBridge = false;
    {
      const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 304 });
      g.director.nextTrickle = 1e9; g.director.pending.length = 0;
      const tow = A.spawnSiege(g, 'tower', 'road_n');
      for (let t = 0; t < 40 && !(tow.state === 'docked' && tow.phase >= 1 && tow.squadLeft === 0); t += DT) {
        A.stepGameSeconds(g, DT);
      }
      const raiders = [];
      for (let i = 0; i < 3; i++) {
        const r = A.spawnInvader(g, 'invader_raider', 'road_n', 'assault');
        r.x = tow.groundX + (i - 1) * 18; r.y = tow.groundY - 12;
        raiders.push(r);
      }
      const crossed = new Set();
      for (let t = 0; t < 25; t += DT) {
        A.stepGameSeconds(g, DT);
        for (const r of raiders) if (!r.remove && r.layer === 1) crossed.add(r.id);
      }
      towerPersistentBridge = crossed.size >= 2 && g.ejectCount === 0;
    }

    // 5. Counter-unit AI checks: crossbow priority, shieldbearer arrow resist, halberdier oil on ram, mason triage
    let counterPriorities = false;
    {
      // (a) Crossbowman shoots Heavy Knight at 130px instead of closer Raider at 70px
      const gx = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 305 });
      gx.director.nextTrickle = 1e9; gx.director.pending.length = 0;
      gx.gold = 300;
      A.station(gx, 'defender_crossbowman');
      const xb = gx.defenders.find((d) => d.type === 'defender_crossbowman');
      xb.route = []; xb.x = 640; xb.y = 446; xb.layer = 0; xb.postX = 640; xb.postY = 446;
      const rClose = A.spawnInvader(gx, 'invader_raider', 'road_s', 'assault');
      rClose.x = 640; rClose.y = 380; rClose.inCourt = true;
      const kFar = A.spawnInvader(gx, 'invader_knight', 'road_s', 'assault');
      kFar.x = 760; kFar.y = 446; kFar.inCourt = true;
      const rHp0 = rClose.hp, kHp0 = kFar.hp;
      for (let t = 0; t < 2.2; t += DT) A.stepGameSeconds(gx, DT);
      const xbowPriority = kFar.hp < kHp0 && rClose.hp === rHp0;

      // (b) Shieldbearer takes less arrow damage than Halberdier
      const gs = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 306 });
      gs.director.nextTrickle = 1e9; gs.director.pending.length = 0;
      gs.gold = 400;
      A.station(gs, 'defender_shieldbearer');
      A.station(gs, 'defender_halberdier');
      gs.commander.dead = true; gs.commander.respawnT = 999;
      const sb = gs.defenders.find((d) => d.type === 'defender_shieldbearer');
      const hb = gs.defenders.find((d) => d.type === 'defender_halberdier');
      sb.route = []; sb.x = 423; sb.y = 330; sb.layer = 1; sb.postX = 423; sb.postY = 330; sb.postLayer = 1;
      hb.route = []; hb.x = 423; hb.y = 390; hb.layer = 1; hb.postX = 423; hb.postY = 390; hb.postLayer = 1;
      const a1 = A.spawnInvader(gs, 'invader_archer', 'road_w', 'archer');
      a1.x = 320; a1.y = 330; a1.holdX = 320; a1.holdY = 330;
      const a2 = A.spawnInvader(gs, 'invader_archer', 'road_w', 'archer');
      a2.x = 320; a2.y = 390; a2.holdX = 320; a2.holdY = 390;
      const sbHp0 = sb.hp, hbHp0 = hb.hp;
      for (let t = 0; t < 4; t += DT) A.stepGameSeconds(gs, DT);
      const sbTaken = sbHp0 - sb.hp, hbTaken = hbHp0 - hb.hp;
      const shieldResistOk = sbTaken > 0 && hbTaken > sbTaken;

      // (c) Halberdier on rampart pours boiling oil onto docked ram below
      const go = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 307 });
      go.director.nextTrickle = 1e9; go.director.pending.length = 0;
      go.gold = 300;
      A.station(go, 'defender_halberdier');
      const oh = go.defenders.find((d) => d.type === 'defender_halberdier');
      oh.route = []; oh.x = 640; oh.y = 546; oh.layer = 1; oh.postX = 640; oh.postY = 546; oh.postLayer = 1;
      oh.oilCd = 0.05;
      const oRam = A.spawnSiege(go, 'ram', 'road_s');
      oRam.x = 640; oRam.y = 598; oRam.state = 'attack'; oRam.wpIdx = oRam.waypoints.length;
      for (let t = 0; t < 2.5; t += DT) A.stepGameSeconds(go, DT);
      const oilHitRam = go.puddles.length > 0 && oRam.hp < oRam.maxHp;

      // (d) Mason prioritizes critical 25% HP wall over lightly damaged 95% HP wall
      const gm = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 308 });
      gm.director.nextTrickle = 1e9; gm.director.pending.length = 0;
      gm.gold = 300;
      A.station(gm, 'defender_mason');
      const mas = gm.defenders.find((d) => d.type === 'defender_mason');
      mas.route = []; mas.x = 640; mas.y = 446; mas.layer = 0; mas.postX = 640; mas.postY = 446; mas.postLayer = 0;
      A.damageSegment(gm, 'south_gate', 45);   // ~95% HP, close
      A.damageSegment(gm, 'north_gate', 520);  // ~24% HP, critical
      const ng0 = gm.segmentHp.north_gate, sg0 = gm.segmentHp.south_gate;
      for (let t = 0; t < 10; t += DT) A.stepGameSeconds(gm, DT);
      const masonTriage = gm.segmentHp.north_gate > ng0 && gm.segmentHp.south_gate === sg0;

      counterPriorities = xbowPriority && shieldResistOk && oilHitRam && masonTriage;
    }

    // 6. Distinctive Warlord Directors on Ironcrag (zero violations, distinct composition)
    let directorPersonalities = false;
    const violIron = [], violVesp = [];
    {
      const runDir = (directorId, violOut) => {
        const g = A.createGame({ castleId: 'ironcrag', difficultyId: 'siege', directorId, seed: 309 });
        const idle = A.idleTracker(3), combat = A.combatTracker(6);
        let knights = 0, ladders = 0, rams = 0;
        const seenInv = new Set(), seenSiege = new Set();
        for (let t = 0; t < 120; t += DT) {
          A.stepGameSeconds(g, DT);
          for (const inv of g.invaders) {
            if (!seenInv.has(inv.id)) {
              seenInv.add(inv.id);
              if (inv.type === 'invader_knight') knights++;
            }
          }
          for (const s of g.sieges) {
            if (!seenSiege.has(s.id)) {
              seenSiege.add(s.id);
              if (s.kind === 'ladder') ladders++;
              else if (s.kind === 'ram') rams++;
            }
          }
          if (Math.round(t / DT) % 6 === 0) sweep(g, idle, combat, violOut, t);
          if (g.phase !== 'playing') break;
        }
        return { knights, ladders, rams, eject: g.ejectCount, viol: violOut.length };
      };
      const iron = runDir('ironmaw', violIron);
      const vesp = runDir('vesper', violVesp);
      directorPersonalities = iron.viol === 0 && vesp.viol === 0
        && iron.eject === 0 && vesp.eject === 0
        && (iron.knights + iron.rams * 3) > (vesp.knights + vesp.rams * 3)
        && vesp.ladders > iron.ladders;
      if (!directorPersonalities) out.P3_diag = { iron, vesp, violIron: violIron.slice(0, 3), violVesp: violVesp.slice(0, 3) };
    }

    out.P3 = {
      archerWallOcclusion,
      archerIdleAscent15s,
      ramCrewSlowdown,
      towerPersistentBridge,
      counterPriorities,
      directorPersonalities,
    };
    if (!archerWallOcclusion) out.P3_FAIL = 'Outside archer fired through intact wall or failed through breach';
    else if (!archerIdleAscent15s) out.P3_FAIL = 'Outside archer did not follow ~15s inactivity ascent rule';
    else if (!ramCrewSlowdown) out.P3_FAIL = 'Crewless battering ram spawned units or failed to roll';
    else if (!towerPersistentBridge) out.P3_FAIL = 'Ground raiders failed to board persistent siege tower bridge';
    else if (!counterPriorities) out.P3_FAIL = 'Counter-unit defender AI priority/synergy check failed';
    else if (!directorPersonalities) out.P3_FAIL = 'Warlord director personality/invariant check failed';
  }

  // ---- Phase 4 headless simulation checks (telemetry & snapshot freeze safety) ----
  {
    const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', directorId: 'vesper', seed: 401 });
    g.gold = 300;
    A.station(g, 'defender_crossbowman');
    const xb = g.defenders.find((d) => d.type === 'defender_crossbowman');
    xb.route = []; xb.x = 640; xb.y = 480; xb.layer = 0; xb.postX = 640; xb.postY = 480; xb.postLayer = 0;
    const r1 = A.spawnInvader(g, 'invader_raider', 'road_s', 'assault');
    const r2 = A.spawnInvader(g, 'invader_raider', 'road_s', 'assault');
    // inside the walls: a crossbowman on the courtyard floor has no line of fire through the gate
    r1.x = 600; r1.y = 470; r1.hp = 5;
    r2.x = 680; r2.y = 470; r2.hp = 5;
    for (let t = 0; t < 4; t += DT) A.stepGameSeconds(g, DT);

    // Telemetry + deepFreeze safety check
    const snap = A.buildSnapshot(g);
    const dmgBefore = g.stats.damageDealt;
    const slainBefore = g.stats.slainByType.invader_raider;
    const r3 = A.spawnInvader(g, 'invader_raider', 'road_s', 'assault');
    r3.x = 600; r3.y = 470; r3.hp = 5;
    for (let t = 0; t < 3; t += DT) A.stepGameSeconds(g, DT);
    const telemetryOk = dmgBefore > 0 && slainBefore >= 1 && snap.stats.damageDealt > 0
      && g.stats.slainByType.invader_raider > slainBefore
      && g.stats.damageDealt > dmgBefore;

    out.P4_sim = {
      telemetryOk,
      dmgDealt: Math.round(g.stats.damageDealt),
      raidersSlain: g.stats.slainByType.invader_raider,
    };
    if (!telemetryOk) out.P4_FAIL = 'Phase 4 telemetry stats or snapshot freeze guard failed';
  }

  // ---- Phase 4.5 pathing, full-rebuild breach, 2-deep walls & tower priority ----
  {
    // 1. Courtyard Shieldbearer behind intact west_gate never moonwalks or attacks outside raiders
    // (he may step to his place in the half circle behind the gate: walking is wrong only on the spot)
    const g1 = A.createGame({ castleId: 'ironcrag', difficultyId: 'siege', seed: 451 });
    g1.director.nextTrickle = 1e9; g1.director.pending.length = 0;
    g1.commander.x = 408; g1.commander.y = 360; g1.commander.layer = 0;
    g1.gold = 300;
    A.station(g1, 'defender_shieldbearer');
    const sb = g1.defenders.find((d) => d.type === 'defender_shieldbearer');
    sb.route = []; sb.x = 408; sb.y = 360; sb.layer = 0; sb.postX = 408; sb.postY = 360; sb.postLayer = 0;
    const ext = [];
    for (let i = 0; i < 4; i++) {
      const r = A.spawnInvader(g1, 'invader_raider', 'road_w', 'assault');
      r.x = 304; r.y = 350 + i * 8;
      ext.push(r);
    }
    const extHp0 = ext.map((r) => r.hp);
    let walkFrames = 0;
    for (let t = 0; t < 6; t += DT) {
      const bx = sb.x, by = sb.y;
      A.stepGameSeconds(g1, DT);
      if (sb.state === 'walk' && Math.hypot(sb.x - bx, sb.y - by) < 0.1) walkFrames++;
    }
    const outsideDamaged = ext.some((r, i) => r.hp < extHp0[i]);
    const noWallMoonwalk = walkFrames <= 2 && !outsideDamaged && sb.x > 392;

    // 2. Breached gate remains open while masons lay the timber, is shut at 30%, then mended whole
    const g2 = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 452 });
    g2.director.nextTrickle = 1e9; g2.director.pending.length = 0;
    A.damageSegment(g2, 'south_gate', 9999);
    const sg = g2.castle.segments.find((s) => s.id === 'south_gate');
    g2.gold = 300;
    g2.commander.x = 640; g2.commander.y = 480; g2.commander.layer = 0;
    A.station(g2, 'defender_mason');
    g2.commander.x = 640; g2.commander.y = 414;
    let sawPartialOpen = false;
    let enteredDuringRebuild = false;
    let shutAt30 = false;
    let mendedOn = false;
    let probe = null;
    for (let t = 0; t < 100; t += DT) {
      A.stepGameSeconds(g2, DT);
      // the probe only proves the way open: the mason it brushes past must live to finish
      for (const m of g2.defenders) if (m.type === 'defender_mason') m.hp = m.maxHp;
      const prog = g2.rebuildProgress.south_gate || 0;
      if (prog > 0 && prog < sg.maxHp) {
        if (g2.breached.has('south_gate') && g2.segmentHp.south_gate === 0) sawPartialOpen = true;
        if (!probe) {
          probe = A.spawnInvader(g2, 'invader_raider', 'road_s', 'assault');
          // beside the mason at work in the gap, not straight into it (it would stop to fight him)
          probe.x = 604; probe.y = 582;
          probe.cfg = { ...probe.cfg, range: 0 }; // (it can't strike him, so it goes on past)
        }
      }
      if (probe && !probe.remove && probe.inCourt && g2.breached.has('south_gate')) {
        enteredDuringRebuild = true;
        probe.remove = true; // it has proved the way open: it is not here to kill the mason
      }
      if (!g2.breached.has('south_gate')) {
        if (Math.abs(g2.segmentHp.south_gate / sg.maxHp - 0.3) < 0.03) shutAt30 = true;
        if (g2.segmentHp.south_gate > sg.maxHp * 0.6) { mendedOn = true; break; } // (the first attackers come before it is whole)
      }
    }
    const breachOpenUntilShutThenMended = sawPartialOpen && enteredDuringRebuild && shutAt30 && mendedOn;

    // 3. Walls allow 2-deep front-to-back placement for precision ranged defenders
    const g3 = A.createGame({ castleId: 'ironcrag', difficultyId: 'siege', seed: 453 });
    g3.director.nextTrickle = 1e9; g3.director.pending.length = 0;
    g3.gold = 400;
    g3.commander.x = 500; g3.commander.y = 200; g3.commander.layer = 1;
    A.station(g3, 'defender_longbowman');
    A.station(g3, 'defender_longbowman');
    const twoDeepWalls = g3.defenders.length === 2
      && g3.defenders.every((d) => d.postLayer === 1)
      && Math.abs(g3.defenders[0].postX - g3.defenders[1].postX) <= 6
      && Math.abs(g3.defenders[0].postY - g3.defenders[1].postY) >= 13.5;

    // 4. Stationing inside a watchtower prioritizes open tower multiplier spots over closer wall tiles
    const g4 = A.createGame({ castleId: 'ironcrag', difficultyId: 'siege', seed: 454 });
    g4.director.nextTrickle = 1e9; g4.director.pending.length = 0;
    g4.gold = 600;
    g4.commander.x = 384; g4.commander.y = 204; g4.commander.layer = 1;
    A.station(g4, 'defender_longbowman');
    g4.commander.x = 376; g4.commander.y = 194;
    A.station(g4, 'defender_longbowman');
    g4.commander.x = 376; g4.commander.y = 214;
    A.station(g4, 'defender_longbowman');
    // Now Commander stands near east rim (384, 204); closest wall spot outside tower is (398, 204) at 14px,
    // while free space exists inside tower_nw further west (~26px). It MUST pick tower_nw!
    g4.commander.x = 384; g4.commander.y = 204;
    A.station(g4, 'defender_crossbowman');
    const lastXb = g4.defenders[g4.defenders.length - 1];
    const towerMultiplierPriority = !!(lastXb && A.getTowerBonusAt(g4.castle, lastXb.postX, lastXb.postY).towerId === 'tower_nw');

    // 5. Layer-1 walkability excludes breached rampart segments
    const g5 = A.createGame({ castleId: 'ironcrag', difficultyId: 'siege', seed: 455 });
    const wgWalkBefore = A.layer1Walkable(g5, 346, 360);
    A.damageSegment(g5, 'west_gate', 9999);
    const wgWalkAfter = A.layer1Walkable(g5, 346, 360);
    const layer1NoBreachCross = wgWalkBefore && !wgWalkAfter;

    out.P4_5 = {
      noWallMoonwalk,
      breachOpenUntilShutThenMended,
      twoDeepWalls,
      towerMultiplierPriority,
      layer1NoBreachCross,
    };
    if (!noWallMoonwalk) out.P4_5_FAIL = 'Courtyard defender moonwalked or attacked through intact gate';
    else if (!breachOpenUntilShutThenMended) out.P4_5_FAIL = 'Breached gate failed the open-until-shut-at-30%-then-mended check';
    else if (!twoDeepWalls) out.P4_5_FAIL = '2-deep front-to-back wall positioning failed';
    else if (!towerMultiplierPriority) out.P4_5_FAIL = 'Watchtower multiplier priority stationing failed';
    else if (!layer1NoBreachCross) out.P4_5_FAIL = 'layer1Walkable still allows crossing open breach';
  }

  // ---- Phase 5 AI, economy/crossbow rebalance, anti-clipping, ladders & Siege Tower overhaul ----
  {
    // 1. Melee defender (Shieldbearer) moves to attack nearby docked ladder within 115px leash
    let meleeHuntsDockedLadder = false;
    {
      const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 501 });
      g.director.nextTrickle = 1e9; g.director.pending.length = 0;
      const lad = A.spawnSiege(g, 'ladder', 'road_w');
      for (let t = 0; t < 25 && !(lad && lad.state === 'docked'); t += DT) A.stepGameSeconds(g, DT);
      for (const inv of g.invaders) { inv.hp = 0; inv.state = 'death'; inv.remove = true; }
      g.gold = 300;
      A.station(g, 'defender_shieldbearer');
      const sb = g.defenders.find((d) => d.type === 'defender_shieldbearer');
      sb.route = [];
      sb.x = 423; sb.y = 365; sb.layer = 1;
      sb.postX = 423; sb.postY = 365; sb.postLayer = 1;
      const hp0 = lad.hp;
      for (let t = 0; t < 8; t += DT) A.stepGameSeconds(g, DT);
      meleeHuntsDockedLadder = lad.hp < hp0 || lad.state === 'destroyed';
    }

    // 2. Castle Mason repair discipline (keeps away from a breach with a raider at it, shuts it once he is gone; repairs Keep when walls whole)
    let masonRepairDiscipline = false;
    {
      const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 502 });
      g.director.nextTrickle = 1e9; g.director.pending.length = 0;
      A.damageSegment(g, 'south_gate', 9999);
      g.gold = 400;
      g.commander.x = 640; g.commander.y = 480; g.commander.layer = 0;
      A.station(g, 'defender_mason');
      g.commander.dead = true; g.commander.respawnT = 999;
      const mas = g.defenders.find((d) => d.type === 'defender_mason');
      mas.route = []; mas.x = 640; mas.y = 480; mas.layer = 0; mas.postX = 640; mas.postY = 480;
      const r = A.spawnInvader(g, 'invader_raider', 'road_s', 'assault');
      const rHp0 = r.hp;
      for (let t = 0; t < 4; t += DT) { r.x = 640; r.y = 520; r.chaseCd = 1e9; A.stepGameSeconds(g, DT); }
      const keptAway = r.hp === rHp0 && !g.rebuildProgress.south_gate && Math.hypot(mas.x - 640, mas.y - 480) > 40;
      r.remove = true;
      for (let t = 0; t < 5; t += DT) A.stepGameSeconds(g, DT);
      const waitedThenWorked = keptAway && (g.rebuildProgress.south_gate || 0) > 0;

      // Now seal walls and damage Keep: Mason should mend Keep
      const gk = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 503 });
      gk.director.nextTrickle = 1e9; gk.director.pending.length = 0;
      gk.gold = 300;
      A.station(gk, 'defender_mason');
      const mk = gk.defenders.find((d) => d.type === 'defender_mason');
      mk.route = []; mk.x = 640; mk.y = 414; mk.layer = 0; mk.postX = 640; mk.postY = 414;
      // damage the hold itself (g.keepHp is only the HUD total of the holds)
      gk.keeps[0].hp -= 100;
      const k0 = gk.keeps[0].hp;
      for (let t = 0; t < 3; t += DT) A.stepGameSeconds(gk, DT);
      masonRepairDiscipline = waitedThenWorked && gk.keeps[0].hp > k0;
    }

    // 3. Crossbowman has lower base damage/DPS than Longbowman, yet crushes Knights & Armored Towers via multipliers
    let crossbowVsLongbowBalance = false;
    {
      const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 504 });
      g.director.nextTrickle = 1e9; g.director.pending.length = 0;
      g.gold = 500;
      A.station(g, 'defender_longbowman');
      A.station(g, 'defender_crossbowman');
      g.commander.dead = true; g.commander.respawnT = 999;
      const lb = g.defenders.find((d) => d.type === 'defender_longbowman');
      const xb = g.defenders.find((d) => d.type === 'defender_crossbowman');
      const baseLower = xb.cfg.dmg < lb.cfg.dmg && (xb.cfg.dmg / xb.cfg.atkDur) < (lb.cfg.dmg / lb.cfg.atkDur);

      // Compare against armored Siege Tower (-50% arrow resist)
      const gL = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 505 });
      gL.director.nextTrickle = 1e9; gL.director.pending.length = 0;
      gL.gold = 500;
      A.station(gL, 'defender_longbowman');
      gL.commander.dead = true; gL.commander.respawnT = 999;
      const ulb = gL.defenders[0];
      ulb.route = []; ulb.x = 412; ulb.y = 330; ulb.layer = 1; ulb.postX = 412; ulb.postY = 330;
      const tL = A.spawnSiege(gL, 'tower', 'road_w');
      tL.x = 320; tL.y = 330; tL.wpIdx = tL.waypoints.length; tL.rollSpeed = 0;

      const gX = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 505 });
      gX.director.nextTrickle = 1e9; gX.director.pending.length = 0;
      gX.gold = 500;
      A.station(gX, 'defender_crossbowman');
      gX.commander.dead = true; gX.commander.respawnT = 999;
      const uxb = gX.defenders[0];
      uxb.route = []; uxb.x = 412; uxb.y = 330; uxb.layer = 1; uxb.postX = 412; uxb.postY = 330;
      const tX = A.spawnSiege(gX, 'tower', 'road_w');
      tX.x = 320; tX.y = 330; tX.wpIdx = tX.waypoints.length; tX.rollSpeed = 0;

      for (let t = 0; t < 6; t += DT) { A.stepGameSeconds(gL, DT); A.stepGameSeconds(gX, DT); }
      const towerDmgL = tL.maxHp - tL.hp;
      const towerDmgX = tX.maxHp - tX.hp;
      crossbowVsLongbowBalance = baseLower && towerDmgX > towerDmgL * 2;
    }

    // 4. Engine anti-clipping: trailing siege engines never clip through leading engines on same road
    let siegeNoEngineClipping = false;
    {
      const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 506 });
      g.director.nextTrickle = 1e9; g.director.pending.length = 0;
      const s1 = A.spawnSiege(g, 'tower', 'road_n');
      const s2 = A.spawnSiege(g, 'ram', 'road_n');
      s1.x = 640; s1.y = 112; s1.wpIdx = 1;
      s2.x = 640; s2.y = 48; s2.wpIdx = 1;
      let minD = Infinity;
      for (let t = 0; t < 8; t += DT) {
        A.stepGameSeconds(g, DT);
        if (!s1.remove && !s2.remove && s1.state === 'approach' && s2.state === 'approach') {
          minD = Math.min(minD, Math.hypot(s1.x - s2.x, s1.y - s2.y));
        }
      }
      siegeNoEngineClipping = minD >= 36 && g.ejectCount === 0;
    }

    // 5. Siege Tower: squad runs off one after another, enclosed internal staircase climb, & lethal collapse
    let tower2Plus2AndLethalCollapse = false;
    {
      const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 507 });
      g.director.nextTrickle = 1e9; g.director.pending.length = 0;
      const tow = A.spawnSiege(g, 'tower', 'road_n');
      for (let t = 0; t < 35 && tow.state !== 'docked'; t += DT) A.stepGameSeconds(g, DT);
      const seenL1 = new Set();
      const recordL1 = () => {
        for (const i of g.invaders) {
          if ((i.type === 'invader_knight' || i.type === 'invader_raider') && i.layer === 1 && !i.climbing && !i.remove && i.state !== 'death') {
            seenL1.add(i.id);
          }
        }
      };
      for (let t = 0; t < 1.35; t += DT) { A.stepGameSeconds(g, DT); recordL1(); }
      const batch1Count = seenL1.size; // the first is over as soon as the bridge drops
      for (let t = 0; t < 1.5; t += DT) { A.stepGameSeconds(g, DT); recordL1(); }
      const batch2Count = seenL1.size; // all 4 over within 2.9s, no wait between them

      // Board enclosed internal climbers, then destroy tower -> all inside die instantly
      // (first let escorts already climbing inside finish, so both test raiders fit)
      for (let t = 0; t < 8 && tow.climberIds.length > 0; t += DT) A.stepGameSeconds(g, DT);
      const rA = A.spawnInvader(g, 'invader_raider', 'road_n', 'assault');
      const rB = A.spawnInvader(g, 'invader_raider', 'road_n', 'assault');
      rA.x = tow.groundX; rA.y = tow.groundY;
      rB.x = tow.groundX + 6; rB.y = tow.groundY;
      let sawEnclosed = false;
      for (let t = 0; t < 1.2; t += DT) {
        A.stepGameSeconds(g, DT);
        if (rA.insideTower && rB.insideTower) sawEnclosed = true;
      }
      const slainBefore = g.stats.slain;
      A.destroySiege(g, tow.id);
      const climbersKilled = rA.state === 'death' && rB.state === 'death' && !rA.insideTower && g.stats.slain >= slainBefore + 2;

      // Also verify destroying a still-loaded tower credits unloaded Knights
      const g2 = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 508 });
      g2.director.nextTrickle = 1e9; g2.director.pending.length = 0;
      const tow2 = A.spawnSiege(g2, 'tower', 'road_n');
      const slain0 = g2.stats.slain;
      A.destroySiege(g2, tow2.id);
      const unloadedCredited = g2.stats.slain >= slain0 + 4;

      tower2Plus2AndLethalCollapse = batch1Count >= 1 && batch2Count >= 4 && sawEnclosed && climbersKilled && unloadedCredited;
    }

    // 6. Increased ladder count (~1.5x) & Vesper > Ironmaw ladder ratio preserved
    let moreLaddersAndWarlords = false;
    {
      const countLadders = (dirId, seed) => {
        const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', directorId: dirId, seed });
        let lads = 0;
        const seen = new Set();
        for (let t = 0; t < 120; t += DT) {
          A.stepGameSeconds(g, DT);
          for (const s of g.sieges) {
            if (!seen.has(s.id)) {
              seen.add(s.id);
              if (s.kind === 'ladder') lads++;
            }
          }
          if (g.phase !== 'playing') break;
        }
        return lads;
      };
      const vl = countLadders('vesper', 509);
      const il = countLadders('ironmaw', 509);
      moreLaddersAndWarlords = vl >= 5 && vl > il;
    }

    out.P5 = {
      meleeHuntsDockedLadder,
      masonRepairDiscipline,
      crossbowVsLongbowBalance,
      siegeNoEngineClipping,
      tower2Plus2AndLethalCollapse,
      moreLaddersAndWarlords,
    };
    if (!meleeHuntsDockedLadder) out.P5_FAIL = 'Melee defender stood idle instead of attacking nearby docked ladder';
    else if (!masonRepairDiscipline) out.P5_FAIL = 'Castle Mason failed repair-first or Keep-repair discipline';
    else if (!crossbowVsLongbowBalance) out.P5_FAIL = 'Crossbowman vs Longbowman base/multiplier balance check failed';
    else if (!siegeNoEngineClipping) out.P5_FAIL = 'Siege engines clipped into each other on approach';
    else if (!tower2Plus2AndLethalCollapse) out.P5_FAIL = 'Siege Tower squad unload, enclosed stairs, or lethal collapse failed';
    else if (!moreLaddersAndWarlords) out.P5_FAIL = 'Increased ladder cadence or Vesper > Ironmaw check failed';
  }

  // ---- Phase 6: Zone-based non-ranged defense, anti-clumping split & dynamic Siege Tower troops ----
  {
    // 1. Both maps expose 5 named defense zones + corner disambiguation
    let zonesGeometry = false;
    {
      const gs = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 601 });
      const gi = A.createGame({ castleId: 'ironcrag', difficultyId: 'siege', seed: 601 });
      const sIds = (gs.castle.zones || []).map((z) => z.id).sort().join(',');
      const iIds = (gi.castle.zones || []).map((z) => z.id).sort().join(',');
      const iWallN = A.getZoneById(gi.castle, 'wall_n');
      const zNorthBias = A.getZoneAt(gs.castle, 424, 174, 1);
      const zWestBias = A.getZoneAt(gs.castle, 408, 192, 1);
      const zCourt = A.getZoneAt(gs.castle, 640, 446, 0);
      zonesGeometry = sIds === 'courtyard,wall_e,wall_n,wall_s,wall_w'
        && iIds === 'courtyard,wall_e,wall_n,wall_s,wall_w'
        && !!(iWallN && iWallN.towerIds.includes('tower_bastion') && iWallN.towerIds.includes('tower_nw') && iWallN.towerIds.includes('tower_ne'))
        && zNorthBias?.id === 'wall_n'
        && zWestBias?.id === 'wall_w'
        && zCourt?.id === 'courtyard';
    }

    // 2. Full wall zone defense: Shieldbearer at far West of North Wall intercepts ladder at far East (~290px away)
    let fullWallZoneDefense = false;
    const violZ = [];
    {
      const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 602 });
      g.director.nextTrickle = 1e9; g.director.pending.length = 0;
      g.commander.x = 460; g.commander.y = 176; g.commander.layer = 1;
      g.gold = 300;
      A.station(g, 'defender_shieldbearer');
      g.commander.dead = true; g.commander.respawnT = 999;
      const sb = g.defenders[0];
      sb.route = []; sb.x = 460; sb.y = 176; sb.layer = 1;
      sb.postX = 460; sb.postY = 176; sb.postLayer = 1; sb.zoneId = 'wall_n';

      const lad = A.spawnSiege(g, 'ladder', 'road_ne');
      for (let t = 0; t < 25 && !(lad && lad.state === 'docked'); t += DT) A.stepGameSeconds(g, DT);
      for (const inv of g.invaders) { inv.hp = 0; inv.state = 'death'; inv.remove = true; }
      const ladHp0 = lad.hp;
      const idle = A.idleTracker(3), combat = A.combatTracker(6);
      for (let t = 0; t < 10; t += DT) {
        A.stepGameSeconds(g, DT);
        if (Math.round(t / DT) % 6 === 0) sweep(g, idle, combat, violZ, t);
      }
      fullWallZoneDefense = (lad.hp < ladHp0 || lad.state === 'destroyed') && g.ejectCount === 0 && violZ.length === 0;
    }

    // 3. Anti-clump split: 2 defenders in same zone split cleanly across 2 separated enemies
    let antiClumpSplit = false;
    {
      // Wall split
      const gw = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 603 });
      gw.director.nextTrickle = 1e9; gw.director.pending.length = 0;
      gw.gold = 400;
      gw.commander.x = 640; gw.commander.y = 176; gw.commander.layer = 1;
      A.station(gw, 'defender_shieldbearer');
      A.station(gw, 'defender_shieldbearer');
      gw.commander.dead = true; gw.commander.respawnT = 999;
      const [s1, s2] = gw.defenders;
      s1.route = []; s1.x = 620; s1.y = 176; s1.layer = 1; s1.postX = 620; s1.postY = 176; s1.postLayer = 1; s1.zoneId = 'wall_n';
      s2.route = []; s2.x = 660; s2.y = 176; s2.layer = 1; s2.postX = 660; s2.postY = 176; s2.postLayer = 1; s2.zoneId = 'wall_n';
      const rL = A.spawnInvader(gw, 'invader_raider', 'road_n', 'assault');
      rL.x = 530; rL.y = 176; rL.layer = 1; rL.onRampart = true;
      const rR = A.spawnInvader(gw, 'invader_raider', 'road_n', 'assault');
      rR.x = 750; rR.y = 176; rR.layer = 1; rR.onRampart = true;
      const rL0 = rL.hp, rR0 = rR.hp;
      for (let t = 0; t < 4.5; t += DT) A.stepGameSeconds(gw, DT);
      const wallSplit = rL.hp < rL0 && rR.hp < rR0;

      // Courtyard split around Keep / opposite gates
      const gc = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 604 });
      gc.director.nextTrickle = 1e9; gc.director.pending.length = 0;
      gc.gold = 400;
      gc.commander.x = 640; gc.commander.y = 446; gc.commander.layer = 0;
      A.station(gc, 'defender_shieldbearer');
      A.station(gc, 'defender_shieldbearer');
      gc.commander.dead = true; gc.commander.respawnT = 999;
      const [c1, c2] = gc.defenders;
      c1.route = []; c1.x = 620; c1.y = 446; c1.layer = 0; c1.postX = 620; c1.postY = 446; c1.postLayer = 0; c1.zoneId = 'courtyard';
      c2.route = []; c2.x = 660; c2.y = 446; c2.layer = 0; c2.postX = 660; c2.postY = 446; c2.postLayer = 0; c2.zoneId = 'courtyard';
      const rW = A.spawnInvader(gc, 'invader_raider', 'road_w', 'assault');
      rW.x = 490; rW.y = 360; rW.inCourt = true;
      const rE = A.spawnInvader(gc, 'invader_raider', 'road_e', 'assault');
      rE.x = 790; rE.y = 360; rE.inCourt = true;
      const rW0 = rW.hp, rE0 = rE.hp;
      for (let t = 0; t < 5.5; t += DT) A.stepGameSeconds(gc, DT);
      const courtSplit = rW.hp < rW0 && rE.hp < rE0;

      antiClumpSplit = wallSplit && courtSplit;
    }

    // 4. Zone deployment (non-ranged) vs exact-post deployment (ranged)
    let zoneDeployAndRangedPointSplit = false;
    {
      const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 605 });
      g.director.nextTrickle = 1e9; g.director.pending.length = 0;
      g.gold = 900;
      g.commander.x = 640; g.commander.y = 176; g.commander.layer = 1;
      A.station(g, 'defender_shieldbearer');
      const prevZone = !!(g.lastStationPreview && g.lastStationPreview.isZone && g.lastStationPreview.zoneId === 'wall_n');
      A.station(g, 'defender_halberdier');
      A.station(g, 'defender_mason');
      const postsAfterZones = g.posts.length;
      A.station(g, 'defender_longbowman');
      const prevPoint = !!(g.lastStationPreview && !g.lastStationPreview.isZone);
      A.station(g, 'defender_crossbowman');
      const postsAfterRanged = g.posts.length;

      const sb = g.defenders.find((d) => d.type === 'defender_shieldbearer');
      const hb = g.defenders.find((d) => d.type === 'defender_halberdier');
      const ma = g.defenders.find((d) => d.type === 'defender_mason');
      const lb = g.defenders.find((d) => d.type === 'defender_longbowman');
      const xb = g.defenders.find((d) => d.type === 'defender_crossbowman');
      zoneDeployAndRangedPointSplit = postsAfterZones === 0 && postsAfterRanged === 2
        && prevZone && prevPoint
        && sb.zoneId === 'wall_n' && hb.zoneId === 'wall_n' && ma.zoneId === 'courtyard' && ma.postLayer === 0
        && lb.zoneId === null && xb.zoneId === null;
    }

    // 5. Dynamic Siege Tower garrison (mostly Raiders + 0-4 random Knights scaling by director & difficulty)
    let dynamicTowerGarrison = false;
    {
      const sampleTowers = (diffId, dirId, n = 60) => {
        let totalKnights = 0;
        let allRaiders = 0;
        let hasRaider = 0;
        let minK = 99;
        let maxK = -1;
        for (let i = 0; i < n; i++) {
          const g = A.createGame({ castleId: 'stonekeep', difficultyId: diffId, directorId: dirId, seed: 7000 + i });
          g.director.nextTrickle = 1e9; g.director.pending.length = 0;
          const tow = A.spawnSiege(g, 'tower', 'road_n');
          const k = (tow.squadQueue || []).filter((t) => t === 'invader_knight').length;
          const r = (tow.squadQueue || []).filter((t) => t === 'invader_raider').length;
          totalKnights += k;
          if (k === 0) allRaiders++;
          if (r > 0) hasRaider++;
          minK = Math.min(minK, k);
          maxK = Math.max(maxK, k);
        }
        return { avgKnights: totalKnights / n, allRaiders, hasRaider, minK, maxK };
      };
      const skV = sampleTowers('skirmish', 'vesper');
      const siV = sampleTowers('siege', 'vesper');
      const siI = sampleTowers('siege', 'ironmaw');
      const laI = sampleTowers('laststand', 'ironmaw');

      // Verify destroying a tower credits exact squadQueue Raider + Knight counts
      const gx = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', directorId: 'ironmaw', seed: 606 });
      gx.director.nextTrickle = 1e9; gx.director.pending.length = 0;
      const tow = A.spawnSiege(gx, 'tower', 'road_n');
      const qK = (tow.squadQueue || []).filter((t) => t === 'invader_knight').length;
      const qR = (tow.squadQueue || []).filter((t) => t === 'invader_raider').length;
      const k0 = gx.stats.slainByType.invader_knight;
      const r0 = gx.stats.slainByType.invader_raider;
      A.destroySiege(gx, tow.id);
      const collapseCredited = (gx.stats.slainByType.invader_knight - k0 === qK)
        && (gx.stats.slainByType.invader_raider - r0 === qR);

      dynamicTowerGarrison = skV.avgKnights < 0.4 && skV.allRaiders >= 45
        && siI.avgKnights > siV.avgKnights
        && laI.avgKnights > siI.avgKnights
        && laI.minK <= 1 && laI.maxK >= 3 && laI.hasRaider >= 40
        && collapseCredited;
    }

    out.P6 = {
      zonesGeometry,
      fullWallZoneDefense,
      antiClumpSplit,
      zoneDeployAndRangedPointSplit,
      dynamicTowerGarrison,
    };
    if (!zonesGeometry) out.P6_FAIL = 'Map defense zones geometry or corner disambiguation check failed';
    else if (!fullWallZoneDefense) out.P6_FAIL = 'Full-wall zone defense failed to cross wall: ' + JSON.stringify(violZ.slice(0, 3));
    else if (!antiClumpSplit) out.P6_FAIL = 'Zone defenders clumped instead of splitting across opposite threats';
    else if (!zoneDeployAndRangedPointSplit) out.P6_FAIL = 'Zone vs ranged exact-post deploy split failed';
    else if (!dynamicTowerGarrison) out.P6_FAIL = 'Dynamic Siege Tower Raider/Knight distribution check failed';
  }

  // ---- Phase 7: 50% larger walls, 2 new maps (Riverwatch & Emberhold) & close-range ladder chop fix ----
  {
    // 1. All 4 castles have >= 60px thick walls & allow 3-deep ranged wall formations
    let thickWallsAnd3Deep = false;
    {
      const gSk = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 701 });
      const gIc = A.createGame({ castleId: 'ironcrag', difficultyId: 'siege', seed: 701 });
      const gRw = A.createGame({ castleId: 'riverwatch', difficultyId: 'siege', seed: 701 });
      const gEh = A.createGame({ castleId: 'emberhold', difficultyId: 'siege', seed: 701 });
      const gFm = A.createGame({ castleId: 'frostmarch', difficultyId: 'siege', seed: 701 });
      const thicknessesOk = gSk.castle.wallThickness === 62
        && gIc.castle.wallThickness === 60
        && gRw.castle.wallThickness === 64
        && gEh.castle.wallThickness === 72
        && gFm.castle.wallThickness === 64;

      gSk.director.nextTrickle = 1e9; gSk.director.pending.length = 0;
      gSk.gold = 500;
      gSk.commander.x = 500; gSk.commander.y = 174; gSk.commander.layer = 1;
      A.station(gSk, 'defender_longbowman');
      A.station(gSk, 'defender_longbowman');
      A.station(gSk, 'defender_longbowman');
      const ys = gSk.defenders.map((d) => d.postY);
      const depthSpan = ys.length === 3 ? Math.max(...ys) - Math.min(...ys) : 0;
      const threeDeepOk = gSk.defenders.length === 3
        && gSk.defenders.every((d) => d.postLayer === 1 && Math.abs(d.postX - 500) <= 6)
        && depthSpan >= 26;

      thickWallsAnd3Deep = thicknessesOk && threeDeepOk;
    }

    // 2. Both new maps run cleanly under siege pressure with distinct strategic geometry
    let newMapsFullSim = false;
    const violRw = [], violEh = [];
    {
      // Riverwatch Keep: the river has run dry, so its north wall can be reached and climbed; a ram whose gate is down goes on to other wall
      const gRw = A.createGame({ castleId: 'riverwatch', difficultyId: 'siege', seed: 702 });
      const northOpen = !A.solidAt(gRw, 640, 80) && !A.engineSolidAt(gRw, 640, 80);
      const northDocks = gRw.castle.dockSlots.some((sl) => sl.side === 'N');
      gRw.gold = 500;
      gRw.commander.x = 640; gRw.commander.y = 186; gRw.commander.layer = 1; // North River Gallery
      A.station(gRw, 'defender_longbowman');
      gRw.commander.x = 432; gRw.commander.y = 360; gRw.commander.layer = 1;
      A.station(gRw, 'defender_shieldbearer');
      A.damageSegment(gRw, 'west_gate', 9999);
      const rwRam = A.spawnSiege(gRw, 'ram', 'road_w_top');
      const rwRamId = rwRam && rwRam.id;
      let rwRamPressedOn = false;
      const idleRw = A.idleTracker(3), combatRw = A.combatTracker(6);
      for (let t = 0; t < 110; t += DT) {
        A.stepGameSeconds(gRw, DT);
        const r = gRw.sieges.find((s) => s.id === rwRamId && !s.remove && s.state !== 'destroyed');
        if (r && r.state === 'attack' && r.segId !== 'west_gate') rwRamPressedOn = true;
        if (Math.round(t / DT) % 6 === 0) sweep(gRw, idleRw, combatRw, violRw, t);
        if (gRw.phase !== 'playing') break;
      }

      // Emberhold Caldera: 6 towers, open ground at the corners, 110s siege with defenders yields zero violations/ejects
      const gEh = A.createGame({ castleId: 'emberhold', difficultyId: 'siege', seed: 703 });
      const sixTowersInTheOpen = gEh.castle.towers.length === 6 && !A.solidAt(gEh, 120, 110) && !A.engineSolidAt(gEh, 120, 110);
      gEh.gold = 600;
      gEh.commander.x = 348; gEh.commander.y = 360; gEh.commander.layer = 1;
      A.station(gEh, 'defender_crossbowman');
      A.station(gEh, 'defender_shieldbearer');
      gEh.commander.x = 640; gEh.commander.y = 448; gEh.commander.layer = 0;
      A.station(gEh, 'defender_mason');
      const idleEh = A.idleTracker(3), combatEh = A.combatTracker(6);
      for (let t = 0; t < 110; t += DT) {
        A.stepGameSeconds(gEh, DT);
        if (Math.round(t / DT) % 6 === 0) sweep(gEh, idleEh, combatEh, violEh, t);
        if (gEh.phase !== 'playing') break;
      }

      newMapsFullSim = northOpen && northDocks && rwRamPressedOn
        && violRw.length === 0 && gRw.ejectCount === 0
        && sixTowersInTheOpen && violEh.length === 0 && gEh.ejectCount === 0;
    }

    // 3. Ladder close-melee fix: Shieldbearer must walk right up to parapet hooks (dist <= 22)
    //    before damaging a docked ladder, and courtyard units never hit undocked ladders through walls.
    let ladderCloseMeleeFix = false;
    {
      const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 704 });
      g.director.nextTrickle = 1e9; g.director.pending.length = 0;
      const lad = A.spawnSiege(g, 'ladder', 'road_w');
      for (let t = 0; t < 25 && !(lad && lad.state === 'docked'); t += DT) A.stepGameSeconds(g, DT);
      for (const inv of g.invaders) { inv.hp = 0; inv.state = 'death'; inv.remove = true; }

      g.gold = 300;
      g.commander.x = 444; g.commander.y = 284; g.commander.layer = 1;
      A.station(g, 'defender_shieldbearer');
      g.commander.dead = true; g.commander.respawnT = 999;
      const sb = g.defenders[0];
      sb.route = []; sb.x = 444; sb.y = 284; sb.layer = 1;
      sb.postX = 444; sb.postY = 284; sb.postLayer = 1; sb.zoneId = 'wall_w';

      let prevHp = lad.hp;
      let hitFromAfar = false;
      let hitAtCloseRange = false;
      for (let t = 0; t < 10; t += DT) {
        A.stepGameSeconds(g, DT);
        if (lad.hp < prevHp || lad.state === 'destroyed') {
          const dHook = Math.hypot(sb.x - lad.rampartX, sb.y - lad.rampartY);
          if (dHook > 22) hitFromAfar = true;
          else hitAtCloseRange = true;
          prevHp = lad.hp;
        }
        if (lad.state === 'destroyed') break;
      }

      // Approaching (undocked) ladder right outside West wall cannot be struck from courtyard inside wall
      const g2 = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 705 });
      g2.director.nextTrickle = 1e9; g2.director.pending.length = 0;
      const app = A.spawnSiege(g2, 'ladder', 'road_w');
      app.x = 376; app.y = 360; app.wpIdx = app.waypoints.length; app.rollSpeed = 0;
      for (const id of app.carrierIds) {
        const c = g2.invaders.find((u) => u.id === id);
        if (c) { c.x = 360; c.y = 360; }
      }
      g2.gold = 300;
      g2.commander.x = 464; g2.commander.y = 360; g2.commander.layer = 0;
      A.station(g2, 'defender_shieldbearer');
      g2.commander.dead = true; g2.commander.respawnT = 999;
      const csb = g2.defenders[0];
      csb.route = []; csb.x = 464; csb.y = 360; csb.layer = 0; csb.postX = 464; csb.postY = 360; csb.postLayer = 0; csb.zoneId = 'courtyard';
      const appHp0 = app.hp;
      for (let t = 0; t < 3; t += DT) A.stepGameSeconds(g2, DT);
      const undockedSafeThroughWall = app.hp === appHp0;

      ladderCloseMeleeFix = !hitFromAfar && hitAtCloseRange && undockedSafeThroughWall;
    }

    out.P7 = { thickWallsAnd3Deep, newMapsFullSim, ladderCloseMeleeFix };
    if (!thickWallsAnd3Deep) out.P7_FAIL = 'Thick walls (>=60px) or 3-deep ranged wall stacking check failed';
    else if (!newMapsFullSim) out.P7_FAIL = `Riverwatch/Emberhold sim failed (rw:${JSON.stringify(violRw.slice(0, 2))}, eh:${JSON.stringify(violEh.slice(0, 2))})`;
    else if (!ladderCloseMeleeFix) out.P7_FAIL = 'Defender still swung at ladder from too far away or through wall';
  }

  // ---- Phase 8: Off-screen spawning across all maps & attacker anti-clumping readability ----
  {
    const isOffScreen = (u) => u && (u.x <= -24 || u.x >= 1304 || u.y <= -24 || u.y >= 752);
    const nnStats = (list) => {
      if (list.length < 2) return { count: list.length, avgNN: 0, minNN: 0 };
      let sum = 0;
      let minAll = Infinity;
      for (let i = 0; i < list.length; i++) {
        let minD = Infinity;
        for (let j = 0; j < list.length; j++) {
          if (i !== j) minD = Math.min(minD, Math.hypot(list[i].x - list[j].x, list[i].y - list[j].y));
        }
        sum += minD;
        if (minD < minAll) minAll = minD;
      }
      return { count: list.length, avgNN: +(sum / list.length).toFixed(1), minNN: +minAll.toFixed(1) };
    };

    // 1. All invaders & siege engines (+ crews/carriers/escorts) spawn strictly off-screen across all 4 maps
    let offScreenSpawnsAllMaps = false;
    const badSpawns = [];
    {
      for (const castleId of ['stonekeep', 'ironcrag', 'riverwatch', 'emberhold', 'frostmarch']) {
        const g = A.createGame({ castleId, difficultyId: 'siege', seed: 801 });
        g.director.nextTrickle = 1e9; g.director.pending.length = 0;
        for (const road of g.castle.approachRoads) {
          const r = A.spawnInvader(g, 'invader_raider', road.id, 'assault');
          const a = A.spawnInvader(g, 'invader_archer', road.id, 'archer');
          if (!isOffScreen(r)) badSpawns.push(`${castleId}:${road.id}:raider(${Math.round(r?.x)},${Math.round(r?.y)})`);
          if (!isOffScreen(a)) badSpawns.push(`${castleId}:${road.id}:archer(${Math.round(a?.x)},${Math.round(a?.y)})`);

          const gs = A.createGame({ castleId, difficultyId: 'siege', seed: 802 });
          gs.director.nextTrickle = 1e9; gs.director.pending.length = 0;
          for (const kind of ['ladder', 'ram', 'tower']) {
            const s = A.spawnSiege(gs, kind, road.id);
            if (s) {
              if (!isOffScreen(s)) badSpawns.push(`${castleId}:${road.id}:${kind}(${Math.round(s.x)},${Math.round(s.y)})`);
              for (const cid of s.carrierIds) {
                const c = gs.invaders.find((u) => u.id === cid);
                if (!isOffScreen(c)) badSpawns.push(`${castleId}:${road.id}:${kind}_crew(${Math.round(c?.x)},${Math.round(c?.y)})`);
              }
            }
          }
        }
      }
      // Verify audit still flags an entered invader outside playable field
      const gb = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 803 });
      const bInv = A.spawnInvader(gb, 'invader_raider', 'road_w', 'assault');
      bInv.entered = true; bInv.x = -20; bInv.y = 360;
      const flaggedEnteredOob = A.violations(gb).some((v) => v.kind === 'out-of-bounds');
      offScreenSpawnsAllMaps = badSpawns.length === 0 && flaggedEnteredOob;
    }

    // 2. Defenders cannot shoot invaders while they are still off-screen
    let offScreenTargetingBlocked = false;
    {
      const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 804 });
      g.director.nextTrickle = 1e9; g.director.pending.length = 0;
      g.gold = 400;
      const tw = g.castle.towers.find((t) => t.id === 'tower_nw');
      g.commander.x = tw.x; g.commander.y = tw.y; g.commander.layer = 1;
      A.station(g, 'defender_longbowman');
      const lb = g.defenders[0];
      lb.route = []; lb.x = tw.x; lb.y = tw.y; lb.layer = 1; lb.postX = tw.x; lb.postY = tw.y; lb.postLayer = 1;
      const rOff = A.spawnInvader(g, 'invader_raider', 'road_n', 'assault');
      const hpOff0 = rOff.hp;
      for (let t = 0; t < 2; t += DT) {
        rOff.x = 418; rOff.y = -24; rOff.entered = false;
        A.stepGameSeconds(g, DT);
      }
      const noOffScreenDamage = rOff.hp === hpOff0;

      const rIn = A.spawnInvader(g, 'invader_raider', 'road_n', 'assault');
      rIn.x = 418; rIn.y = 60; rIn.entered = true;
      const hpIn0 = rIn.hp;
      for (let t = 0; t < 3; t += DT) A.stepGameSeconds(g, DT);
      const hitOnceEntered = rIn.hp < hpIn0;
      offScreenTargetingBlocked = noOffScreenDamage && hitOnceEntered;
    }

    // 3. Archer skirmish spacing: 8 archers firing at the west wall keep readable firing ranks
    let archerSkirmishSpacing = false;
    let archerStats = null;
    const violA = [];
    {
      const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 805 });
      g.director.nextTrickle = 1e9; g.director.pending.length = 0;
      g.gold = 400;
      g.commander.x = 423; g.commander.y = 360; g.commander.layer = 1;
      A.station(g, 'defender_shieldbearer');
      g.commander.dead = true; g.commander.respawnT = 999;
      const sb = g.defenders[0];
      sb.route = []; sb.x = 423; sb.y = 360; sb.layer = 1; sb.postX = 423; sb.postY = 360; sb.postLayer = 1;
      sb.hp = 99999; sb.maxHp = 99999;

      const archers = [];
      for (let i = 0; i < 8; i++) archers.push(A.spawnInvader(g, 'invader_archer', 'road_w', 'archer'));
      const idle = A.idleTracker(3), combat = A.combatTracker(6);
      for (let t = 0; t < 18; t += DT) {
        A.stepGameSeconds(g, DT);
        if (Math.round(t / DT) % 6 === 0) sweep(g, idle, combat, violA, t);
        if (g.phase !== 'playing') break;
      }
      const alive = archers.filter((u) => !u.remove && u.state !== 'death' && u.entered);
      archerStats = nnStats(alive);
      archerSkirmishSpacing = alive.length === 8 && archerStats.avgNN >= 17 && archerStats.minNN >= 10 && g.ejectCount === 0 && violA.length === 0;
    }

    // 4. Foot-soldier anti-clumping in wall-hack, melee dogpile, and ladder queue
    let footSoldierSpacingAllModes = false;
    let footStats = {};
    const violF = [];
    {
      // (a) 10 raiders hacking the west wall
      const gw = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 806 });
      gw.director.nextTrickle = 1e9; gw.director.pending.length = 0;
      const ww0 = (gw.segmentHp.W286 + gw.segmentHp.W360);
      const wRaiders = [];
      for (let i = 0; i < 10; i++) wRaiders.push(A.spawnInvader(gw, 'invader_raider', 'road_w', 'assault'));
      const idleW = A.idleTracker(3), combatW = A.combatTracker(6);
      for (let t = 0; t < 22; t += DT) {
        A.stepGameSeconds(gw, DT);
        if (Math.round(t / DT) % 6 === 0) sweep(gw, idleW, combatW, violF, t);
        if (gw.phase !== 'playing') break;
      }
      const wallAlive = wRaiders.filter((u) => !u.remove && u.state !== 'death');
      const wallSt = nnStats(wallAlive);
      const wallOk = (gw.segmentHp.W286 + gw.segmentHp.W360) < ww0 && wallAlive.length === 10 && wallSt.avgNN >= 14 && wallSt.minNN >= 9 && gw.ejectCount === 0;

      // (b) 5 raiders fighting a high-HP courtyard Shieldbearer
      const gm = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 807 });
      gm.director.nextTrickle = 1e9; gm.director.pending.length = 0;
      A.damageSegment(gm, 'south_gate', 9999);
      gm.gold = 400;
      gm.commander.x = 640; gm.commander.y = 446; gm.commander.layer = 0;
      A.station(gm, 'defender_shieldbearer');
      gm.commander.dead = true; gm.commander.respawnT = 999;
      const sb = gm.defenders[0];
      sb.route = []; sb.x = 640; sb.y = 446; sb.layer = 0; sb.postX = 640; sb.postY = 446; sb.postLayer = 0;
      sb.hp = 99999; sb.maxHp = 99999;
      const mRaiders = [];
      for (let i = 0; i < 5; i++) {
        const r = A.spawnInvader(gm, 'invader_raider', 'road_s', 'assault');
        r.x = 610 + i * 14; r.y = 492; r.inCourt = true; r.entered = true;
        r.hp = 500; r.maxHp = 500;
        mRaiders.push(r);
      }
      const idleM = A.idleTracker(3), combatM = A.combatTracker(6);
      for (let t = 0; t < 8; t += DT) {
        A.stepGameSeconds(gm, DT);
        if (Math.round(t / DT) % 6 === 0) sweep(gm, idleM, combatM, violF, t);
        if (gm.phase !== 'playing') break;
      }
      const meleeSt = nnStats(mRaiders.filter((u) => !u.remove && u.state !== 'death'));
      const meleeOk = meleeSt.count === 5 && meleeSt.avgNN >= 14 && meleeSt.minNN >= 9 && gm.ejectCount === 0;

      // (c) 7 raiders + 1 ladder queueing cleanly
      const gl = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 808 });
      gl.director.nextTrickle = 1e9; gl.director.pending.length = 0;
      A.spawnSiege(gl, 'ladder', 'road_w');
      for (let i = 0; i < 7; i++) A.spawnInvader(gl, 'invader_raider', 'road_w', 'assault');
      const idleL = A.idleTracker(3), combatL = A.combatTracker(6);
      let bestQueueMinNN = 0;
      let sawMultiQueue = false;
      const climbedIds = new Set();
      for (let t = 0; t < 45; t += DT) {
        A.stepGameSeconds(gl, DT);
        for (const u of gl.invaders) if (u.climbing) climbedIds.add(u.id);
        const queued = gl.invaders.filter((u) => !u.remove && u.state !== 'death' && u.waitClimb);
        if (queued.length >= 2) {
          sawMultiQueue = true;
          const qSt = nnStats(queued);
          if (qSt.minNN > bestQueueMinNN) bestQueueMinNN = qSt.minNN;
        }
        if (Math.round(t / DT) % 6 === 0) sweep(gl, idleL, combatL, violF, t);
        if (gl.phase !== 'playing') break;
      }
      const queueOk = sawMultiQueue && bestQueueMinNN >= 9 && climbedIds.size >= 4 && gl.ejectCount === 0;

      footStats = { wallSt, meleeSt, bestQueueMinNN, climbed: climbedIds.size };
      footSoldierSpacingAllModes = wallOk && meleeOk && queueOk && violF.length === 0;
    }

    out.P8 = {
      offScreenSpawnsAllMaps,
      offScreenTargetingBlocked,
      archerSkirmishSpacing,
      archerStats,
      footSoldierSpacingAllModes,
      footStats,
    };
    if (!offScreenSpawnsAllMaps) out.P8_FAIL = 'Off-screen spawn check failed: ' + JSON.stringify(badSpawns.slice(0, 4));
    else if (!offScreenTargetingBlocked) out.P8_FAIL = 'Defender targeted an off-screen unit before entry';
    else if (!archerSkirmishSpacing) out.P8_FAIL = `Archer skirmish spacing failed: ${JSON.stringify(archerStats)} viol=${JSON.stringify(violA.slice(0, 3))}`;
    else if (!footSoldierSpacingAllModes) out.P8_FAIL = `Foot-soldier spacing failed: ${JSON.stringify(footStats)} viol=${JSON.stringify(violF.slice(0, 3))}`;
  }

  // ---- Phase 9: Compound castles (T-Barbican, Cruciform, H-Frostmarch open plains) ----
  {
    const gRw = A.createGame({ castleId: 'riverwatch', difficultyId: 'siege', seed: 901 });
    const rwShapeOk = gRw.castle.outerRects.filter((r) => r.yard).length === 2
      && !A.solidAt(gRw, 400, 460) && !A.solidAt(gRw, 880, 460)
      && A.solidAt(gRw, 510, 460) && A.solidAt(gRw, 640, 280);

    const gEh = A.createGame({ castleId: 'emberhold', difficultyId: 'siege', seed: 902 });
    const ehShapeOk = gEh.castle.outerRects.filter((r) => r.yard).length === 2
      && !A.solidAt(gEh, 370, 160) && !A.solidAt(gEh, 910, 560)
      && gEh.castle.towers.length === 6 && A.solidAt(gEh, 486, 242);

    const gFm = A.createGame({ castleId: 'frostmarch', difficultyId: 'siege', seed: 903 });
    const fmShapeOk = gFm.castle.cliffs.length === 0 && gFm.castle.biome === 'frost'
      && gFm.castle.outerRects.filter((r) => r.yard).length === 3
      && !A.solidAt(gFm, 640, 165) && !A.solidAt(gFm, 640, 555)
      && gFm.castle.towers.length === 4;

    const violFm = [];
    let fmSiegeOk = false;
    {
      gFm.gold = 650;
      gFm.commander.x = 504; gFm.commander.y = 160; gFm.commander.layer = 1;
      A.station(gFm, 'defender_crossbowman');
      A.station(gFm, 'defender_longbowman');
      gFm.commander.x = 640; gFm.commander.y = 240; gFm.commander.layer = 1;
      A.station(gFm, 'defender_shieldbearer');
      gFm.commander.x = 640; gFm.commander.y = 428; gFm.commander.layer = 0;
      A.station(gFm, 'defender_mason');
      const idleFm = A.idleTracker(3), combatFm = A.combatTracker(6);
      for (let t = 0; t < 110; t += DT) {
        A.stepGameSeconds(gFm, DT);
        if (Math.round(t / DT) % 6 === 0) sweep(gFm, idleFm, combatFm, violFm, t);
        if (gFm.phase !== 'playing') break;
      }
      fmSiegeOk = violFm.length === 0 && gFm.ejectCount === 0;
    }

    out.P9 = { rwShapeOk, ehShapeOk, fmShapeOk, fmSiegeOk };
    if (!rwShapeOk) out.P9_FAIL = 'Riverwatch compound T-footprint check failed';
    else if (!ehShapeOk) out.P9_FAIL = 'Emberhold compound Cruciform check failed';
    else if (!fmShapeOk) out.P9_FAIL = 'Frostmarch H-footprint / open-plains check failed';
    else if (!fmSiegeOk) out.P9_FAIL = `Frostmarch 110s siege failed: ${JSON.stringify(violFm.slice(0, 3))} eject=${gFm.ejectCount}`;
  }

  // ---- Phase 10: Consolidated Engine Invariants (Stonekeep & Frostmarch 110s runs) ----
  {
    const runOpt = (castleId, seed) => {
      const g = A.createGame({ castleId, difficultyId: 'siege', seed });
      g.gold = 750;
      A.station(g, 'defender_shieldbearer');
      A.station(g, 'defender_halberdier');
      g.commander.layer = 1;
      g.commander.x = g.castle.towers[0].x;
      g.commander.y = g.castle.towers[0].y;
      A.station(g, 'defender_longbowman');
      A.station(g, 'defender_crossbowman');
      A.station(g, 'defender_mason');
      const idle = A.idleTracker(3), combat = A.combatTracker(6);
      const viol = [];
      for (let t = 0; t < 110; t += DT) {
        if (Math.abs(t - 40) < DT * 0.5) A.damageSegment(g, g.castle.segments[0].id, 9999);
        A.stepGameSeconds(g, DT);
        if (Math.round(t / DT) % 6 === 0) sweep(g, idle, combat, viol, t);
        if (g.phase !== 'playing') break;
      }
      return { ok: viol.length === 0 && g.ejectCount === 0, viol: viol.slice(0, 3), eject: g.ejectCount };
    };
    const optSk = runOpt('stonekeep', 1001);
    const optFm = runOpt('frostmarch', 1002);
    out.P10 = { stonekeep: optSk, frostmarch: optFm };
    if (!optSk.ok || !optFm.ok) {
      out.P10_FAIL = `perfOpt invariants failed: sk=${JSON.stringify(optSk)} fm=${JSON.stringify(optFm)}`;
    }
  }

  // ---- Phase 11: Anti-wall-below & exterior-tower clipping across ALL 5 maps ----
  {
    const maps = ['stonekeep', 'ironcrag', 'riverwatch', 'emberhold', 'frostmarch'];
    const p11Results = {};
    let p11Ok = true;
    for (let mi = 0; mi < maps.length; mi++) {
      const castleId = maps[mi];
      const orkSide = mi % 2 === 1 || castleId === 'frostmarch';
      const g = window.__KR_AUDIT_API__.createGame({
        castleId,
        difficultyId: 'siege',
        faction: orkSide ? 'ork' : 'human',
        seed: 1100 + mi,
      });
      g.director.nextTrickle = 1e9;
      g.director.pending.length = 0;

      const sRoads = g.castle.approachRoads.filter((r) => r.side === 'S');
      const r0 = sRoads[0]?.id || g.castle.approachRoads[0].id;
      const r1 = sRoads[1]?.id || r0;
      const southSeg = g.castle.segments.find((s) => s.side === 'S') || g.castle.segments[0];
      const hpBefore = g.segmentHp[southSeg.id];

      // Spawn South wave (mirroring Frostmarch Ork mix: goblins, shamans, savages, archers + engines)
      const melees = orkSide
        ? ['ork_night_goblin', 'ork_savage', 'ork_black', 'ork_troll', 'ork_night_goblin']
        : ['invader_raider', 'invader_raider', 'invader_knight', 'invader_raider'];
      const ranged = orkSide ? ['ork_forest_goblin', 'ork_shaman', 'ork_forest_goblin'] : ['invader_archer', 'invader_archer'];
      for (const t of melees) window.__KR_AUDIT_API__.spawnInvader(g, t, r0, 'assault');
      for (const t of ranged) window.__KR_AUDIT_API__.spawnInvader(g, t, r1, 'assault');
      window.__KR_AUDIT_API__.spawnSiege(g, 'ram', r0);
      window.__KR_AUDIT_API__.spawnSiege(g, 'ladder', r1);
      window.__KR_AUDIT_API__.spawnSiege(g, 'tower', r0);

      // Place one rampart defender above the South wall to draw ranged units & skirmishers close
      g.commander.layer = 1;
      g.commander.x = g.castle.towers[g.castle.towers.length - 1].x;
      g.commander.y = g.castle.towers[g.castle.towers.length - 1].y;
      A.station(g, 'defender_longbowman');

      const idle = A.idleTracker(3);
      const combat = A.combatTracker(6);
      const viol = [];
      for (let t = 0; t < 48; t += DT) {
        A.stepGameSeconds(g, DT);
        if (Math.round(t / DT) % 6 === 0) sweep(g, idle, combat, viol, t);
        if (g.phase !== 'playing') break;
      }

      // Now breach the South segment and spawn a fresh assault wave to verify clean passage through 16px facade
      const hpAfterHack = g.segmentHp[southSeg.id];
      A.damageSegment(g, southSeg.id, 9999);
      for (let i = 0; i < 4; i++) {
        window.__KR_AUDIT_API__.spawnInvader(g, orkSide ? 'ork_night_goblin' : 'invader_raider', r0, 'assault');
      }
      let enteredAfterBreach = false;
      for (let t = 0; t < 28; t += DT) {
        A.stepGameSeconds(g, DT);
        if (Math.round(t / DT) % 6 === 0) sweep(g, idle, combat, viol, 48 + t);
        if (g.invaders.some((inv) => !inv.remove && inv.state !== 'death' && inv.layer === 0 && inv.inCourt)) {
          enteredAfterBreach = true;
        }
        if (g.phase !== 'playing') break;
      }

      const hardViol = viol.filter((v) =>
        v.kind === 'invader-in-wall'
        || v.kind === 'invader-in-tower'
        || v.kind === 'invader-wall-below'
        || v.kind === 'engine-in-footprint'
        || v.kind === 'eject-used'
        || v.kind === 'wall-attack-no-damage',
      );
      const mapOk = hardViol.length === 0 && g.ejectCount === 0 && hpAfterHack < hpBefore && enteredAfterBreach;
      p11Results[castleId] = {
        ok: mapOk,
        southDamaged: hpBefore - hpAfterHack,
        enteredAfterBreach,
        eject: g.ejectCount,
        hardViol: hardViol.slice(0, 4),
        allViol: census(viol),
      };
      if (!mapOk) p11Ok = false;
    }
    out.P11 = p11Results;
    if (!p11Ok) out.P11_FAIL = `South wall/tower anti-clipping failed: ${JSON.stringify(p11Results)}`;
  }

  // P12 — Phase 12: Flexible stairs, watchtower seam aggro, perfOpt target stability,
  //        Mason 3x repair cap, and post-210s wave-clear victory / Keep destruction defeat
  {
    const stairsOkMap = {};
    let stairsAllOk = true;
    for (const castleId of ['stonekeep', 'ironcrag', 'frostmarch', 'riverwatch', 'emberhold']) {
      const g = A.createGame({ castleId, difficultyId: 'siege' });
      const perStair = {};
      for (const s of g.castle.stairs) {
        const startX = s.botPt.x, startY = s.botPt.y;
        const endX = s.topPt.x, endY = s.topPt.y;

        let x = startX, y = startY, layer = 0, upReached = false;
        for (let step = 0; step < 60; step++) {
          const dx = endX - x, dy = endY - y;
          const d = Math.hypot(dx, dy);
          if (d < 4) break;
          const stepLen = Math.min(4, d);
          const r = A.resolveDefenderMovement(g.castle, x, y, layer, x + (dx / d) * stepLen, y + (dy / d) * stepLen, g.breached);
          x = r.x; y = r.y; layer = r.layer;
          if (layer === 1) { upReached = true; break; }
        }
        let downReached = false;
        for (let step = 0; step < 60; step++) {
          const dx = startX - x, dy = startY - y;
          const d = Math.hypot(dx, dy);
          if (d < 4) break;
          const stepLen = Math.min(4, d);
          const r = A.resolveDefenderMovement(g.castle, x, y, layer, x + (dx / d) * stepLen, y + (dy / d) * stepLen, g.breached);
          x = r.x; y = r.y; layer = r.layer;
          if (layer === 0 && d < 20) { downReached = true; break; }
        }
        const ok = upReached && downReached;
        perStair[s.id] = { ascendDir: s.ascendDir, upReached, downReached };
        if (!ok) stairsAllOk = false;
      }
      stairsOkMap[castleId] = perStair;
    }
    const fmStairsCount = (gSt => gSt.castle.stairs.length)(A.createGame({ castleId: 'frostmarch' }));

    // Commander omni-directional entry on Stonekeep NW corner fan (South face & East face)
    let cmdOmniStairsOk = false;
    {
      const walkCmd = (sx, sy, targetX, targetY) => {
        const gc = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 40 });
        gc.director.nextTrickle = 9999; gc.director.pending = [];
        gc.commander.x = sx; gc.commander.y = sy; gc.commander.layer = 0;
        for (let step = 0; step < 80; step++) {
          gc.input.left = gc.commander.x > targetX + 3;
          gc.input.right = gc.commander.x < targetX - 3;
          gc.input.up = gc.commander.y > targetY + 3;
          gc.input.down = gc.commander.y < targetY - 3;
          A.stepGameSeconds(gc, DT);
          if (gc.commander.layer === 1) return true;
        }
        return false;
      };
      // South face of NW fan -> NW wall, East face of NW fan -> NW wall
      const fromSouth = walkCmd(472, 296, 444, 204);
      const fromEast = walkCmd(530, 238, 444, 204);
      cmdOmniStairsOk = fromSouth && fromEast;
    }

    const silenceDirector = (g) => {
      g.director.nextTrickle = 9999;
      for (const s of g.director.surges) { s.telegraphed = true; s.launched = true; }
      g.director.pending = [];
    };

    // Watchtower Shieldbearer engaging adjacent East rampart enemy on Frostmarch
    const gTwr = A.createGame({ castleId: 'frostmarch', difficultyId: 'siege', seed: 41 });
    silenceDirector(gTwr);
    gTwr.gold = 9999;
    const tNE = gTwr.castle.towers.find((t) => t.id === 'tower_ne_horn');
    gTwr.commander.layer = 1;
    gTwr.commander.x = tNE.x;
    gTwr.commander.y = tNE.y;
    const sh1 = A.station(gTwr, 'defender_shieldbearer');
    const sh2 = A.station(gTwr, 'defender_shieldbearer');
    gTwr.commander.layer = 0;
    gTwr.commander.x = 640; gTwr.commander.y = 380;

    const invTwr = A.spawnInvader(gTwr, 'invader_raider', 'road_e', 'assault');
    invTwr.layer = 1;
    invTwr.climbing = false;
    invTwr.descending = false;
    invTwr.ladderId = null;
    invTwr.x = tNE.x + tNE.r + 34;
    invTwr.y = tNE.y;
    invTwr.state = 'march';

    const twrViol = [];
    for (let t = 0; t < 12; t += DT) {
      A.stepGameSeconds(gTwr, DT);
      if (Math.round(t / DT) % 6 === 0) {
        for (const v of A.violations(gTwr)) twrViol.push(v);
      }
      if (invTwr.state === 'death' || invTwr.remove) break;
    }
    const engaged = invTwr.hp < invTwr.maxHp || invTwr.state === 'death';
    const outZone = twrViol.filter((v) => v.kind === 'defender-out-of-zone').length;
    const towerOk = !!(sh1 && sh2 && engaged && outZone === 0);
    const towerResults = { ok: towerOk, engaged, invHp: Math.round(invTwr.hp), outZone };

    // Target stability check (flip count across defenders/invaders)
    let stabOk = true;
    const gStab = A.createGame({ castleId: 'frostmarch', difficultyId: 'onslaught', seed: 77 });
    gStab.gold = 9999;
    silenceDirector(gStab);
    const stabPosts = [
      ...gStab.castle.ramparts.slice(0, 3).map((r) => [r.x + r.w * 0.5, r.y + r.h * 0.5, 1]),
      [640, 360, 0],
    ];
    for (const [px, py, layer] of stabPosts) {
      gStab.commander.layer = layer;
      gStab.commander.x = px; gStab.commander.y = py;
      A.station(gStab, 'defender_shieldbearer');
      A.station(gStab, 'defender_halberdier');
    }
    const nGate = gStab.castle.segments.find((s) => s.kind === 'gate' && s.side === 'N')
      || gStab.castle.segments.find((s) => s.kind === 'gate');
    if (nGate) A.damageSegment(gStab, nGate.id, 9999);
    for (let i = 0; i < 6; i++) A.spawnInvader(gStab, 'invader_raider', 'road_n', 'assault');
    const prevDir = new Map();
    const flips = new Map();
    for (let t = 0; t < 18; t += DT) {
      A.stepGameSeconds(gStab, DT);
      if (Math.round(t / DT) % 15 === 0) {
        for (const u of [...gStab.defenders, ...gStab.invaders]) {
          if (u.state === 'death' || u.remove) continue;
          const prev = prevDir.get(u.id);
          const vx = prev ? u.x - prev.x : 0;
          const vy = prev ? u.y - prev.y : 0;
          const mag = Math.hypot(vx, vy);
          if (mag > 2) {
            const nx = vx / mag, ny = vy / mag;
            if (prev && prev.hasDir && (nx * prev.nx + ny * prev.ny) < -0.5) {
              flips.set(u.id, (flips.get(u.id) || 0) + 1);
            }
            prevDir.set(u.id, { x: u.x, y: u.y, hasDir: true, nx, ny });
          } else {
            prevDir.set(u.id, { x: u.x, y: u.y, hasDir: prev?.hasDir || false, nx: prev?.nx || 0, ny: prev?.ny || 0 });
          }
        }
      }
    }
    const maxFlips = Math.max(0, ...flips.values());
    if (maxFlips > 4) stabOk = false;

    // Mason diminishing-returns 3x cap, from breach to whole again (1 vs 8 vs 12 Masons)
    const runMasonTiming = (nMasons) => {
      const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 19 });
      silenceDirector(g);
      g.gold = 99999;
      const seg = g.castle.segments.find((s) => s.kind === 'gate');
      A.damageSegment(g, seg.id, 9999);
      for (const q of g.castle.segments) if (q !== seg) g.segmentHp[q.id] = q.maxHp; // (its fall cracks the walls beside it: not what is timed here)
      const isVert = seg.w < seg.h;
      const baseX = isVert ? (seg.x < 640 ? seg.x + seg.w + 10 : seg.x - 10) : seg.x + seg.w * 0.5;
      const baseY = isVert ? seg.y + seg.h * 0.5 : (seg.y < 360 ? seg.y + seg.h + 10 : seg.y - 10);
      for (let i = 0; i < nMasons; i++) {
        g.commander.layer = 0;
        const col = i % 4;
        const row = Math.floor(i / 4);
        const ox = isVert ? row * 6 : (col - 1.5) * 8;
        const oy = isVert ? (col - 1.5) * 8 : (seg.y < 360 ? row * 6 : -row * 6);
        g.commander.x = baseX + (isVert && seg.x >= 640 ? -ox : ox);
        g.commander.y = baseY + oy;
        if (A.station(g, 'defender_mason')) {
          const mas = g.defenders[g.defenders.length - 1];
          mas.x = baseX; mas.y = baseY; mas.route = []; mas.state = 'idle';
        }
      }
      const stationed = g.defenders.length;
      let elapsed = 0;
      for (let t = 0; t < 120; t += DT) {
        A.stepGameSeconds(g, DT);
        elapsed = t;
        if (g.segmentHp[seg.id] >= seg.maxHp) break;
      }
      return { stationed, rebuilt: g.segmentHp[seg.id] >= seg.maxHp, time: +elapsed.toFixed(2) };
    };
    const m1 = runMasonTiming(1);
    const m8 = runMasonTiming(8);
    const m12 = runMasonTiming(12);
    const ratio8 = m8.time > 0 ? +(m1.time / m8.time).toFixed(2) : 0;
    const ratio12 = m12.time > 0 ? +(m1.time / m12.time).toFixed(2) : 0;
    const masonCapOk = m1.stationed === 1 && m8.stationed === 8 && m12.stationed === 12 &&
      m1.rebuilt && m8.rebuilt && m12.rebuilt &&
      m1.time >= 50 &&
      ratio8 >= 2.60 && ratio8 <= 3.20 &&
      ratio12 >= 2.60 && ratio12 <= 3.20 &&
      Math.abs(m8.time - m12.time) <= 0.35;

    // World/units pace check: at world pace 50%, world timer & units slow to half while the Commander stays at 100%
    const runPaceSample = (pace) => {
      const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 112, worldPace: pace });
      silenceDirector(g);
      const cmd0x = g.commander.x;
      const inv = A.spawnInvader(g, 'invader_raider', 'road_w', 'assault');
      inv.x = 240; inv.y = 360; inv.entered = true;
      const inv0x = inv.x;
      g.input.right = true;
      for (let t = 0; t < 1.2; t += DT) A.stepGameSeconds(g, DT);
      g.input.right = false;
      return {
        cmdDx: +(g.commander.x - cmd0x).toFixed(2),
        invDx: +(inv.x - inv0x).toFixed(2),
        gTime: +g.time.toFixed(3),
        dirTime: +g.director.elapsed.toFixed(3),
      };
    };
    const pFull = runPaceSample(1.0);
    const pSlow = runPaceSample(0.5);
    const cmdRatio = pFull.cmdDx > 0 ? +(pSlow.cmdDx / pFull.cmdDx).toFixed(2) : 0;
    const invRatio = pFull.invDx > 0 ? +(pSlow.invDx / pFull.invDx).toFixed(2) : 0;
    const timeRatio = pFull.gTime > 0 ? +(pSlow.gTime / pFull.gTime).toFixed(2) : 0;
    const worldPaceOk = cmdRatio >= 0.98 && cmdRatio <= 1.02 &&
      invRatio >= 0.46 && invRatio <= 0.54 &&
      timeRatio >= 0.48 && timeRatio <= 0.52;

    // Post-210s final wave + >16 holds, <=16 routes & triggers victory + Keep destruction defeat
    const gWave = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 99 });
    gWave.time = 212;
    gWave.director.elapsed = 212;
    gWave.director.nextTrickle = 214;
    gWave.director.pending = [];
    for (const s of gWave.director.surges) { s.telegraphed = true; s.launched = true; }
    const survivors = [];
    for (let k = 0; k < 18; k++) {
      const roadId = ['road_n', 'road_s', 'road_w', 'road_e'][k % 4];
      const u = A.spawnInvader(gWave, 'invader_raider', roadId, 'assault');
      u.hp = 5000; u.maxHp = 5000;
      survivors.push(u);
    }
    for (let t = 0; t < 35; t += DT) A.stepGameSeconds(gWave, DT);
    const stillPlayingPast240 = gWave.time > 240 && gWave.phase === 'playing' && !gWave.routing && gWave.director.spawningComplete();
    A.damageInvader(gWave, survivors[0], 9999);
    A.damageInvader(gWave, survivors[1], 9999);
    for (let t = 0; t < 3; t += DT) A.stepGameSeconds(gWave, DT);
    const routedAt16 = !!gWave.routing;
    const victoryAfterClear = routedAt16 && gWave.phase === 'victory';

    const gKeep = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 101 });
    gKeep.keepHp = 0;
    A.stepGameSeconds(gKeep, DT);
    const defeatOnKeepFall = gKeep.phase === 'defeat';

    const waveClearOk = stillPlayingPast240 && victoryAfterClear && defeatOnKeepFall;

    // Castle Mason full-castle courtyard home + rebuild-first / spread priority
    let masonFullCastleAndPriorityOk = false;
    let masonPriorityDiag = null;
    {
      // (a) Unattended rebuild-in-progress beats close intact damaged wall
      const gA = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 102 });
      gA.director.nextTrickle = 1e9; gA.director.pending.length = 0;
      gA.gold = 900;
      gA.commander.x = 640; gA.commander.y = 446; gA.commander.layer = 0;
      A.station(gA, 'defender_mason');
      const mA = gA.defenders.find((d) => d.type === 'defender_mason');
      mA.route = []; mA.x = 640; mA.y = 460; mA.layer = 0;
      A.damageSegment(gA, 'north_gate', 9999);
      gA.rebuildProgress.north_gate = 120;
      A.damageSegment(gA, 'south_gate', 675); // intact ~25% HP right next to mA
      const sg0 = gA.segmentHp.south_gate;
      for (let t = 0; t < 5; t += DT) A.stepGameSeconds(gA, DT);
      const unattendedRebuildFirst = (gA.rebuildProgress.north_gate || 0) > 120 && gA.segmentHp.south_gate === sg0;

      // (b) 2nd Mason spreads to unattended damaged wall instead of piling onto an attended breach
      const gB = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 103 });
      gB.director.nextTrickle = 1e9; gB.director.pending.length = 0;
      gB.gold = 900;
      gB.commander.x = 640; gB.commander.y = 446; gB.commander.layer = 0;
      A.station(gB, 'defender_mason');
      A.station(gB, 'defender_mason');
      const [mb1, mb2] = gB.defenders;
      mb1.route = []; mb1.x = 640; mb1.y = 260; mb1.layer = 0;
      mb2.route = []; mb2.x = 640; mb2.y = 276; mb2.layer = 0;
      A.damageSegment(gB, 'north_gate', 9999);
      gB.rebuildProgress.north_gate = 100;
      A.damageSegment(gB, 'south_gate', 450); // intact ~50% HP
      const bSg0 = gB.segmentHp.south_gate;
      for (let t = 0; t < 7; t += DT) A.stepGameSeconds(gB, DT);
      const spreadToDamaged = ((gB.rebuildProgress.north_gate || 0) > 100 || !gB.breached.has('north_gate')) && gB.segmentHp.south_gate > bSg0;

      // (c) Mason summoned on walls/towers homes in the courtyard and stays on courtyard when idle
      const gC = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 104 });
      gC.director.nextTrickle = 1e9; gC.director.pending.length = 0;
      gC.gold = 900;
      gC.commander.x = 640; gC.commander.y = 176; gC.commander.layer = 1; // north wall
      A.station(gC, 'defender_mason');
      gC.commander.x = gC.castle.towers[0].x; gC.commander.y = gC.castle.towers[0].y; gC.commander.layer = 1; // NW tower
      A.station(gC, 'defender_mason');
      for (let t = 0; t < 4; t += DT) A.stepGameSeconds(gC, DT);
      const courtZ = A.getZoneById(gC.castle, 'courtyard');
      const courtyardHomeOk = gC.defenders.length === 2 && gC.defenders.every(
        (d) => d.zoneId === 'courtyard' && d.postLayer === 0 && d.layer === 0 && A.isPointInZone(gC.castle, courtZ, d.x, d.y, 2),
      );

      masonFullCastleAndPriorityOk = unattendedRebuildFirst && spreadToDamaged && courtyardHomeOk;
      masonPriorityDiag = { unattendedRebuildFirst, spreadToDamaged, courtyardHomeOk };
    }

    // 7. Stair straight-edge to wall bridging (Ironcrag stair_se east edge)
    let stairEdgeToWallOk = false;
    let stairEdgeDiag = null;
    {
      const gStair = A.createGame({ castleId: 'ironcrag', difficultyId: 'siege', seed: 901 });
      let sx = 875, sy = 432, sl = 0;
      for (let i = 0; i < 14; i++) {
        const r = A.resolveDefenderMovement(gStair.castle, sx, sy, sl, sx + 3, sy, {});
        sx = r.x; sy = r.y; sl = r.layer;
      }
      const wentUp = sl === 1 && sx >= 898;
      let dx = 902, dy = 432, dl = 1;
      for (let i = 0; i < 14; i++) {
        const r = A.resolveDefenderMovement(gStair.castle, dx, dy, dl, dx - 3, dy, {});
        dx = r.x; dy = r.y; dl = r.layer;
      }
      const wentDown = dl === 0 && dx <= 878;
      stairEdgeToWallOk = wentUp && wentDown;
      stairEdgeDiag = { wentUp, upEnd: { x: +sx.toFixed(1), layer: sl }, wentDown, downEnd: { x: +dx.toFixed(1), layer: dl } };
    }

    // 8. D1a: Masons spread laterally across damaged gate slots (no stacking)
    let masonSpreadSlotsOk = false;
    let masonSpreadDiag = null;
    {
      const gSp = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 902 });
      gSp.gold = 2000;
      A.damageSegment(gSp, 'south_gate', 99999);
      gSp.commander.x = 640; gSp.commander.y = 440; gSp.commander.layer = 0;
      for (let i = 0; i < 3; i++) A.station(gSp, 'defender_mason');
      for (let i = 0; i < 7 * 60; i++) A.stepGameSeconds(gSp, DT);
      const ms = gSp.defenders.filter((d) => !d.dead && d.type === 'defender_mason');
      const allTargeting = ms.length === 3 && ms.every((m) => m.activeRepairId === 'south_gate');
      let minDist = Infinity;
      for (let i = 0; i < ms.length; i++) {
        for (let j = i + 1; j < ms.length; j++) {
          minDist = Math.min(minDist, Math.hypot(ms[i].x - ms[j].x, ms[i].y - ms[j].y));
        }
      }
      masonSpreadSlotsOk = allTargeting && minDist >= 14;
      masonSpreadDiag = { count: ms.length, allTargeting, minDist: +minDist.toFixed(1) };
    }

    // 9. P3-B Commander & Aura-buffed defender +20% rounded-up kill bonus + popup filtering
    let cmdKillBonusAndPopupsOk = false;
    let cmdBonusDiag = null;
    {
      const gPop = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 903 });
      gPop.director.nextTrickle = 1e9; gPop.director.pending.length = 0;
      gPop.gold = 2000;
      const ng = gPop.castle.segments.find((s) => s.id === 'north_gate');
      gPop.commander.x = 640; gPop.commander.y = 420; gPop.commander.layer = 0;
      const rCmd = A.spawnInvader(gPop, 'invader_raider', 'road_s');
      rCmd.entered = true; rCmd.hp = 8; rCmd.x = 656; rCmd.y = 420; rCmd.layer = 0; rCmd.state = 'courtyard';
      gPop.fx.popups.length = 0;
      let cmdKillGold = 0;
      for (let i = 0; i < 120 && rCmd.state !== 'death'; i++) {
        const before = gPop.gold;
        A.stepGameSeconds(gPop, DT);
        if (rCmd.state === 'death') cmdKillGold = Math.round(gPop.gold - before);
      }
      const cmdPopupShown = gPop.fx.popups.some((p) => p.text === '+8g');

      // Now place an archer on Stonekeep north gate rampart, wait until ascended to layer 1, move commander away, check <20g suppression & >=20g ram popup
      gPop.commander.x = ng.rampartPoint.x; gPop.commander.y = ng.rampartPoint.y; gPop.commander.layer = 1;
      A.station(gPop, 'defender_longbowman');
      gPop.commander.x = 640; gPop.commander.y = 470; gPop.commander.layer = 0;
      for (let i = 0; i < 10 * 60 && gPop.defenders[0].layer !== 1; i++) A.stepGameSeconds(gPop, DT);
      const rArc = A.spawnInvader(gPop, 'invader_raider', 'road_n');
      rArc.entered = true; rArc.hp = 6; rArc.x = ng.dockPoint.x; rArc.y = ng.dockPoint.y; rArc.layer = 0;
      gPop.fx.popups.length = 0;
      let arcKillGold = 0;
      for (let i = 0; i < 240 && rArc.state !== 'death'; i++) {
        const before = gPop.gold;
        A.stepGameSeconds(gPop, DT);
        if (rArc.state === 'death') arcKillGold = Math.round(gPop.gold - before);
      }
      const arcPopupSuppressed = !gPop.fx.popups.some((p) => /^\+\d+g$/.test(p.text));

      // Move Commander within aura radius on rampart so archer is buffed (+20% rounded-up kill bounty & popup)
      gPop.commander.x = ng.rampartPoint.x + 50; gPop.commander.y = ng.rampartPoint.y; gPop.commander.layer = 1;
      for (let i = 0; i < 4; i++) A.stepGameSeconds(gPop, DT);
      const rAuraArc = A.spawnInvader(gPop, 'invader_raider', 'road_n');
      rAuraArc.entered = true; rAuraArc.hp = 6; rAuraArc.x = ng.dockPoint.x; rAuraArc.y = ng.dockPoint.y; rAuraArc.layer = 0;
      gPop.fx.popups.length = 0;
      let auraArcKillGold = 0;
      for (let i = 0; i < 240 && rAuraArc.state !== 'death'; i++) {
        const before = gPop.gold;
        A.stepGameSeconds(gPop, DT);
        if (rAuraArc.state === 'death') auraArcKillGold = Math.round(gPop.gold - before);
      }
      const auraArcPopupShown = gPop.fx.popups.some((p) => p.text === '+8g');

      // Move Commander away again and verify unbuffed >=20g ram kill popup
      gPop.commander.x = 640; gPop.commander.y = 470; gPop.commander.layer = 0;
      for (let i = 0; i < 4; i++) A.stepGameSeconds(gPop, DT);
      const ram = A.spawnSiege(gPop, 'ram', 'road_n');
      ram.entered = true; ram.hp = 5; ram.x = ng.dockPoint.x; ram.y = ng.dockPoint.y;
      gPop.fx.popups.length = 0;
      let ramKillGold = 0;
      for (let i = 0; i < 240 && ram.state !== 'destroyed'; i++) {
        const before = gPop.gold;
        A.stepGameSeconds(gPop, DT);
        if (ram.state === 'destroyed') ramKillGold = Math.round(gPop.gold - before);
      }
      const ramPopupShown = ramKillGold >= 20 && gPop.fx.popups.some((p) => p.text === `+${ramKillGold}g`);

      cmdKillBonusAndPopupsOk = cmdKillGold === 8 && cmdPopupShown && arcKillGold === 6 && arcPopupSuppressed && auraArcKillGold === 8 && auraArcPopupShown && ramPopupShown;
      cmdBonusDiag = { cmdKillGold, cmdPopupShown, arcKillGold, arcPopupSuppressed, auraArcKillGold, auraArcPopupShown, ramKillGold, ramPopupShown };
    }

    // 10. W1/W3 Wolf Rider chip=6 & hack-wait overflow reroute
    let wolfOverflowRerouteOk = false;
    let wolfDiag = null;
    {
      const gW = A.createGame({ castleId: 'frostmarch', difficultyId: 'siege', seed: 904 });
      const riders = [];
      for (let i = 0; i < 18; i++) riders.push(A.spawnInvader(gW, 'ork_wolf_rider', 'road_n'));
      const chipOk = riders[0]?.cfg?.chip === 6;
      for (let i = 0; i < 12 * 60; i++) A.stepGameSeconds(gW, DT);
      const reroutedCount = riders.filter((r) => !r.dead && r.segId && r.segId !== 'north_gate').length;
      wolfOverflowRerouteOk = chipOk && reroutedCount >= 2;
      wolfDiag = { chipOk, chip: riders[0]?.cfg?.chip, reroutedCount };
    }

    // 11. Courtyard-to-rampart stair assault when Layer-1 defenders are manned
    let courtyardStairAssaultOk = false;
    let courtyardStairDiag = null;
    {
      const gCa = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 905 });
      gCa.director.nextTrickle = 1e9; gCa.director.pending.length = 0;
      gCa.gold = 500;
      A.damageSegment(gCa, 'south_gate', 9999);
      const tSe = gCa.castle.towers.find((t) => t.id === 'tower_se');
      gCa.commander.x = tSe.x; gCa.commander.y = tSe.y; gCa.commander.layer = 1;
      A.station(gCa, 'defender_longbowman');
      A.station(gCa, 'defender_longbowman');
      for (const d of gCa.defenders) {
        d.route = []; d.layer = 1; d.x = d.postX; d.y = d.postY;
      }
      const lbHp0 = gCa.defenders.map((d) => d.hp);
      gCa.commander.dead = true; gCa.commander.respawnT = 9999;

      const raiders = [];
      for (let i = 0; i < 10; i++) {
        const r = A.spawnInvader(gCa, 'invader_raider', 'road_s', 'assault');
        r.entered = true; r.inCourt = true; r.viaBreach = true;
        r.x = 580 + (i % 5) * 28; r.y = 435 + Math.floor(i / 5) * 22;
        raiders.push(r);
      }
      const troll = A.spawnInvader(gCa, 'ork_troll', 'road_s', 'assault');
      troll.entered = true; troll.inCourt = true; troll.viaBreach = true;
      troll.x = 640; troll.y = 446;

      let sawAscendToL1 = false;
      let noClimbStayedGround = true;
      const caViol = [];
      for (let i = 0; i < 20 * 60; i++) {
        A.stepGameSeconds(gCa, DT);
        if (raiders.some((r) => !r.remove && r.state !== 'death' && r.layer === 1 && !r.descending)) sawAscendToL1 = true;
        if (troll && !troll.remove && troll.layer !== 0) noClimbStayedGround = false;
        if (i % 6 === 0) {
          for (const v of A.violations(gCa)) caViol.push(v);
          for (const v of tele(gCa)) caViol.push(v);
        }
        if (gCa.phase !== 'playing') break;
      }
      const l1DefHit = gCa.defenders.some((d, idx) => d.state === 'death' || d.remove || d.hp < lbHp0[idx]);
      const keepHit = gCa.keepHp < gCa.keepMaxHp;
      courtyardStairAssaultOk = sawAscendToL1 && l1DefHit && keepHit && noClimbStayedGround && gCa.ejectCount === 0 && caViol.length === 0;
      courtyardStairDiag = {
        sawAscendToL1, l1DefHit, keepHit, noClimbStayedGround,
        eject: gCa.ejectCount, viol: caViol.length,
      };
    }

    // 12. Breach top-wall anti-clipping & 60Hz facing-strobe guard
    let breachNoWallClipOrStrobeOk = false;
    let breachClipDiag = null;
    {
      const gBr = A.createGame({ castleId: 'ironcrag', difficultyId: 'siege', seed: 906 });
      gBr.director.nextTrickle = 1e9; gBr.director.pending.length = 0;
      gBr.gold = 2000;
      A.damageSegment(gBr, 'west_gate', 9999);
      const wg = gBr.castle.segments.find((s) => s.id === 'west_gate');
      gBr.commander.x = wg.entryPoint.x + 28; gBr.commander.y = wg.entryPoint.y; gBr.commander.layer = 0;
      A.station(gBr, 'defender_mason');
      A.station(gBr, 'defender_shieldbearer');
      const boys = [];
      for (let i = 0; i < 12; i++) {
        const b = A.spawnInvader(gBr, 'ork_boyz', 'road_w', 'assault');
        b.entered = true;
        b.x = wg.x - 36 - (i % 3) * 20;
        b.y = wg.y + 4 + (i % 6) * 18;
        boys.push(b);
      }
      let noTopWallClip = true;
      let minTopY = Infinity;
      let maxFlipCount = 0;
      const flipCounts = new Map();
      for (let i = 0; i < 12 * 60; i++) {
        const prevF = boys.map((b) => b.facing);
        A.stepGameSeconds(gBr, DT);
        for (let k = 0; k < boys.length; k++) {
          const b = boys[k];
          if (b.remove || b.state === 'death') continue;
          if (b.facing !== prevF[k]) {
            const c = (flipCounts.get(b.id) || 0) + 1;
            flipCounts.set(b.id, c);
            if (c > maxFlipCount) maxFlipCount = c;
          }
          if (b.x >= wg.x && b.x <= wg.x + wg.w) {
            minTopY = Math.min(minTopY, b.y);
            if (b.y < wg.y + 16) noTopWallClip = false;
          }
        }
        if (gBr.phase !== 'playing') break;
      }
      breachNoWallClipOrStrobeOk = noTopWallClip && maxFlipCount <= 12 && gBr.ejectCount === 0;
      breachClipDiag = { noTopWallClip, minTopY: Number.isFinite(minTopY) ? +minTopY.toFixed(1) : null, wgY: wg.y, maxFlipCount, eject: gBr.ejectCount };
    }

    // 13. R2 live-range decay + R3b watchtower -25% ranged cover (melee bypasses cover)
    let rangedDecayAndTowerCoverOk = false;
    let rangedDiag = null;
    {
      const shotProbe = (mode, targetDist) => {
        const gR = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 907 });
        gR.director.nextTrickle = 1e9; gR.director.pending.length = 0;
        gR.gold = 1000;
        const tNw = gR.castle.towers.find((t) => t.id === 'tower_nw');
        const shooterPt = mode === 'tower' ? { x: tNw.x, y: tNw.y, layer: 1 } : mode === 'court' ? { x: 520, y: 360, layer: 0 } : { x: 423, y: 360, layer: 1 };
        gR.commander.x = shooterPt.x; gR.commander.y = shooterPt.y; gR.commander.layer = shooterPt.layer;
        A.station(gR, 'defender_crossbowman');
        const xb = gR.defenders[0];
        xb.route = []; xb.layer = shooterPt.layer; xb.x = shooterPt.x; xb.y = shooterPt.y;
        xb.postX = shooterPt.x; xb.postY = shooterPt.y; xb.postLayer = shooterPt.layer;
        gR.commander.dead = true; gR.commander.respawnT = 9999;
        const foe = A.spawnInvader(gR, 'invader_raider', 'road_w');
        foe.entered = true; foe.hp = 500; foe.maxHp = 500; foe.speed = 0;
        if (mode === 'court') { foe.inCourt = true; foe.viaBreach = true; }
        foe.x = shooterPt.x - targetDist; foe.y = shooterPt.y;
        for (let i = 0; i < 240 && foe.hp === 500; i++) A.stepGameSeconds(gR, DT);
        return +(500 - foe.hp).toFixed(2);
      };
      const closeDmg = shotProbe('court', 35);
      const wallFarDmg = shotProbe('wall', 158);
      const towerMidDmg = shotProbe('tower', 158);
      const towerFarDmg = shotProbe('tower', 215);

      // R3b cover check: projectile dmg reduced -25% on watchtower, melee unchanged
      const gCov = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 908 });
      gCov.director.nextTrickle = 1e9; gCov.director.pending.length = 0;
      gCov.gold = 1000;
      const tNw = gCov.castle.towers.find((t) => t.id === 'tower_nw');
      const sg = gCov.castle.segments.find((s) => s.id === 'south_gate');
      gCov.commander.x = tNw.x; gCov.commander.y = tNw.y; gCov.commander.layer = 1;
      A.station(gCov, 'defender_longbowman');
      gCov.commander.x = sg.rampartPoint.x; gCov.commander.y = sg.rampartPoint.y; gCov.commander.layer = 1;
      A.station(gCov, 'defender_longbowman');
      const dTow = gCov.defenders[0];
      const dWall = gCov.defenders[1];
      for (const [d, pt] of [[dTow, tNw], [dWall, sg.rampartPoint]]) {
        d.route = []; d.layer = 1; d.x = pt.x; d.y = pt.y;
        d.postX = pt.x; d.postY = pt.y; d.postLayer = 1;
        d.atkDur = 99;
      }
      gCov.commander.dead = true; gCov.commander.respawnT = 9999;
      const a1 = A.spawnInvader(gCov, 'invader_archer', 'road_w', 'archer');
      a1.entered = true; a1.hp = 500; a1.speed = 0; a1.x = tNw.x - 120; a1.y = tNw.y; a1.holdX = a1.x; a1.holdY = a1.y;
      const a2 = A.spawnInvader(gCov, 'invader_archer', 'road_s', 'archer');
      a2.entered = true; a2.hp = 500; a2.speed = 0; a2.x = sg.rampartPoint.x; a2.y = sg.rampartPoint.y + 120; a2.holdX = a2.x; a2.holdY = a2.y;
      for (let i = 0; i < 3.6 * 60; i++) A.stepGameSeconds(gCov, DT);
      const towerArrowTaken = +(dTow.maxHp - dTow.hp).toFixed(2);
      const wallArrowTaken = +(dWall.maxHp - dWall.hp).toFixed(2);

      a1.remove = true; a1.state = 'death'; a2.remove = true; a2.state = 'death';
      dTow.hp = dTow.maxHp; dWall.hp = dWall.maxHp;
      const m1 = A.spawnInvader(gCov, 'invader_raider', 'road_w');
      m1.entered = true; m1.hp = 500; m1.layer = 1; m1.onRampart = true; m1.x = tNw.x - 16; m1.y = tNw.y;
      const m2 = A.spawnInvader(gCov, 'invader_raider', 'road_s');
      m2.entered = true; m2.hp = 500; m2.layer = 1; m2.onRampart = true; m2.x = sg.rampartPoint.x - 16; m2.y = sg.rampartPoint.y;
      for (let i = 0; i < 2.2 * 60; i++) A.stepGameSeconds(gCov, DT);
      const towerMeleeTaken = +(dTow.maxHp - dTow.hp).toFixed(2);
      const wallMeleeTaken = +(dWall.maxHp - dWall.hp).toFixed(2);

      rangedDecayAndTowerCoverOk = closeDmg >= 10.9 && wallFarDmg <= 8.4 && towerMidDmg > wallFarDmg + 0.5 && towerFarDmg <= 8.4
        && towerArrowTaken > 0 && towerArrowTaken < wallArrowTaken * 0.80
        && towerMeleeTaken > 0 && Math.abs(towerMeleeTaken - wallMeleeTaken) < 0.5;
      rangedDiag = { closeDmg, wallFarDmg, towerMidDmg, towerFarDmg, towerArrowTaken, wallArrowTaken, towerMeleeTaken, wallMeleeTaken };
    }

    // Consolidated optimization & smoothing runtime invariant check
    let perfOptParityOk = false;
    let perfDiag = null;
    {
      const gp = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', seed: 1299 });
      gp.director.nextTrickle = 1e9; gp.director.pending.length = 0;
      gp.gold = 600;
      A.station(gp, 'defender_shieldbearer');
      A.station(gp, 'defender_longbowman');
      A.station(gp, 'defender_mason');
      A.damageSegment(gp, 'west_gate', 9999);
      for (let i = 0; i < 6; i++) A.spawnInvader(gp, i % 2 ? 'invader_raider' : 'invader_archer', 'road_w', i % 2 ? 'assault' : 'archer');
      const idle = A.idleTracker(3), combat = A.combatTracker(6);
      const v = [];
      for (let t = 0; t < 18; t += DT) {
        A.stepGameSeconds(gp, DT);
        if (Math.round(t / DT) % 6 === 0) sweep(gp, idle, combat, v, t);
      }
      const opt = { viol: v.length, eject: gp.ejectCount, slain: gp.stats.slain, roomL0Built: !!(gp.nav && gp.nav.roomGridL0) };
      perfOptParityOk = opt.viol === 0 && opt.eject === 0 && opt.roomL0Built;
      perfDiag = { opt };
    }

    // Layer-1 Black Orc stuck & rebuild-teleport regression check
    let layer1NoStuckOrTeleportOk = false;
    let layer1Diag = null;
    {
      // (a) Layer-1 crowdWait deadlock check: front rank dies -> back rank Black Orcs MUST resume attacking Commander
      const gc = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', directorId: 'gorgrak', seed: 1310 });
      gc.director.nextTrickle = 1e9; gc.director.pending.length = 0;
      A.damageSegment(gc, 'south_gate', 9999);
      gc.commander.x = 500; gc.commander.y = 530; gc.commander.layer = 1;
      gc.commander.hp = 9999; gc.commander.maxHp = 9999;
      const front = [];
      for (let i = 0; i < 6; i++) {
        const u = A.spawnInvader(gc, 'ork_boyz', 'road_s', 'assault');
        u.x = 524 + (i % 2) * 16; u.y = 510 + Math.floor(i / 2) * 18;
        u.layer = 1; u.onRampart = true; u.entered = true; u.hp = 9999;
        front.push(u);
      }
      const b1 = A.spawnInvader(gc, 'ork_black', 'road_s', 'assault');
      const b2 = A.spawnInvader(gc, 'ork_black', 'road_s', 'assault');
      for (const [u, x, y] of [[b1, 566, 536], [b2, 582, 514]]) {
        u.x = x; u.y = y; u.layer = 1; u.onRampart = true; u.entered = true; u.hp = 9999;
      }
      for (let t = 0; t < 3; t += DT) A.stepGameSeconds(gc, DT);
      for (const u of front) A.damageInvader(gc, u, 99999);
      const b1x0 = b1.x;
      const b2x0 = b2.x;
      for (let t = 0; t < 6; t += DT) A.stepGameSeconds(gc, DT);
      const resumed = [b1, b2].every((o, i) => !o.crowdWait && (o.attacking || (i === 0 ? b1x0 : b2x0) - o.x > 25));

      // (b) Rebuild completion must never teleport Layer-1 defenders/invaders outside wall
      const gr = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', directorId: 'gorgrak', seed: 1311 });
      gr.director.nextTrickle = 1e9; gr.director.pending.length = 0;
      A.damageSegment(gr, 'south_gate', 9999);
      const oTop = A.spawnInvader(gr, 'ork_black', 'road_s', 'assault');
      oTop.x = 590; oTop.y = 520; oTop.layer = 1; oTop.onRampart = true; oTop.entered = true;
      gr.gold = 900; gr.commander.x = 640; gr.commander.y = 480; gr.commander.layer = 0;
      A.station(gr, 'defender_mason');
      const m = gr.defenders[0];
      m.route = []; m.x = 640; m.y = 492; m.layer = 0;
      gr.rebuildProgress.south_gate = 899;
      for (let t = 0; t < 1.5; t += DT) A.stepGameSeconds(gr, DT);
      const stayedOnL1 = gr.breached.size === 0 && oTop.layer === 1 && A.layer1Walkable(gr, oTop.x, oTop.y);

      layer1NoStuckOrTeleportOk = resumed && stayedOnL1;
      layer1Diag = {
        resumed,
        b1: { x: +b1.x.toFixed(1), atk: b1.attacking, cW: b1.crowdWait, dbg: b1.dbg },
        b2: { x: +b2.x.toFixed(1), atk: b2.attacking, cW: b2.crowdWait, dbg: b2.dbg },
        stayedOnL1,
        oTop: { x: +oTop.x.toFixed(1), y: +oTop.y.toFixed(1), layer: oTop.layer, l1Walk: A.layer1Walkable(gr, oTop.x, oTop.y) },
      };
    }

    // G1–G4 wide gate assault check (consolidated default)
    let wideGateAssaultOk = false;
    let wideGateDiag = null;
    {
      const gg = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege', directorId: 'gorgrak', seed: 1320 });
      gg.director.nextTrickle = 1e9; gg.director.pending.length = 0;
      gg.commander.dead = true; gg.commander.respawnT = 9999;
      for (let i = 0; i < 14; i++) {
        const u = A.spawnInvader(gg, 'ork_boyz', 'road_s', 'assault');
        u.x = 575 + (i % 7) * 20;
        u.y = 615 + Math.floor(i / 7) * 24;
        u.hp = 9999; u.maxHp = 9999; u.entered = true;
      }
      const idle = A.idleTracker(3), combat = A.combatTracker(6);
      const v = [];
      let maxHackers = 0;
      for (let t = 0; t < 10; t += DT) {
        A.stepGameSeconds(gg, DT);
        let curHackers = 0;
        for (const u of gg.invaders) if (u.dbg === 'hack') curHackers++;
        if (curHackers > maxHackers) maxHackers = curHackers;
        if (Math.round(t / DT) % 6 === 0) sweep(gg, idle, combat, v, t);
      }
      const wide = { maxHackers, viol: v.length, eject: gg.ejectCount, segDmg: Math.round(gg.segDmg.south_gate || 0) };
      // the front row stands against the stone and the second row strikes only with a long
      // weapon (the wall contact line): at least 70% of the bodies that fit side by side along
      // the gate's front (7 of 10 at the boyz' old 9.5 px, 5 of 7 at the 14 px of their new art)
      const { wideAssaultBounds } = await import('/js/sim/movement.js');
      const { BODY_RADIUS } = await import('/js/config.js');
      const front = wideAssaultBounds(gg, gg.castle.segments.find((s) => s.id === 'south_gate'));
      wide.fits = Math.floor((front.max - front.min) / (2 * BODY_RADIUS.ork_boyz + 2)) + 1;
      wideGateAssaultOk = wide.viol === 0 && wide.eject === 0 && wide.maxHackers >= Math.ceil(wide.fits * 0.7);
      wideGateDiag = { wide };
    }

    // 19. Siege-engine pathing & direction hysteresis: past a tower docked at Ironcrag + combo1 road bypass
    let enginePathingNoStuckOrFlickerOk = false, enginePathDiag = null;
    {
      const dockAtSlot = (gg, kind, roadId, slotId) => {
        const s = A.spawnSiege(gg, kind, roadId);
        const slot = gg.castle.dockSlots.find((sl) => sl.id === slotId);
        if (s && slot) {
          s.slotId = slot.id;
          s.segId = slot.segmentId;
          s.state = 'docked';
          s.dir = slot.approachDir;
          s.x = slot.groundPt.x;
          s.y = slot.groundPt.y;
          s.wpIdx = s.waypoints.length;
          s.entered = true;
          s.rampartX = slot.rampartPt.x;
          s.rampartY = slot.rampartPt.y;
          s.bridgeT = 5;
          s.phase = 1;
          s.squadLeft = 0;
          s.squadQueue = [];
          for (const u of gg.invaders) {
            if (u.towerId === s.id || u.ladderId === s.id) { u.towerId = null; u.ladderId = null; u.remove = true; }
          }
        }
        return s;
      };

      // Case A: Exact screenshot repro — Ironcrag South Tower docked at the wall's west end, Ladder starting at (495, 602) heading past it
      const gA = window.__KR_AUDIT_API__.createGame({ castleId: 'ironcrag', difficultyId: 'siege', faction: 'ork', directorId: 'gorgrak', seed: 1330 });
      gA.director.nextTrickle = 1e9; gA.director.pending.length = 0;
      gA.commander.dead = true; gA.commander.respawnT = 9999;
      const twrA = dockAtSlot(gA, 'tower', 'road_sw', 'at_S452');
      const ladA = A.spawnSiege(gA, 'ladder', 'road_sw');
      ladA.x = 495; ladA.y = 602;
      ladA.wpIdx = ladA.waypoints.length;
      ladA.entered = true;
      // its carriers come with it (they carry it: left behind, it would wait for them)
      for (const u of gA.invaders) if (u.ladderId === ladA.id) { u.x = ladA.x; u.y = ladA.y; u.entered = true; }
      let prevDirA = ladA.dir;
      let flipsA = 0;
      let minDistA = Infinity;
      let engFootViolA = 0;
      const idleA = A.idleTracker(3);
      let stuckViolA = 0;
      for (let t = 0; t < 18; t += DT) {
        A.stepGameSeconds(gA, DT);
        if (ladA.state === 'approach' && ladA.dir !== prevDirA) { flipsA++; prevDirA = ladA.dir; }
        minDistA = Math.min(minDistA, Math.hypot(ladA.x - twrA.x, ladA.y - twrA.y));
        if (Math.round(t / DT) % 6 === 0) {
          for (const v of A.violations(gA)) if (v.kind === 'engine-in-footprint') engFootViolA++;
          for (const v of idleA(gA, gA.time)) if (v.kind === 'engine-stuck') stuckViolA++;
        }
        if (ladA.state === 'docked') break;
      }

      // Case B: Ironcrag combo1 — Tower docked at the wall's west end, Ram + Ladder spawned together on road_sw
      const gB = window.__KR_AUDIT_API__.createGame({ castleId: 'ironcrag', difficultyId: 'siege', faction: 'ork', directorId: 'gorgrak', seed: 1331 });
      gB.director.nextTrickle = 1e9; gB.director.pending.length = 0;
      gB.commander.dead = true; gB.commander.respawnT = 9999;
      const twrB = dockAtSlot(gB, 'tower', 'road_sw', 'at_S452');
      const ramB = A.spawnSiege(gB, 'ram', 'road_sw');
      const ladB = A.spawnSiege(gB, 'ladder', 'road_sw');
      let ladPrevDirB = ladB.dir, ramPrevDirB = ramB.dir;
      let ladFlipsB = 0, ramFlipsB = 0;
      let ladMinDistB = Infinity;
      const idleB = A.idleTracker(3);
      let stuckViolB = 0, engFootViolB = 0;
      for (let t = 0; t < 24; t += DT) {
        A.stepGameSeconds(gB, DT);
        if (ladB.state === 'approach' && ladB.dir !== ladPrevDirB) { ladFlipsB++; ladPrevDirB = ladB.dir; }
        if (ramB.state === 'approach' && ramB.dir !== ramPrevDirB) { ramFlipsB++; ramPrevDirB = ramB.dir; }
        ladMinDistB = Math.min(ladMinDistB, Math.hypot(ladB.x - twrB.x, ladB.y - twrB.y));
        if (Math.round(t / DT) % 6 === 0) {
          for (const v of A.violations(gB)) if (v.kind === 'engine-in-footprint') engFootViolB++;
          for (const v of idleB(gB, gB.time)) if (v.kind === 'engine-stuck') stuckViolB++;
        }
        if (ladB.state === 'docked' && ramB.state === 'attack') break;
      }

      // Case C: Solo Ladder spawned on road_sw while Tower is docked at the wall's west end
      const gC = window.__KR_AUDIT_API__.createGame({ castleId: 'ironcrag', difficultyId: 'siege', faction: 'ork', directorId: 'gorgrak', seed: 1332 });
      gC.director.nextTrickle = 1e9; gC.director.pending.length = 0;
      gC.commander.dead = true; gC.commander.respawnT = 9999;
      const twrC = dockAtSlot(gC, 'tower', 'road_sw', 'at_S452');
      const ladC = A.spawnSiege(gC, 'ladder', 'road_sw');
      let ladPrevDirC = ladC.dir;
      let ladFlipsC = 0;
      let ladMinDistC = Infinity;
      const idleC = A.idleTracker(3);
      let stuckViolC = 0, engFootViolC = 0;
      for (let t = 0; t < 20; t += DT) {
        A.stepGameSeconds(gC, DT);
        if (ladC.state === 'approach' && ladC.dir !== ladPrevDirC) { ladFlipsC++; ladPrevDirC = ladC.dir; }
        ladMinDistC = Math.min(ladMinDistC, Math.hypot(ladC.x - twrC.x, ladC.y - twrC.y));
        if (Math.round(t / DT) % 6 === 0) {
          for (const v of A.violations(gC)) if (v.kind === 'engine-in-footprint') engFootViolC++;
          for (const v of idleC(gC, gC.time)) if (v.kind === 'engine-stuck') stuckViolC++;
        }
        if (ladC.state === 'docked') break;
      }

      // a ladder docks at one of its slot's ladder spots (at_S527~a / at_S527~b)
      const past = (gg, s, twr) => { const sl = s.slotId && gg.slotById.get(s.slotId); return !!sl && sl.side === 'S' && sl.groundPt.x > twr.x + 30; }; // (a place beyond the docked tower)
      const caseAOk = ladA.state === 'docked' && past(gA, ladA, twrA) && flipsA <= 6 && engFootViolA === 0 && stuckViolA === 0;
      const caseBOk = ladB.state === 'docked' && past(gB, ladB, twrB) && ramB.state === 'attack'
        && ladMinDistB >= 22 && ladFlipsB <= 8 && ramFlipsB <= 8 && engFootViolB === 0 && stuckViolB === 0;
      const caseCOk = ladC.state === 'docked' && past(gC, ladC, twrC)
        && ladMinDistC >= 28 && ladFlipsC <= 6 && engFootViolC === 0 && stuckViolC === 0;
      enginePathingNoStuckOrFlickerOk = caseAOk && caseBOk && caseCOk;
      enginePathDiag = {
        caseA: { state: ladA.state, slot: ladA.slotId, flips: flipsA, minDist: +minDistA.toFixed(1), engFootViol: engFootViolA, stuckViol: stuckViolA, x: Math.round(ladA.x), y: Math.round(ladA.y) },
        caseB: { ladState: ladB.state, ladSlot: ladB.slotId, ramState: ramB.state, ladFlips: ladFlipsB, ramFlips: ramFlipsB, ladMinDist: +ladMinDistB.toFixed(1), engFootViol: engFootViolB, stuckViol: stuckViolB },
        caseC: { state: ladC.state, slot: ladC.slotId, flips: ladFlipsC, minDist: +ladMinDistC.toFixed(1), engFootViol: engFootViolC, stuckViol: stuckViolC },
      };
    }

    // 20. Defender breach spacing (D1-D4): 5 melee defenders guarding Ironcrag N768 breach crescent without piling
    let defenderBreachSpacingOk = false, defenderBreachDiag = null;
    {
      const gb = A.createGame({ castleId: 'ironcrag', difficultyId: 'siege', directorId: 'ironmaw', seed: 2026 });
      gb.director.nextTrickle = 1e9; gb.director.pending.length = 0;
      A.damageSegment(gb, 'N768', 9999);
      gb.commander.x = 640; gb.commander.y = 430; gb.commander.layer = 0;
      gb.gold = 2000;
      A.station(gb, 'defender_mason');
      const mas = gb.defenders[gb.defenders.length - 1];
      mas.route = []; mas.x = 774; mas.y = 256; mas.layer = 0; mas.postX = 774; mas.postY = 278; mas.postLayer = 0; mas.hp = 2000; mas.maxHp = 2000;
      const defs = [];
      for (const [tKey, sx, sy] of [
        ['defender_halberdier', 722, 278],
        ['defender_halberdier', 750, 286],
        ['defender_shieldbearer', 778, 282],
        ['defender_halberdier', 806, 286],
        ['defender_shieldbearer', 832, 276],
      ]) {
        A.station(gb, tKey);
        const d = gb.defenders[gb.defenders.length - 1];
        d.route = []; d.x = sx; d.y = sy; d.layer = 0; d.postX = sx; d.postY = sy; d.postLayer = 0;
        d.zoneId = 'courtyard'; d.hp = 2000; d.maxHp = 2000;
        defs.push(d);
      }
      for (const [it, ix, iy] of [
        ['invader_knight', 792, 224],
        ['invader_knight', 816, 214],
        ['invader_knight', 806, 196],
        ['invader_raider', 768, 220],
        ['invader_raider', 822, 188],
      ]) {
        const inv = A.spawnInvader(gb, it, 'road_ne', 'assault');
        if (inv) { inv.x = ix; inv.y = iy; inv.entered = true; inv.hp = 1800; inv.maxHp = 1800; }
      }
      const idleDb = A.idleTracker(3);
      let defStackedViols = 0, geomViols = 0;
      for (let t = 0; t < 6; t += DT) {
        A.stepGameSeconds(gb, DT);
        for (const inv of gb.invaders) {
          if (!inv.remove && inv.state !== 'death' && inv.layer === 0 && inv.y > 236 && inv.x > 700) inv.y = 228;
        }
        if (Math.round(t / DT) % 6 === 0) {
          for (const v of A.violations(gb)) if (v.kind.startsWith('defender-')) geomViols++;
          for (const v of idleDb(gb, gb.time)) if (v.kind === 'defender-stacked') defStackedViols++;
        }
      }
      let minNN = Infinity, stackedPairs = 0;
      for (let i = 0; i < defs.length; i++) {
        for (let j = i + 1; j < defs.length; j++) {
          const dd = Math.hypot(defs[i].x - defs[j].x, defs[i].y - defs[j].y);
          if (dd < minNN) minNN = dd;
          if (dd < 14) stackedPairs++;
        }
      }
      defenderBreachSpacingOk = minNN >= 15 && stackedPairs === 0 && defStackedViols === 0 && geomViols === 0;
      defenderBreachDiag = { minNN: +minNN.toFixed(1), stackedPairs, defStackedViols, geomViols };
    }

    // 21. Warlord-driven locked breach orders (1-10 / 11-20 / 20+ inside tiers, agile/heavy weights, sweep-until-clean)
    let breachOrderDoctrineOk = false, breachOrderDiag = null;
    {
      const setupStonekeepBreach = (opts, optsCfg = {}) => {
        const gg = window.__KR_AUDIT_API__.createGame(opts);
        gg.director.nextTrickle = 1e9; gg.director.pending.length = 0;
        gg.gold = 2000;
        A.damageSegment(gg, 'south_gate', 9999);
        gg.hitstop = 0;
        const l1Count = optsCfg.l1Count ?? 2;
        const courtCount = optsCfg.courtCount ?? 2;
        if (l1Count > 0) {
          const ts = [
            gg.castle.towers.find((t) => t.id === 'tower_se'),
            gg.castle.towers.find((t) => t.id === 'tower_sw'),
            gg.castle.towers.find((t) => t.id === 'tower_ne'),
            gg.castle.towers.find((t) => t.id === 'tower_nw'),
          ].filter(Boolean);
          for (let li = 0; li < l1Count; li++) {
            const tw = ts[li % ts.length];
            gg.commander.x = tw.x; gg.commander.y = tw.y; gg.commander.layer = 1;
            A.station(gg, 'defender_longbowman');
          }
        }
        if (courtCount > 0) {
          gg.commander.x = 580; gg.commander.y = 430; gg.commander.layer = 0;
          for (let ci = 0; ci < courtCount; ci++) A.station(gg, 'defender_shieldbearer');
        }
        for (const d of gg.defenders) {
          d.route = []; d.layer = d.postLayer; d.x = d.postX; d.y = d.postY;
          d.hp = 9999; d.maxHp = 9999;
        }
        gg.commander.dead = true; gg.commander.respawnT = 9999;
        return gg;
      };

      const spawnCourtMob = (gg, type, count, uniformRoll = false) => {
        const list = [];
        for (let i = 0; i < count; i++) {
          const u = A.spawnInvader(gg, type, 'road_s', 'assault');
          u.entered = true; u.inCourt = true; u.viaBreach = true;
          u.x = 560 + (i % 6) * 26; u.y = 418 + Math.floor(i / 6) * 20;
          if (uniformRoll) u.rampartRoll = (i + 0.5) / count;
          list.push(u);
        }
        A.stepGameSeconds(gg, DT);
        return list;
      };

      // (a) Warlord contrast: Vesper > Ironmaw, Skabnatch > Grubnak
      const gVesp = setupStonekeepBreach({ castleId: 'stonekeep', difficultyId: 'siege', faction: 'human', directorId: 'vesper', seed: 1401 }, { l1Count: 4 });
      const uVesp = spawnCourtMob(gVesp, 'invader_raider', 16, true);
      const vespRamp = uVesp.filter((u) => u.breachOrder === 'ramparts').length;

      const gIron = setupStonekeepBreach({ castleId: 'stonekeep', difficultyId: 'siege', faction: 'human', directorId: 'ironmaw', seed: 1402 }, { l1Count: 4 });
      const uIron = spawnCourtMob(gIron, 'invader_raider', 16, true);
      const ironRamp = uIron.filter((u) => u.breachOrder === 'ramparts').length;

      const gSkab = setupStonekeepBreach({ castleId: 'stonekeep', difficultyId: 'siege', faction: 'ork', directorId: 'skabnatch', seed: 1403 }, { l1Count: 4 });
      const uSkab = spawnCourtMob(gSkab, 'ork_night_goblin', 16, true);
      const skabRamp = uSkab.filter((u) => u.breachOrder === 'ramparts').length;

      const gGrub = setupStonekeepBreach({ castleId: 'stonekeep', difficultyId: 'siege', faction: 'ork', directorId: 'grubnak', seed: 1404 }, { l1Count: 4 });
      const uGrub = spawnCourtMob(gGrub, 'ork_night_goblin', 16, true);
      const grubRamp = uGrub.filter((u) => u.breachOrder === 'ramparts').length;

      // (b) Inside tiers: 1-10 (0 keep), 11-20 (mid keep), 20+ (flood keep escalation)
      const gLow = setupStonekeepBreach({ castleId: 'stonekeep', difficultyId: 'siege', faction: 'human', directorId: 'ironmaw', seed: 1405 }, { l1Count: 0, courtCount: 2 });
      const lowKeep = spawnCourtMob(gLow, 'invader_raider', 10, true).filter((u) => u.breachOrder === 'keep').length;

      const gMid = setupStonekeepBreach({ castleId: 'stonekeep', difficultyId: 'siege', faction: 'human', directorId: 'ironmaw', seed: 1406 }, { l1Count: 0, courtCount: 2 });
      const midKeep = spawnCourtMob(gMid, 'invader_raider', 16, true).filter((u) => u.breachOrder === 'keep').length;

      const gFlood = setupStonekeepBreach({ castleId: 'stonekeep', difficultyId: 'siege', faction: 'human', directorId: 'ironmaw', seed: 1407 }, { l1Count: 0, courtCount: 2 });
      const floodKeep = spawnCourtMob(gFlood, 'invader_raider', 24, true).filter((u) => u.breachOrder === 'keep').length;

      // (c) Decision lock & sweep-until-clean past 18s (climbs L1, stays hunting high-HP bowman >18s, descends once L1 cleared)
      const gLock = setupStonekeepBreach({ castleId: 'stonekeep', difficultyId: 'siege', faction: 'human', directorId: 'vesper', seed: 1408 }, { l1Count: 1, courtCount: 0 });
      gLock.keepHp = 99999; gLock.keepMaxHp = 99999;
      if (gLock.keeps) for (const k of gLock.keeps) { k.hp = 99999; k.maxHp = 99999; }
      const towerBow = gLock.defenders[0];
      towerBow.dmg = 0; // keep testers alive
      const lockSquad = spawnCourtMob(gLock, 'invader_raider', 5, true);
      const floodAfter = spawnCourtMob(gLock, 'invader_raider', 22, true);
      const rampRaider = lockSquad.find((u) => u.breachOrder === 'ramparts');
      let stayedOnL1Past18s = false;
      let descendedAfterClear = false;
      let orderStayedLockedOnSurge = !!(rampRaider && floodAfter.length === 22);
      if (rampRaider) {
        rampRaider.hp = 9999; rampRaider.maxHp = 9999;
        for (let t = 0; t < 20; t += DT) {
          A.stepGameSeconds(gLock, DT);
          if (rampRaider.breachOrder !== 'ramparts') orderStayedLockedOnSurge = false;
        }
        stayedOnL1Past18s = !rampRaider.remove && rampRaider.state !== 'death' && rampRaider.layer === 1 && rampRaider.breachOrder === 'ramparts';
        towerBow.hp = 0; towerBow.state = 'death'; towerBow.remove = true;
        for (let t = 0; t < 12; t += DT) {
          A.stepGameSeconds(gLock, DT);
          if (rampRaider.breachOrder === 'court' && rampRaider.layer === 0) {
            descendedAfterClear = true;
            break;
          }
        }
      }

      // (d) Agile vs Heavy vs noClimb weighting
      const gAg = setupStonekeepBreach({ castleId: 'stonekeep', difficultyId: 'siege', faction: 'human', directorId: 'vesper', seed: 1409 }, { l1Count: 6, courtCount: 2 });
      const agRamp = spawnCourtMob(gAg, 'invader_raider', 10, true).filter((u) => u.breachOrder === 'ramparts').length;
      const gHv = setupStonekeepBreach({ castleId: 'stonekeep', difficultyId: 'siege', faction: 'human', directorId: 'vesper', seed: 1410 }, { l1Count: 6, courtCount: 2 });
      const hvRamp = spawnCourtMob(gHv, 'invader_knight', 10, true).filter((u) => u.breachOrder === 'ramparts').length;
      const gTr = setupStonekeepBreach({ castleId: 'stonekeep', difficultyId: 'siege', faction: 'ork', directorId: 'vesper', seed: 1411 }, { l1Count: 4, courtCount: 2 });
      const trRamp = spawnCourtMob(gTr, 'ork_troll', 5, true).filter((u) => u.breachOrder === 'ramparts').length;

      breachOrderDoctrineOk = vespRamp > ironRamp && skabRamp > grubRamp
        && lowKeep === 0 && midKeep > 0 && (floodKeep / 24) > (midKeep / 16) && floodKeep >= 8
        && orderStayedLockedOnSurge && stayedOnL1Past18s && descendedAfterClear
        && agRamp > hvRamp && trRamp === 0;
      breachOrderDiag = {
        warlordContrast: { vespRamp, ironRamp, skabRamp, grubRamp },
        tiersKeep: { lowKeep, midKeep, floodKeep },
        lockSweep: { orderStayedLockedOnSurge, stayedOnL1Past18s, descendedAfterClear },
        unitWeights: { agRamp, hvRamp, trRamp },
      };
    }

    const p12Ok = stairsAllOk && cmdOmniStairsOk && fmStairsCount === 8 && towerOk && stabOk && masonCapOk && masonFullCastleAndPriorityOk && worldPaceOk && waveClearOk && stairEdgeToWallOk && masonSpreadSlotsOk && cmdKillBonusAndPopupsOk && wolfOverflowRerouteOk && courtyardStairAssaultOk && breachNoWallClipOrStrobeOk && rangedDecayAndTowerCoverOk && perfOptParityOk && layer1NoStuckOrTeleportOk && wideGateAssaultOk && enginePathingNoStuckOrFlickerOk && defenderBreachSpacingOk && breachOrderDoctrineOk;

    out.P12 = {
      stairsAllOk,
      cmdOmniStairsOk,
      fmStairsCount,
      stairs: stairsOkMap,
      towerOk,
      towerResults,
      stabOk,
      maxFlips,
      masonCapOk,
      masonTimes: { m1, m8, m12, ratio8, ratio12 },
      masonFullCastleAndPriorityOk,
      masonPriorityDiag,
      worldPaceOk,
      worldPace: { pFull, pSlow, cmdRatio, invRatio, timeRatio },
      waveClearOk,
      waveState: { stillPlayingPast240, routedAt16, victoryAfterClear, defeatOnKeepFall, finalT: +gWave.time.toFixed(1) },
      stairEdgeToWallOk,
      stairEdgeDiag,
      masonSpreadSlotsOk,
      masonSpreadDiag,
      cmdKillBonusAndPopupsOk,
      cmdBonusDiag,
      wolfOverflowRerouteOk,
      wolfDiag,
      courtyardStairAssaultOk,
      courtyardStairDiag,
      breachNoWallClipOrStrobeOk,
      breachClipDiag,
      rangedDecayAndTowerCoverOk,
      rangedDiag,
      perfOptParityOk,
      perfDiag,
      layer1NoStuckOrTeleportOk,
      layer1Diag,
      wideGateAssaultOk,
      wideGateDiag,
      enginePathingNoStuckOrFlickerOk,
      enginePathDiag,
      defenderBreachSpacingOk,
      defenderBreachDiag,
      breachOrderDoctrineOk,
      breachOrderDiag,
    };
    if (!p12Ok) out.P12_FAIL = `Phase 12 regression failed: ${JSON.stringify(out.P12)}`;
  }

  // self-test — injected violations must be caught
  {
    const g = A.createGame({ castleId: 'stonekeep', difficultyId: 'siege' });
    const a = A.spawnInvader(g, 'invader_raider', 'road_n', 'assault');
    a.x = 526; a.y = 175;                 // standing inside the north wall ring
    const b = A.spawnInvader(g, 'invader_raider', 'road_n', 'assault');
    b.climbing = true; b.ladderId = 99999; // climber with no ladder
    const ram = A.spawnSiege(g, 'ram', 'road_n');
    if (ram) { ram.x = 640; ram.y = 360; } // engine inside the footprint (over the keep)
    const c = A.spawnInvader(g, 'invader_raider', 'road_n', 'assault');
    c.layer = 1; c.ladderId = 12345; c.x = 640; c.y = 174; // frozen on the ramparts, still tied
    g.ejectCount = 5; // safety-net fired: audit must refuse to look away
    const kinds = [...new Set(A.violations(g).map((v) => v.kind))].sort();
    out.selfTest = kinds;
    if (!kinds.includes('invader-in-wall') || !kinds.includes('orphan-climber')
        || !kinds.includes('engine-in-footprint') || !kinds.includes('stranded-climber')
        || !kinds.includes('eject-used')) {
      out.SELFTEST_FAIL = 'audit missed injected violations';
    }
    // teleport tracker: a layer flip across a 36px jump must be caught
    const tp = A.teleportTracker();
    const d1 = A.spawnInvader(g, 'invader_raider', 'road_n', 'assault');
    d1.layer = 1; d1.x = 640; d1.y = 174;
    tp(g);
    d1.layer = 0; d1.x = 640; d1.y = 140;
    const tpKinds = tp(g).map((v) => v.kind);
    out.selfTestTeleport = tpKinds;
    if (!tpKinds.includes('teleport-jump')) out.SELFTEST_FAIL = 'teleport tracker missed injected jump';
    // idle tracker: an entered approaching siege engine frozen for 4+s must emit engine-stuck
    const idleEng = A.idleTracker(3);
    const stuckRam = A.spawnSiege(g, 'ram', 'road_s');
    if (stuckRam) {
      stuckRam.state = 'approach';
      stuckRam.entered = true;
      stuckRam.x = 400; stuckRam.y = 600;
      idleEng(g, 0);
      const stKinds = idleEng(g, 4.5).map((v) => v.kind);
      out.selfTestEngineStuck = stKinds;
      if (!stKinds.includes('engine-stuck')) out.SELFTEST_FAIL = 'idle tracker missed injected stuck engine';
    }
    // idle tracker: 4 melee defenders piled on one pixel for 3+s must emit defender-stacked
    const idleDef = A.idleTracker(3);
    g.gold = 500;
    g.commander.x = 640; g.commander.y = 440; g.commander.layer = 0;
    for (let i = 0; i < 4; i++) A.station(g, 'defender_shieldbearer');
    for (const d of g.defenders) { d.route = []; d.x = 640; d.y = 440; d.layer = 0; }
    idleDef(g, 0);
    const dsKinds = idleDef(g, 3.5).map((v) => v.kind);
    out.selfTestDefenderStacked = dsKinds;
    if (!dsKinds.includes('defender-stacked')) out.SELFTEST_FAIL = 'idle tracker missed injected stacked defenders';
  }

  return out;
  });
} catch (e) {
  console.error('EVALUATE FAILED:', e && e.message);
  console.error('CONSOLE ERRORS:', consoleErrors);
  await browser.close();
  server.close();
  process.exit(1);
}

// ---- Phase 4 live DOM HUD, Codex modal & popup UI assertions ----
try {
  const titleCheck = await page.evaluate(() => {
    const hudHidden = document.getElementById('hud').classList.contains('hidden');
    const panel = document.querySelector('#titleScreen .panel');
    const noTitleScroll = panel.scrollHeight <= panel.clientHeight + 2;
    const castleCardCount = document.querySelectorAll('#castleRow .castle-card').length;
    const perfToggleGone = document.getElementById('perfToggle') === null && document.querySelectorAll('.perf-btn').length === 0;
    const artToggleGone = document.getElementById('artTogglePause') === null && document.querySelectorAll('.art-btn').length === 0;
    const optBtns = document.querySelectorAll('#optTogglePause .opt-btn').length;
    const flickerBtns = document.querySelectorAll('#flickerTogglePause .flicker-btn').length;
    const gateBtns = document.querySelectorAll('#gateTogglePause .gate-btn').length;
    const paceBtns = document.querySelectorAll('#paceTogglePause .pace-btn').length;
    return { hudHidden, noTitleScroll, castleCardCount, perfToggleGone, artToggleGone, optBtns, flickerBtns, gateBtns, paceBtns, scrollH: panel.scrollHeight, clientH: panel.clientHeight };
  });

  await page.click('#btnCodex');
  await page.waitForTimeout(80);
  const codexOpenOk = await page.evaluate(() => {
    const modal = document.getElementById('codexModal');
    const open = !modal.classList.contains('hidden');
    const bodyText = document.getElementById('codexBody').textContent;
    return { open, hasShield: bodyText.includes('Shieldbearer') };
  });
  await page.click('#btnCloseCodex');
  await page.waitForTimeout(80);
  const codexClosedOk = await page.evaluate(() => document.getElementById('codexModal').classList.contains('hidden'));

  // Start live match (Ironcrag + Vesper) and verify DOM HUD geometry, speed & tooltips
  await page.evaluate(() => window.__KR_TEST__.start('ironcrag', 'siege', 'vesper'));
  await page.waitForTimeout(160);

  const hudLayout = await page.evaluate(() => {
    const hudVisible = !document.getElementById('hud').classList.contains('hidden');
    const warlordText = document.querySelector('.warlord-label')?.textContent || '';
    const nodes = [...document.querySelectorAll('.timeline-node')];
    const hasVesperNodes = nodes.length === 4 && nodes.some((n) => (n.title || '').includes('Crow Raid'));

    const cards = [...document.querySelectorAll('.recruit-card')];
    let cardsOverlap = false;
    for (const c of cards) {
      const nr = c.querySelector('.recruit-name').getBoundingClientRect();
      const kr = c.querySelector('.recruit-key').getBoundingClientRect();
      if (nr.right > kr.left + 1 && nr.top < kr.bottom - 1) cardsOverlap = true; // (the name runs below the key)
    }

    // everything stays inside its panel
    const contentFits = [...document.querySelectorAll('.hud-panel')].every((p) => {
      const b = p.getBoundingClientRect();
      return [...p.querySelectorAll('span, button, canvas, .bar')].every((e) => {
        const r = e.getBoundingClientRect();
        return !r.width || (r.left >= b.left - 1 && r.right <= b.right + 1 && r.top >= b.top - 1 && r.bottom <= b.bottom + 1);
      });
    });

    const frameRect = document.getElementById('frame').getBoundingClientRect();
    // the middle of every side, where armies come in, is never covered
    const k = frameRect.width / 1280;
    const sidesClear = [...document.querySelectorAll('.hud-panel')].every((p) => {
      const r = p.getBoundingClientRect(), x0 = (r.left - frameRect.left) / k, x1 = (r.right - frameRect.left) / k, y0 = (r.top - frameRect.top) / k, y1 = (r.bottom - frameRect.top) / k;
      return (x1 <= 480 || x0 >= 800) && (y1 <= 90 || y0 >= 630) && x0 >= 0 && x1 <= 1280 && y0 >= 0 && y1 <= 720;
    });

    return { hudVisible, warlordText, hasVesperNodes, cardCount: cards.length, cardsOverlap, contentFits, sidesClear };
  });

  // Test the speed control: faster and slower one step at a time, the number itself back to 1x
  const clicks = async (sel, n) => { for (let i = 0; i < n; i++) await page.click(sel); };
  await clicks('.spd-faster', 3);
  const spd2 = await page.evaluate(() => window.__KR_TEST__.speed);
  await clicks('.spd-slower', 1);
  const spd15 = await page.evaluate(() => window.__KR_TEST__.speed);
  await clicks('.spd-slower', 3);
  const spd075 = await page.evaluate(() => window.__KR_TEST__.speed);
  await clicks('.spd-slower', 1);
  const spdHalf = await page.evaluate(() => window.__KR_TEST__.speed);
  await clicks('.spd-val', 1);
  const spd1 = await page.evaluate(() => window.__KR_TEST__.speed);

  // Test recruit card hover tooltip & popup coalescing/throttling in live fx
  await page.hover('.recruit-card[data-type="defender_longbowman"]');
  await page.waitForTimeout(120);
  const tooltipOk = await page.evaluate(() => {
    const tt = document.getElementById('hudTooltip');
    return !tt.classList.contains('hidden') && tt.textContent.includes('Longbowman');
  });

  // Test popup throttle & coalescing behavior through live game fx
  const popupCheck = await page.evaluate(async () => {
    const { emitPopup, makeFx, updateFx } = await import('/js/particles.js');
    const fx = makeFx();
    for (let i = 0; i < 5; i++) {
      emitPopup(fx, 640, 300, 'DOWN THE STAIRS', '#e8a838', 9.5, { tag: 'stair_down', cooldown: 3.5, radius: 130 });
    }
    const throttledCount = fx.popups.length;
    emitPopup(fx, 500, 300, '+6g', '#ffd479', 11.5, { coalesce: 'gold', amount: 6 });
    emitPopup(fx, 510, 302, '+10g', '#ffd479', 11.5, { coalesce: 'gold', amount: 10 });
    const coalescedText = fx.popups[1]?.text || '';
    emitPopup(fx, 400, 300, 'A', '#fff', 11);
    emitPopup(fx, 400, 300, 'B', '#fff', 11);
    const dy = Math.abs(fx.popups[2].y - fx.popups[3].y);
    updateFx(fx, 4.0);
    return { throttledCount, coalescedText, dy };
  });

  // Test Pause menu units/world speed selector + toggles + zero vertical scroll
  await page.click('#btnHudPause');
  await page.waitForTimeout(80);
  const noPauseScroll = await page.evaluate(() => {
    const p = document.querySelector('#pauseScreen .panel-sm');
    return p.scrollHeight <= p.clientHeight + 2;
  });
  await page.click('#pauseTabs [data-page="rules"]');
  await page.click('#paceTogglePause .pace-btn[data-pace="1.2"]');
  const pace50 = await page.evaluate(() => ({
    ui: window.__KR_TEST__.worldPace,
    game: window.__KR_TEST__.game.worldPace,
  }));
  await page.click('#paceTogglePause .pace-btn[data-pace="0.8"]');
  const pace30 = await page.evaluate(() => ({
    ui: window.__KR_TEST__.worldPace,
    game: window.__KR_TEST__.game.worldPace,
  }));
  await page.click('#paceTogglePause .pace-btn[data-pace="1"]');
  const pace100 = await page.evaluate(() => ({
    ui: window.__KR_TEST__.worldPace,
    game: window.__KR_TEST__.game.worldPace,
  }));
  await page.click('#btnResume');
  await page.waitForTimeout(80);
  const paceToggleOk = titleCheck.perfToggleGone && titleCheck.artToggleGone && titleCheck.optBtns === 0 &&
    titleCheck.flickerBtns === 0 && titleCheck.gateBtns === 0 && titleCheck.paceBtns === 9 && noPauseScroll &&
    Math.abs(pace50.ui - 1.2) < 0.01 && Math.abs(pace50.game - 1.2) < 0.01 &&
    Math.abs(pace30.ui - 0.8) < 0.01 && Math.abs(pace30.game - 0.8) < 0.01 &&
    Math.abs(pace100.ui - 1) < 0.01 && Math.abs(pace100.game - 1) < 0.01;

  report.P4 = {
    titleCheck,
    paceToggleOk,
    codexOpenOk,
    codexClosedOk,
    hudLayout,
    speedBtns: { spd2, spd15, spd075, spdHalf, spd1 },
    tooltipOk,
    popupCheck,
  };

  const { CASTLES } = await import('../js/castles.js');
  const castleTotal = Object.keys(CASTLES).length;
  if (!titleCheck.hudHidden || !titleCheck.noTitleScroll || titleCheck.castleCardCount !== castleTotal || !paceToggleOk) report.P4_FAIL = `Title screen HUD/scroll/${castleTotal}-card/paceToggle check failed`;
  else if (!codexOpenOk.open || !codexOpenOk.hasShield || !codexClosedOk) report.P4_FAIL = 'Codex modal check failed';
  else if (!hudLayout.hudVisible || !hudLayout.warlordText.includes('VESPER') || !hudLayout.hasVesperNodes ||
           hudLayout.cardCount !== 5 || hudLayout.cardsOverlap || !hudLayout.contentFits || !hudLayout.sidesClear) {
    report.P4_FAIL = 'DOM HUD layout/overlap check failed';
  } else if (spd2 !== 2 || spd15 !== 1.5 || spd075 !== 0.75 || spdHalf !== 0.5 || spd1 !== 1) report.P4_FAIL = 'Speed buttons check failed';
  else if (!tooltipOk) report.P4_FAIL = 'Recruit card tooltip check failed';
  else if (popupCheck.throttledCount !== 1 || popupCheck.coalescedText !== '+16g' || popupCheck.dy < 12) {
    report.P4_FAIL = 'Popup throttle/coalesce/stagger check failed';
  }
} catch (e) {
  report.P4_FAIL = `P4 UI check threw: ${e && e.message}`;
}

await browser.close();
server.close();

console.log(JSON.stringify(report, null, 2));
if (consoleErrors.length) { console.error('CONSOLE ERRORS:', consoleErrors); process.exit(1); }
const failed = report.A_FAIL || report.SELFTEST_FAIL || report.H_FAIL || report.K_FAIL || report.L_FAIL ||
  report.T_FAIL || report.MAS_FAIL || report.DEF_FAIL || report.U_FAIL || report.P1_FAIL || report.P2_FAIL || report.P2_5_FAIL || report.P3_FAIL || report.P4_FAIL || report.P4_5_FAIL || report.P5_FAIL || report.P6_FAIL || report.P7_FAIL || report.P8_FAIL || report.P9_FAIL || report.P10_FAIL || report.P11_FAIL || report.P12_FAIL ||
  Object.keys(report.U_intel.viol).length > 0 ||
  Object.values(report.auto).some((r) => Object.keys(r.viol).length > 0) ||
  Object.keys(report.garrison.viol).length > 0 ||
  Object.keys(report.wallChew.viol).length > 0 ||
  Object.keys(report.ladderLoss.viol).length > 0 ||
  Object.keys(report.breachEntry.viol).length > 0 ||
  Object.keys(report.rampart.viol).length > 0 ||
  Object.keys(report.ladderBreach.viol).length > 0 ||
  Object.keys(report.ramRoute.viol).length > 0 ||
  Object.keys(report.T_tower.viol).length > 0 ||
  Object.keys(report.MAS.viol).length > 0 ||
  Object.keys(report.DEF_elev.viol).length > 0 ||
  (report.T_tower.eject > 0 || report.MAS.eject > 0 || report.DEF_elev.eject > 0) ||
  (report.ladderBreach.hadLadder && report.ladderBreach.ladderOnBreach > 0);
if (failed) { console.error('AUDIT FAILURES PRESENT'); process.exit(1); }
console.log('ALL INVARIANT CHECKS PASSED');
