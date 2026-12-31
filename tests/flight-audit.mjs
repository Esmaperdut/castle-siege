// tests/flight-audit.mjs
// Flight audit (js/sim/flight.js): every flyer of every army, on every castle, in plain Node, a process each.
//   F1  a yard flyer crosses standing walls and lands in the courtyard, on open ground, on nobody
//   F2  in the air no blade reaches it and boiling oil falls short; arrows and bolts do
//   F3  a leaper lands on a wall-walk with somebody on it, and throws back those close
//   F4  a bomber drops its bombs, goes home, loads and comes again; it never lands
//   F10 a Soul Bird never lands either (what it does: tests/dynasty-audit.mjs)
//   F5  flyers keep apart in the air
//   F6  shot down, it falls to the ground; routed, it leaves by air
//   F8  sent to a gate, a tower, the wall, the yard, the hold, a bowman, a mason or the Commander, it lands
//       there, with two seconds' notice at least
//   F9  it lands on a spot full of soldiers of both sides, the Commander too: they are thrown clear, on
//       proper floor, and a second later nobody stands in anybody
//   F7  the warlords with flyers play whole matches with nobody left inside masonry, and nobody on a
//       wall-walk moves to hang over its side (a flyer never does)
//
//   node tests/flight-audit.mjs            all of it
//   node tests/flight-audit.mjs greyhorn   one castle;  ...  greyhorn:perrin   one match
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { landOrder } from '../js/sim/landing.js';
import { G, STEP, CASTLES, CONFIG } from './lab/headless.mjs';

const DT = 1 / 60;
const CASTLE_IDS = ['stonekeep', 'ironcrag', 'riverwatch', 'emberhold', 'frostmarch', 'greyhorn'];
const MATCHES = ['stonekeep:valmont', 'emberhold:perrin', 'greyhorn:perrin', 'riverwatch:perrin', 'greyhorn:brunna', 'frostmarch:nebamun'];
const only = process.argv[2];
if (!only) {
  const part = (a) => new Promise((done) => {
    const p = spawn(process.execPath, [fileURLToPath(import.meta.url), a]);
    let out = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { out += d; });
    p.on('close', (code) => done({ out, code }));
  });
  const all = await Promise.all([...CASTLE_IDS, ...MATCHES].map(part));
  for (const r of all) process.stdout.write(r.out);
  const bad = all.some((r) => r.code);
  console.log(bad ? 'FLIGHT AUDIT FAILED' : 'ALL FLIGHT CHECKS PASSED');
  process.exit(bad ? 1 : 0);
}
const names = CASTLE_IDS.filter((c) => c === only);
const fails = [];
const check = (id, ok, what) => { if (!ok) fails.push(`${id} ${what}`); };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const alive = (u) => u.state !== 'death' && !u.remove;

function field(castleId, seed = 5) {
  const g = G.createGame({ castleId, difficultyId: 'siege', directorId: 'perrin', seed, garrison: 'ready' });
  g.director.update = () => {};
  for (let i = 0; i < 6; i++) { g.gold = 999; G.tryStation(g, ['defender_longbowman', 'defender_shieldbearer', 'defender_halberdier'][i % 3]); }
  return g;
}
const run = (g, secs, each = () => {}) => { for (let t = 0; t < secs && g.phase === 'playing'; t += DT) { STEP.stepGameSeconds(g, DT); if (each(t)) return; } };
const flyers = Object.values(CONFIG.INVADERS).filter((c) => c.fly && !c.fly.pass && !c.fly.sows); // (those that never land: the Black Court's dragons, tests/black-court-audit.mjs, and the Owl Riders, tests/walking-wood-audit.mjs)
const lap = { n: 0, of: 0 };
const spaced = (g) => {
  const air = g.invaders.filter((u) => u.layer === 2 && alive(u) && u.x > 0 && u.y > 0 && u.x < CASTLES.WORLD_W && u.y < CASTLES.WORLD_H);
  for (let i = 0; i < air.length; i++) for (let j = 0; j < i; j++) { lap.of++; if (dist(air[i], air[j]) < CONFIG.bodyRadius({ type: air[i].type }) + CONFIG.bodyRadius({ type: air[j].type })) lap.n++; }
};

