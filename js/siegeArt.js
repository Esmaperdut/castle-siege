// js/siegeArt.js
// Strictly axis-aligned top-down 2.5D orthographic animated renderers for:
// 1. Wooden Assault Ladders (hooked onto any N/S/E/W wall, cracks & shatters)
// 2. Wheeled Siege Towers (animated TOP-DECK rampart drawbridge + rolling wheels + wreckage)
// 3. Covered Battering Rams (pendulum iron ram head strike + rolling wheels + wreckage)
// Also includes crisp procedural projectiles (arrows, crossbow bolts, boiling oil splash).

export const SIEGE_TYPES = {
  ladder: { id: 'ladder', name: 'Assault Ladder', hitPhase: 0.5 },
  tower:  { id: 'tower',  name: 'Siege Tower',    hitPhase: 0.9 },
  ram:    { id: 'ram',    name: 'Battering Ram',  hitPhase: 0.62 },
};

const INK = '#241c14';
const WOOD_DARK = '#6d4a28';
const WOOD_MID  = '#8c6137';
const WOOD_LT   = '#a87846';
const IRON      = '#6a7279';
const IRON_LT   = '#9aa2aa';

function dirToAngle(dir) {
  // Base horizontal drawing points RIGHT (0 rad)
  switch (dir) {
    case 'right': return 0;
    case 'down':  return Math.PI * 0.5;
    case 'left':  return Math.PI;
    case 'up':    return -Math.PI * 0.5;
    default:      return 0;
  }
}

function drawWheel(ctx, x, y, rot, horizontal = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#4e351d';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  if (horizontal) {
    ctx.fillRect(-6, -2.6, 12, 5.2);
    ctx.strokeRect(-6, -2.6, 12, 5.2);
    // Tread notch moving with wheel rotation
    const notch = ((rot % 1) + 1) % 1;
    ctx.fillStyle = IRON_LT;
    ctx.fillRect(-5 + notch * 8, -2.6, 2, 5.2);
  } else {
    ctx.fillRect(-2.6, -6, 5.2, 12);
    ctx.strokeRect(-2.6, -6, 5.2, 12);
    const notch = ((rot % 1) + 1) % 1;
    ctx.fillStyle = IRON_LT;
    ctx.fillRect(-2.6, -5 + notch * 8, 5.2, 2);
  }
  ctx.restore();
}

