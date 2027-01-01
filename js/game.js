// js/game.js
// Public simulation facade for KEEP & RAMPART.
// Implementation is modularized under js/sim/*.

import { DEFENDER_ORDER, AURA_RADIUS } from './config.js';
import { createGameState, buildSnapshot } from './sim/state.js';
import { spawnInvader } from './sim/invaders.js';
import { spawnSiege } from './sim/sieges.js';
import { tryStation, findPostSpot, placeGarrison } from './sim/defenders.js';
import { setCommanderTarget, clearCommanderRoute } from './sim/commander.js';
import { stepGame, stepGameSeconds, devDamageSegment, devDestroySiege } from './sim/step.js';
import { damageInvader } from './sim/combat.js';
import {
  invaderSolidAt, engineSolidAt, wallStandPoint, nearestSegmentTo, pointInCliffs, layer1Walkable, isInBreachPass,
} from './sim/movement.js';
import { attachAudio } from './sim/events.js';
import { initUndeadRules } from './sim/undead.js';
import { initLilyRules } from './sim/lily.js';
import { initDwarfRules } from './sim/dwarfs.js';
import { initTombRules } from './sim/tomb.js';
import { initNightRules } from './sim/nightflight.js';
import { layRuins } from './sim/castleRules.js';

/** Change a battle rule mid-siege (pause menu). */
export function setBattleRule(g, key, value) {
  if (!g || !g.rules || g.rules[key] === value) return;
  g.rules[key] = value;
  if (key === 'morale') { g.moraleShown = null; g._moraleT = null; } // re-count from scratch when switched on
}

export function createGame(opts) {
  const g = createGameState(opts, {
    spawnInvaderFn: spawnInvader,
    spawnSiegeFn: spawnSiege,
  });
  initUndeadRules(g); // infection and bursting Hulks (only ever fire for undead units)
  initLilyRules(g); // peasants who run when their crowd breaks
  initDwarfRules(g); // kegs that go off, and the king's book
  initTombRules(g); // the fallen who wait to be woken, and the tomb under the Keep
  initNightRules(g); // the Black Court's dragons
  layRuins(g); // an Ork castle was never mended
  // "battle-ready" start: the castle's opening garrison is already on the walls
  if (opts && opts.garrison === 'ready' && g.castle.garrison) placeGarrison(g);
  return g;
}

export {
  stepGame,
  stepGameSeconds,
  tryStation,
  setCommanderTarget,
  clearCommanderRoute,
  findPostSpot,
  buildSnapshot,
  devDamageSegment,
  devDestroySiege,
  damageInvader,
  spawnSiege,
  spawnInvader,
  invaderSolidAt,
  engineSolidAt,
  wallStandPoint,
  nearestSegmentTo,
  pointInCliffs,
  layer1Walkable,
  isInBreachPass,
  attachAudio,
  DEFENDER_ORDER,
  AURA_RADIUS,
};
