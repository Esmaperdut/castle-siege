// js/siegeDirector.js
// Adaptive, personality-driven Siege Director ("Lord Ironmaw" vs "Lady Vesper").
// Pure scheduling: every spawn funnels through the game's own entity APIs.

import { freePick, engineEntry } from './sim/freeRoads.js';
import { engineWalks } from './sim/nav.js';
import { landOrder } from './sim/landing.js';
import { worthClimbing } from './sim/walkways.js';
import { SURGE_TELEGRAPH, SURGE_BADGE_TIME, TRICKLE, DEFENDERS, FINAL_WAVE_SECONDS } from './config.js';
import { clamp, lerp, dist } from './utils.js';
import { ORK_PERSONAS } from './orkDirectors.js';
import { UNDEAD_PERSONAS } from './undeadDirectors.js';
import { LILY_PERSONAS } from './lilyDirectors.js';
import { DWARF_PERSONAS } from './dwarfDirectors.js';
import { TOMB_PERSONAS } from './tombDirectors.js';

const IRONMAW_SURGES = [
  { id: 'ironmaw_1', name: 'Iron Vanguard',     at: 36,  tier: 1 },
  { id: 'ironmaw_2', name: 'Wallbreaker Column', at: 88,  tier: 2 },
  { id: 'ironmaw_3', name: 'Siegeworks Advance', at: 140, tier: 3 },
  { id: 'ironmaw_4', name: "Ironmaw's Hammer",   at: 190, tier: 4 },
];

const VESPER_SURGES = [
  { id: 'vesper_1', name: 'Crow Raid',          at: 36,  tier: 1 },
  { id: 'vesper_2', name: 'Ladder Tempest',     at: 88,  tier: 2 },
  { id: 'vesper_3', name: 'Twin Towers & Feint', at: 140, tier: 3 },
  { id: 'vesper_4', name: 'Midnight Swarm',     at: 190, tier: 4 },
];

function defenderWeight(type) {
  if (type === 'defender_commander') return 1.5;
  if (type === 'defender_shieldbearer' || type === 'defender_halberdier') return 1.2;
  if (type === 'defender_mason') return 0.5;
  if (DEFENDERS[type] && DEFENDERS[type].weight) return DEFENDERS[type].weight;
  return 1.0;
}

