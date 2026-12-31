// What the Undead, dwarf, Lily, Dynasty, Black Court and Walking Wood garrisons can do, one check each, headless:  node tests/garrison-hosts.mjs [only=grove]
import { G, STEP, DEF, CONFIG, DT } from './lab/headless.mjs';
import { damageDefender, damageInvader, damageSegment, fireProjectile } from '../js/sim/combat.js';
import { pricked } from '../js/sim/courtGuard.js';
import { groundZoneBelow, isOnCourtyardFloor } from '../js/castles.js';
import { inGap } from '../js/sim/holdGap.js';
import { roofSeats } from '../js/sim/rings.js';
let bad = 0;
const alive = (u) => u && !u.remove && u.state !== 'death';
const ok = (name, yes, note = '') => { if (!yes) bad++; console.log(`${yes ? 'ok  ' : 'FAIL'} ${name}${note !== '' ? `  (${note})` : ''}`); };
const war = (race, castleId = 'stonekeep', seed = 5) => {
  const g = G.createGame({ castleId, difficultyId: 'siege', directorId: 'ironmaw', seed, defenderRace: race });
  g.director.update = () => {}; // (nobody comes but those a check calls)
  return g;
};
const run = (g, s, each) => { for (let t = 0; t < s; t += DT) { STEP.stepGameSeconds(g, DT); if (each) each(g); } };
const post = (g, type) => { g.gold = 9999; return DEF.tryStation(g, `defender_${g.defenderRace}_${type}`) ? g.defenders.at(-1) : null; };
/** An attacker of `type` beside defender d. */
const foe = (g, d, type = 'invader_knight', dx = 24) => {
  const u = g.spawnInvader(type, g.castle.approachRoads[0].id, 'assault');
  Object.assign(u, { x: d.x + dx, y: d.y, layer: d.layer, entered: true, inCourt: d.layer === 0 });
  return u;
};
/** The Commander goes off to the far wall, so that every blow is the one under test. */
const alone = (g, d) => { const z = g.castle.zones.filter((q) => q.layer === 1), p = z.flatMap((q) => q.guardPts.map((r) => ({ ...r, z: q.id }))).sort((a, b) => Math.hypot(b.x - d.x, b.y - d.y) - Math.hypot(a.x - d.x, a.y - d.y))[0]; Object.assign(g.commander, { x: p.x, y: p.y, layer: 1, zoneId: p.z }); };
const wall = (g) => { const z = g.castle.zones.find((q) => q.layer === 1), p = z.guardPts[0]; Object.assign(g.commander, { x: p.x, y: p.y, layer: 1, zoneId: z.id }); };
const by = (g, d, dx = 0) => Object.assign(g.commander, { x: d.x + dx, y: d.y, layer: d.layer, zoneId: d.zoneId });
const CASTLES = ['stonekeep', 'ironcrag', 'riverwatch', 'emberhold', 'frostmarch', 'greyhorn'];

const ONLY = (process.argv.find((a) => a.startsWith('only=')) || '').slice(5);
for (const race of ['undead', 'dwarf', 'lily', 'tomb', 'drowned', 'grove']) {
  if (ONLY && race !== ONLY) continue;
  const order = CONFIG.GARRISONS[race].order;
  for (const type of order.filter((t) => CONFIG.DEFENDERS[t].yard)) {
    const off = CASTLES.filter((c) => { const g = war(race, c); wall(g); const d = post(g, type.split('_').pop()); run(g, 12); return !(d && d.postLayer === 0 && d.layer === 0 && !d.route.length); });
    ok(`${type} called from a wall stands in the yard of every castle`, !off.length, off.join());
  }
  { const g = war(race), b = order.find((t) => CONFIG.DEFENDERS[t].repair).split('_').pop(); post(g, b); const s = g.castle.segments[0]; G.devDamageSegment(g, s.id, 1e6); run(g, 50); ok(`${race}: the ${b} closes a breach`, !g.breached.has(s.id), Math.round(g.segmentHp[s.id])); }
  { const g = G.createGame({ castleId: 'greyhorn', difficultyId: 'siege', directorId: 'ironmaw', seed: 1, garrison: 'ready', defenderRace: race }); ok(`Greyhorn opens with ${race} on the walls`, g.defenders.length > 15 && g.defenders.every((d) => d.type.includes(`_${race}_`)), g.defenders.length); }
  const play = () => { const g = G.createGame({ castleId: 'emberhold', difficultyId: 'siege', directorId: 'gorgrak', seed: 9, defenderRace: race }); let i = 0; run(g, 60, () => { if (g.tick % 200 === 0) { g.gold += 200; DEF.tryStation(g, order[i++ % order.length]); } }); return JSON.stringify([...g.defenders, ...g.invaders].map((u) => [u.id, u.x, u.y, u.hp])); };
  ok(`${race}: the same match plays out the same twice`, play() === play());
}

