// Lab scenarios: small, exact experiments on the real simulation, run headless (tests/lab/headless.mjs).
// Each takes a job { variant, castle, diff, dir, seed, ... } and returns a plain result object.
import { G, STEP, DEF, CASTLES, DT } from './headless.mjs';

// ---------------------------------------------------------------- variants
// A variant is a '+'-joined list of options, e.g. 'stairs+r20+morale'.
//   stairs   two more stairs onto the Horn Tower platform (north and east)
//   r20/r40  longbow and crossbow damage -20% / -40%
//   morale   defenders take up to +40% damage as the castle is lost (wall sections + yards held)
//   roads    Wide Roads rule: a group sent down a road spawns at once, seven abreast (also 'batch'/'wide')
export function parseVariant(variant) {
  const opts = new Set(variant.split('+').filter(Boolean));
  const num = (prefix, dflt) => {
    for (const o of opts) if (o.startsWith(prefix)) { const n = parseFloat(o.slice(prefix.length)); return Number.isFinite(n) ? n : dflt; }
    return null;
  };
  const exp = {}; // leftover experiment switches (g.__exp): incomeMul, bountyMul, upkeep, areaPer, territory
  for (const [k, prefix] of [['incomeMul', 'inc'], ['upkeep', 'upk'], ['areaPer', 'area']]) {
    const n = num(prefix, null); if (n != null) exp[k] = n;
  }
  if (opts.has('terr')) exp.territory = true;
  // battle rules (the pause menu's options)
  const rules = {};
  if (opts.has('r20')) rules.rangedCut = 0.2;
  if (opts.has('r40')) rules.rangedCut = 0.4;
  if (opts.has('morale')) rules.morale = true;
  const bty = num('bty', null); if (bty != null) rules.bountyMul = bty; // bty0.75 = 75% gold per kill
  if (opts.has('roads') || opts.has('batch') || [...opts].some((o) => o.startsWith('wide'))) rules.wideRoads = true;
  return { opts, exp, rules, stairs: opts.has('stairs') };
}

/** Castle-data options, applied once per worker before any game is made (castle data is shared). */
export function applyCastleOptions(castleId, variant) {
  const { stairs } = parseVariant(variant);
  if (!stairs) return;
  const c = CASTLES.getCastle(castleId);
  if (!c.keepPlatform) return;
  const p = c.keepPlatform;
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  c.stairs.push(
    { id: 'stair_keep_n', x: cx - 30, y: p.y - 30, w: 60, h: 30, ascendDir: 'down', topPt: { x: cx, y: p.y + 16 }, botPt: { x: cx, y: p.y - 38 }, fan: { cx, cy: p.y, r: 30, a0: Math.PI, a1: Math.PI * 2 } },
    { id: 'stair_keep_e', x: p.x + p.w, y: cy - 30, w: 30, h: 60, ascendDir: 'left', topPt: { x: p.x + p.w - 16, y: cy }, botPt: { x: p.x + p.w + 38, y: cy }, fan: { cx: p.x + p.w, cy, r: 30, a0: -Math.PI * 0.5, a1: Math.PI * 0.5 } },
  );
  c.keepStairs = [...(c.keepStairs || []), 'stair_keep_n', 'stair_keep_e'];
}

function makeGame(job) {
  const v = parseVariant(job.variant || 'base');
  const g = G.createGame({ castleId: job.castle, difficultyId: job.diff || 'siege', directorId: job.dir, seed: job.seed ?? 777, rules: v.rules });
  g.__exp = v.exp;
  return g;
}

const alive = (u) => u.state !== 'death' && !u.remove;

function tracker(g) {
  const seen = new Set();
  const hp = new Map();
  const r = { lost: 0, dmgDef: 0 };
  r.tick = () => {
    for (const d of g.defenders) {
      if (d.state === 'death' && !seen.has(d.id)) { seen.add(d.id); r.lost++; }
      const h0 = hp.get(d.id);
      if (h0 != null && d.hp < h0) r.dmgDef += h0 - d.hp;
      hp.set(d.id, d.hp);
    }
  };
  return r;
}

