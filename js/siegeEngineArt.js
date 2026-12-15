// js/siegeEngineArt.js
// One entry point for drawing siege engines (ladders, towers, rams) of both factions,
// in every art style. Engines draw with +dir pointing at the wall, from the sim's state.

import { drawWoodcutSiegeTower } from './siegeTowerArt.js';
import { drawWoodcutLadder, drawWoodcutRam } from './siegeLadderRamArt.js';
import { drawUndeadLadder, drawUndeadRam, drawUndeadTower } from './undeadSiegeArt.js';

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {'ladder'|'tower'|'ram'} kind
 * @param {object} opts { faction: 'human'|'ork'|'undead', dir, state, phase, hpPct, time, flash, seed,
 *                        ladder: raise, load · tower: reach, faceClip, crew · ram: reach }
 */
export function drawSiegeEngine(ctx, kind, x, y, opts = {}) {
  if (opts.faction === 'undead') {
    if (kind === 'ladder') drawUndeadLadder(ctx, x, y, opts);
    else if (kind === 'tower') drawUndeadTower(ctx, x, y, opts);
    else if (kind === 'ram') drawUndeadRam(ctx, x, y, opts);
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