// the Walking Wood
if (!ONLY || ONLY === 'grove') {
  const R = CONFIG.GARRISONS.grove.rings, S = R.every * CONFIG.WORLD_SPEED;
  { const g = war('grove'), d = post(g, 'guard'); run(g, 6); by(g, d, 20); const h = d.cfg.hp; let t0 = null; const at = [];
    run(g, S * 4 + 1, () => { by(g, d, 20); if (t0 === null) t0 = g.time; if ((d.rings || 0) > at.length) at.push(g.time - t0); });
    ok('a golden leaf every 15 seconds near the Commander, three at most', at.length === 3 && at.every((v, i) => v > (i + 1) * S - 7 && v < (i + 1) * S + 0.2), at.map((v) => (v / CONFIG.WORLD_SPEED).toFixed(1)).join());
    ok('... each more health', Math.abs(d.maxHp - h * (1 + 3 * R.health)) < 0.01 && d.hp === d.maxHp, `${h} -> ${d.maxHp}`);
    ok('... and nobody strikes faster', d.buffed && d.buffRate === 1);
    alone(g, d); const u = foe(g, d, 'ork_giant', 30), hp = u.hp; u.cfg = { ...u.cfg, dmg: 0, stomp: 0 }; let first = 0; run(g, 2, () => { if (!first && u.hp < hp) first = hp - u.hp; }); ok('... and a harder blow', first > d.cfg.dmg * 1.5 && first < d.cfg.dmg * 1.7, first.toFixed(1)); }
  { const g = war('grove'), d = post(g, 'guard'), t = post(g, 'twigling'); run(g, 5); alone(g, d); const was = d.rings || 0; run(g, S * 2); ok('... none away from him', (d.rings || 0) === was); by(g, d, 10); Object.assign(t, { x: d.x, y: d.y }); t.rings = d.rings = 0; t.ringT = d.ringT = 0; run(g, S * 1.1, () => { by(g, d, 10); t.buffed = true; Object.assign(t, { x: d.x + 20, y: d.y, layer: d.layer }); }); ok('a Twigling grows twice as fast', t.rings === 2 && d.rings === 1, `${t.rings} ${d.rings}`); }
  { const g = war('grove'), d = post(g, 'guard'); run(g, 5); g.time = 211; run(g, S * 2, () => by(g, d, 10)); ok('... and nobody once the last wave is out', !(d.rings > 0), d.rings); }

  // the hedge
  { const g = war('grove'), s = g.castle.segments.find((q) => !q.inner && !q.corner), d = post(g, 'gardener'); G.devDamageSegment(g, s.id, 1e6); let t = 0, hedge = 0; run(g, 60, () => { if (!t && !g.breached.has(s.id)) { t = g.time; hedge = g.patched[s.id]?.hedge; d.remove = true; } }); const p = g.segmentHp[s.id] / s.maxHp;
    ok('the gap a Gardener closes is a hedge that mends itself', t && t < 25 && hedge > 0 && p > 0.4, p.toFixed(2)); run(g, 130); ok('... until it is stone again', !g.patched[s.id] && g.segmentHp[s.id] === s.maxHp); }

  // the owl
  { const off = []; for (const c of CASTLES) {
      const g = war('grove', c), O = g.castle.outerRects || [g.castle.outerRect], room = roofSeats(g.castle).length, ow = []; for (let i = 0; i < room + 3; i++) { const d = post(g, 'owl'); if (d) ow.push(d); }
      run(g, 5); if (ow.length !== room || new Set(ow.map((o) => `${o.x} ${o.y}`)).size !== room || ow.some((o) => o.owl !== 'waits')) off.push(`${c}: ${ow.length} of ${room}`);
      g.gold = 9999; DEF.tryStation(g, 'defender_grove_owl'); if (g.gold !== 9999) off.push(`${c}: paid for one with no room`);
      ow[0].hp = 0; ow[0].state = 'death'; run(g, 3); if (!post(g, 'owl')) off.push(`${c}: the seat of the dead stays taken`);
      const out = foe(g, { x: g.castle.segments.find((s) => !s.inner).dockPoint?.x ?? 640, y: 40, layer: 0 }, 'invader_archer', 0); out.inCourt = false; out.cfg = { ...out.cfg, speed: 0, dmg: 0 }; out.speed = 0; let left = 0;
      run(g, 6, () => { for (const o of ow) if (alive(o) && o.owl !== 'waits') left++; }); if (left || out.hp < out.maxHp) off.push(`${c}: they go outside`);
      let far = 0; for (const z of g.castle.zones) { const p = (z.guardPts || [])[(z.guardPts || []).length >> 1]; if (!p) continue; const u = foe(g, { ...p, layer: z.layer }, 'invader_knight', 0); u.cfg = { ...u.cfg, dmg: 0 }; run(g, 9, () => { for (const o of g.defenders) if (o.owl === 'strikes' && !O.some((q) => o.x > q.x - 3 && o.x < q.x + q.w + 3 && o.y > q.y - 3 && o.y < q.y + q.h + 3)) far++; }); if (alive(u) && u.hp > 0) off.push(`${c}: a knight lives on in ${z.id}`); }
      if (far) off.push(`${c}: it strikes outside ${far}`);
    } ok('as many Owls as the roof has room for; they kill whoever gets in, and nobody outside', !off.length, off.slice(0, 4).join('; ')); }
  { const g = war('grove'); g.commander.x = 640; const d = post(g, 'owl'); run(g, 5); const y = g.castle.zones.find((q) => q.layer === 0).guardPts, w = g.castle.zones.find((q) => q.layer === 1).guardPts[0], calm = (u) => { u.cfg = { ...u.cfg, dmg: 0, stomp: 0, speed: 0 }; u.speed = 0; return u; };
    const G1 = calm(foe(g, { x: y[0].x, y: y[0].y, layer: 0 }, 'ork_giant', 0)), up = calm(foe(g, { x: w.x, y: w.y, layer: 1 }, 'invader_archer', 0)), k = calm(foe(g, { x: y[2].x, y: y[2].y, layer: 0 }, 'invader_knight', 0)); Object.assign(g.commander, { x: 40, y: 40 });
    run(g, 2.2); const first = !alive(k) && alive(up) && G1.hp === G1.maxHp; let t = 0; run(g, 12, () => { if (!t && G1.hp < G1.maxHp) t = g.time; }); ok('... first who is in the yard and falls to one blow, then the big ones', first && t, `${first} ${t}`); ok('... which lose 120', Math.abs(G1.maxHp - G1.hp - 120) < 1 || Math.abs(G1.maxHp - G1.hp - 240) < 1, G1.maxHp - G1.hp);
    const hp = d.hp = 100; run(g, 12); ok('... and sleep does not heal it', d.hp <= hp, d.hp); }

  // the fox
  { const g = war('grove'), y = g.castle.zones.find((q) => q.layer === 0).guardPts[0]; Object.assign(g.commander, { x: y.x, y: y.y, layer: 0 }); const d = post(g, 'fox'), l = post(g, 'guard'); run(g, 8); alone(g, d);
    const still = (u) => { u.cfg = { ...u.cfg, dmg: 0, speed: 0 }; u.speed = 0; u.hp = u.maxHp = 1e4; return u; }, a = [0, 1, 2].map((k) => still(foe(g, { x: 560, y: 270 + k * 22, layer: 0 }, 'invader_knight', 0))), b = still(foe(g, { x: 520, y: 290, layer: 0 }, 'invader_archer', 0)); b.role = 'archer'; Object.assign(d, { x: 620, y: 292 });
    run(g, 6); ok('a Fox Rider goes round to the bowman behind them', b.hp < 1e4 && a.every((u) => u.hp === 1e4 || u._hitBy !== d.id), `${1e4 - b.hp}`); }

  // the birch: in every gap of every castle
  const bad = [];
  for (const c of CASTLES) for (const s0 of war('grove', c).castle.segments.filter((q) => !q.inner)) {
    const g = war('grove', c), s = g.castle.segments.find((q) => q.id === s0.id), z = g.castle.zones.filter((q) => q.layer === 0).sort((p, q) => Math.min(...p.guardPts.map((v) => Math.hypot(v.x - s.entryPoint.x, v.y - s.entryPoint.y))) - Math.min(...q.guardPts.map((v) => Math.hypot(v.x - s.entryPoint.x, v.y - s.entryPoint.y))))[0], p = z.guardPts[0];
    Object.assign(g.commander, { x: p.x, y: p.y, layer: 0, zoneId: z.id }); const d = post(g, 'birch'); if (!d) { bad.push(`${c} ${s.id}: no post`); continue; }
    run(g, 0.2); d.route = []; d.x = d.postX; d.y = d.postY; d.layer = 0; G.devDamageSegment(g, s.id, 1e6); let t = 0; run(g, 26, () => { if (!t && d.gate && d.gate.in) t = g.time; });
    const at = `${c} ${s.id}`; if (!t) { bad.push(`${at}: never stood in it (${d.x | 0},${d.y | 0})`); continue; }
    const us = [-12, 0, 12].map((k) => { const u = foe(g, { x: s.corner ? s.x + s.w / 2 + k : s.dockPoint.x + k, y: s.corner ? s.y + s.h / 2 : s.dockPoint.y, layer: 0 }, 'invader_raider', 0); u.hp = u.maxHp = 1e4; u.inCourt = false; return u; }); d.hp = d.maxHp = 1e5; run(g, 9);
    const past = us.filter((u) => isOnCourtyardFloor(g.castle, u.x, u.y, 8) && !inGap(s, u.x, u.y, 4)).length; if (past) bad.push(`${at}: ${past}/3 got past`);
    for (const u of us) u.remove = true; const m = post(g, 'gardener'); if (!m) continue; Object.assign(m, { x: d.postX, y: d.postY, layer: 0, route: [] }); let shut = 0; run(g, 40, () => { if (!shut && !g.breached.has(s.id)) shut = g.time; }); run(g, 6);
    if (!shut) bad.push(`${at}: not closed behind it`); else if (d.gate) bad.push(`${at}: still at a closed gap`); else { run(g, 14); if (Math.hypot(d.x - d.postX, d.y - d.postY) > 60) bad.push(`${at}: did not come home`); }
  }
  ok('an Old Birch stands in every gap of every castle, nobody passes, a Gardener closes it, and it goes home', !bad.length, `${bad.length}: ${bad.slice(0, 12).join('; ')}`);
  { const g = war('grove'), y = g.castle.zones.find((q) => q.layer === 0).guardPts[0]; Object.assign(g.commander, { x: y.x, y: y.y, layer: 0 }); const d = post(g, 'birch'); run(g, 14); alone(g, d); const us = [30, 50, 70].map((dx) => foe(g, d, 'ork_giant', dx)), hp = us.map((u) => u.hp), near = foe(g, d, 'ork_giant', -40), h = near.hp; damageDefender(g, d, 1e6, 'ork_giant'); ok('... and falls to the side where more of them are', us.every((u, i) => hp[i] - u.hp >= 60) && near.hp === h && d.facing === -1); }
}

