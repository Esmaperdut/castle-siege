// js/sim/state.js
// Game state creation, O(1) entity/geometry registries, event helpers,
// and frozen read-only debug snapshots.

import { WORLD_W, WORLD_H, getCastle, ownCopy, getZoneAt, getKeeps, setClosedGates, inBreachCut } from '../castles.js';
import { bakeAnyCastleBase } from '../artStyle.js';
import { lookOf } from '../castleStyles.js';
import { fitCastle } from './castleRules.js';
import {
  FINAL_WAVE_SECONDS, START_GOLD, COMMANDER, AURA_RADIUS, SIEGE,
  BUFF_ATK_SPEED, SURGE_BADGE_TIME, SURGE_TELEGRAPH,
  getDifficulty, getDirector, DIRECTORS, INVADERS, DEFENDERS, BATTLE_RULES, GARRISONS, garrisonOf, bodyRadius,
} from '../config.js';
import { makeFx } from '../particles.js';
import { createSiegeDirector } from '../siegeDirector.js';
import { createRng } from './rng.js';
import { createEventBus } from './events.js';
import { createSpatialGrid } from './spatial.js';
import { createNav } from './nav.js';
import { learnInvaderFields, shapeDefender, learnDefenderFields } from './unitShape.js';

const ROAD_SIDE_HINTS = {
  road_n: 'N',
  road_s: 'S',
  road_w: 'W',
  road_e: 'E',
  road_nw: 'N',
  road_ne: 'N',
  road_sw: 'S',
  road_se: 'S',
  road_w_top: 'W',
  road_w_bot: 'W',
  road_e_top: 'E',
  road_e_bot: 'E',
};

export function nid(g) {
  return g.nextId++;
}

export function sfx(g, name, ...args) {
  if (g.events) g.events.emit('sfx', { name, args });
}

/** A sound with a place: `at` is anything with x and y (it is clearer near the Commander). */
export function sfxAt(g, at, name, ...args) {
  if (g.events) g.events.emit('sfx', { name, args, x: at.x, y: at.y });
}

/** Those whose blow lands like a tree: `type` is the unit's art, on either side. */
const HEAVY = new Set(['ork_giant', 'ork_troll', 'undead_hulk', 'undead_lord', 'lily_griffin', 'dwarf_ancestor', 'tomb_colossus']);
export const blowOf = (type) => (HEAVY.has(type) ? 'orkSmash' : 'clang');

export function getSegment(g, id) {
  if (!id) return null;
  return g.segmentById.get(id) || null;
}

/** Where one gets onto an engine: the foot of a hooked ladder, else the ground before its place. */
export function boardPt(g, s) {
  return s.foot || getSlot(g, s.slotId)?.groundPt || { x: s.x, y: s.y };
}

export function getSlot(g, id) {
  if (!id) return null;
  return g.slotById.get(id) || null;
}

// ---------------------------------------------------------------- melee reach
//  size reach  a weapon reaches a body's edge, not its centre: a body bigger than a man's
//              is struck from further off (a giant from 10 px further than a man)
//  fight back  a soldier struck in melee may strike back at whoever struck it, from as far
//              as that one struck it (attackers already turn on whoever cuts at them)
const MAN_RADIUS = 8;
const FIGHT_BACK_S = 1.5;

/** Extra reach for striking `target` because of its size (0 for a man-sized body). */
export function reachBonus(g, target) {
  return target ? Math.max(0, bodyRadius(target) - MAN_RADIUS) : 0;
}

/** An attacker's melee blow landed on defender `d`: remember who, from how far. */
export function noteMeleeHit(g, d, inv) {
  d._hitBy = inv.id;
  d._hitT = g.time;
  d._hitFrom = Math.hypot(inv.x - d.x, inv.y - d.y);
}

/** Bowman `d` was hit by a shot of `inv`'s: he shoots back at the first to hit him, until that one stops. */
export function noteShot(g, d, inv) {
  if (d._shotBy && d._shotBy !== inv && g.time - d._shotT < 4) return;
  d._shotBy = inv;
  d._shotT = g.time;
}

