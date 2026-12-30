// js/siegeEngineArt.js
// One entry point for drawing siege engines (ladders, towers, rams) of every faction,
// in every art style. Engines draw with +dir pointing at the wall, from the sim's state.

import { drawWoodcutSiegeTower, TOWER_H } from './siegeTowerArt.js';
import { drawWoodcutLadder, drawWoodcutRam } from './siegeLadderRamArt.js';
import { drawUndeadLadder, drawUndeadRam, drawUndeadTower, UNDEAD_TOWER_H } from './undeadSiegeArt.js';
import { drawLilyLadder, drawLilyRam, drawLilyTower, LILY_TOWER_H } from './lilySiegeArt.js';
import { drawDwarfLadder, drawDwarfRam, drawDwarfTower, drawDwarfCannon, DWARF_TOWER_H } from './dwarfSiegeArt.js';
import { drawRatLadder, drawRatRam, drawRatTower, drawRatLadle, RAT_TOWER_H } from './ratSiegeArt.js';
import { drawSunlessLadder, drawSunlessRam, drawSunlessTower, drawBlackSun, SUNLESS_TOWER_H } from './sunlessSiegeArt.js';
import { drawCageTower } from './captiveView.js';
import { drawDrownedLadder, drawDrownedRam, drawDrownedTower, drawGreatAnchor, DROWNED_TOWER_H } from './drownedSiegeArt.js';
import { drawGroveLadder, drawGroveRam, drawGroveTower, drawMotherRoot, GROVE_TOWER_H } from './groveSiegeArt.js';
import { drawNoonLadder, drawNoonRam, drawNoonTower, drawNoonMirror, NOON_TOWER_H } from './noonSiegeArt.js';
import { drawTombLadder, drawTombRam, drawTombTower, drawHourglass, TOMB_TOWER_H } from './tombSiegeArt.js';
import { ENGINE_SIZE } from './towerDeck.js';
import { drawOrkLadder, drawOrkRam, drawOrkTower, ORK_TOWER_H } from './orkSiegeArt.js';

// A ram's lowest wheel, px below the point it is drawn at (measured off the art, by
// faction and facing): the long axis of a ram rolling up or down the screen reaches lower.
const RAM_GROUND = {
  human: { up: 25, down: 22, left: 17, right: 17 },
  ork: { up: 36, down: 23, left: 15, right: 15 },
  undead: { up: 25, down: 21, left: 15, right: 15 },
  lily: { up: 26, down: 21, left: 15, right: 15 },
  dwarf: { up: 26, down: 21, left: 15, right: 15 },
  rat: { up: 26, down: 21, left: 15, right: 15 },
  sunless: { up: 26, down: 21, left: 15, right: 15 },
  drowned: { up: 26, down: 21, left: 15, right: 15 },
  grove: { up: 26, down: 21, left: 15, right: 15 },
  noon: { up: 26, down: 21, left: 15, right: 15 },
  tomb: { up: 26, down: 21, left: 15, right: 15 },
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
    return (halfFoot + (faction === 'ork' ? ORK_TOWER_H : faction === 'undead' ? UNDEAD_TOWER_H : faction === 'lily' ? LILY_TOWER_H : faction === 'dwarf' ? DWARF_TOWER_H : faction === 'rat' ? RAT_TOWER_H : faction === 'sunless' ? SUNLESS_TOWER_H : faction === 'drowned' ? DROWNED_TOWER_H : faction === 'grove' ? GROVE_TOWER_H : faction === 'noon' ? NOON_TOWER_H : faction === 'tomb' ? TOMB_TOWER_H : TOWER_H)) * ENGINE_SIZE.tower;
  }
  if (kind === 'ram') return ((RAM_GROUND[faction] || RAM_GROUND.human)[dir] ?? 18) * ENGINE_SIZE.ram;
  return 0;
}

/**
 * The same engine drawn k times bigger, still touching the wall where the sim says it does:
 * a tower grows around its deck with the bridge refitted to the gap, a ram's head still lands on
 * the wall line, a ladder keeps its hooks on the parapet and its foot reaches further out.
 */
