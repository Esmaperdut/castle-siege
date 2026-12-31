// js/sim/step.js
// Main fixed-timestep simulation step, safety post-passes, and dev test helpers.

import { stepKnocks } from './knock.js';
import { rememberStarts, solveBodies, solveDefenders } from './bodies.js';
import { FINAL_WAVE_SECONDS, GOLD_PER_SEC, ROUT_THRESHOLD, WORLD_SPEED } from '../config.js';
import { getOuterRects, isInTowerFootprint, setClosedGates } from '../castles.js';
import { updateFx, emitBurst, emitPopup } from '../particles.js';
import { reapEntities, endMatch, toast, sfx, sfxAt } from './state.js';
import {
  inCourtyard, invaderSolidAt, engineSolidAt,
  wallStandPoint, nearestSegmentTo,
} from './movement.js';
import { updateCommander, updateBuffs } from './commander.js';
import { updateDefender, assignZoneThreats } from './defenders.js';
import { updateInvader } from './invaders.js';
import { applyCrowdPressure } from './pressure.js';
import { updateSiege } from './sieges.js';
import { tickUndead } from './undead.js';
import { tickTomb } from './tomb.js';
import { tickNight } from './nightflight.js';
import { tickCaptor } from './captives.js';
import { tickGrove } from './grove.js';
import { tickRings } from './rings.js';
import { healWalls } from './castleRules.js';
import { raiseBuried } from './wallDead.js';
import { tickCollector } from './rent.js';

/**
 * The walk/idle pose follows how a unit actually moves (smoothed speed with
 * hysteresis), not what it is trying to do, so a blocked unit stands instead of marching in
 * place and a shoved one doesn't stride. Its logical state is left alone.
 */
function updateAnimStates(g, dt) {
  const upd = (u) => {
    // (a fallen unit drops its walk/idle pose, or it would play that instead of dying)
    if (u.remove || u.state === 'death') { u.animState = null; return; }
    const px = u._animX ?? u.x;
    const py = u._animY ?? u.y;
    u._animX = u.x;
    u._animY = u.y;
    const v = dt > 0 ? Math.hypot(u.x - px, u.y - py) / dt : 0;
    u._animV = (u._animV ?? v) + (v - (u._animV ?? v)) * Math.min(1, dt * 10);
    if (u.state !== 'walk' && u.state !== 'idle') { u.animState = null; return; }
    if (u.climbing || u.descending) { u.animState = null; return; }
    const walking = u.animState === 'walk' ? u._animV > 5 : u._animV > 10;
    u.animState = walking ? 'walk' : 'idle';
  };
  for (const u of g.invaders) upd(u);
  for (const d of g.defenders) upd(d);
}
import {
  updateProjectiles, damageSegment, destroySiege, damageDefender, damageInvader, damageCommander,
} from './combat.js';

const ROUT_VICTORY_DELAY = 2.2;

/** Forest-goblin poison: ticks every 0.5s so the hit flash pulses instead of strobing. */
function tickPoison(g, u, dt, isCmd, foe = false) {
  if (u.chillT > 0) u.chillT = Math.max(0, u.chillT - dt); // Barrow Bowman grave-chill
  if (!(u.poisonT > 0)) return;
  if (isCmd ? u.dead : (u.state === 'death' || u.remove)) { u.poisonT = 0; return; }
  u.poisonT -= dt;
  u.poisonAcc = (u.poisonAcc || 0) + dt;
  if (u.poisonAcc >= 0.5) {
    const dmg = (u.poisonDps || 3) * u.poisonAcc;
    u.poisonAcc = 0;
    emitBurst(g.fx, u.x, u.y - 16, { count: 2, kind: 'ember', color: g.faction === 'drowned' ? '#c39ae6' : '#9be15a', speed: 25, life: 0.5, size: 1.6, gravity: -50 });
    if (isCmd) damageCommander(g, dmg);
    else if (foe) damageInvader(g, u, dmg, 'poison');
    else damageDefender(g, u, dmg, 'poison');
  }
  if (u.poisonT <= 0) { u.poisonT = 0; u.poisonAcc = 0; }
}

