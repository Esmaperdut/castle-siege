// js/game.js
// Public simulation facade for KEEP & RAMPART.
// Implementation is modularized under js/sim/*.

import { DEFENDER_ORDER, AURA_RADIUS } from './config.js';
import { createGameState, buildSnapshot } from './sim/state.js';
import { spawnInvader } from './sim/invaders.js';
import { spawnSiege } from './sim/sieges.js';
import { tryStation, findPostSpot } from './sim/defenders.js';
import { stepGame, devDamageSegment, devDestroySiege } from './sim/step.js';
import { damageInvader } from './sim/combat.js';
import {
  invaderSolidAt, engineSolidAt, wallStandPoint, nearestSegmentTo, pointInCliffs, layer1Walkable, isInBreachPass,
} from './sim/movement.js';
import { attachAudio } from './sim/events.js';

export function createGame(opts) {
  return createGameState(opts, {
    spawnInvaderFn: spawnInvader,
    spawnSiegeFn: spawnSiege,
  });
}

export {
  stepGame,
  tryStation,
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