function summary(g, extra) {
  const ks = g.keeps || [];
  return {
    phase: g.phase,
    t: Math.round(g.time),
    keepHpPct: ks.length ? Math.round(100 * ks.reduce((s, k) => s + Math.max(0, k.hp), 0) / ks.reduce((s, k) => s + k.maxHp, 0)) : null,
    kills: g.stats.slain,
    earned: Math.round(g.stats.goldEarned),
    morale: g._moraleN ? +(g._moraleSum / g._moraleN).toFixed(2) : null, // time-averaged applied morale, 0..1
    army: g.defenders.filter(alive).length,
    ...extra,
  };
}

// ---------------------------------------------------------------- platform strategy
/** Greyhorn, commander parked on the Horn Tower platform: bows until a citadel gate falls, then melee. */
export function platform(job) {
  const g = makeGame({ castle: 'greyhorn', ...job });
  const c = g.commander;
  const p = g.castle.keepPlatform;
  const onPlat = (x, y) => x > p.x && x < p.x + p.w && y > p.y && y < p.y + p.h;
  const tr = tracker(g);
  let spent = 0;
  let bi = 0;
  let phase2T = null;
  const up = new Set();
  const viaStair = {};
  const maxT = job.maxT || 900;
  for (let t = 0; t < maxT; t += DT) {
    const f = Math.round(t / DT);
    if (f % 30 === 0) {
      c.x = p.x + p.w / 2; c.y = p.y + 54; c.layer = 1;
      if (phase2T == null && (g.breached.has('citadel_gate') || g.breached.has('inner_gate'))) phase2T = Math.round(t);
      const list = phase2T == null ? ['defender_longbowman', 'defender_crossbowman'] : ['defender_shieldbearer', 'defender_halberdier'];
      const g0 = g.gold;
      if (DEF.tryStation(g, list[bi % 2])) { spent += g0 - g.gold; bi++; }
    }
    STEP.stepGame(g, DT);
    tr.tick();
    if (f % 15 === 0) for (const u of g.invaders) if (alive(u) && u.layer === 1 && onPlat(u.x, u.y) && !up.has(u.id)) { up.add(u.id); viaStair[u._keepStairId || '?'] = (viaStair[u._keepStairId || '?'] || 0) + 1; }
    if (g.phase !== 'playing') break;
  }
  const onPlatform = g.defenders.filter((d) => alive(d) && d.postLayer === 1 && onPlat(d.postX, d.postY)).length;
  return summary(g, { lost: tr.lost, dmgDef: Math.round(tr.dmgDef), spent, phase2T, climbers: up.size, viaStair, onPlatform });
}

// ---------------------------------------------------------------- normal play
/** A plain player: keeps the commander on the most threatened wall, buying a mixed garrison there. */
export function control(job) {
  const g = makeGame(job);
  const c = g.commander;
  const spots = g.castle.zones.filter((z) => z.layer === 1).flatMap((z) => z.rects.map((r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 })));
  const list = ['defender_longbowman', 'defender_halberdier', 'defender_crossbowman', 'defender_shieldbearer'];
  const tr = tracker(g);
  let bi = 0;
  const maxT = job.maxT || 900;
  for (let t = 0; t < maxT; t += DT) {
    const f = Math.round(t / DT);
    if (f % 30 === 0) {
      // follow the threat: stand on the wall spot with the most attackers within 160px
      let sp = spots[Math.floor(t / 4) % spots.length];
      let best = 0;
      for (const q of spots) {
        let n = 0;
        for (const u of g.invaders) if (alive(u) && Math.abs(u.x - q.x) < 160 && Math.abs(u.y - q.y) < 160) n++;
        if (n > best) { best = n; sp = q; }
      }
      c.x = sp.x; c.y = sp.y; c.layer = 1;
      if (DEF.tryStation(g, list[bi % 4])) bi++;
    }
    STEP.stepGame(g, DT);
    tr.tick();
    if (g.phase !== 'playing') break;
  }
  return summary(g, { lost: tr.lost, dmgDef: Math.round(tr.dmgDef) });
}