/** How far defender `d` may strike `foe` by fighting back (0 = not fighting back). */
export function fightBackReach(g, d, foe) {
  if (!foe || d._hitBy !== foe.id || g.time - (d._hitT ?? -9) > FIGHT_BACK_S) return 0;
  return (d._hitFrom || 0) + 6;
}

/** Does this ladder or siege tower lean on a stretch of wall that has come down? */
/** The far engines: they stand well back from the wall and work from there. */
export const standsOff = (kind) => kind === 'cannon' || kind === 'hourglass' || kind === 'anchor' || kind === 'root' || kind === 'wood';
/** Something on the wall-walk itself that hand weapons can strike: a hooked ladder, a siege tower's bridge, a Great Anchor's chain. */
export const onWallTop = (s) => s.kind === 'ladder' || s.kind === 'tower' || s.kind === 'chain';
/** Every engine, and every chain. */
export const struckOnes = (g) => (g.chains.length ? g.sieges.concat(g.chains) : g.sieges);

export function engineOnBreach(g, s) {
  if ((s.kind !== 'ladder' && s.kind !== 'tower') || !g.breached.has(s.segId)) return false;
  const dock = getSlot(g, s.slotId);
  const seg = g.castle.segments.find((q) => q.id === s.segId);
  return !dock || !seg || inBreachCut(seg, dock.rampartPt.x, dock.rampartPt.y);
}

export function getRoad(g, id) {
  if (!id) return null;
  return g.roadById.get(id) || null;
}

/**
 * Resolves a road id for the active castle. If an exact id (e.g. 'road_n') does
 * not exist on this map (e.g. Ironcrag uses 'road_nw'/'road_ne'), falls back to
 * picking a matching compass-side road via the director instead of dumping
 * every wave onto approachRoads[0].
 */
export function resolveRoad(g, roadId, fallbackSide = null) {
  if (roadId) {
    const exact = g.roadById.get(roadId);
    if (exact) return exact;
  }
  const side = fallbackSide || (roadId && ROAD_SIDE_HINTS[roadId]) || null;
  if (g.director) return g.director.pickRoad(side);
  if (side) {
    const matching = g.castle.approachRoads.filter((r) => r.side === side);
    if (matching.length) return matching[0];
  }
  return g.castle.approachRoads[0] || null;
}

export function getSiege(g, id) {
  if (!id) return null;
  return g.siegeById.get(id) || null;
}

export function getInvader(g, id) {
  if (!id) return null;
  return g.invaderById.get(id) || null;
}

export function getDefender(g, id) {
  if (!id) return null;
  return g.defenderById.get(id) || null;
}

export function registerInvader(g, inv) {
  g.invaders.push(inv);
  g.invaderById.set(inv.id, inv);
}

export function registerDefender(g, d) {
  shapeDefender(d); // (every field it will use, so all defenders share one object shape)
  g.defenders.push(d);
  g.defenderById.set(d.id, d);
  g.stats.served[d.type] = (g.stats.served[d.type] || 0) + 1;
}

export function registerSiege(g, s) {
  g.sieges.push(s);
  g.siegeById.set(s.id, s);
}

export function reapEntities(g) {
  g.defenders = g.defenders.filter((d) => {
    if (d.remove) { g.defenderById.delete(d.id); learnDefenderFields(d); return false; }
    return true;
  });
  g.invaders = g.invaders.filter((inv) => {
    if (inv.remove) { g.invaderById.delete(inv.id); learnInvaderFields(inv); return false; }
    return true;
  });
  g.sieges = g.sieges.filter((s) => {
    if (s.remove) { g.siegeById.delete(s.id); return false; }
    return true;
  });
  g.posts = g.posts.filter((p) => g.defenderById.has(p.ownerId));
}

export function toast(g, text, sub, color = '#f0ca72') {
  g.toast = { text, sub: sub || '', color, t: 2.0, max: 2.0 };
}

/**
 * Warlord speech bubble ("bark"). Rate-limited so the warlord comments on the
 * battle without drowning the HUD; `force` bypasses the limiter for set pieces.
 */