/**
 * Advance the match by `gameSec` game-seconds: the real time they take at normal speed.
 * Headless tools count in game seconds.
 */
export function stepGameSeconds(g, gameSec) {
  stepGame(g, gameSec / WORLD_SPEED);
}

export function stepGame(g, dt) {
  if (g.phase !== 'playing') {
    updateFx(g.fx, dt);
    return;
  }

  // dt is real time. The commander lives in it; the world runs WORLD_SPEED game-seconds per
  // real second at normal speed, times the pause menu's world pace (1 = 100%)
  const pace = Math.max(0.5, Math.min(1.5, g.worldPace ?? 1));
  const cmdDt = dt;
  const simDt = dt * WORLD_SPEED * pace;

  // Keep particles and red-flash fading smoothly even during brief impact hitstop.
  if (g.hitstop > 0) {
    g.hitstop = Math.max(0, g.hitstop - simDt);
    g.redFlash = Math.max(0, g.redFlash - cmdDt * 1.4);
    updateFx(g.fx, simDt);
    return;
  }

  g.tick = (g.tick || 0) + 1;
  g.time += simDt;
  g.timeLeft = Math.max(0, FINAL_WAVE_SECONDS - g.time);
  // each living hold pays the standard treasury income
  let liveHolds = 0;
  for (let i = 0; i < g.keeps.length; i++) if (!g.keeps[i].fallen) liveHolds++;
  g.gold += GOLD_PER_SEC * Math.max(1, liveHolds) * simDt * (g.__exp && g.__exp.incomeMul != null ? g.__exp.incomeMul : 1) // EXP
    * (g.__exp && g.__exp.territory && g.moraleMax ? g.morale / g.moraleMax : 1); // EXP
  if (g.__exp && g.__exp.upkeep) { let n = 0; for (const d of g.defenders) if (d.state !== 'death' && !d.remove) n++; g.gold = Math.max(0, g.gold - g.__exp.upkeep * n * simDt); } // EXP
  updateInnerGates(g);

  if (g.bark) {
    g.bark.t -= simDt;
    if (g.bark.t <= 0) g.bark = null;
  }
  if (g.toast) {
    g.toast.t -= cmdDt;
    if (g.toast.t <= 0) g.toast = null;
  }
  if (g.surgeWarn) {
    g.surgeWarn.t -= simDt;
    if (g.surgeWarn.t <= 0) g.surgeWarn = null;
  }
  if (g.surgeBadge) {
    g.surgeBadge.t -= simDt;
    if (g.surgeBadge.t <= 0) g.surgeBadge = null;
  }
  if (g.lastStationPreview) {
    g.lastStationPreview.t -= cmdDt;
    if (g.lastStationPreview.t <= 0) g.lastStationPreview = null;
  }
  if (g.zoneEnterFlash) {
    g.zoneEnterFlash.t -= cmdDt;
    if (g.zoneEnterFlash.t <= 0) g.zoneEnterFlash = null;
  }

  g.redFlash = Math.max(0, g.redFlash - cmdDt * 1.4);
  while (g.flipLog.length && g.time - g.flipLog[0] > 1.2) g.flipLog.shift();

  // Refresh spatial hash grids before AI & combat updates.
  g.invaderGrid.rebuild(g.invaders);
  g.defenderGrid.rebuild(g.defenders);

  g.director.update(simDt);

  // Commander always acts at full speed (100%) regardless of the world/unit pace multiplier.
  updateCommander(g, cmdDt);
  updateBuffs(g, cmdDt);
  tickRings(g, simDt);
  healWalls(g, simDt);
  raiseBuried(g);

  assignZoneThreats(g);
  rememberStarts(g);
  for (const d of g.defenders) updateDefender(g, d, simDt);
  g.defenderGrid.rebuild(g.defenders);
  solveDefenders(g, simDt);
  g.defenderGrid.rebuild(g.defenders);

  let insideN = 0;
  for (const inv of g.invaders) {
    if (inv.state !== 'death' && !inv.remove && inv.layer === 0 && !inv.cfg.grows && inCourtyard(g, inv.x, inv.y)) insideN++;
  }
  g.insideCount = insideN;

  for (const inv of g.invaders) updateInvader(g, inv, simDt);
  stepKnocks(g, simDt);
  applyCrowdPressure(g, simDt);
  for (const s of g.sieges) updateSiege(g, s, simDt);
  g.invaderGrid.rebuild(g.invaders);
  solveBodies(g, simDt);
  g.invaderGrid.rebuild(g.invaders);
  updateProjectiles(g, simDt);
  for (const d of g.defenders) tickPoison(g, d, simDt, false);
  tickPoison(g, g.commander, simDt, true);
  if (g.defenderRace !== 'human' || g.faction === 'drowned') for (const u of g.invaders) if (u.poisonT > 0 || u.chillT > 0) tickPoison(g, u, simDt, false, true);
  tickUndead(g, simDt);
  tickTomb(g, simDt);
  if (g.faction === 'drowned') tickNight(g, simDt);
  if (g.captor) tickCaptor(g, simDt);
  if (g.hedges.length) tickGrove(g, simDt);
  if (g.collector) tickCollector(g, simDt);

  // Hard-rule safety post-pass for ground invaders.
  for (const inv of g.invaders) {
    if (inv.state === 'death' || inv.remove || inv.climbing || inv.descending || inv._fall) continue; // (a faller drops past the wall's face)
    if (inv.layer !== 0 || !invaderSolidAt(g, inv.x, inv.y)) continue;
    const seg2 = nearestSegmentTo(g, inv.x, inv.y);
    if (!seg2) continue;
    const p = wallStandPoint(g, seg2, inv);
    inv.x = p.x;
    inv.y = p.y;
    inv.mouthDone = false;
    g.ejectCount++;
  }

  updateAnimStates(g, simDt);

  // Hard-rule safety post-pass for siege engines.
  for (const s of g.sieges) {
    if (s.remove || s.state === 'destroyed' || s.earth) continue;
    if (!engineSolidAt(g, s.x, s.y, s)) continue;
    if (isInTowerFootprint(g.castle, s.x, s.y, 6, 16)) {
      let bestT = null;
      let bestD = Infinity;
      for (const t of g.castle.towers) {
        const dd = Math.hypot(s.x - t.x, s.y - t.y) - t.r;
        if (dd < bestD) { bestD = dd; bestT = t; }
      }
      if (bestT) {
        const dx = s.x - bestT.x;
        const dy = s.y - bestT.y;
        const d = Math.hypot(dx, dy) || 1;
        s.x = bestT.x + (dx / d) * (bestT.r + 18);
        s.y = bestT.y + (dy / d) * (bestT.r + 18) + (dy > 0 ? 12 : 0);
      }
    }
    if (engineSolidAt(g, s.x, s.y, s)) {
      const o = getOuterRects(g.castle).find((r) =>
        s.x >= r.x - 8 && s.x <= r.x + r.w + 8 && s.y >= r.y - 8 && s.y <= r.y + r.h + 18,
      ) || g.castle.outerRect;
      const left = s.x - (o.x - 8);
      const right = (o.x + o.w + 8) - s.x;
      const top = s.y - (o.y - 8);
      const bot = (o.y + o.h + 18) - s.y;
      const m = Math.min(left, right, top, bot);
      if (m === left) s.x = o.x - 10;
      else if (m === right) s.x = o.x + o.w + 10;
      else if (m === top) s.y = o.y - 10;
      else s.y = o.y + o.h + 20;
    }
    s.detour = null;
    g.ejectCount++;
  }

  for (let i = g.puddles.length - 1; i >= 0; i--) {
    g.puddles[i].life -= simDt;
    if (g.puddles[i].life <= 0) g.puddles.splice(i, 1);
  }

  updateFx(g.fx, simDt);
  reapEntities(g);

  let rem = 0, storm = 0; // (storm: without those who only shoot from out of reach)
  for (let i = 0; i < g.invaders.length; i++) {
    const inv = g.invaders[i];
    // (a cannon's crew keep out of everyone's reach by it: like the cannon, they don't hold the match open)
    if (inv.state !== 'death' && !inv.remove && !(inv.towerId && inv.type === 'dwarf_crew')) { rem++; if (!inv.cfg.far) storm++; }
  }
  // a ram parked for want of an intact wall is harmless: it doesn't hold the match open
  for (let i = 0; i < g.sieges.length; i++) {
    const s = g.sieges[i];
    if (!s.remove && s.state !== 'destroyed' && ((s.kind === 'ram' && s.state !== 'parked') || (s.kind === 'tower' && (s.state === 'approach' || (s.squadLeft || 0) > 0)))) {
      rem++; storm++;
    }
  }
  for (const s of g.sieges) if (s.inside && !s.remove && s.state !== 'destroyed') { rem += s.inside.length; storm += s.inside.length; } // (those nobody has seen yet)
  g.remainingAttackers = rem;

  const spawnDone = !!(g.director && g.director.spawningComplete && g.director.spawningComplete());
  if (!g.finalStand && spawnDone) {
    g.finalStand = true;
    if (rem > ROUT_THRESHOLD) {
      sfx(g, 'finalAssault');
      toast(g, 'FINAL ASSAULT ON THE FIELD!', `Break the assault — survivors rout at ${ROUT_THRESHOLD} or fewer (${rem} left)`, '#f0ca72');
    }
  }

  if (g.keepHp <= 0) {
    endMatch(g, 'defeat');
  } else if (spawnDone) {
    if (!g.routing && (rem <= ROUT_THRESHOLD || !storm)) { // (bowmen alone take no castle)
      if (rem === 0) {
        endMatch(g, 'victory');
      } else {
        g.routing = true;
        g.routT = 0;
        let pCount = 0;
        for (let i = 0; i < g.invaders.length; i++) {
          const inv = g.invaders[i];
          if (inv.state === 'death' || inv.remove) continue;
          inv.routing = true;
          if (pCount < 6) {
            const word = pCount % 3 === 0 ? 'ROUT!' : pCount % 3 === 1 ? 'FLEE!' : 'RUN!';
            emitPopup(g.fx, inv.x, inv.y - 26, word, '#9fe6a0', 10.5);
            pCount++;
          }
        }
        toast(g, 'THE ENEMY ROUTS!', `${rem} survivors break and flee — victory is yours!`, '#9fe6a0');
        sfx(g, 'rout');
      }
    } else if (g.routing) {
      g.routT += simDt;
      if (g.routT >= ROUT_VICTORY_DELAY || rem === 0) endMatch(g, 'victory');
    }
  }
}