// the Black Court
if (!ONLY || ONLY === 'drowned') {
  const near = (hp, max = 60, type = 'invader_raider', dx = 50) => { const g = war('drowned'); run(g, 0.5); const u = foe(g, g.commander, type, dx); u.maxHp = max; u.hp = hp; run(g, 0.1); return u.state === 'death'; };
  ok('Mercy: under a third of his health near the Queen, an enemy dies', near(19) && !near(21));
  ok('... not outside her circle, nor one of the great ones', !near(19, 60, 'invader_raider', 130) && !near(80, 300, 'ork_giant'));
  { const g = war('drowned'), c = g.commander; run(g, 0.5); const u = foe(g, c, 'invader_raider', 50); u.hp = 5; c.dead = true; c.respawnT = 5; run(g, 0.1); ok('... nor while she has fallen', u.state !== 'death'); }
  { const g = war('drowned'), d = post(g, 'blade'); run(g, 5); by(g, d, 20); run(g, 0.3); ok('nobody strikes faster for her', d.buffed && d.buffRate === 1, d.buffRate); }
  const chop = (hp, max) => { const g = war('drowned'), d = post(g, 'headsman'); run(g, 6); alone(g, d); const u = foe(g, d, 'invader_knight', 26); u.maxHp = max; u.hp = hp; let least = hp; run(g, 1.5, () => { least = Math.min(least, u.state === 'death' ? 0 : u.hp); }); return least; };
  ok('a Headsman finishes whoever he leaves under a third', chop(70, 120) === 0 && chop(100, 120) > 0 && chop(120, 400) > 0);
  { const g = war('drowned'); wall(g); const d = post(g, 'spiner'); run(g, 8); alone(g, d); const u = foe(g, d, 'ork_giant', 70); let p = 0; run(g, 3, () => { p = Math.max(p, u.poisonT || 0); }); ok('a Barb Bow poisons', p > 3 && u.poisonDps === 6, p.toFixed(1)); }
  { const g = war('drowned'), d = post(g, 'wright'), s = g.castle.segments.find((q) => !q.inner); G.devDamageSegment(g, s.id, 1e6); run(g, 50); const t = g.patched[s.id]; ok('what the Thorn Wright closes has thorns', !g.breached.has(s.id) && t && t.thorns === 6);
    d.remove = true; run(g, 0.1); const e = g.spawnInvader('ork_giant', g.castle.approachRoads[0].id, 'assault'), h = e.hp, a = s.anchor || { x: s.x + s.w / 2, y: s.y + s.h / 2 }; pricked(g, e, s); ok('... and they hurt', h - e.hp > 4, h - e.hp); e.remove = true; g.segmentHp[s.id] = s.maxHp * 0.9; const w = post(g, 'wright'); run(g, 45); ok('... until it is stone again', !g.patched[s.id]?.thorns, Math.round(g.segmentHp[s.id])); }

  // the drake: up every wall of every castle, and home again
  const lost = [];
  for (const c of CASTLES) {
    const g = war('drowned', c);
    for (const z of g.castle.zones.filter((q) => q.layer === 1)) {
      const g2 = war('drowned', c), Z = g2.castle.zones.find((q) => q.id === z.id), yard = groundZoneBelow(g2.castle, Z), y = yard.guardPts[0];
      Object.assign(g2.commander, { x: y.x, y: y.y, layer: 0, zoneId: yard.id });
      const d = post(g2, 'drake'); run(g2, 12); const home = [d.postX, d.postY], p = Z.guardPts[Math.floor(Z.guardPts.length / 2)], u = foe(g2, { x: p.x, y: p.y, layer: 1 }, 'ork_giant', 0);
      u.cfg = { ...u.cfg, dmg: 0, stomp: 0, speed: 0, chip: 0 }; u.onRampart = true; let up = 0, stair = 0;
      run(g2, 16, () => { Object.assign(u, { x: p.x, y: p.y, layer: 1, attacking: false }); if (d.layer === 1 && !up) up = g2.time; if (d.route && d.route.length && d.route[0].stair) stair++; });
      const hit = u.hp < u.maxHp; u.remove = true; run(g2, 20);
      if (!up || !hit || stair || d.layer !== 0 || Math.hypot(d.x - home[0], d.y - home[1]) > 40) lost.push(`${c} ${z.id}: up ${up ? 'yes' : 'NO'}, struck ${hit}, stairs ${stair}, back ${d.layer === 0 && Math.round(Math.hypot(d.x - home[0], d.y - home[1]))}`);
    }
  }
  ok('the Drake runs up every wall of every castle, fights there, and comes home', !lost.length, lost.join('; '));
  const drake = (set) => { const g = war('drowned'), y = g.castle.zones.find((q) => q.layer === 0).guardPts[0], z = g.castle.zones.find((q) => q.id === 'wall_n'), p = z.guardPts[2]; Object.assign(g.commander, { x: y.x, y: y.y, layer: 0 }); const d = post(g, 'drake'); run(g, 10); const u = foe(g, { x: p.x, y: p.y, layer: 1 }, 'ork_giant', 0); u.hp = u.maxHp = 9000; u.cfg = { ...u.cfg, dmg: 0, stomp: 0, speed: 0 }; let up = false; set(g, d, u, z); run(g, 12, () => { Object.assign(u, { x: p.x, y: p.y, layer: 1 }); if (d.layer === 1) up = true; }); return { g, d, u, up }; };
  ok('... not to the wall the Commander is on', !drake((g, d, u, z) => Object.assign(g.commander, { x: z.guardPts[0].x, y: z.guardPts[0].y, layer: 1, zoneId: z.id })).up);
  ok('... nor while there are more enemies in the yard', !drake((g, d) => { for (let i = 0; i < 9; i++) { const e = foe(g, d, 'invader_knight', 60 + i); e.hp = e.maxHp = 1e5; e.cfg = { ...e.cfg, dmg: 0 }; } }).up);
  { const { g, d, up } = drake(() => {}); for (const s of g.castle.segments.filter((q) => q.side === 'N')) G.devDamageSegment(g, s.id, 1e6); g.invaders.length = 0; run(g, 25); ok('... and finds his way when that wall comes down under him', up && d.state !== 'death' && d.layer === 0 && !d.face && !d.scale, `layer ${d.layer}`); }

  // the dragon: along every wall of every castle, inside it all the way
  const bad = [];
  for (const c of CASTLES) for (const z of war('drowned', c).castle.zones.filter((q) => q.layer === 1)) {
    const g = war('drowned', c), Z = g.castle.zones.find((q) => q.id === z.id), yard = groundZoneBelow(g.castle, Z), y = yard.guardPts[0], cm = g.commander;
    Object.assign(cm, { x: y.x, y: y.y, layer: 0, zoneId: yard.id }); const d = post(g, 'wyrm'); run(g, 14);
    const p = Z.guardPts[Math.floor(Z.guardPts.length / 2)]; Object.assign(cm, { x: p.x, y: p.y, layer: 1, zoneId: Z.id });
    const r = g.castle.ramparts.filter((q) => p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h).sort((a, b) => (b.side === z.side) - (a.side === z.side))[0], flat = r.side === 'N' || r.side === 'S', o = r.side === 'N' || r.side === 'W' ? -1 : 1;
    const us = [-20, 0, 20].map((k) => { const e = foe(g, { x: 0, y: 0, layer: 0 }, 'ork_giant', 0); Object.assign(e, { inCourt: false, hp: 9000, maxHp: 9000, cfg: { ...e.cfg, dmg: 0, speed: 0, chip: 0, reachUp: 0 }, px: flat ? p.x + k : (o < 0 ? r.x : r.x + r.w) + 40 * o, py: flat ? (o < 0 ? r.y : r.y + r.h) + 40 * o : p.y + k }); return e; });
    let flew = 0, out = 0; const O = g.castle.outerRects || [g.castle.outerRect];
    run(g, 14, () => { for (const e of us) Object.assign(e, { x: e.px, y: e.py }); if (d.layer === 2) { flew++; if (!O.some((q) => d.x > q.x - 2 && d.x < q.x + q.w + 2 && d.y > q.y - 2 && d.y < q.y + q.h + 2)) out++; } });
    const ill = us.filter((e) => e.poisonBy === d.type).length;
    if (!flew || out || ill < 3 || d.layer !== 0) bad.push(`${c} ${z.id}: flew ${flew}, outside ${out}, poisoned ${ill}/3, layer ${d.layer}`);
  }
  ok('the Dragon flies along every wall of every castle, inside it, and poisons its foot', !bad.length, bad.join('; '));
}