export function bark(g, text, opts = {}) {
  if (!g || !text) return false;
  const now = g.time || 0;
  if (!opts.force && g._barkNext && now < g._barkNext) return false;
  const dur = opts.dur || 4.2;
  g.bark = { text, t: dur, max: dur, mood: opts.mood || 'normal' };
  g._barkNext = now + (opts.gap !== undefined ? opts.gap : 6.5);
  if (g.events) g.events.emit('bark', g.bark);
  return true;
}

export function addGold(g, amt) {
  if (g.rules && g.rules.bountyMul != null) amt *= g.rules.bountyMul; // Gold per kill rule
  g.gold += amt;
  g.stats.goldEarned += amt;
}

// what kills in another's name: a pot of oil, poison on an arrow
const brewer = (g, what) => garrisonOf(g).order.find((k) => DEFENDERS[k][what]);

/** Gold a defender's kill is worth, to his kind's account (without what the Commander's aura adds to it). */
export function creditGold(g, sourceType, amt) {
  const by = sourceType === 'oil' || sourceType === 'poison' || sourceType === 'thorns' ? brewer(g, sourceType) : sourceType;
  if (!by || !by.startsWith('defender_')) return;
  if (g.rules && g.rules.bountyMul != null) amt *= g.rules.bountyMul;
  g.stats.goldBy[by] = (g.stats.goldBy[by] || 0) + amt;
}

// ---------------------------------------------------------------- holds (keeps)
/** Living holds (not fallen). */
export function liveKeeps(g) {
  return g.keeps.filter((k) => !k.fallen);
}

/** Recomputes the combined keep HP shown in the HUD and used for the defeat check. */
export function syncKeepTotals(g) {
  let hp = 0;
  for (const k of g.keeps) hp += k.fallen ? 0 : k.hp;
  g.keepHp = hp;
}

/** Hold state for a keep rect/def (or the nearest living hold to a point). */
export function keepStateOf(g, def) {
  if (def) {
    for (const k of g.keeps) if (k.def === def || k.id === def.id) return k;
  }
  return g.keeps[0];
}

/** Nearest living hold (straight-line distance to its rect) — falls back to the first hold. */
export function nearestLiveKeep(g, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const k of g.keeps) {
    if (k.fallen) continue;
    const r = k.def;
    const dx = Math.max(r.x - x, 0, x - (r.x + r.w));
    const dy = Math.max(r.y - y, 0, y - (r.y + r.h));
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = k; }
  }
  return best || g.keeps[0];
}

/** Where a defender goes when he has nothing to do: his post, or for a mason his place behind a breach. */
export const homeOf = (d) => (d.cfg.repair && d._guard) || { x: d.postX, y: d.postY };

export function setFacing(g, u, f) {
  if (u.facing === f) return;
  if (u !== g.commander && g.time - (u._faceAt ?? -1) < 0.14) return;
  u._faceAt = g.time;
  u.facing = f;
  g.stats.flips++;
  if (u === g.commander) u.flips = (u.flips || 0) + 1;
  g.flipLog.push(g.time);
}

export function endMatch(g, result) {
  if (g.phase !== 'playing') return;
  g.phase = result;
  sfx(g, result === 'victory' ? 'victory' : 'defeat');
  g.events.emit('matchEnd', { result });
  if (g.onEnd) g.onEnd(result);
}

/**
 * Creates a fresh simulation state. `spawnInvaderFn` and `spawnSiegeFn` are
 * injected by the top-level factory to avoid circular module initialization.
 */