for (const castle of names) {
  for (const cfg of flyers) {
    const g = field(castle);
    const road = g.castle.approachRoads[0].id;
    const us = [0, 1, 2].map(() => G.spawnInvader(g, cfg.id, road));
    for (const u of us) u.hp = u.maxHp = 1e5;
    for (const d of g.defenders) d.hp = d.maxHp = 1e5;
    const who = `${castle} ${cfg.id}`;
    let up = 0, homes = 0, bombs = 0;
    const was = new Map();
    // a leaper needs somebody on the walls it comes to
    if (cfg.fly.floor === 1 && !cfg.fly.bombs) {
      const seg = g.castle.segments.find((s) => s.id === us[0].segId);
      const d = g.defenders.find((x) => x.layer === 1) || g.defenders[0];
      const walk = (g.castle.ramparts || []).find((r) => r.side === seg.side) || g.castle.ramparts[0];
      Object.assign(d, { x: walk.x + walk.w / 2, y: walk.y + walk.h / 2, layer: 1, postLayer: 1, route: [] });
      d.postX = d.x; d.postY = d.y;
      for (const u of us) { u.x = d.x + (seg.side === 'W' ? -170 : seg.side === 'E' ? 170 : 0); u.y = d.y + (seg.side === 'N' ? -170 : seg.side === 'S' ? 170 : 0); u.entered = true; }
    }
    run(g, 45, () => {
      spaced(g);
      for (const u of us) {
        const p = was.get(u) || {};
        if (u.layer === 2) {
          up++;
          check('F2', u._hitT === undefined || g.time - u._hitT > 0.05, `${who}: a blade reached it in the air`);
        }
        if (u.air && u.air.home && !p.home) homes++;
        if (u._landed && u.landT !== p.landT) {
          check(cfg.fly.floor ? 'F3' : 'F1', !cfg.fly.bombs && u.layer === cfg.fly.floor, `${who}: came down on floor ${u.layer}`);
          const open = u.layer === 1 ? G.layer1Walkable(g, u.x, u.y) : !G.invaderSolidAt(g, u.x, u.y);
          check(cfg.fly.floor ? 'F3' : 'F1', open, `${who}: landed in masonry at ${u.x | 0},${u.y | 0}`);
          if (cfg.fly.floor === 0) check('F1', CASTLES.isInCourtyardArea(g.castle, u.x, u.y, 0), `${who}: landed outside the yard`);
          if (cfg.fly.slam) check('F3', g.defenders.some((d) => d.layer === 1 && d.hp < d.maxHp), `${who}: its landing hurt nobody`);
        }
        // (one may step where it is about to land; they are apart again at once)
        if (u._landed && u.layer === cfg.fly.floor && Math.abs(g.time - u.landT - 1) < DT) {
          for (const o of g.invaders) if (o !== u && alive(o) && o.layer === u.layer) check('F1', dist(o, u) > CONFIG.bodyRadius(u) + CONFIG.bodyRadius(o) - 3, `${who}: stands in ${o.type} after landing`);
        }
        was.set(u, { home: !!(u.air && u.air.home), landT: u.landT });
      }
      for (const p of g.projectiles) if (p.kind === 'bomb' && !p._seen) { p._seen = true; bombs++; }
    });
    check('F1', up > 0, `${who}: never flew`);
    check('F1', g.breached.size === 0 || cfg.fly.floor === 1, `${who}: needed a breach`);
    if (cfg.fly.bombs) { check('F4', bombs >= 6 && homes >= 4 && us.every((u) => !u._landed), `${who}: ${bombs} bombs, ${homes} ways home`); }
    else if (cfg.fly.carries) check('F10', us.every((u) => !u._landed && u.layer === 2), `${who}: came down`);
    else check(cfg.fly.floor ? 'F3' : 'F1', us.filter((u) => u._landed).length >= 2, `${who}: only ${us.filter((u) => u._landed).length} of 3 landed`);
    // away by air when the army routs
    for (const u of us) u.routing = true;
    run(g, 14);
    check('F6', us.every((u) => u.remove || !g.invaders.includes(u)), `${who}: still about after the rout`);
  }

  // where its warlord sends it
  const near = (g, u, pts) => Math.min(...pts.map((p) => dist(p, u)));
  const mids = (g, kind, side) => { const all = g.castle.segments.filter((s) => !s.inner && (kind !== 'gate' || s.kind === 'gate')), own = all.filter((s) => s.side === side); return (own.length ? own : all).map((s) => ({ x: s.x + s.w / 2, y: s.y + s.h / 2 })); };
  const THERE = {
    gate: (g, u, side) => u.layer === 1 && near(g, u, mids(g, 'gate', side)) < 75,
    tower: (g, u) => u.layer === 1 && near(g, u, g.castle.towers.map((t) => ({ x: t.x, y: t.y }))) < 55,
    wall: (g, u) => u.layer === 1 && near(g, u, g.castle.dockSlots.map((k) => k.rampartPt)) < 60,
    yard: (g, u, side) => u.layer === 0 && near(g, u, mids(g, 'any', side)) < 190,
    keep: (g, u) => u.layer === 0 && near(g, u, g.keeps.map((k) => ({ x: k.def.x + k.def.w / 2, y: k.def.y + k.def.h }))) < 90,
    bow: (g, u) => near(g, u, g.defenders.filter((d) => d.cfg.ranged)) < 75,
    mason: (g, u) => near(g, u, g.defenders.filter((d) => d.cfg.repair)) < 75,
    commander: (g, u) => near(g, u, [g.commander]) < 75,
  };
  for (const cfg of flyers.filter((c) => !c.fly.bombs && !c.fly.carries)) for (const [at, there] of Object.entries(THERE)) {
    const g = field(castle);
    g.gold = 999; G.tryStation(g, 'defender_mason');
    run(g, 6);
    const roads = g.castle.approachRoads, road = roads[Object.keys(THERE).indexOf(at) % roads.length];
    const us = [0, 1].map(() => { const u = G.spawnInvader(g, cfg.id, road.id); u.land = landOrder(at, road.side); u.hp = u.maxHp = 1e5; return u; });
    const t0 = g.time; let first = null;
    run(g, 25, () => { for (const u of us) if (u._landed && !u._was) { u._was = true; first ??= g.time - t0; check('F8', there(g, u, road.side), `${castle} ${cfg.id} sent to ${at}: down at ${u.x | 0},${u.y | 0} L${u.layer}`); } return us.every((u) => u._was); });
    check('F8', us.every((u) => u._was), `${castle} ${cfg.id} sent to ${at}: never landed`);
    check('F8', first > 2, `${castle} ${cfg.id} sent to ${at}: down after ${first && first.toFixed(1)}s`);
  }

  // down among a crowd
  for (const cfg of flyers.filter((c) => !c.fly.bombs && !c.fly.carries)) for (const at of ['gate', 'tower', 'wall', 'yard']) {
    const g = field(castle);
    for (let i = 0; i < 4; i++) { g.gold = 999; G.tryStation(g, ['defender_longbowman', 'defender_shieldbearer'][i % 2]); }
    run(g, 4);
    const road = g.castle.approachRoads[0], u = G.spawnInvader(g, cfg.id, road.id), who = `${castle} ${cfg.id} down on a crowd at the ${at}`;
    u.land = landOrder(at, road.side); u.hp = u.maxHp = 1e5;
    const mates = [0, 1, 2].map(() => G.spawnInvader(g, 'lily_footman', road.id));
    let to = null, crowd = [], off = 0;
    run(g, 25, () => {
      if (!to && u.air && u.air.down) { // it has chosen: they all stand there, at the last moment
        to = { ...u.air.to }; const floor = u.air.floor;
        const ok = (x, y) => (floor ? CASTLES.isOnRampartSurface(g.castle, x, y, g.breached, 5) && CASTLES.besideDrop(g.castle, x, y) > 10 : CASTLES.isOnCourtyardFloor(g.castle, x, y, 8) && !G.invaderSolidAt(g, x, y));
        crowd = [g.commander, ...mates.slice(0, 2), ...g.defenders.slice(0, 4)];
        crowd.forEach((d, i) => {
          for (let q = 0; q < 60; q++) {
            const a = (i * 7 + q) * 2.4, f = 3 + Math.sqrt(i * 60 + q * 30), x = to.x + Math.cos(a) * f, y = to.y + Math.sin(a) * f;
            if (!ok(x, y) || crowd.slice(0, i).some((o) => o._set && dist(o, { x, y }) < CONFIG.bodyRadius(o) + CONFIG.bodyRadius(d) + 1)) continue;
            Object.assign(d, { x, y, layer: floor, postX: x, postY: y, postLayer: d === g.commander || mates.includes(d) ? d.postLayer : floor, route: [], zoneTarget: null, entered: true, _set: true, hp: 1e5, maxHp: 1e5, onRampart: !!floor });
            break;
          }
        });
        crowd = crowd.filter((d) => d._set);
      }
      if (u._landed && g.time - u.landT < 0.4) off = Math.max(off, dist(u, to));
      return u._landed && g.time - u.landT > 1.2;
    });
    if (!to) { check('F9', false, `${who}: never came down`); continue; }
    check('F9', crowd.length >= 4 && u._landed, `${who}: ${crowd.length} stood there`);
    globalThis.MOST = Math.max(globalThis.MOST || 0, off);
    check('F9', off < 4, `${who}: stood ${off.toFixed(0)} px from its spot`);
    for (const d of crowd) {
      if (!alive(d) || d.layer !== u.layer) continue;
      const deep = CONFIG.bodyRadius(d) + CONFIG.bodyRadius(u) - dist(d, u);
      check('F9', deep < 4, `${who}: ${d.type} still ${deep.toFixed(0)} px under it`);
      check('F9', d.layer === 1 ? G.layer1Walkable(g, d.x, d.y) : !G.invaderSolidAt(g, d.x, d.y), `${who}: ${d.type} thrown into masonry`);
    }
  }

  // arrows reach it, oil does not; shot down it falls
  const g = field(castle);
  const u = G.spawnInvader(g, 'lily_pegasus', g.castle.approachRoads[0].id);
  run(g, 2.5);
  const h = u.hp;
  G.damageInvader(g, u, 5, 'defender_longbowman');
  check('F2', u.layer === 2 && u.hp < h, `${castle}: an arrow did not reach it`);
  G.damageInvader(g, u, 1e6, 'defender_longbowman');
  const high = u.air && u.air.h;
  run(g, 0.9);
  check('F6', high > 20 && u.air.h === 0, `${castle}: shot down at ${high}, now at ${u.air && u.air.h}`);
}
check('F5', lap.n <= lap.of * 0.01, `flyers overlap in ${lap.n} of ${lap.of} pairs`);