export function createSiegeDirector(g) {
  const diff = g.diff;
  const castle = g.castle;
  const rand = () => (g.rng ? g.rng.next() : Math.random());

  const isVesper = g.directorId === 'vesper';
  const gateSides = [...new Set(castle.segments.filter((s) => !s.inner && s.kind === 'gate').map((s) => s.side))];
  const allSides = [...new Set(castle.approachRoads.map((r) => r.side))];
  const initialFocus = gateSides.length
    ? gateSides[Math.floor(rand() * gateSides.length)]
    : allSides[0];

  const makePersona = ORK_PERSONAS[g.directorId] || UNDEAD_PERSONAS[g.directorId] || LILY_PERSONAS[g.directorId] || DWARF_PERSONAS[g.directorId] || TOMB_PERSONAS[g.directorId] || null;
  let persona = null;
  const surgeTemplates = () => (persona ? persona.surges : isVesper ? VESPER_SURGES : IRONMAW_SURGES);

  const director = {
    free: !!(g.directorMeta && g.directorMeta.free), // (needs no road: sim/freeRoads.js)
    elapsed: 0,
    nextTrickle: TRICKLE.firstAt,
    pending: [],
    surges: [],
    allSides,
    launchedCount: 0,
    trickleCount: 0,
    lastRoadIdx: -1,
    focusSide: initialFocus,
    roadNextSiegeAt: {},

    // ------------------------------------------------------------ front intel
    analyzeSides() {
      const map = new Map();
      for (const side of allSides) {
        const segs = castle.segments.filter((s) => s.side === side);
        const ramps = (castle.ramparts || []).filter((r) => r.side === side);
        let minWallPct = 1;
        let hasBreach = false;
        let hasGate = false;
        let freeRamSegs = 0;

        for (const seg of segs) {
          const pct = (g.segmentHp[seg.id] || 0) / seg.maxHp;
          if (pct < minWallPct) minWallPct = pct;
          if (g.breached.has(seg.id)) hasBreach = true;
          else {
            if (seg.kind === 'gate') hasGate = true;
            if (!director.segmentBusy(seg.id)) freeRamSegs++;
          }
        }

        const freeSlots = castle.dockSlots.filter(
          (sl) => sl.side === side && !director.slotBusy(sl.id) && !g.breached.has(sl.segmentId) && (!sl.inner || director.wayIn()),
        ).length;

        let defPower = 0;
        const nearFront = (ux, uy) => {
          for (const seg of segs) {
            const cx = seg.x + seg.w * 0.5;
            const cy = seg.y + seg.h * 0.5;
            if (dist(ux, uy, cx, cy) <= 155) return true;
          }
          for (const r of ramps) {
            const cx = clamp(ux, r.x, r.x + r.w);
            const cy = clamp(uy, r.y, r.y + r.h);
            if (dist(ux, uy, cx, cy) <= 90) return true;
          }
          return false;
        };

        for (const d of g.defenders) {
          if (d.state === 'death' || d.remove) continue;
          if (nearFront(d.x, d.y)) defPower += defenderWeight(d.type);
        }
        if (!g.commander.dead && nearFront(g.commander.x, g.commander.y)) {
          defPower += defenderWeight('defender_commander');
        }

        map.set(side, {
          side,
          defPower,
          minWallPct,
          hasBreach,
          hasGate,
          freeSlots,
          freeRamSegs,
        });
      }
      return map;
    },

    rankedSides(policy = 'weakest', intel = null) {
      const map = intel || director.analyzeSides();
      const list = [...map.values()];

      if (policy === 'breach') {
        return list.filter((x) => x.hasBreach).sort((a, b) => a.defPower - b.defPower);
      }

      if (policy === 'focus') {
        const cur = map.get(director.focusSide);
        if (cur && !cur.hasBreach) {
          // Shift Ironmaw's siege focus only if the current target is heavily stacked
          // while another wall is already badly damaged or unguarded.
          const better = list.find((x) =>
            x.side !== cur.side
            && (x.hasBreach || (cur.defPower >= 3.2 && x.defPower <= 1.2 && x.minWallPct <= cur.minWallPct + 0.1)),
          );
          if (better) director.focusSide = better.side;
        } else {
          const breached = list.find((x) => x.hasBreach);
          if (breached) director.focusSide = breached.side;
        }
        return list.sort((a, b) => {
          if (a.side === director.focusSide) return -1;
          if (b.side === director.focusSide) return 1;
          if (a.hasBreach !== b.hasBreach) return a.hasBreach ? -1 : 1;
          return (a.minWallPct - b.minWallPct) || (a.defPower - b.defPower);
        });
      }

      // 'weakest' (Vesper): prefer low defense power & free ladder/tower slots
      return list.sort((a, b) => {
        const sa = a.defPower - (a.freeSlots > 0 ? 0.5 : 0) + (a.hasBreach ? -0.4 : 0);
        const sb = b.defPower - (b.freeSlots > 0 ? 0.5 : 0) + (b.hasBreach ? -0.4 : 0);
        return sa - sb;
      });
    },

    pickSideByPolicy(policy, intel = null) {
      const ranked = director.rankedSides(policy, intel);
      return ranked.length ? ranked[0].side : allSides[0];
    },

    // ------------------------------------------------------------ helpers
    aliveInvaders() {
      let n = 0;
      for (const inv of g.invaders) if (inv.state !== 'death' && !inv.remove) n++;
      return n;
    },

    /**
     * A dock slot holds one siege tower or two ladders (its ladder spots): a tower on the
     * slot blocks both spots, a ladder on either spot blocks the slot for towers.
     */
    slotBusy(slotId) {
      const asked = g.slotById.get(slotId);
      if (castle.whole && asked && director.ramAt(asked.segmentId)) return true;
      for (const s of g.sieges) {
        if (s.state === 'destroyed' || s.remove || !s.slotId) continue;
        if (s.slotId === slotId) return true;
        const held = g.slotById.get(s.slotId);
        if (!held || !asked) continue;
        if (asked.parentId ? held.id === asked.parentId : held.parentId === slotId) return true;
      }
      return false;
    },

    /** A way into the castle on foot: a breach in its outer walls (an inner slot needs one). */
    wayIn() {
      return castle.segments.some((s) => !s.inner && g.breached.has(s.id));
    },

    ramAt(segId) { return g.sieges.some((s) => s.segId === segId && s.kind === 'ram' && s.state !== 'destroyed' && !s.remove); },

    /** (The stretches of a whole castle are short: each has room for a ram, or for ladders or a siege tower.) */
    segmentBusy(segId) {
      return director.ramAt(segId) || !!(castle.whole && g.sieges.some((s) => s.segId === segId && s.slotId && s.state !== 'destroyed' && !s.remove));
    },

    prey: null, // the tower a warlord wants all his cannons on (its id): sim/dwarfs.js nextWall

    pickRoad(preferSide) {
      const roads = castle.approachRoads;
      let pool = roads;
      if (preferSide) {
        const filtered = roads.filter((r) => r.side === preferSide);
        if (filtered.length) pool = filtered;
      }
      for (let tries = 0; tries < 6; tries++) {
        const idx = Math.floor(rand() * pool.length);
        const road = pool[idx];
        if (pool.length > 1 && roads.indexOf(road) === director.lastRoadIdx) continue;
        director.lastRoadIdx = roads.indexOf(road);
        return road;
      }
      const road = pool[Math.floor(rand() * pool.length)];
      director.lastRoadIdx = roads.indexOf(road);
      return road;
    },

    /** How far a point is from `from`: as the crow flies; for a free warlord, as an engine rolls. */
    away(from) { return director.free ? engineWalks(g, from) : (p) => Math.hypot(p.x - from.x, p.y - from.y); },

    freeSlots(types) {
      // ladders take a slot's ladder spots, towers the whole slot
      const pool = types.length === 1 && types[0] === 'ladder' ? (castle.ladderSpots || castle.dockSlots) : castle.dockSlots;
      return pool.filter(
        (s) => s.types.some((t) => types.includes(t)) && !director.slotBusy(s.id) && !g.breached.has(s.segmentId)
          && (!s.inner || director.wayIn()) && worthClimbing(g, s),
      );
    },

    pickFreeSlot(types, side, nearPt) {
      const free = director.freeSlots(types), away = nearPt && director.away(nearPt);
      if (!free.length) return null;
      let best = null;
      let bestScore = Infinity;
      for (const s of free) {
        let score = 0;
        if (side && s.side !== side) score += 1000;
        if (nearPt) score += away(s.groundPt);
        if (score < bestScore) { bestScore = score; best = s; }
      }
      return best;
    },

    /** The first of a pair of ladders goes to the farther of its two places, so the second need not pass it. */
    farOfPair(slot, from) {
      if (!slot || !slot.parentId) return slot;
      const d = (s) => Math.hypot(s.groundPt.x - from.x, s.groundPt.y - from.y);
      return director.freeSlots(['ladder']).filter((s) => s.parentId === slot.parentId).reduce((a, s) => (d(s) > d(a) ? s : a), slot);
    },

    /** Where an engine comes in and what it goes for, for a free warlord; null for one with roads. */
    entry(kind, road) {
      if (!director.free || !road.free) return null;
      return engineEntry(g, road, kind === 'ram' ? director.freeWalls().map((s) => ({ side: s.side, pt: s.dockPoint, seg: s }))
        : director.freeSlots([kind]).map((s) => ({ side: s.side, pt: s.groundPt, slot: s })));
    },

    /** `shared`: a wall another engine is at will do (cannons shoot from afar). */
    freeWalls(shared = false) {
      return castle.segments.filter((s) => !s.inner && (shared || !director.segmentBusy(s.id)) && !g.breached.has(s.id));
    },

    /** `shared`: for a cannon. A tower takes one gun longer than the match, so it takes one only when its side has no wall or gate left. */
    pickRamTarget(side, nearPt, shared = false) {
      const free = director.freeWalls(shared), away = nearPt && director.away(nearPt);
      if (!free.length) return null;
      let best = null;
      let bestScore = Infinity;
      for (const s of free) {
        let score = 0;
        if (side && s.side !== side) score += shared ? 10000 : 1000;
        if (shared && s.kind === 'tower') score += 5000;
        if (s.kind === 'gate') score -= 60;
        score += ((g.segmentHp[s.id] || 0) / s.maxHp) * 40;
        if (nearPt) score += away(s.dockPoint);
        if (score < bestScore) { bestScore = score; best = s; }
      }
      return best;
    },

    // ------------------------------------------------------------ scheduling
    at(delay, run) {
      director.pending.push({ at: director.elapsed + delay, run });
    },


    reserveSiegeDelay(roadId, requestedDelay) {
      const targetAt = director.elapsed + requestedDelay;
      const earliest = director.roadNextSiegeAt[roadId] || 0;
      const fireAt = Math.max(targetAt, earliest);
      director.roadNextSiegeAt[roadId] = fireAt + 3.0;
      return Math.max(0, fireAt - director.elapsed);
    },

    /** `with`: what is done with each soldier of it as he comes in. */
    scheduleWave(wave, baseDelay = 0) {
      const { road, type, role, count = 1, gap = 0.5, side, land, with: ready } = wave;
      for (let i = 0; i < count; i++) {
        const siege = type === 'ladder' || type === 'tower' || type === 'ram' || type === 'cannon' || type === 'hourglass';
        const delay = baseDelay + (siege ? i * gap : 0);
        if (siege) {
          const r = road || director.pickRoad(side).id;
          const actualDelay = director.reserveSiegeDelay(r, delay);
          director.at(actualDelay, () => g.spawnSiege(type, r, { side, role }));
        } else {
          director.at(delay, () => {
            const r = road || director.pickRoad(side).id;
            const u = g.spawnInvader(type, r, role || 'assault');
            if (u && land) u.land = landOrder(land, side); // (where a flyer is to come down)
            if (u && ready) ready(u);
          });
        }
      }
    },

    scheduleTrickle() {
      const t = director.elapsed;
      const interval = clamp(
        lerp(TRICKLE.baseInterval, TRICKLE.minInterval, t / TRICKLE.rampSeconds),
        TRICKLE.minInterval,
        TRICKLE.baseInterval,
      ) / diff.spawnMul;
      director.nextTrickle = t + interval * (0.85 + rand() * 0.35);

      if (director.aliveInvaders() >= TRICKLE.maxInvaders) return;

      const growth = clamp(t / 150, 0, 1);
      const groupMax = Math.round(lerp(TRICKLE.groupMin, TRICKLE.groupMax, growth));
      const group = 1 + Math.floor(rand() * groupMax);
      const intel = director.analyzeSides();

      if (persona) {
        director.trickleCount += persona.trickle(t, intel, group) || 0;
        return;
      }

      if (isVesper) {
        // Lady Vesper: multi-front skirmishes + frequent ladders on weak walls
        const weak = director.rankedSides('weakest', intel);
        const sideA = weak[0] ? weak[0].side : allSides[0];
        const sideB = weak[1] ? weak[1].side : sideA;
        const roadA = director.pickRoad(sideA);
        const roadB = director.pickRoad(sideB);

        const rollVesper = () => {
          const r = rand();
          if (t < 55) return r < 0.72 ? 'invader_raider' : 'invader_archer';
          if (t < 125) return r < 0.56 ? 'invader_raider' : r < 0.88 ? 'invader_archer' : 'invader_knight';
          return r < 0.48 ? 'invader_raider' : r < 0.82 ? 'invader_archer' : 'invader_knight';
        };

        for (let i = 0; i < group; i++) {
          const type = rollVesper();
          const role = type === 'invader_archer' ? 'archer' : 'assault';
          const road = i % 2 === 0 ? roadA : roadB;
          director.at(0, () => g.spawnInvader(type, road.id, role));
        }
        director.trickleCount += group;

        if (t > 24 && rand() < 0.46 * diff.siegeMul) {
          const slotSide = weak.find((w) => w.freeSlots > 0)?.side || sideA;
          const slotRoad = director.pickRoad(slotSide);
          let kind = 'ladder';
          if (t > 125 && rand() < 0.24) kind = 'tower';
          else if (t > 145 && rand() < 0.14) kind = 'ram';
          const d = director.reserveSiegeDelay(slotRoad.id, 1.0 + rand() * 1.8);
          director.at(d, () => g.spawnSiege(kind, slotRoad.id, { side: slotSide }));
        }
        return;
      }

      // Lord Ironmaw: concentrated heavy pressure on focus front / open breach
      const ranked = director.rankedSides('focus', intel);
      const primary = ranked[0];
      const secondary = ranked[1] || primary;
      const usePrimary = rand() < 0.72;
      const side = usePrimary ? primary.side : secondary.side;
      const road = director.pickRoad(side);

      const rollIronmaw = () => {
        const r = rand();
        if (t < 45) return r < 0.75 ? 'invader_raider' : 'invader_archer';
        if (t < 120) return r < 0.46 ? 'invader_raider' : r < 0.72 ? 'invader_archer' : 'invader_knight';
        return r < 0.36 ? 'invader_raider' : r < 0.58 ? 'invader_archer' : 'invader_knight';
      };

      for (let i = 0; i < group; i++) {
        const type = rollIronmaw();
        const role = type === 'invader_archer' ? 'archer' : 'assault';
        director.at(0, () => g.spawnInvader(type, road.id, role));
      }
      director.trickleCount += group;

      // Breach exploitation: send extra shock knights when a breach is open on focus side
      if (primary.hasBreach && rand() < 0.45) {
        const breachRoad = director.pickRoad(primary.side);
        director.at(1.0, () => g.spawnInvader('invader_knight', breachRoad.id, 'assault'));
        director.trickleCount++;
      } else if (t > 38 && rand() < 0.30 * diff.siegeMul) {
        const r = rand();
        let kind = 'ram';
        if (t > 105 && r < 0.36) kind = 'tower';
        else if (r > 0.84) kind = 'ladder';
        const d = director.reserveSiegeDelay(road.id, 1.2 + rand() * 1.8);
        director.at(d, () => g.spawnSiege(kind, road.id, { side }));
      }
    },

    resolveSurge(surge) {
      if (surge.waves && surge.waves.length) return;
      const intel = director.analyzeSides();
      if (persona) {
        persona.resolveSurge(surge, intel);
        return;
      }
      const tier = surge.tier || 1;
      const waves = [];
      const sideSet = new Set();

      if (isVesper) {
        const weak = director.rankedSides('weakest', intel);
        const s0 = weak[0]?.side || allSides[0];
        const s1 = weak[1]?.side || s0;
        const s2 = weak[2]?.side || s0;
        const s3 = weak[3]?.side || s1;

        if (tier === 1) {
          waves.push({ side: s0, type: 'ladder', count: 1, gap: 0 });
          waves.push({ side: s1, type: 'ladder', count: 1, gap: 0 });
          for (const sd of [s0, s1, s2]) {
            sideSet.add(sd);
            waves.push({ side: sd, type: 'invader_raider', role: 'assault', count: 5, gap: 0.4 });
            waves.push({ side: sd, type: 'invader_archer', role: 'archer', count: 2, gap: 0.7 });
          }
        } else if (tier === 2) {
          sideSet.add(s0);
          waves.push({ side: s0, type: 'ladder', count: 2, gap: 2.5 });
          for (const sd of [s1, s2]) {
            sideSet.add(sd);
            waves.push({ side: sd, type: 'ladder', count: 1, gap: 0 });
          }
          for (const sd of [s0, s1, s2]) {
            waves.push({ side: sd, type: 'invader_raider', role: 'assault', count: 4, gap: 0.4 });
            waves.push({ side: sd, type: 'invader_archer', role: 'archer', count: 2, gap: 0.7 });
          }
        } else if (tier === 3) {
          for (const sd of [s0, s1]) {
            sideSet.add(sd);
            waves.push({ side: sd, type: 'tower', count: 1, gap: 0 });
            waves.push({ side: sd, type: 'invader_raider', role: 'assault', count: 5, gap: 0.4 });
          }
          sideSet.add(s2);
          sideSet.add(s3);
          waves.push({ side: s2, type: 'ladder', count: 1, gap: 0 });
          waves.push({ side: s3, type: 'ladder', count: 1, gap: 0 });
          waves.push({ side: s2, type: 'invader_archer', role: 'archer', count: 3, gap: 0.7 });
        } else {
          for (const sd of [s0, s1, s2, s3]) {
            sideSet.add(sd);
            waves.push({ side: sd, type: 'ladder', count: 1, gap: 0 });
            waves.push({ side: sd, type: 'invader_raider', role: 'assault', count: 5, gap: 0.4 });
            waves.push({ side: sd, type: 'invader_knight', role: 'assault', count: 2, gap: 0.7 });
            waves.push({ side: sd, type: 'invader_archer', role: 'archer', count: 3, gap: 0.7 });
          }
          waves.push({ side: s0, type: 'ladder', count: 1, gap: 0 });
          waves.push({ side: s1, type: 'ladder', count: 1, gap: 0 });
        }
      } else {
        const ranked = director.rankedSides('focus', intel);
        const f0 = ranked[0]?.side || allSides[0];
        const f1 = ranked[1]?.side || f0;
        const f2 = ranked[2]?.side || f1;

        if (tier === 1) {
          sideSet.add(f0);
          sideSet.add(f1);
          waves.push({ side: f0, type: 'invader_raider', role: 'assault', count: 8, gap: 0.35 });
          waves.push({ side: f0, type: 'invader_knight', role: 'assault', count: 2, gap: 0.7 });
          waves.push({ side: f0, type: 'invader_archer', role: 'archer', count: 3, gap: 0.7 });
          waves.push({ side: f1, type: 'invader_raider', role: 'assault', count: 4, gap: 0.45 });
        } else if (tier === 2) {
          sideSet.add(f0);
          sideSet.add(f1);
          waves.push({ side: f0, type: 'ram', count: 1, gap: 0 });
          waves.push({ side: f1, type: 'ram', count: 1, gap: 0 });
          waves.push({ side: f0, type: 'invader_knight', role: 'assault', count: 4, gap: 0.6 });
          waves.push({ side: f0, type: 'invader_raider', role: 'assault', count: 5, gap: 0.45 });
          waves.push({ side: f0, type: 'invader_archer', role: 'archer', count: 3, gap: 0.7 });
        } else if (tier === 3) {
          sideSet.add(f0);
          sideSet.add(f1);
          waves.push({ side: f0, type: 'tower', count: 1, gap: 0 });
          waves.push({ side: f0, type: 'ram', count: 1, gap: 0 });
          waves.push({ side: f0, type: 'invader_knight', role: 'assault', count: 5, gap: 0.6 });
          waves.push({ side: f1, type: 'ladder', count: 1, gap: 0 });
          waves.push({ side: f1, type: 'invader_archer', role: 'archer', count: 3, gap: 0.7 });
        } else {
          for (const sd of [f0, f1, f2]) sideSet.add(sd);
          waves.push({ side: f0, type: 'ram', count: 1, gap: 0 });
          waves.push({ side: f0, type: 'tower', count: 1, gap: 0 });
          waves.push({ side: f1, type: 'ladder', count: 1, gap: 0 });
          waves.push({ side: f0, type: 'invader_knight', role: 'assault', count: 6, gap: 0.55 });
          waves.push({ side: f0, type: 'invader_raider', role: 'assault', count: 6, gap: 0.4 });
          waves.push({ side: f1, type: 'invader_knight', role: 'assault', count: 4, gap: 0.6 });
          waves.push({ side: f1, type: 'invader_archer', role: 'archer', count: 4, gap: 0.7 });
          waves.push({ side: f2, type: 'invader_knight', role: 'assault', count: 3, gap: 0.65 });
          waves.push({ side: f2, type: 'invader_raider', role: 'assault', count: 4, gap: 0.45 });
        }
      }

      surge.sides = [...sideSet];
      surge.waves = waves;
    },

    launchSurge(surge) {
      director.resolveSurge(surge);
      director.launchedCount++;
      if (persona && persona.beforeLaunch) persona.beforeLaunch(surge);
      g.onSurgeLaunch(surge);
      let delay = 0;
      for (const wave of surge.waves) {
        director.scheduleWave(wave, delay);
        delay += Math.max(1.2, wave.count * (wave.gap || 0.5) * 0.55);
      }
    },

    // ------------------------------------------------------------ per-step
    update(dt) {
      director.elapsed += dt;
      if (persona) {
        if (!director._opened) {
          director._opened = true;
          if (persona.open) persona.open();
        }
        persona.update(dt);
      }

      if (director.elapsed < FINAL_WAVE_SECONDS && director.elapsed >= director.nextTrickle) {
        director.scheduleTrickle();
      }

      for (const s of director.surges) {
        if (!s.telegraphed && director.elapsed >= s.at - (s.warn || SURGE_TELEGRAPH)) {
          director.resolveSurge(s);
          s.telegraphed = true;
          g.onSurgeTelegraph(s);
        }
        if (!s.launched && director.elapsed >= s.at) {
          s.launched = true;
          director.launchSurge(s);
        }
      }

      for (let i = director.pending.length - 1; i >= 0; i--) {
        const p = director.pending[i];
        if (p.at <= director.elapsed) {
          director.pending.splice(i, 1);
          p.run();
        }
      }
    },

    /** True once the final-wave trickle cutoff passed, every surge launched, and all queued spawns entered. */
    spawningComplete() {
      return director.elapsed >= FINAL_WAVE_SECONDS
        && director.surges.every((s) => s.launched)
        && director.pending.length === 0;
    },

    /** Warlord-specific meter (Gorgrak's RAGE, Skabnatch's NERVE) or null. */
    personaMeter() {
      return persona && persona.meter ? persona.meter() : null;
    },

    rollTowerSquad: null,

    /** 0..1 pressure meter for the HUD. */
    threat() {
      const t = clamp(director.elapsed / FINAL_WAVE_SECONDS, 0, 1);
      const pressure = clamp(director.aliveInvaders() / 16, 0, 1);
      const surges = clamp(director.launchedCount / 4, 0, 1);
      return clamp(0.10 + t * 0.34 + pressure * 0.36 + surges * 0.20, 0, 1);
    },
  };

  if (makePersona) {
    persona = makePersona(director, g, rand);
    director.persona = persona;
    if (director.free) director.pickRoad = persona.pickRoad || freePick(g, rand); // (he needs no road)
    if (persona.rollTowerSquad) director.rollTowerSquad = persona.rollTowerSquad;
  }
  director.surges = surgeTemplates().map((s) => ({ ...s, sides: [], waves: [], telegraphed: false, launched: false }));

  return director;
}

export { SURGE_BADGE_TIME };