export function createGameState({ castleId, difficultyId, directorId = 'random', seed, faction: factionFilter, worldPace = 1, garrison = 'empty', defenderRace = 'human', rules = null }, { spawnInvaderFn, spawnSiegeFn }) {
  const castle = getCastle(castleId).whole ? ownCopy(getCastle(castleId)) : getCastle(castleId);
  if (castle.plan) castle.look = lookOf(defenderRace); // (only the paint)
  const own = GARRISONS[defenderRace]?.castle; // what this army's castle is like (js/sim/castleRules.js)
  fitCastle(castle, own);
  const battleRules = { ...BATTLE_RULES, ...(rules || {}) };
  setClosedGates(castle, null); // inner gates start open
  const diff = getDifficulty(difficultyId);
  const matchSeed = seed !== undefined ? seed : ((castle.seed ^ 0x9e3779b9) >>> 0);
  const rng = createRng(matchSeed);
  const realDirectors = DIRECTORS.filter((d) => d.id !== 'random').map((d) => d.id);
  // a random pick can be narrowed to one faction ('human' / 'ork')
  const randomPool = factionFilter
    ? DIRECTORS.filter((d) => d.id !== 'random' && (d.faction || 'human') === factionFilter).map((d) => d.id)
    : realDirectors;
  const resolvedDirectorId = realDirectors.includes(directorId)
    ? directorId
    : randomPool[Math.floor(rng.next() * randomPool.length) % randomPool.length];
  const directorMeta = getDirector(resolvedDirectorId);
  const faction = directorMeta.faction || 'human';

  const segmentHp = {};
  const rebuildProgress = {};
  const segDmg = {};
  const segmentById = new Map();
  for (const seg of castle.segments) {
    segmentHp[seg.id] = seg.maxHp;
    rebuildProgress[seg.id] = 0;
    segDmg[seg.id] = 0;
    segmentById.set(seg.id, seg);
  }

  const slotById = new Map();
  for (const slot of castle.dockSlots) slotById.set(slot.id, slot);
  for (const spot of castle.ladderSpots || []) slotById.set(spot.id, spot); // two per slot

  const roadById = new Map();
  for (const road of castle.approachRoads) roadById.set(road.id, road);

  const g = {
    nextId: 1,
    seed: matchSeed,
    rng,
    events: createEventBus(),

    castleId: castle.id,
    castleName: castle.name,
    difficultyId: diff.id,
    diff,
    directorChoice: directorId,
    directorId: resolvedDirectorId,
    directorMeta,
    faction,
    bark: null,
    castle,
    phase: 'playing',           // playing | victory | defeat
    time: 0,
    tick: 0,
    worldPace: Math.max(0.5, Math.min(1.5, Number(worldPace) || 1)), // pause menu's world pace: 1 = 100% (normal)
    timeLeft: FINAL_WAVE_SECONDS,
    finalStand: false,
    routing: false,
    routT: 0,
    remainingAttackers: 0,

    gold: START_GOLD + (own?.gold || 0),
    segmentHp,
    rebuildProgress,
    repairBuckets: {},
    mercies: [], // where the Merciful Queen or a Headsman has just finished somebody (js/sim/courtGuard.js)
    patched: {}, // breaches the masons shut with timber, until mended whole
    segDmg,
    banners: [], // towers the Lady Marshal's banner flies over, the oldest first (js/sim/castleRules.js)
    bettered: {}, // how far (0..1) the dwarfs have made each stretch stronger than it was built (js/sim/castleRules.js)
    buried: [], // the fallen stretches whose dead are about to stand up (js/sim/wallDead.js)
    growing: {}, // since when each stretch of a living castle has been growing (js/sim/castleRules.js)
    breached: new Set(),
    // every hold (one Keep on most maps): own HP, door and income; g.keepHp/keepMaxHp are the totals
    keeps: getKeeps(castle).map((k) => ({ def: k, id: k.id, hp: k.maxHp, maxHp: k.maxHp, fallen: false, hitT: 0 })),
    keepHp: getKeeps(castle).reduce((a, k) => a + k.maxHp, 0),
    keepMaxHp: getKeeps(castle).reduce((a, k) => a + k.maxHp, 0),
    keepHit: false,
    garrisonMode: garrison,
    defenderRace: GARRISONS[defenderRace] ? defenderRace : 'human', // who the player defends with

    segmentById,
    slotById,
    roadById,
    invaderById: new Map(),
    defenderById: new Map(),
    siegeById: new Map(),

    invaderGrid: createSpatialGrid(WORLD_W, WORLD_H, 64),
    defenderGrid: createSpatialGrid(WORLD_W, WORLD_H, 64),

    commander: null,
    defenders: [],
    invaders: [],
    sieges: [],
    chains: [], // (Great Anchors' chains over a wall: js/sim/anchor.js)
    hedges: [], // (the Walking Wood's: js/sim/grove.js)
    projectiles: [],
    puddles: [],
    posts: [],
    fx: makeFx(),

    auraRadius: AURA_RADIUS,

    hitstop: 0,
    redFlash: 0,
    ejectCount: 0,
    toast: null,
    surgeWarn: null,
    surgeBadge: null,
    lastStationPreview: null,
    zoneEnterFlash: null,
    debug: false,

    stats: {
      slain: 0, engines: 0, stationed: 0, defendersLost: 0, damageDealt: 0,
      goldEarned: 0, repairs: 0, breaches: 0, flips: 0, leaks: 0,
      slainByType: Object.fromEntries(Object.keys(INVADERS).map((k) => [k, 0])),
      goldBy: {}, served: {}, // by defender type: gold his kills brought, and how many fought
    },
    flipLog: [],

    input: { up: false, down: false, left: false, right: false, ax: 0, ay: 0 },
    rules: battleRules,
    base: bakeAnyCastleBase(castle, 2),
    director: null,
    onEnd: null,
  };

  const cmdHp = (GARRISONS[g.defenderRace] && GARRISONS[g.defenderRace].cmdHp) || COMMANDER.hp;
  g.commander = {
    id: nid(g), type: 'defender_commander',
    x: castle.commanderStart.x, y: castle.commanderStart.y, layer: castle.commanderStart.layer,
    zoneId: (getZoneAt(castle, castle.commanderStart.x, castle.commanderStart.y, castle.commanderStart.layer) || {}).id || 'courtyard',
    facing: 1, state: 'idle', phase: 0, animT: 0,
    atkT: 0, atkDur: COMMANDER.atkDur, hitFired: false, attacking: false,
    hp: cmdHp, maxHp: cmdHp, flips: 0,
    flash: 0, buffed: false, buffRate: 1,
    dead: false, respawnT: 0, invulnT: 1.5,
    deathT: 0, remove: false,
    moveRoute: null, moveGoal: null, routeNavVer: 0, queuedStation: null,
  };

  g.onSurgeTelegraph = (surge) => {
    g.surgeWarn = { name: surge.name, sides: surge.sides, t: surge.warn || SURGE_TELEGRAPH };
    sfx(g, 'surgeWarn', surge.sides, g.faction);
    g.events.emit('surgeTelegraph', surge);
  };
  g.onSurgeLaunch = (surge) => {
    g.surgeBadge = { name: surge.name, t: SURGE_BADGE_TIME };
    sfx(g, 'surgeLaunch', surge.sides, g.faction);
    g.events.emit('surgeLaunch', surge);
  };

  g.spawnInvader = (type, roadId, role, opts) => spawnInvaderFn(g, type, roadId, role, opts);
  g.spawnSiege = (kind, roadId, opts = {}) => {
    const s = spawnSiegeFn(g, kind, roadId, opts);
    // a warlord's ladders come in pairs: the twin follows on the same road a moment later
    // and takes the slot's other ladder spot (the nearest free one when that's taken)
    if (kind === 'ladder' && !opts.twin && g.director) {
      for (let i = 1; i < (SIEGE.ladder.twins || 1); i++) {
        g.director.at(SIEGE.ladder.twinDelay * i, () => spawnSiegeFn(g, 'ladder', roadId, { ...opts, twin: true }));
      }
    }
    return s;
  };

  g.director = createSiegeDirector(g);
  g.nav = createNav(g);
  g.nav.ensureBuilt(g);
  toast(g, directorMeta.name.toUpperCase(), `${directorMeta.tag} · ${directorMeta.desc}`, '#f0ca72');
  return g;
}

function deepFreeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const k of Object.keys(o)) deepFreeze(o[k]);
  }
  return o;
}

export function buildSnapshot(g) {
  const c = g.commander;
  const flipsPerSec = g.flipLog.length / 1.2;

  const defenderStates = {};
  for (const d of g.defenders) {
    const k = d.state === 'walk' ? (d.route && d.route.length ? 'marching' : 'stationed') : d.state;
    defenderStates[k] = (defenderStates[k] || 0) + 1;
  }

  const snap = {
    castleId: g.castleId,
    castleName: g.castleName,
    difficulty: g.difficultyId,
    directorId: g.directorId,
    directorName: g.directorMeta ? g.directorMeta.name : g.directorId,
    phase: g.phase,
    worldPace: g.worldPace ?? 1,
    time: +g.time.toFixed(2),
    timeLeft: +g.timeLeft.toFixed(2),
    finalStand: !!g.finalStand,
    routing: !!g.routing,
    remainingAttackers: g.remainingAttackers || 0,
    spawningComplete: g.director && g.director.spawningComplete ? !!g.director.spawningComplete() : false,
    gold: Math.floor(g.gold),
    commander: {
      x: +c.x.toFixed(1),
      y: +c.y.toFixed(1),
      layer: c.layer,
      zoneId: c.zoneId || null,
      facing: c.facing,
      facingFlips: c.flips || 0,
      flipsPerSec: +flipsPerSec.toFixed(2),
      hp: Math.round(c.hp),
      dead: c.dead,
      state: c.dead ? 'down' : c.state,
    },
    defenders: {
      count: g.defenders.length,
      states: defenderStates,
      list: g.defenders.map((d) => ({
        type: d.type, x: +d.x.toFixed(1), y: +d.y.toFixed(1), layer: d.layer,
        zoneId: d.zoneId || null,
        state: d.state, hp: Math.round(d.hp), buffed: d.buffed,
        marching: !!(d.route && d.route.length), onTower: d.onTower,
      })),
    },
    invaders: {
      count: g.invaders.filter((i) => i.state !== 'death').length,
      list: g.invaders.filter((i) => i.state !== 'death').map((i) => ({
        type: i.type, role: i.role, x: +i.x.toFixed(1), y: +i.y.toFixed(1),
        layer: i.layer, hp: Math.round(i.hp), climbing: i.climbing, inCourt: i.inCourt,
      })),
    },
    sieges: {
      count: g.sieges.filter((s) => s.state !== 'destroyed').length,
      list: g.sieges.map((s) => ({
        kind: s.kind, state: s.state, hpPct: +(s.hp / s.maxHp).toFixed(2),
        slotId: s.slotId, segId: s.segId, climbers: s.climberIds.length,
      })),
    },
    segmentHp: Object.fromEntries(Object.entries(g.segmentHp).map(([k, v]) => [k, Math.round(v)])),
    rebuildProgress: Object.fromEntries(Object.entries(g.rebuildProgress || {}).map(([k, v]) => [k, Math.round(v)])),
    keepHp: Math.round(g.keepHp),
    keepMaxHp: g.keepMaxHp,
    keeps: g.keeps.map((k) => ({ id: k.id, hp: Math.round(k.hp), maxHp: k.maxHp, fallen: k.fallen })),
    keepHit: !!g.keepHit,
    wallIntegrityPct: +(
      (Object.values(g.segmentHp).reduce((a, v) => a + v, 0) /
        g.castle.segments.reduce((a, s) => a + s.maxHp, 0)) * 100
    ).toFixed(1),
    breaches: [...g.breached],
    aura: {
      radius: +g.auraRadius.toFixed(0),
      buffed: g.defenders.filter((d) => d.buffed && d.state !== 'death').length,
      atkSpeedBonus: BUFF_ATK_SPEED,
    },
    surges: {
      launched: g.director.launchedCount,
      warn: g.surgeWarn ? g.surgeWarn.name : null,
      badge: g.surgeBadge ? g.surgeBadge.name : null,
    },
    stats: {
      ...g.stats,
      damageDealt: Math.round(g.stats.damageDealt),
      slainByType: { ...g.stats.slainByType }, goldBy: { ...g.stats.goldBy }, served: { ...g.stats.served },
    },
  };

  return deepFreeze(snap);
}