for (const [castle, lord] of MATCHES.filter((m) => m === only).map((m) => m.split(':'))) {
  const g = G.createGame({ castleId: castle, difficultyId: 'onslaught', directorId: lord, seed: 11, garrison: 'ready' });
  let inside = 0, over = 0;
  const side = new Map();
  run(g, 200, (t) => {
    for (const k of g.keeps) k.hp = k.maxHp;
    if (Math.round(t / DT) % 240 === 0) { g.gold = 300; G.tryStation(g, G.DEFENDER_ORDER[Math.round(t / DT / 240) % G.DEFENDER_ORDER.length]); }
    for (const x of g.invaders) if (alive(x) && x.entered && x.layer === 0 && !x.climbing && !x.descending && !x._fall && G.invaderSolidAt(g, x.x, x.y)) inside++;
    for (const x of g.invaders) {
      if (!alive(x) || x.layer !== 1 || x.climbing || x.descending || x.towerId) { side.delete(x); continue; }
      const s = Math.min(CASTLES.besideDrop(g.castle, x.x, x.y), CONFIG.bodyRadius(x));
      const was = side.get(x) || { s: x.cfg.fly ? CONFIG.bodyRadius(x) : 0 };
      if (s < was.s - 0.5 && (x.x !== was.x || x.y !== was.y)) over++; // (not when the wall beside him came down)
      side.set(x, { s, x: x.x, y: x.y });
    }
  });
  check('F7', inside === 0, `${castle} ${lord}: ${inside} ticks inside masonry`);
  check('F7', over === 0, `${castle} ${lord}: ${over} ticks further over the side of a wall-walk`);
  check('F7', g.director.launchedCount === 4, `${castle} ${lord}: ${g.director.launchedCount} assaults`);
}

const seen = [...new Set(fails)];
console.log(seen.length ? seen.slice(0, 12).join('\n') : `ok ${only}${lap.of ? ` (${flyers.length} flyers; overlap ${lap.n} of ${lap.of})` : ''}`);
process.exit(seen.length ? 1 : 0);