// ---------------------------------------------------------------- post capacity (no battle)
/** How many defenders each zone takes before the commander gets "every post is taken". */
export function capacity(job) {
  const g = makeGame({ dir: 'ironmaw', ...job });
  g.director.disabled = true;
  const out = {};
  for (const z of g.castle.zones) {
    const before = g.defenders.length;
    for (const r of z.rects) {
      g.commander.x = r.x + r.w / 2; g.commander.y = r.y + r.h / 2; g.commander.layer = z.layer;
      for (let i = 0; i < 80; i++) { g.gold = 1e6; if (!DEF.tryStation(g, i % 2 ? 'defender_halberdier' : 'defender_longbowman')) break; }
    }
    out[z.id] = g.defenders.length - before;
  }
  return { zones: out, total: Object.values(out).reduce((a, b) => a + b, 0) };
}

// ---------------------------------------------------------------- road columns
/**
 * Director only, no defenders: how groups come down the roads. For each group (one road, spawned
 * within 3s), every second while 3+ members are still on the road: column depth (along the road)
 * and width (across it).
 */
export function columns(job) {
  const g = makeGame({ dir: 'ironmaw', ...job });
  g.gold = 0;
  const groups = new Map();
  const orig = g.spawnInvader;
  g.spawnInvader = (type, roadId, role, o) => {
    const inv = orig(type, roadId, role, o);
    if (!inv) return inv;
    const key = `${inv.roadId}@${Math.floor(g.time / 3)}`;
    if (!groups.has(key)) groups.set(key, { t0: g.time, members: [], spawnTs: [] });
    const gr = groups.get(key);
    gr.members.push(inv);
    gr.spawnTs.push(g.time);
    return inv;
  };
  const depth = [];
  const width = [];
  let spawnSpread = 0;
  let spawnN = 0;
  const maxT = job.maxT || 150;
  for (let t = 0; t < maxT; t += DT) {
    for (const k of g.keeps || []) k.hp = k.maxHp;
    STEP.stepGame(g, DT);
    if (Math.round(t / DT) % 60 !== 0) continue;
    for (const gr of groups.values()) {
      const m = gr.members.filter((u) => alive(u) && !u.entered && !u.inCourt && u.layer === 0 && u.wpIdx != null && !u.attacking);
      if (m.length < 3) continue;
      const road = g.castle.approachRoads.find((r) => r.id === m[0].roadId);
      if (!road) continue;
      const a = road.waypoints[0];
      const b = road.waypoints[1] || road.waypoints[0];
      const L = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const ex = (b.x - a.x) / L;
      const ey = (b.y - a.y) / L;
      const al = m.map((u) => (u.x - a.x) * ex + (u.y - a.y) * ey);
      const ac = m.map((u) => -(u.x - a.x) * ey + (u.y - a.y) * ex);
      depth.push(Math.max(...al) - Math.min(...al));
      width.push(Math.max(...ac) - Math.min(...ac));
    }
  }
  for (const gr of groups.values()) if (gr.spawnTs.length > 1) { spawnSpread += Math.max(...gr.spawnTs) - Math.min(...gr.spawnTs); spawnN++; }
  const avg = (a) => (a.length ? Math.round(a.reduce((s, v) => s + v, 0) / a.length) : null);
  const spawned = [...groups.values()].reduce((s, gr) => s + gr.members.length, 0);
  return { spawned, groups: groups.size, spawnSpreadS: spawnN ? +(spawnSpread / spawnN).toFixed(2) : 0, depth: avg(depth), width: avg(width) };
}