export function devDamageSegment(g, segId, amount) {
  damageSegment(g, segId, amount);
}

export function devDestroySiege(g, siegeId) {
  const s = g.sieges.find((x) => x.id === siegeId && x.state !== 'destroyed');
  if (s) destroySiege(g, s, 'dev');
}

/**
 * Inner gates stand open for the defenders and swing shut as soon as enemies attack them,
 * staying shut until 3s after the last attack (or until they are broken).
 */
const GATE_REOPEN_S = 3;
function updateInnerGates(g) {
  if (!g.castle.innerWard) return;
  const closed = [];
  for (const s of g.castle.segments) {
    if (!s.inner || g.breached.has(s.id)) continue;
    const t = g.gateAttackT ? g.gateAttackT[s.id] : undefined;
    if (t !== undefined && g.time - t < GATE_REOPEN_S) closed.push(s);
  }
  const key = closed.map((s) => s.id).join(',');
  if (key !== (g.closedGateKey || '')) {
    const shutting = closed.length > (g.closedGateKey ? g.closedGateKey.split(',').length : 0);
    const was = g.closedGates || new Set();
    const gate = g.castle.segments.find((s) => was.has(s.id) !== closed.includes(s));
    g.closedGateKey = key;
    g.closedGates = new Set(closed.map((s) => s.id));
    if (g.nav) g.nav.markDirty();
    if (gate) sfxAt(g, { x: gate.x + gate.w * 0.5, y: gate.y + gate.h * 0.5 }, shutting ? 'gateShut' : 'gateOpen');
  }
  setClosedGates(g.castle, closed);
}
