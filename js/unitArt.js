// js/unitArt.js
// High-detail procedural Canvas 2D animated vector renderer for all 9 Keep & Rampart characters.
// Zero external images. Smooth 60 FPS idle, walk, attack, and death animations.
// Facing convention: facing = 1 (right), -1 (left). Anchored at feet (x, y).

export const UNIT_TYPES = {
  defender_commander:    { id: 'defender_commander',    name: 'Commander',    faction: 'defender', hitPhase: 0.48, baseScale: 1.18 },
  defender_shieldbearer: { id: 'defender_shieldbearer', name: 'Shieldbearer', faction: 'defender', hitPhase: 0.50, baseScale: 1.00 },
  defender_longbowman:   { id: 'defender_longbowman',   name: 'Longbowman',   faction: 'defender', hitPhase: 0.65, baseScale: 0.98 },
  defender_crossbowman:  { id: 'defender_crossbowman',  name: 'Crossbowman',  faction: 'defender', hitPhase: 0.35, baseScale: 0.98 },
  defender_halberdier:   { id: 'defender_halberdier',   name: 'Halberdier',   faction: 'defender', hitPhase: 0.45, baseScale: 1.08 },
  defender_mason:        { id: 'defender_mason',        name: 'Castle Mason', faction: 'defender', hitPhase: 0.45, baseScale: 0.96 },
  invader_raider:        { id: 'invader_raider',        name: 'Raider',       faction: 'invader',  hitPhase: 0.50, baseScale: 1.00 },
  invader_knight:        { id: 'invader_knight',        name: 'Heavy Knight', faction: 'invader',  hitPhase: 0.50, baseScale: 1.14 },
  invader_archer:        { id: 'invader_archer',        name: 'Archer',       faction: 'invader',  hitPhase: 0.65, baseScale: 0.98 },
};

const INK = '#221c16';

function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }

function drawShadow(ctx, rx, ry, alpha = 0.28) {
  ctx.fillStyle = `rgba(28, 22, 16, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(0, 1, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawBoots(ctx, stride, bootColor = '#4a3525') {
  const lx = -4.5 + stride * 4.2;
  const ly = -1.5 + Math.abs(stride) * -1.4;
  const rx = 4.5 - stride * 4.2;
  const ry = -1.5 + Math.abs(stride) * -1.4;
  ctx.fillStyle = bootColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  for (const [fx, fy] of [[lx, ly], [rx, ry]]) {
    ctx.beginPath();
    ctx.ellipse(fx, fy, 3.6, 2.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawTorso(ctx, y, w, h, mainColor, trimColor, beltColor = '#4a321e') {
  ctx.fillStyle = mainColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-w * 0.5, y - h, w, h, 4);
  ctx.fill();
  ctx.stroke();

  // Subtle side shadow
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(-w * 0.5 + 1, y - h + 1, w * 0.32, h - 2);

  // Trim / surcoat hem
  if (trimColor) {
    ctx.fillStyle = trimColor;
    ctx.fillRect(-w * 0.5 + 1.2, y - 3.2, w - 2.4, 2.2);
  }
  // Belt
  ctx.fillStyle = beltColor;
  ctx.fillRect(-w * 0.5 + 0.8, y - h * 0.38, w - 1.6, 2.6);
  ctx.fillStyle = '#d9b555';
  ctx.fillRect(-1.5, y - h * 0.38, 3, 2.6);
}

function drawRoundShield(ctx, x, y, r, color, rimColor = '#9aa0a6') {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = rimColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.85, r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.66, r * 0.80, 0, 0, Math.PI * 2);
  ctx.fill();

  // Metal boss
  ctx.fillStyle = '#cdd3d8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawSword(ctx, x, y, angle, len = 15, slashAlpha = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // Motion arc during attack strike
  if (slashAlpha > 0.05) {
    ctx.strokeStyle = `rgba(255, 250, 232, ${slashAlpha.toFixed(2)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, len + 2, -0.75, 0.35);
    ctx.stroke();
  }
  // Blade
  ctx.fillStyle = '#d8dee4';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -1.6);
  ctx.lineTo(len - 3, -1.3);
  ctx.lineTo(len + 1, 0);
  ctx.lineTo(len - 3, 1.3);
  ctx.lineTo(0, 1.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Crossguard
  ctx.fillStyle = '#c9a64c';
  ctx.fillRect(-1.5, -4, 2.5, 8);
  ctx.strokeRect(-1.5, -4, 2.5, 8);
  // Grip
  ctx.fillStyle = '#5a3b22';
  ctx.fillRect(-5, -1.2, 3.8, 2.4);
  ctx.restore();
}