// ---------------------------------------------------------------- stuck audit (headless)
/**
 * The same match and the same checks as tests/stuck-audit.mjs (which runs them in a browser):
 * a growing defence, the hold kept standing, every unit watched for 'frozen' (walking but
 * within 5px for 4s) and 'dance' (80+px walked in 4s inside a 20px circle, never striking).
 * job.trace = unit id: also log that unit's movement every 0.1s (see tests/lab/trace in run.mjs).
 */
export function stuck(job) {
  const secs = job.maxT || 200;
  const g = G.createGame({ castleId: job.castle, difficultyId: 'siege', directorId: job.dir, seed: job.seed, garrison: 'ready', rules: parseVariant(job.variant || 'base').rules });
  g.__exp = parseVariant(job.variant || 'base').exp;
  const WIN = 4;
  const ROSTER = ['defender_shieldbearer', 'defender_halberdier', 'defender_longbowman', 'defender_crossbowman',
    'defender_shieldbearer', 'defender_halberdier', 'defender_mason', 'defender_longbowman'];
  let ri = 0;
  const waiting = (u) => u.climbing || u.descending || u.insideTower || u.ramId || u.towerId
    || (u.ladderId && u.role === 'carrier') || u.waitClimb || u.crowdWait || u.hackWait || u.breachWait
    || u._jamHold || !u.entered;
  const hist = new Map();
  const lastFlag = new Map();
  const incidents = [];
  const trace = [];
  let danceS = 0;
  let jitterS = 0;
  let t = 0;
  for (; t < secs; t += DT) {
    const tick = Math.round(t / DT);
    if (tick % 600 === 0 && g.defenders.filter((x) => x.state !== 'death').length < 22) {
      g.gold = Math.max(g.gold, 400);
      DEF.tryStation(g, ROSTER[ri++ % ROSTER.length]);
    }
    if (g.keeps) for (const k of g.keeps) k.hp = Math.max(k.hp, k.maxHp * 0.4);
    g.keepHp = Math.max(g.keepHp, 1);
    STEP.stepGame(g, DT);
    if (g.phase !== 'playing') break;
    if (job.trace != null && tick % 6 === 0) {
      const u = g.invaders.find((q) => q.id === job.trace) || g.defenders.find((q) => q.id === job.trace);
      if (u) {
        const steered = (g.time - (u._steerAt || -1)) <= 0.03;
        const tg = [...g.defenders, g.commander].find((q) => q.id === u._meleeTargetId);
        trace.push({ t: +t.toFixed(1), x: +u.x.toFixed(1), y: +u.y.toFixed(1), dbg: (u.dbg || '-') + (steered ? ` steer(${(u._steerVx || 0).toFixed(2)},${(u._steerVy || 0).toFixed(2)})` : ' [standing]') + (u._navPath && u._navPath.length ? ` path[${u._navPath.length}]=` + u._navPath.slice(0, 3).map((w) => `${Math.round(w.x)},${Math.round(w.y)}`).join(' ') + ` t${(g.time - (u._navTime || 0)).toFixed(1)}` : ' los'), st: u.state, tgt: tg ? `${tg.id}@${Math.round(tg.x)},${Math.round(tg.y)}` : null, cw: !!u.crowdWait });
      }
    }
    if (tick % 6 !== 0) continue;
    const watch = [];
    for (const u of g.invaders) watch.push([u, 'attacker', waiting(u)]);
    for (const u of g.defenders) watch.push([u, 'defender', false]);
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
      // continuous measures (less noisy than incidents): unit-seconds spent pacing in place
      if (side === 'attacker' && span < 20) {
        if (path >= 80) danceS += 0.1;
        if (path >= 40) jitterS += 0.1;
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
  return { end: g.phase, t: Math.round(t), incidents, trace, danceS: Math.round(danceS), jitterS: Math.round(jitterS) };
}

export const SCENARIOS = { platform, control, capacity, columns, stuck };
