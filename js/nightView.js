// js/nightView.js
// The Black Court's mark on the field: the lane Prince Nerion's dragon will fly down (js/sim/nightflight.js), under everybody's feet.
import { FOLLOW, LOCKED, LANE } from './sim/nightflight.js';
import { realSeconds } from './config.js';

export function drawLane(ctx, g, t) {
  const F = g.flight, L = F && F.lane;
  if (!L) return;
  const set = F.state !== 'follow', w = L.len, k = set ? 1 : Math.min(1, F.t / 0.5);
  ctx.save();
  ctx.translate(L.a.x, L.a.y);
  ctx.rotate(Math.atan2(L.uy, L.ux));
  ctx.globalAlpha = k;
  ctx.fillStyle = `rgba(132, 64, 168, ${set ? (0.4 + 0.08 * Math.sin(t * 9)).toFixed(3) : '0.17'})`;
  ctx.fillRect(0, -LANE, w, LANE * 2);
  ctx.strokeStyle = set ? '#5b2480' : 'rgba(107, 47, 143, 0.85)';
  ctx.lineWidth = set ? 3 : 2;
  if (!set) { ctx.setLineDash([10, 7]); ctx.lineDashOffset = -t * 26; }
  ctx.strokeRect(0, -LANE, w, LANE * 2);
  ctx.setLineDash([]);
  ctx.fillStyle = set ? '#f0dcff' : 'rgba(240, 220, 255, 0.7)'; // which way they come
  for (let x = (t * (set ? 70 : 24)) % 46; x < w - 12; x += 46) {
    ctx.beginPath(); ctx.moveTo(x, -8); ctx.lineTo(x + 11, 0); ctx.lineTo(x, 8); ctx.lineTo(x + 4, 0); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

/** The seconds left, over the Commander: until the lane stops, then until they are there. */
export function drawLaneCount(ctx, g) {
  const F = g.flight;
  if (!F || !F.lane || F.state === 'dive' || g.commander.dead) return;
  const set = F.state === 'locked', left = Math.max(1, Math.ceil(realSeconds((set ? LOCKED : FOLLOW) - F.t))), { x, y } = g.commander;
  ctx.save();
  ctx.translate(x, y - 90); // (clear of what his aura says, on a tower)
  ctx.beginPath(); ctx.arc(0, 0, 12, 0, 7);
  ctx.fillStyle = set ? '#6b2f8f' : '#fffaf0'; ctx.fill();
  ctx.lineWidth = 2.4; ctx.strokeStyle = '#17110a'; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 9.4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - F.t / (set ? LOCKED : FOLLOW)));
  ctx.strokeStyle = set ? '#f0dcff' : '#8440a8'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = set ? '#fff' : '#3b1552'; ctx.font = '700 14px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(left, 0, 1);
  ctx.restore();
}
