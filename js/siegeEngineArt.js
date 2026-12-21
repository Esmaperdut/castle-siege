// js/siegeEngineArt.js
// One entry point for drawing siege engines (ladders, towers, rams) of every faction,
// in every art style. Engines draw with +dir pointing at the wall, from the sim's state.

import { drawWoodcutSiegeTower, TOWER_H } from './siegeTowerArt.js';
import { drawWoodcutLadder, drawWoodcutRam } from './siegeLadderRamArt.js';
import { drawUndeadLadder, drawUndeadRam, drawUndeadTower, UNDEAD_TOWER_H } from './undeadSiegeArt.js';
import { drawOrkLadder, drawOrkRam, drawOrkTower, ORK_TOWER_H } from './orkSiegeArt.js';

// A ram's lowest wheel, px below the point it is drawn at (measured off the art, by
// faction and facing): the long axis of a ram rolling up or down the screen reaches lower.
const RAM_GROUND = {
  human: { up: 25, down: 22, left: 17, right: 17 },
  ork: { up: 36, down: 23, left: 15, right: 15 },
  undead: { up: 26, down: 22, left: 18, right: 18 },
};

/**
 * How far below its sim point (x, y) an engine's art meets the ground: what it is depth-sorted
 * by against units. A tower is drawn from its deck, the sim point, with its body hanging the
 * full timber height down to its wheels; sorted at the deck, every unit standing beside its
 * base drew over it. Ladders lie flat or lean on the wall (their climbers sort themselves): 0.
 */
export function engineGroundOffset(kind, faction, dir) {
  const vertical = dir === 'up' || dir === 'down';
  if (kind === 'tower') {
    const halfFoot = (vertical ? 44 : 40) / 2; // the footprint's depth on screen (art DEPTH/WIDTH)
    return halfFoot + (faction === 'ork' ? ORK_TOWER_H : faction === 'undead' ? UNDEAD_TOWER_H : TOWER_H);
  }
  if (kind === 'ram') return (RAM_GROUND[faction] || RAM_GROUND.human)[dir] ?? 18;
  return 0;
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {'ladder'|'tower'|'ram'} kind
 * @param {object} opts { faction: 'human'|'ork'|'undead', dir, state, phase, hpPct, time, flash, seed,
 *                        ladder: raise · tower: reach, faceClip, crew · ram: reach }
 */
export function drawSiegeEngine(ctx, kind, x, y, opts = {}) {
  if (opts.faction === 'undead') {
    if (kind === 'ladder') drawUndeadLadder(ctx, x, y, opts);
    else if (kind === 'tower') drawUndeadTower(ctx, x, y, opts);
    else if (kind === 'ram') drawUndeadRam(ctx, x, y, opts);
  } else if (opts.faction === 'ork') {
    if (kind === 'ladder') drawOrkLadder(ctx, x, y, opts);
    else if (kind === 'tower') drawOrkTower(ctx, x, y, opts);
    else if (kind === 'ram') drawOrkRam(ctx, x, y, opts);
  } else if (kind === 'ladder') drawWoodcutLadder(ctx, x, y, opts);
  else if (kind === 'tower') drawWoodcutSiegeTower(ctx, x, y, opts);
  else if (kind === 'ram') drawWoodcutRam(ctx, x, y, opts);

  if (opts.flash && opts.flash > 0.05) {
    const a = Math.min(1, opts.flash);
    const r = kind === 'tower' ? 34 : 26;
    const cy = kind === 'tower' ? y + 4 : y - 6;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const grad = ctx.createRadialGradient(x, cy, 1, x, cy, r);
    grad.addColorStop(0, `rgba(255, 240, 210, ${(0.4 * a).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(255, 240, 210, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
