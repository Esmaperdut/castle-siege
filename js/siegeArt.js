// js/siegeArt.js
// Siege engine metadata (hit timings) and procedural projectiles (arrows, crossbow bolts,
// boiling oil splash). The engines themselves are drawn by js/siegeEngineArt.js.

export const SIEGE_TYPES = {
  ladder: { id: 'ladder', name: 'Assault Ladder', hitPhase: 0.5 },
  tower:  { id: 'tower',  name: 'Siege Tower',    hitPhase: 0.9 },
  ram:    { id: 'ram',    name: 'Battering Ram',  hitPhase: 0.62 },
};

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
