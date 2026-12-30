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
    // (along its curve: opts.rise, how much it still climbs over its way)
    ctx.rotate(opts.rise ? Math.atan2(vy - opts.rise, vx) : ang);
    if (kind === 'gravearrow') {
      // Barrow Bowman: a black shaft with a burning green head and a faint trail
      ctx.strokeStyle = 'rgba(140, 240, 170, 0.25)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(6, 0); ctx.stroke();
      ctx.strokeStyle = '#2a2622';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(7, 0); ctx.stroke();
      ctx.fillStyle = '#9cf5b8';
      ctx.shadowColor = '#7dffa8';
      ctx.shadowBlur = 6;
      ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(5.5, -2); ctx.lineTo(5.5, 2); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#d8d0b4';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(-10, -2.3); ctx.moveTo(-7, 0); ctx.lineTo(-10, 2.3); ctx.stroke();
      ctx.restore();
      return;
    }
    if (kind === 'tombarrow') { // long and slow, with a gold head and a violet trail
      ctx.lineCap = 'round';
      for (const [x0, w, c] of [[-20, 3.4, 'rgba(185, 163, 230, 0.42)'], [-9, 3, '#17110a'], [-9, 1.6, '#e9d8a6']]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, 0); ctx.lineTo(8, 0); ctx.stroke(); }
      ctx.fillStyle = '#f0b532'; ctx.strokeStyle = '#17110a'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(6.5, -3); ctx.lineTo(6.5, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      return;
    }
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