function drawHelmetHead(ctx, y, style, opts = {}) {
  const skin = '#e6b893';
  ctx.save();
  ctx.translate(0, y);

  // Face / head base
  ctx.fillStyle = skin;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (style === 'kettle') {
    // Broad-brimmed medieval kettle helm
    ctx.fillStyle = '#9aa1a8';
    ctx.beginPath();
    ctx.arc(0, -1.5, 6.6, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#b4bbc2';
    ctx.beginPath();
    ctx.ellipse(0, -1.4, 8.6, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (style === 'nasal') {
    // Iron cap + nasal guard (Raider)
    ctx.fillStyle = '#8e959c';
    ctx.beginPath();
    ctx.arc(0, -1.2, 6.6, Math.PI * 0.95, Math.PI * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#aeb5bc';
    ctx.fillRect(0.6, -2.5, 2.1, 5.2);
    ctx.strokeRect(0.6, -2.5, 2.1, 5.2);
  } else if (style === 'visor' || style === 'commander' || style === 'knight') {
    // Full visored knight helm
    const helmCol = style === 'knight' ? '#7b828a' : '#a2aab2';
    ctx.fillStyle = helmCol;
    ctx.beginPath();
    ctx.arc(0, -1, 6.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Gold trim / visor slit
    if (style === 'commander') {
      ctx.strokeStyle = '#e5bd52';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -7.5);
      ctx.lineTo(0, 4.5);
      ctx.moveTo(-4, -0.5);
      ctx.lineTo(5.8, -0.5);
      ctx.stroke();
      // Blue plume
      ctx.fillStyle = '#2d63b8';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-1, -7.5);
      ctx.quadraticCurveTo(-7, -14, -10.5, -8.5);
      ctx.quadraticCurveTo(-6, -7, -1, -5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (style === 'knight') {
      // Crimson plume
      ctx.fillStyle = '#b9342a';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-1, -7.5);
      ctx.quadraticCurveTo(-7, -14.5, -11.5, -9);
      ctx.quadraticCurveTo(-6, -7.5, -1, -5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Dark visor eye slit
    ctx.fillStyle = '#1b1d20';
    ctx.fillRect(-2.5, -1.4, 7.5, 2.1);
  } else if (style === 'hood') {
    const col = opts.hoodColor || '#2f65b4';
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(-0.6, -1.2, 6.8, Math.PI * 0.72, Math.PI * 2.18);
    ctx.lineTo(-4.5, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Eye dot
    ctx.fillStyle = INK;
    ctx.fillRect(2.2, -0.4, 1.4, 1.4);
  } else if (style === 'skullcap') {
    ctx.fillStyle = '#929aa1';
    ctx.beginPath();
    ctx.arc(0, -1.6, 6.5, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.fillRect(2.2, 0.2, 1.4, 1.4);
  } else if (style === 'bandana') {
    // Mason cloth wrap
    ctx.fillStyle = '#cbbca0';
    ctx.beginPath();
    ctx.arc(0, -1.8, 6.4, Math.PI * 0.95, Math.PI * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Tied knot tail at back
    ctx.beginPath();
    ctx.moveTo(-6, -2);
    ctx.lineTo(-9.5, -0.5);
    ctx.lineTo(-8.2, 1.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.fillRect(2.2, 0.4, 1.4, 1.4);
  }
  ctx.restore();
}

function drawBowWeapon(ctx, x, y, drawAmount, bowHeight = 16) {
  ctx.save();
  ctx.translate(x, y);
  const flex = drawAmount * 2.5;
  const pullX = -3.5 - drawAmount * 6.5;

  // Bowstring
  ctx.strokeStyle = '#efe7d2';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(2 - flex, -bowHeight * 0.5);
  ctx.lineTo(pullX, 0);
  ctx.lineTo(2 - flex, bowHeight * 0.5);
  ctx.stroke();

  // Curved wooden stave
  ctx.strokeStyle = '#6c4623';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(2 - flex, -bowHeight * 0.5);
  ctx.quadraticCurveTo(8 - flex * 0.5, 0, 2 - flex, bowHeight * 0.5);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // Nocked arrow when drawing
  if (drawAmount > 0.12) {
    ctx.strokeStyle = '#8b6336';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pullX, 0);
    ctx.lineTo(pullX + 16, 0);
    ctx.stroke();
    // Arrowhead
    ctx.fillStyle = '#cdd5dc';
    ctx.beginPath();
    ctx.moveTo(pullX + 18.5, 0);
    ctx.lineTo(pullX + 14, -2.2);
    ctx.lineTo(pullX + 14, 2.2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawCrossbowWeapon(ctx, x, y, recoil, hasBolt) {
  ctx.save();
  ctx.translate(x - recoil * 3, y);
  // Steel bow prod
  ctx.strokeStyle = '#6d4a26';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(6, -7.5);
  ctx.quadraticCurveTo(10.5, 0, 6, 7.5);
  ctx.stroke();
  // String
  ctx.strokeStyle = '#e8dfc9';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(6, -7.5);
  ctx.lineTo(hasBolt ? 1 : 6, 0);
  ctx.lineTo(6, 7.5);
  ctx.stroke();
  // Wooden stock
  ctx.fillStyle = '#6b4423';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.fillRect(-4, -1.8, 15, 3.6);
  ctx.strokeRect(-4, -1.8, 15, 3.6);
  // Loaded steel bolt
  if (hasBolt) {
    ctx.fillStyle = '#d4dce2';
    ctx.fillRect(1, -0.8, 12, 1.6);
  }
  ctx.restore();
}

/**
 * Draws any of the 9 Keep & Rampart characters with full procedural animation.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} type - key from UNIT_TYPES
 * @param {number} x - world feet X
 * @param {number} y - world feet Y
 * @param {object} opts
 *   - state: 'idle' | 'walk' | 'attack' | 'death'
 *   - phase: normalized 0..1 progress within the current animation cycle
 *   - facing: 1 (right) or -1 (left)
 *   - time: elapsed seconds (for cape/banner flutter)
 *   - buffed: boolean (inside Commander golden aura)
 *   - flash: 0..1 hit-flash intensity
 *   - scale: additional scale multiplier (default 1)
 */
export function drawUnit(ctx, type, x, y, opts = {}) {
  const meta = UNIT_TYPES[type] || UNIT_TYPES.defender_shieldbearer;
  const {
    state = 'idle',
    phase = 0,
    facing = 1,
    time = 0,
    buffed = false,
    flash = 0,
    scale = 1,
  } = opts;

  const s = meta.baseScale * scale;
  ctx.save();
  ctx.translate(x, y);

  // Golden aura shimmer underfoot if buffed
  if (buffed && state !== 'death') {
    const glow = 0.45 + 0.25 * Math.sin(time * 6);
    ctx.strokeStyle = `rgba(252, 218, 102, ${glow.toFixed(2)})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 1, 11 * s, 6 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.scale(facing * s, s);

  // Death transformation (stagger -> drop -> lie flat)
  if (state === 'death') {
    const p = Math.max(0, Math.min(1, phase));
    const fall = easeOutCubic(p);
    drawShadow(ctx, 9 + fall * 5, 4.5 + fall * 1.5, 0.24);
    ctx.translate(fall * -5, -fall * 2);
    ctx.rotate(-fall * (Math.PI * 0.48));
    ctx.globalAlpha = p > 0.85 ? Math.max(0.25, 1 - (p - 0.85) * 4) : 1;
  } else {
    drawShadow(ctx, 8.5, 4.2, 0.28);
  }

  // Kinematics
  const isWalk = state === 'walk';
  const isAtk = state === 'attack';
  const idleBob = state === 'idle' ? Math.sin(phase * Math.PI * 2) * 0.9 : 0;
  const stride = isWalk ? Math.sin(phase * Math.PI * 2) : 0;
  const walkBob = isWalk ? Math.abs(Math.cos(phase * Math.PI * 2)) * -1.8 : 0;
  const lungeX = isAtk ? Math.sin(phase * Math.PI) * 3.5 : 0;
  const bodyY = -4 + idleBob + walkBob;

  ctx.translate(lungeX, 0);

  // Boots
  if (state !== 'death') {
    drawBoots(ctx, stride);
  } else {
    drawBoots(ctx, 0.2);
  }

  // Attack curve helper: windup (0..0.35), strike (0.35..0.62), recover (0.62..1)
  let swingAngle = 0.25;
  let slashAlpha = 0;
  if (isAtk) {
    if (phase < 0.35) {
      swingAngle = 0.25 - (phase / 0.35) * 1.55;
    } else if (phase < 0.62) {
      const t = (phase - 0.35) / 0.27;
      swingAngle = -1.3 + easeOutCubic(t) * 2.2;
      slashAlpha = 0.72 * (1 - t);
    } else {
      const t = (phase - 0.62) / 0.38;
      swingAngle = 0.9 - t * 0.65;
    }
  }

  // Per-unit body + gear rendering
  switch (type) {
    case 'defender_commander': {
      // Billowing blue cape behind torso
      const flutter = Math.sin(time * 6 + phase * 6) * 2.2;
      ctx.fillStyle = '#255299';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-5, bodyY - 11);
      ctx.quadraticCurveTo(-14, bodyY - 6 + flutter, -13, bodyY + 1 + flutter * 0.5);
      ctx.lineTo(-4, bodyY - 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Tall blue & gold banner staff in far hand
      const bannerLift = isAtk ? -Math.sin(phase * Math.PI) * 5 : 0;
      const bx = 7;
      const by = bodyY - 4 + bannerLift;
      ctx.strokeStyle = '#5a3d20';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx, by + 6);
      ctx.lineTo(bx, by - 25);
      ctx.stroke();
      // Fluttering gold-trimmed flag
      const fw = Math.sin(time * 7) * 2.5;
      ctx.fillStyle = '#2a62b8';
      ctx.strokeStyle = '#e5bd52';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(bx + 1, by - 24);
      ctx.quadraticCurveTo(bx + 9, by - 26 + fw, bx + 18, by - 21 - fw * 0.5);
      ctx.lineTo(bx + 14, by - 17);
      ctx.lineTo(bx + 18, by - 13 - fw * 0.5);
      ctx.quadraticCurveTo(bx + 9, by - 15 + fw, bx + 1, by - 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Spearhead finial
      ctx.fillStyle = '#dce2e8';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(bx, by - 29);
      ctx.lineTo(bx - 2, by - 24);
      ctx.lineTo(bx + 2, by - 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      drawTorso(ctx, bodyY, 13.5, 12.5, '#9ea6ae', '#e5bd52');
      drawSword(ctx, -4, bodyY - 5, swingAngle + 0.25, 16, slashAlpha);
      drawHelmetHead(ctx, bodyY - 15.5, 'commander');
      break;
    }

    case 'defender_shieldbearer': {
      drawTorso(ctx, bodyY, 12.5, 11.5, '#2f65b4', '#8e97a0');
      drawSword(ctx, -3, bodyY - 5, swingAngle + 0.2, 13.5, slashAlpha);
      drawRoundShield(ctx, 6.5, bodyY - 6, 7.2, '#2d62b3', '#a6adb5');
      drawHelmetHead(ctx, bodyY - 14.5, 'kettle');
      break;
    }

    case 'defender_longbowman': {
      // Back quiver
      ctx.fillStyle = '#6a4626';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.save();
      ctx.translate(-5.5, bodyY - 10);
      ctx.rotate(-0.42);
      ctx.fillRect(-2.5, -5, 5, 9);
      ctx.strokeRect(-2.5, -5, 5, 9);
      ctx.restore();

      drawTorso(ctx, bodyY, 11.5, 11.5, '#2e63b0', '#7098d4');
      const drawAmt = isAtk ? (phase < 0.65 ? phase / 0.65 : Math.max(0, 1 - (phase - 0.65) * 4)) : 0;
      drawBowWeapon(ctx, 5.5, bodyY - 7, drawAmt, 17);
      drawHelmetHead(ctx, bodyY - 14.5, 'hood', { hoodColor: '#2d61ad' });
      break;
    }

    case 'defender_crossbowman': {
      drawTorso(ctx, bodyY, 12, 11.5, '#2a589c', '#5b728f');
      const recoil = isAtk && phase >= 0.32 && phase <= 0.55 ? Math.sin(((phase - 0.32) / 0.23) * Math.PI) : 0;
      const loaded = !isAtk || phase < 0.35 || phase > 0.85;
      drawCrossbowWeapon(ctx, 4.5, bodyY - 6.5, recoil, loaded);
      drawHelmetHead(ctx, bodyY - 14.5, 'skullcap');
      break;
    }

    case 'defender_halberdier': {
      drawTorso(ctx, bodyY, 14, 12.5, '#9ea6ae', '#2e62b2');
      // Heavy halberd polearm
      ctx.save();
      ctx.translate(0, bodyY - 7);
      ctx.rotate(isAtk ? swingAngle - 0.25 : -0.45 + idleBob * 0.04);
      if (slashAlpha > 0.05) {
        ctx.strokeStyle = `rgba(255, 188, 72, ${(slashAlpha * 0.85).toFixed(2)})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 21, -0.7, 0.5);
        ctx.stroke();
      }
      ctx.strokeStyle = '#5c3c20';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-11, 0);
      ctx.lineTo(17, 0);
      ctx.stroke();
      // Halberd axe blade + spike
      ctx.fillStyle = '#d4dce2';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(11, -1);
      ctx.lineTo(17, -6.5);
      ctx.quadraticCurveTo(19, -1.5, 16, 4.5);
      ctx.lineTo(11, 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Tip spike
      ctx.beginPath();
      ctx.moveTo(16, -1.2);
      ctx.lineTo(22, 0);
      ctx.lineTo(16, 1.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Iron boiling-oil cauldron carried at hip
      ctx.fillStyle = '#38322e';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(6.5, bodyY - 3, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.ellipse(6.5, bodyY - 5, 2.7, 1.2, 0, 0, Math.PI * 2);
      ctx.fill();

      drawHelmetHead(ctx, bodyY - 15, 'visor');
      break;
    }

    case 'defender_mason': {
      drawTorso(ctx, bodyY, 12, 11.5, '#3b6ea5', null);
      // Brown leather apron
      ctx.fillStyle = '#7b5536';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.fillRect(-4.2, bodyY - 8.5, 8.4, 8.5);
      ctx.strokeRect(-4.2, bodyY - 8.5, 8.4, 8.5);

      // Stone mallet (swings down firmly during repair/attack)
      ctx.save();
      ctx.translate(-4.5, bodyY - 8);
      ctx.rotate(isAtk ? swingAngle - 0.5 : -0.7 + idleBob * 0.06);
      ctx.strokeStyle = '#684424';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.lineTo(0, -10);
      ctx.stroke();
      ctx.fillStyle = '#8b9299';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.fillRect(-4.2, -13.5, 8.4, 4.6);
      ctx.strokeRect(-4.2, -13.5, 8.4, 4.6);
      ctx.restore();

      // Trowel in off hand
      ctx.fillStyle = '#cfd6dc';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(5, bodyY - 5);
      ctx.lineTo(10.5, bodyY - 3);
      ctx.lineTo(6.5, bodyY - 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      drawHelmetHead(ctx, bodyY - 14.5, 'bandana');
      break;
    }

    case 'invader_raider': {
      drawTorso(ctx, bodyY, 12.5, 11.5, '#a8322a', '#6d2520');
      drawSword(ctx, -3, bodyY - 5, swingAngle + 0.2, 13.5, slashAlpha);
      drawRoundShield(ctx, 6.5, bodyY - 6, 7.2, '#9e2b24', '#8e949a');
      drawHelmetHead(ctx, bodyY - 14.5, 'nasal');
      break;
    }

    case 'invader_knight': {
      drawTorso(ctx, bodyY, 14.5, 13, '#6c737b', '#a82c24');
      // Crimson tabard strip
      ctx.fillStyle = '#a82c24';
      ctx.fillRect(-3, bodyY - 10, 6, 10);

      // Heavy Battleaxe
      ctx.save();
      ctx.translate(-3, bodyY - 6);
      ctx.rotate(isAtk ? swingAngle + 0.1 : 0.35);
      if (slashAlpha > 0.05) {
        ctx.strokeStyle = `rgba(255, 220, 200, ${slashAlpha.toFixed(2)})`;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, 17, -0.7, 0.45);
        ctx.stroke();
      }
      ctx.strokeStyle = '#5a3a1e';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-5, 0);
      ctx.lineTo(14, 0);
      ctx.stroke();
      ctx.fillStyle = '#cfd6dc';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(9, -1);
      ctx.lineTo(15, -6.5);
      ctx.quadraticCurveTo(17, 0, 15, 6.5);
      ctx.lineTo(9, 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Iron-rimmed kite/tower shield
      ctx.fillStyle = '#6f5b49';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(3, bodyY - 12);
      ctx.lineTo(11, bodyY - 10);
      ctx.lineTo(10, bodyY - 1);
      ctx.lineTo(6.5, bodyY + 2);
      ctx.lineTo(3, bodyY - 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      drawHelmetHead(ctx, bodyY - 15.5, 'knight');
      break;
    }

    case 'invader_archer': {
      ctx.fillStyle = '#5c3b1e';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.save();
      ctx.translate(-5.5, bodyY - 10);
      ctx.rotate(-0.42);
      ctx.fillRect(-2.5, -5, 5, 9);
      ctx.strokeRect(-2.5, -5, 5, 9);
      ctx.restore();

      drawTorso(ctx, bodyY, 11.5, 11.5, '#9d2d25', '#6b1e19');
      const drawAmt = isAtk ? (phase < 0.65 ? phase / 0.65 : Math.max(0, 1 - (phase - 0.65) * 4)) : 0;
      drawBowWeapon(ctx, 5.5, bodyY - 7, drawAmt, 16);
      drawHelmetHead(ctx, bodyY - 14.5, 'hood', { hoodColor: '#982921' });
      break;
    }
  }

  // Hit-flash tint: soft additive glow centred on the torso.
  // (A source-atop fillRect would stamp a hard white square over the opaque
  // terrain behind the unit — this stays a clean round impact glow.)
  if (flash > 0.05) {
    const a = Math.min(1, flash);
    const grad = ctx.createRadialGradient(0, -14, 1, 0, -14, 19);
    grad.addColorStop(0, `rgba(255, 248, 226, ${(0.5 * a).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(255, 248, 226, 0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, -14, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  ctx.restore();
}

/**
 * Convenience helper to render a crisp unit icon portrait onto HUD recruit cards.
 */
export function drawUnitPortrait(ctx, type, cx, cy, size = 34) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.5, 0, Math.PI * 2);
  ctx.clip();
  drawUnit(ctx, type, cx, cy + size * 0.36, {
    state: 'idle',
    phase: 0,
    facing: 1,
    time: 0,
    scale: size / 32,
  });
  ctx.restore();
}