function drawSized(ctx, kind, x, y, opts, k) {
  const o = { ...opts, size: 1 };
  const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[opts.dir || 'up'];
  let ox = x, oy = y;
  if (kind === 'tower') {
    const half = dy ? 22 : 20;
    if (o.reach !== undefined) o.reach = (22 + o.reach) / k - 22;
    if (o.faceClip !== undefined && o.faceClip < Infinity) o.faceClip = (half + o.faceClip) / k - half;
  } else if (kind === 'ram') {
    o.reach = (o.reach ?? 20) / k;
    o.faceH = (o.faceH ?? (opts.dir === 'down' || dx ? 0 : 16)) / k;
    if (o.probe) o.probe = {};
  } else if (opts.state === 'docked') { ox -= dx * 27 * (k - 1); oy -= dy * 27 * (k - 1); }
  ctx.save();
  ctx.translate(ox, oy); ctx.scale(k, k);
  drawSiegeEngine(ctx, kind, 0, 0, o);
  ctx.restore();
  if (opts.probe && o.probe && o.probe.front) { opts.probe.front = [ox + o.probe.front[0] * k, oy + o.probe.front[1] * k]; opts.probe.z = o.probe.z * k; }
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {'ladder'|'tower'|'ram'|'cannon'|'ladle'|'sun'|'anchor'|'root'|'mirror'|'hourglass'} kind (cannon: dwarfs only, ladle: rats only, sun: the Sunless only, anchor: the Black Court only, root: the Walking Wood only, mirror: the Long Noon only, hourglass: the Patient Dynasty only)
 * @param {object} opts { faction: 'human'|'ork'|'undead'|'lily'|'dwarf'|'rat'|'sunless'|'drowned'|'grove'|'noon'|'tomb', dir, state, phase, hpPct, time, flash, seed,
 *                        ladder: raise · tower: reach, faceClip, crew (0: the renderer draws the real squad), inside (someone on the stair) · ram: reach; size: drawn scale (default 1) }
 */
export function drawSiegeEngine(ctx, kind, x, y, opts = {}) {
  const k = opts.size || 1;
  if (k !== 1) { drawSized(ctx, kind, x, y, opts, k); return; }
  if (opts.faction === 'undead') {
    if (kind === 'ladder') drawUndeadLadder(ctx, x, y, opts);
    else if (kind === 'tower') drawUndeadTower(ctx, x, y, opts);
    else if (kind === 'ram') drawUndeadRam(ctx, x, y, opts);
  } else if (opts.faction === 'ork') {
    if (kind === 'ladder') drawOrkLadder(ctx, x, y, opts);
    else if (kind === 'tower') drawOrkTower(ctx, x, y, opts);
    else if (kind === 'ram') drawOrkRam(ctx, x, y, opts);
  } else if (opts.faction === 'lily') {
    if (kind === 'ladder') drawLilyLadder(ctx, x, y, opts);
    else if (kind === 'tower') drawLilyTower(ctx, x, y, opts);
    else if (kind === 'ram') drawLilyRam(ctx, x, y, opts);
  } else if (opts.faction === 'dwarf') {
    if (kind === 'ladder') drawDwarfLadder(ctx, x, y, opts);
    else if (kind === 'tower') drawDwarfTower(ctx, x, y, opts);
    else if (kind === 'ram') drawDwarfRam(ctx, x, y, opts);
    else if (kind === 'cannon') drawDwarfCannon(ctx, x, y, opts);
  } else if (opts.faction === 'rat') {
    if (kind === 'ladder') drawRatLadder(ctx, x, y, opts);
    else if (kind === 'tower') drawRatTower(ctx, x, y, opts);
    else if (kind === 'ram') drawRatRam(ctx, x, y, opts);
    else if (kind === 'ladle') drawRatLadle(ctx, x, y, opts);
  } else if (opts.faction === 'sunless') {
    if (kind === 'ladder') drawSunlessLadder(ctx, x, y, opts);
    else if (kind === 'tower') drawSunlessTower(ctx, x, y, opts);
    else if (kind === 'ram') drawSunlessRam(ctx, x, y, opts);
    else if (kind === 'sun') drawBlackSun(ctx, x, y, opts);
  } else if (opts.faction === 'drowned') {
    if (kind === 'ladder') drawDrownedLadder(ctx, x, y, opts);
    else if (kind === 'tower') (opts.cage ? drawCageTower : drawDrownedTower)(ctx, x, y, opts);
    else if (kind === 'ram') drawDrownedRam(ctx, x, y, opts);
    else if (kind === 'anchor') drawGreatAnchor(ctx, x, y, opts);
  } else if (opts.faction === 'grove') {
    if (kind === 'ladder') drawGroveLadder(ctx, x, y, opts);
    else if (kind === 'tower') drawGroveTower(ctx, x, y, opts);
    else if (kind === 'ram') drawGroveRam(ctx, x, y, opts);
    else if (kind === 'root') drawMotherRoot(ctx, x, y, opts);
  } else if (opts.faction === 'noon') {
    if (kind === 'ladder') drawNoonLadder(ctx, x, y, opts);
    else if (kind === 'tower') drawNoonTower(ctx, x, y, opts);
    else if (kind === 'ram') drawNoonRam(ctx, x, y, opts);
    else if (kind === 'mirror') drawNoonMirror(ctx, x, y, opts);
  } else if (opts.faction === 'tomb') {
    if (kind === 'ladder') drawTombLadder(ctx, x, y, opts);
    else if (kind === 'tower') drawTombTower(ctx, x, y, opts);
    else if (kind === 'ram') drawTombRam(ctx, x, y, opts);
    else if (kind === 'hourglass') drawHourglass(ctx, x, y, opts);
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
