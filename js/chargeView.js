// js/chargeView.js
// Duke Valmont's mark on the field: the course his lances will ride (js/sim/charge.js), under everybody's feet.
import { WORLD_SPEED } from './config.js';

const HALF = 30;
export function drawCourse(ctx, g, t) {
  const C = g.charge;
  if (!C) return;
  const { pts } = C.course, k = Math.min(1, C.t / 0.25), ride = !!C.riders;
  const a = pts[0], b = pts[1], c = pts[2], ang = Math.atan2(b.y - a.y, b.x - a.x), L = Math.hypot(b.x - a.x, b.y - a.y), full = L + Math.hypot(c.x - b.x, c.y - b.y);
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(ang);
  ctx.globalAlpha = k;
  ctx.fillStyle = `rgba(176, 51, 40, ${ride ? 0.2 : (0.27 + 0.07 * Math.sin(t * 9)).toFixed(3)})`;
  ctx.fillRect(0, -HALF, full, HALF * 2);
  ctx.strokeStyle = '#a02c22';
  ctx.lineWidth = 2.6;
  ctx.setLineDash([11, 7]);
  ctx.lineDashOffset = -t * 30;
  ctx.beginPath(); ctx.moveTo(0, -HALF); ctx.lineTo(full, -HALF); ctx.lineTo(full, HALF); ctx.lineTo(0, HALF); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#a02c22'; // which way they come
  for (let x = 60 + (t * 90) % 52; x < full - 14; x += 52) {
    ctx.beginPath(); ctx.moveTo(x, -11); ctx.lineTo(x + 15, 0); ctx.lineTo(x, 11); ctx.lineTo(x + 5, 0); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

/** The seconds left, on the course before the gap. */
export function drawCourseCount(ctx, g) {
  const C = g.charge;
  if (!C || C.riders) return;
  const [a, b] = C.course.pts, l = Math.hypot(a.x - b.x, a.y - b.y), f = Math.min(1, C.t / C.go);
  ctx.save();
  ctx.translate(b.x + (a.x - b.x) / l * 66, b.y + (a.y - b.y) / l * 66);
  ctx.beginPath(); ctx.arc(0, 0, 13, 0, 7);
  ctx.fillStyle = '#a02c22'; ctx.fill();
  ctx.lineWidth = 2.4; ctx.strokeStyle = '#17110a'; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 10.2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - f));
  ctx.strokeStyle = '#f5eedb'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = '700 15px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(Math.max(1, Math.ceil((C.go - C.t) / WORLD_SPEED)), 0, 1);
  ctx.restore();
}