function drawLadder(ctx, x, y, opts) {
  const { dir = 'up', state = 'docked', hpPct = 1, scale = 1 } = opts;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  // Rotate so +X points toward the castle wall (hooks sit at +X end)
  ctx.rotate(dirToAngle(dir));

  const len = 52;
  const halfW = 10;

  if (state === 'destroyed' || hpPct <= 0) {
    // Shattered ladder planks + detached iron hooks
    const planks = [
      [-18, -6, 16, 3.5, 0.35], [-2, 4, 18, 3.5, -0.42], [12, -5, 14, 3.5, 0.25],
      [-8, -1, 14, 3, 1.3], [6, 5, 13, 3, -1.2], [-14, 6, 12, 3, 0.8],
    ];
    for (const [px, py, pw, ph, ang] of planks) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ang);
      ctx.fillStyle = WOOD_MID;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.fillRect(-pw * 0.5, -ph * 0.5, pw, ph);
      ctx.strokeRect(-pw * 0.5, -ph * 0.5, pw, ph);
      ctx.restore();
    }
    ctx.strokeStyle = IRON;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(19, -7, 4, 0, Math.PI * 1.4);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Soft shadow
  ctx.fillStyle = 'rgba(28, 22, 14, 0.24)';
  ctx.fillRect(-len * 0.5 + 3, -halfW + 4, len, halfW * 2);

  // Rungs
  const rungs = 7;
  for (let i = 0; i < rungs; i++) {
    // Skip a middle rung if heavily damaged
    if (hpPct < 0.55 && i === 3) continue;
    const rx = -len * 0.42 + (i / (rungs - 1)) * (len * 0.84);
    ctx.fillStyle = WOOD_LT;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.fillRect(rx - 2, -halfW, 4, halfW * 2);
    ctx.strokeRect(rx - 2, -halfW, 4, halfW * 2);
  }

  // Twin side rails
  ctx.fillStyle = WOOD_DARK;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.fillRect(-len * 0.5, -halfW - 2, len, 4.2);
  ctx.strokeRect(-len * 0.5, -halfW - 2, len, 4.2);
  ctx.fillRect(-len * 0.5, halfW - 2.2, len, 4.2);
  ctx.strokeRect(-len * 0.5, halfW - 2.2, len, 4.2);

  // Rope lashings at joints
  ctx.strokeStyle = '#c8ae7e';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < rungs; i += 2) {
    const rx = -len * 0.42 + (i / (rungs - 1)) * (len * 0.84);
    ctx.beginPath();
    ctx.moveTo(rx - 2, -halfW - 2); ctx.lineTo(rx + 2, -halfW + 2);
    ctx.moveTo(rx - 2, halfW - 2);  ctx.lineTo(rx + 2, halfW + 2);
    ctx.stroke();
  }

  // Curved iron grappling hooks at the +X wall end
  ctx.strokeStyle = IRON_LT;
  ctx.lineWidth = 2.6;
  for (const hy of [-halfW, halfW]) {
    ctx.beginPath();
    ctx.moveTo(len * 0.5 - 2, hy);
    ctx.lineTo(len * 0.5 + 5, hy);
    ctx.arc(len * 0.5 + 5, hy + (hy < 0 ? 3.5 : -3.5), 3.5, hy < 0 ? -Math.PI * 0.5 : Math.PI * 0.5, hy < 0 ? Math.PI * 0.4 : -Math.PI * 0.4, hy > 0);
    ctx.stroke();
  }

  // Damage splinters
  if (hpPct < 0.65) {
    ctx.strokeStyle = '#1f160e';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-4, -halfW - 2); ctx.lineTo(3, -halfW + 3);
    ctx.moveTo(4, halfW - 3);   ctx.lineTo(10, halfW + 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSiegeTower(ctx, x, y, opts) {
  const { dir = 'left', state = 'approach', phase = 0, hpPct = 1, time = 0, scale = 1 } = opts;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  if (state === 'destroyed' || hpPct <= 0) {
    // Collapsed timber tower wreckage
    ctx.fillStyle = 'rgba(28, 22, 16, 0.30)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 30, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    const beams = [
      [-14, -8, 28, 7, 0.25], [8, -4, 26, 6, -0.55], [-6, 8, 30, 7, -0.18],
      [4, 10, 22, 6, 0.72], [-16, 4, 20, 5, 1.15], [14, -10, 18, 5, -1.0],
    ];
    for (const [bx, by, bw, bh, ang] of beams) {
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(ang);
      ctx.fillStyle = WOOD_DARK;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      ctx.fillRect(-bw * 0.5, -bh * 0.5, bw, bh);
      ctx.strokeRect(-bw * 0.5, -bh * 0.5, bw, bh);
      ctx.restore();
    }
    // Torn crimson flag in rubble
    ctx.fillStyle = '#a82c24';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(8, -2); ctx.lineTo(22, -7); ctx.lineTo(17, 2); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
    return;
  }

  // Strictly cardinal orthographic orientation: rotate so +X is the assault front!
  const ang = dirToAngle(dir);
  const wheelRot = state === 'approach' ? time * 1.8 : 0;
  // Bridge lowers smoothly from the TOP ROOF DECK when docked!
  const bridgeOpen = state === 'docked' ? Math.max(0, Math.min(1, phase || 1)) : 0;

  ctx.rotate(ang);

  const w = 44; // depth along approach axis
  const h = 40; // width across wall

  // Ground shadow
  ctx.fillStyle = 'rgba(26, 20, 14, 0.32)';
  ctx.fillRect(-w * 0.5 + 5, -h * 0.5 + 6, w + 4, h + 4);

  // 4 Outer wooden wheels aligned strictly with travel direction
  drawWheel(ctx, -w * 0.32, -h * 0.5 - 3, wheelRot, true);
  drawWheel(ctx,  w * 0.32, -h * 0.5 - 3, wheelRot, true);
  drawWheel(ctx, -w * 0.32,  h * 0.5 + 3, wheelRot, true);
  drawWheel(ctx,  w * 0.32,  h * 0.5 + 3, wheelRot, true);

  // Lower armored timber base (gives subtle 2.5D tower height skirt)
  ctx.fillStyle = WOOD_DARK;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
  ctx.strokeRect(-w * 0.5, -h * 0.5, w, h);

  // Elevated Top Battlement Platform (inset slightly to show vertical tower taper!)
  const tw = 36;
  const th = 32;
  ctx.fillStyle = WOOD_MID;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.fillRect(-tw * 0.5, -th * 0.5, tw, th);

  // Wooden deck planking
  ctx.strokeStyle = 'rgba(42, 28, 14, 0.45)';
  ctx.lineWidth = 1;
  for (let py = -th * 0.5 + 6; py < th * 0.5; py += 6) {
    ctx.beginPath();
    ctx.moveTo(-tw * 0.5, py);
    ctx.lineTo(tw * 0.5, py);
    ctx.stroke();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(-tw * 0.5, -th * 0.5, tw, th);

  // Iron corner brackets on upper deck
  ctx.fillStyle = IRON;
  for (const [cx, cy] of [[-tw * 0.5, -th * 0.5], [tw * 0.5 - 5, -th * 0.5], [-tw * 0.5, th * 0.5 - 5], [tw * 0.5 - 5, th * 0.5 - 5]]) {
    ctx.fillRect(cx, cy, 5, 5);
  }

  // Timber crenellations around back & side roof edges (open on front +X for bridge)
  ctx.fillStyle = WOOD_LT;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  for (const cy of [-th * 0.5 - 1, th * 0.5 - 4]) {
    for (let cx = -tw * 0.5 + 2; cx < tw * 0.5 - 6; cx += 11) {
      ctx.fillRect(cx, cy, 7, 5);
      ctx.strokeRect(cx, cy, 7, 5);
    }
  }
  for (let cy = -th * 0.5 + 3; cy < th * 0.5 - 6; cy += 10) {
    ctx.fillRect(-tw * 0.5 - 1, cy, 5, 7);
    ctx.strokeRect(-tw * 0.5 - 1, cy, 5, 7);
  }

  // UPPER-DECK ASSAULT DRAWBRIDGE (hinged at the TOP roof edge +tw/2!)
  const bridgeLen = 5 + bridgeOpen * 22;
  const bridgeW = 22;
  ctx.fillStyle = bridgeOpen > 0.2 ? WOOD_LT : WOOD_DARK;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.fillRect(tw * 0.5 - 1, -bridgeW * 0.5, bridgeLen, bridgeW);
  ctx.strokeRect(tw * 0.5 - 1, -bridgeW * 0.5, bridgeLen, bridgeW);

  // Bridge planks & iron straps
  ctx.strokeStyle = 'rgba(42, 28, 14, 0.55)';
  ctx.lineWidth = 1.1;
  for (let px = tw * 0.5 + 4; px < tw * 0.5 + bridgeLen - 2; px += 5) {
    ctx.beginPath();
    ctx.moveTo(px, -bridgeW * 0.5);
    ctx.lineTo(px, bridgeW * 0.5);
    ctx.stroke();
  }
  // Chains holding top-deck drawbridge to upper parapet posts
  if (bridgeOpen > 0.15) {
    ctx.strokeStyle = '#3d4349';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([2, 2]);
    ctx.beginPath();
    ctx.moveTo(tw * 0.5 - 2, -bridgeW * 0.5 - 2);
    ctx.lineTo(tw * 0.5 + bridgeLen - 3, -bridgeW * 0.5 + 2);
    ctx.moveTo(tw * 0.5 - 2, bridgeW * 0.5 + 2);
    ctx.lineTo(tw * 0.5 + bridgeLen - 3, bridgeW * 0.5 - 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Fluttering crimson war pennant on roof corner (counter-rotated so it reads upright-ish)
  const wave = Math.sin(time * 7) * 2.2;
  ctx.fillStyle = '#b42e26';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-6, -4);
  ctx.lineTo(-20, -7 + wave);
  ctx.lineTo(-16, -2);
  ctx.lineTo(-20, 3 + wave);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = IRON_LT;
  ctx.beginPath();
  ctx.arc(-6, -2, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Damage cracks
  if (hpPct < 0.65) {
    ctx.strokeStyle = '#1b140d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, -10); ctx.lineTo(6, 4); ctx.lineTo(-2, 12);
    ctx.stroke();
  }

  ctx.restore();
}

function drawBatteringRam(ctx, x, y, opts) {
  const { dir = 'up', state = 'approach', phase = 0, hpPct = 1, time = 0, scale = 1 } = opts;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  if (state === 'destroyed' || hpPct <= 0) {
    ctx.fillStyle = 'rgba(26, 20, 14, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 3, 28, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    // Broken ram log + shattered timber roof
    const pieces = [
      [-12, -6, 26, 6, 0.3], [10, 4, 24, 6, -0.4], [-6, 9, 22, 5, -0.25], [8, -8, 18, 5, 0.75],
    ];
    for (const [px, py, pw, ph, ang] of pieces) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ang);
      ctx.fillStyle = WOOD_MID;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      ctx.fillRect(-pw * 0.5, -ph * 0.5, pw, ph);
      ctx.strokeRect(-pw * 0.5, -ph * 0.5, pw, ph);
      ctx.restore();
    }
    ctx.fillStyle = IRON;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.arc(16, 4, 5.5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.restore();
    return;
  }

  // Rotate so +X points straight into the gate/wall!
  ctx.rotate(dirToAngle(dir));

  const w = 44; // length
  const h = 34; // width
  const wheelRot = state === 'approach' ? time * 2.1 : 0;

  // Pendulum swing of the inner ram beam during 'attack':
  // 0..0.45 pull back (-9px), 0.45..0.64 violent slam (+12px), 0.64..1.0 settle back to 0
  let ramOffset = 0;
  if (state === 'attack') {
    if (phase < 0.45) {
      ramOffset = -(phase / 0.45) * 9.5;
    } else if (phase < 0.64) {
      const t = (phase - 0.45) / 0.19;
      ramOffset = -9.5 + t * t * 21.5;
    } else {
      const t = (phase - 0.64) / 0.36;
      ramOffset = 12 * (1 - t);
    }
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(26, 20, 14, 0.30)';
  ctx.fillRect(-w * 0.5 + 4, -h * 0.5 + 5, w, h);

  // 4 Iron-rimmed wheels
  drawWheel(ctx, -w * 0.34, -h * 0.5 - 3, wheelRot, true);
  drawWheel(ctx,  w * 0.34, -h * 0.5 - 3, wheelRot, true);
  drawWheel(ctx, -w * 0.34,  h * 0.5 + 3, wheelRot, true);
  drawWheel(ctx,  w * 0.34,  h * 0.5 + 3, wheelRot, true);

  // Heavy iron-capped battering log (protruding front & rear as it swings)
  ctx.save();
  ctx.translate(ramOffset, 0);
  // Timber log
  ctx.fillStyle = '#5e3c1f';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.fillRect(-w * 0.5 - 5, -4.5, w + 10, 9);
  ctx.strokeRect(-w * 0.5 - 5, -4.5, w + 10, 9);
  // Sculpted iron ram's head on front (+X)
  ctx.fillStyle = IRON_LT;
  ctx.beginPath();
  ctx.moveTo(w * 0.5 + 3, -6);
  ctx.lineTo(w * 0.5 + 11, -4);
  ctx.lineTo(w * 0.5 + 13, 0);
  ctx.lineTo(w * 0.5 + 11, 4);
  ctx.lineTo(w * 0.5 + 3, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Curled iron horns
  ctx.strokeStyle = IRON;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(w * 0.5 + 6, -6.2, 3, 0, Math.PI * 1.3);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w * 0.5 + 6,  6.2, 3, -Math.PI * 1.3, 0);
  ctx.stroke();
  ctx.restore();

  // Protective pitched wooden roof shed over the ram
  // Top half of pitched roof (lit)
  ctx.fillStyle = WOOD_LT;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.fillRect(-w * 0.5, -h * 0.5, w, h * 0.5);
  // Bottom half of pitched roof (shaded)
  ctx.fillStyle = WOOD_MID;
  ctx.fillRect(-w * 0.5, 0, w, h * 0.5);

  // Roof plank grooves
  ctx.strokeStyle = 'rgba(42, 28, 14, 0.45)';
  ctx.lineWidth = 1;
  for (let px = -w * 0.5 + 7; px < w * 0.5; px += 7) {
    ctx.beginPath();
    ctx.moveTo(px, -h * 0.5);
    ctx.lineTo(px, h * 0.5);
    ctx.stroke();
  }
  // Roof outline + central ridge beam
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(-w * 0.5, -h * 0.5, w, h);
  ctx.fillStyle = WOOD_DARK;
  ctx.fillRect(-w * 0.5, -2.5, w, 5);
  ctx.strokeRect(-w * 0.5, -2.5, w, 5);

  // Iron reinforcing straps across roof
  ctx.fillStyle = IRON;
  ctx.fillRect(-w * 0.25, -h * 0.5, 4, h);
  ctx.fillRect( w * 0.20, -h * 0.5, 4, h);

  // Damage cracks on roof
  if (hpPct < 0.65) {
    ctx.strokeStyle = '#1b140d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -12); ctx.lineTo(4, -2); ctx.lineTo(12, 9);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws any of the 3 medieval siege engines in strictly axis-aligned orthographic perspective.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {'ladder'|'tower'|'ram'} type
 * @param {number} x
 * @param {number} y
 * @param {object} opts - { dir: 'up'|'down'|'left'|'right', state: 'approach'|'docked'|'attack'|'destroyed', phase: 0..1, hpPct: 0..1, time, flash, scale }
 */
export function drawSiege(ctx, type, x, y, opts = {}) {
  if (type === 'ladder') drawLadder(ctx, x, y, opts);
  else if (type === 'tower') drawSiegeTower(ctx, x, y, opts);
  else if (type === 'ram') drawBatteringRam(ctx, x, y, opts);

  if (opts.flash && opts.flash > 0.05) {
    const a = Math.min(1, opts.flash);
    const r = 26 * (opts.scale || 1);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const grad = ctx.createRadialGradient(x, y - 6, 1, x, y - 6, r);
    grad.addColorStop(0, `rgba(255, 240, 210, ${(0.4 * a).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(255, 240, 210, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y - 6, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Draws arrows, armor-piercing crossbow bolts, and boiling oil projectiles/puddles.
 */
export function drawProjectile(ctx, kind, x, y, vx, vy, z = 0, opts = {}) {
  const ang = Math.atan2(vy, vx);
  ctx.save();
  // Ground shadow
  ctx.fillStyle = 'rgba(28, 22, 16, 0.25)';
  ctx.beginPath();
  ctx.ellipse(x, y + 3, kind === 'oil' ? 6 : 5, 2.2, ang, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(x, y - z);
  if (kind === 'oil') {
    ctx.fillStyle = '#ea580c';
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(-1.2, -1.2, 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.rotate(ang);
    const isBolt = kind === 'bolt';
    const len = isBolt ? 10 : 14;
    ctx.strokeStyle = isBolt ? '#444b52' : '#6c4928';
    ctx.lineWidth = isBolt ? 2.1 : 1.5;
    ctx.beginPath();
    ctx.moveTo(-len * 0.5, 0);
    ctx.lineTo(len * 0.5, 0);
    ctx.stroke();
    // Tip
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(len * 0.5 + 3, 0);
    ctx.lineTo(len * 0.5 - 1.5, -2);
    ctx.lineTo(len * 0.5 - 1.5, 2);
    ctx.closePath();
    ctx.fill();
    // Fletching
    ctx.strokeStyle = opts.faction === 'invader' ? '#ef4444' : '#60a5fa';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-len * 0.5, 0); ctx.lineTo(-len * 0.5 - 3, -2.5);
    ctx.moveTo(-len * 0.5, 0); ctx.lineTo(-len * 0.5 - 3,  2.5);
    ctx.stroke();
  }
  ctx.restore();
}