// the Undead
{ const g = war('undead'), d = post(g, 'swordsman'); run(g, 6); alone(g, d); damageDefender(g, d, 999, 'invader_knight'); const fell = d.state === 'death'; run(g, 3); const lies = d.state === 'death'; run(g, 2.5); ok('a skeleton gets up once, at half health', fell && lies && d.state !== 'death' && !d.remove && Math.abs(d.hp - d.maxHp / 2) < 2, Math.round(d.hp)); damageDefender(g, d, 999, 'invader_knight'); run(g, 8); ok('... and not twice', !g.defenders.includes(d)); }
{ const g = war('undead'), d = post(g, 'zombie'); run(g, 6); alone(g, d); const u = foe(g, d, 'invader_raider'); u.hp = 5; const n = g.defenders.length; run(g, 4); const z = g.defenders.find((x) => x.lifeT > 0); ok('whoever a zombie kills joins you', u.state === 'death' || u.remove ? g.defenders.length === n + 1 && z && z.state !== 'death' : false, g.defenders.length - n); run(g, 24); ok('... for a while', g.defenders.length === n); }
{ const g = war('undead'), d = post(g, 'hulk'); run(g, 8); damageDefender(g, d, 5000, 'invader_knight'); run(g, 2); ok('the Hulk bursts into three zombies', g.defenders.filter((x) => x.lifeT > 0 && x.state !== 'death').length === 3); }
{ const g = war('undead'), d = post(g, 'archer'); run(g, 6); alone(g, d); const u = foe(g, d, 'ork_giant', 100); let c = 0; run(g, 4, () => { c = Math.max(c, u.chillT || 0); }); ok('a Barrow Bowman chills', c > 2, c.toFixed(1)); run(g, 0.1); d.remove = true; g.defenders.length = 0; run(g, 4); ok('... and it wears off', !(u.chillT > 0)); }
{ const g = war('undead'), d = post(g, 'wraith'); run(g, 6); alone(g, d); d.hp = 60; const us = [22, 28, 34].map((x) => foe(g, d, 'invader_raider', x)); us.forEach((u) => { u.hp = u.maxHp = 900; }); run(g, 3); ok('the Reaper takes three', us.filter((u) => u.hp < 900).length === 3); d.hp = 60; let up = 0, h0 = d.hp; run(g, 3, () => { up = Math.max(up, d.hp - h0); h0 = d.hp; }); ok('... and their life', up > 10, `+${Math.round(up)}`); const h = d.hp; damageDefender(g, d, 20, 'invader_archer'); ok('... and arrows pass through him', Math.abs(h - d.hp - 8) < 0.01); }
for (const [race, type] of [['undead', 'rider'], ['lily', 'tourney']]) {
  const g = war(race), d = post(g, type); run(g, 8); alone(g, d); d._runDist = 200; d._stillT = 0; const u = foe(g, d, 'ork_giant', 34); u.hp = u.maxHp = 5000; const hits = []; let h = u.hp;
  run(g, 4, () => { if (u.hp < h) hits.push(h - u.hp); h = u.hp; });
  ok(`the ${type}'s first blow after a gallop`, hits.length > 1 && Math.abs(hits[0] / hits[1] - 2.4) < 0.05, hits.map(Math.round).join());
}
for (const type of ['invader_raider', 'ork_giant', 'undead_zombie']) {
  const g = war('undead'), c = g.commander; run(g, 1); const u = foe(g, c, type, 26); u.hp = 5; run(g, 2.5);
  const d = g.defenders[0]; ok(`the Late King raises the ${type} he kills`, g.defenders.length === 1 && d.type === 'defender_undead_skeleton' && d.state !== 'death' && d.maxHp === 68, d && d.maxHp);
  run(g, 60); ok('... for good', g.defenders.length === 1 && d.hp === 68); damageDefender(g, d, 999, 'invader_knight'); run(g, 6); ok('... until he falls, once', !g.defenders.length);
}
{ const g = war('undead'), c = g.commander; run(g, 1); const u = foe(g, c, 'invader_raider', 26); u.hp = 5; damageInvader(g, u, 50, 'defender_undead_archer'); run(g, 2); ok('... but not one an arrow kills', !g.defenders.length); }
{ const g = war('dwarf'), c = g.commander; run(g, 1); const u = foe(g, c, 'invader_raider', 26); u.hp = 5; run(g, 2.5); ok('... and no other Commander does', !g.defenders.length); }
// the dwarfs
{ const g = war('dwarf'), d = post(g, 'berserker'); run(g, 6); alone(g, d); d.hp = d.maxHp * 0.25; run(g, 0.1); ok('an Oathless strikes faster when hurt', d.rage > 1.5, d.rage.toFixed(2)); }
{ const g = war('dwarf'), d = post(g, 'gunner'); run(g, 6); alone(g, d); const u = foe(g, d, 'ork_black', 60); const h = u.hp; damageInvader(g, u, 50, d.type); ok('no armour stops a Handgunner', Math.abs(h - u.hp - 50) < 0.01, h - u.hp); }
{ const g = war('dwarf'), d = post(g, 'miner'); run(g, 6); alone(g, d); const us = [40, 50, 60].map((x) => foe(g, d, 'invader_raider', x)); us.forEach((u) => { u.hp = u.maxHp = 900; u.cfg = { ...u.cfg, dmg: 0, speed: 0 }; }); fireProjectile(g, d, { x: d.x + 50, y: d.y, entity: null, kind: 'ground' }, 'powder', 32, { faction: 'defender', splash: 54, arc: 0.4 }); run(g, 0.6); ok('a keg hits everyone in it', us.every((u) => u.hp <= 868), us.map((u) => Math.round(u.hp)).join()); }
{ // (from the wall, as oil: in the yard he has his pick)
  const g = war('dwarf'), z = g.castle.zones.find((q) => q.id === 'wall_n'), o = g.castle.outerRect; Object.assign(g.commander, { x: z.guardPts[0].x, y: z.guardPts[0].y, layer: 1 });
  const d = post(g, 'miner'); run(g, 6); alone(g, d); d.oilCd = 0;
  const us = [-14, 0, 14].map((x) => Object.assign(foe(g, d, 'invader_raider', x), { y: o.y - 16, layer: 0, inCourt: false })); us.forEach((u) => { u.hp = u.maxHp = 900; });
  let k = false; run(g, 3, () => { k = k || g.projectiles.some((p) => p.kind === 'powder'); }); ok('the Powder Miner drops a keg on a crowd under his wall', d.layer === 1 && k);
}
{ const g = war('dwarf'), d = post(g, 'hammer'); run(g, 6); alone(g, d); const u = foe(g, d, 'invader_raider', 26); u.hp = u.maxHp = 5000; let far = 0; run(g, 6, () => { far = Math.max(far, Math.hypot(u.x - d.x, u.y - d.y)); }); ok('every third blow of a Hammer Guard throws his man back', far > 36, Math.round(far)); }
{ const g = war('dwarf'), d = post(g, 'ancestor'); run(g, 10); const h = d.hp; damageDefender(g, d, 100, 'invader_archer'); ok('a Stone Ancestor hardly feels arrows', Math.abs(h - d.hp - 40) < 0.01); }
// the Lily
{ const g = war('lily'), m = post(g, 'maiden'), d = post(g, 'footman'); run(g, 6); alone(g, d); alone(g, d); m.x = m.postX = d.x + 40; m.y = m.postY = d.y; const u = foe(g, d, 'invader_raider', 30); u.cfg = { ...u.cfg, dmg: 0 }; u.hp = 9000; let w = 0; run(g, 3, () => { w = Math.max(w, d.ward || 0); }); ok('a Maiden wards those round her', w === 50, w); d.ward = 40; const h = d.hp; damageDefender(g, d, 50, 'invader_knight'); ok('... and the ward takes the blow first', Math.abs(h - d.hp - 10) < 0.01 && !d.ward); }
{ const g = war('lily'); let d; for (let i = 0; i < 5; i++) d = post(g, 'peasant'); run(g, 8); alone(g, d); const u = foe(g, d, 'ork_giant', 22); u.hp = u.maxHp = 9000; const hits = new Set(); let h = u.hp; run(g, 5, () => { if (u.hp < h) hits.add((h - u.hp).toFixed(1)); h = u.hp; }); ok('peasants hit harder in a crowd', [...hits].some((x) => +x >= 10.7), [...hits].join()); }
// the Patient Dynasty
{ const g = war('tomb'), d = post(g, 'lidbearer'); run(g, 6); alone(g, d); const at = [d.postX, d.postY, d.postLayer], n = g.stats.served.defender_tomb_lidbearer; damageDefender(g, d, 9999, 'invader_knight'); run(g, 1); ok('who falls goes to the tomb', !g.defenders.some((x) => x !== d) && g.tomb.line.length === 1 && g.stats.defendersLost === 0); run(g, 5.5); ok('... is still in it after 6 s', g.tomb.line.length === 1); run(g, 12); const b = g.defenders[0]; ok('... and back at his post after 7.5, whole', !!b && b.hp === b.maxHp && Math.hypot(b.x - at[0], b.y - at[1]) < 14 && b.layer === at[2], b && [Math.round(b.x - at[0]), Math.round(b.y - at[1])].join()); ok('... the same man, not a new one', g.stats.served.defender_tomb_lidbearer === n); }
{ const g = war('tomb'), a = post(g, 'mummy'), b = post(g, 'lidbearer'), c = post(g, 'mummy'); run(g, 6); for (const d of [a, b, c]) damageDefender(g, d, 9999, 'invader_knight'); const n = []; run(g, 17, () => { if (g.tomb.line.length !== n.at(-1)?.[1]) n.push([g.time, g.tomb.line.length]); }); const gaps = n.slice(1).map(([t], i) => +(t - n[i][0]).toFixed(1)); ok('one at a time: 2.5 s, 7.5 s, 2.5 s', gaps.length === 3 && gaps.every((x, i) => Math.abs(x - [2.5, 7.5, 2.5][i]) < 0.15), gaps.join()); }
{ const g = war('tomb'), e = post(g, 'embalmer'), d = post(g, 'lidbearer'); run(g, 8); damageDefender(g, d, 9999, 'invader_knight'); let t = 0; const t0 = g.time; run(g, 9, () => { if (!t && !g.tomb.line.length) t = g.time - t0; }); ok('an Embalmer in the yard: half as fast again', e.layer === 0 && Math.abs(t - 7.5 / 1.5) < 0.15, t.toFixed(1)); }
{ const g = war('tomb'), d = post(g, 'mummy'); run(g, 6); alone(g, d); const u = foe(g, d, 'invader_raider', 20); u.hp = u.maxHp = 9000; let m = 0; run(g, 4, () => { m = Math.max(m, u.gripT || 0); }); ok('a Mummy grips', m > 1, m.toFixed(1)); const v = foe(g, d, 'ork_giant', 30); v.hp = v.maxHp = 9000; u.remove = true; m = 0; run(g, 4, () => { m = Math.max(m, v.gripT || 0); }); ok('... but not a Giant', m === 0); }
{ const g = war('tomb'), d = post(g, 'bowman'); run(g, 6); alone(g, d); const u = foe(g, d, 'invader_knight', 60), h = u.hp; damageInvader(g, u, 27, d.type); ok('no armour stops a Tomb Bowman', Math.abs(h - u.hp - 27) < 0.01, (h - u.hp).toFixed(1)); }
{ const g = war('tomb'), d = post(g, 'chariot'); run(g, 10); alone(g, d); const way = d.x < g.castle.keep.x + g.castle.keep.w / 2 ? 1 : -1, us = [70, 84, 98].map((x) => foe(g, d, 'invader_raider', x * way)); us.forEach((u) => { u.hp = u.maxHp = 9000; u.cfg = { ...u.cfg, speed: 0, dmg: 0 }; }); const h = us.map(() => 0); let was = us.map((u) => u.hp); run(g, 5, () => { us.forEach((u, i) => { h[i] = Math.max(h[i], was[i] - u.hp); }); was = us.map((u) => u.hp); }); ok('a Chariot drives through all three', h.every((x) => x >= 41), h.map(Math.round).join()); }
{ const g = war('tomb'), d = post(g, 'colossus'); run(g, 10); const h = d.hp; damageDefender(g, d, 100, 'invader_archer'); ok('arrows only chip a Colossus', Math.abs(h - d.hp - 35) < 0.01, h - d.hp); }
{ const g = war('tomb'), d = post(g, 'lidbearer'); run(g, 6); const s = g.castle.segments.find((q) => Math.hypot(q.x + q.w / 2 - d.postX, q.y + q.h / 2 - d.postY) < 120) || g.castle.segments[0]; alone(g, d); G.devDamageSegment(g, s.id, 1e6); if (d.state !== 'death') damageDefender(g, d, 9999, 'invader_knight'); run(g, 22); const b = g.defenders[0]; ok('his wall gone, he still finds a place', !!b && !b.route.length, b && `${Math.round(b.x)},${Math.round(b.y)} L${b.layer}`); }
// what each army's own Commander does besides
{ const g = war('ork'), b = post(g, 'boyz'), f = post(g, 'forest_goblin'); run(g, 6); by(g, b); f.x = b.x + 20; f.y = b.y; run(g, 0.05); ok('the Warboss drives on brawlers, not bows', b.buffed && b.buffRate === 1.3 && !f.buffed);
  const us = [-26, 26].map((x) => foe(g, b, 'invader_raider', x)); us.forEach((u) => { u.hp = u.maxHp = 9000; u.cfg = { ...u.cfg, dmg: 0 }; }); g.defenders.length = 0; let two = false; run(g, 3, () => { two = two || us.every((u) => u.hp < 9000); }); ok('... and hits two at once', two); }
{ const g = war('dwarf'), s = g.castle.segments.find((q) => q.kind !== 'tower' && !q.corner), hit = () => { const h = g.segmentHp[s.id]; damageSegment(g, s.id, 100); return h - g.segmentHp[s.id]; };
  Object.assign(g.commander, { x: s.x + s.w / 2, y: s.y + s.h / 2 }); run(g, 0.05); const near = hit(); Object.assign(g.commander, { x: s.x + 700, y: s.y + 400 }); const far = hit(); ok('walls near the Keywarden take a fifth less', Math.abs(near / far - 0.8) < 0.001 && g.commander.maxHp === 720, `${near} of ${far}`); }
{ const g = war('lily'), d = post(g, 'footman'); run(g, 6); by(g, d, 20); let w = 0; run(g, 7, () => { w = Math.max(w, d.ward || 0); }); ok('men near the Lady Marshal get a small ward and walk faster', w === CONFIG.GARRISONS.lily.auraWard.ward && d.speedMul === 1.2, w); alone(g, d); run(g, 0.05); ok('... only near her', d.speedMul === 1); }
{ const g = war('undead'), d = post(g, 'gravedigger'), s = g.castle.segments[0]; G.devDamageSegment(g, s.id, 1e6); let most = 0; run(g, 60, () => { most = Math.max(most, g.defenders.filter((x) => x.type === 'defender_undead_skeleton' && !x.gate).length); }); ok('two Spearmen get up when a Gravedigger closes a breach', d && most === 2, most); run(g, 26); ok('... for 25 seconds', !g.defenders.some((x) => x.type === 'defender_undead_skeleton')); }
process.exit(bad ? 1 : 0);
