// js/tombView.js
// What the Patient Dynasty leaves on the field besides its soldiers and engines: the fallen who wait, moving
// earth over a Grave Beetle, blocks and the Great Ramp, souls, and the Collector under his white flag.
import { drawAnyUnit } from './artStyle.js';
import { WOODCUT_KIT } from './woodcutArt.js';
import { soul, LACQ, SAND, SAND_L } from './tombArt.js';
import { burrow, pit } from './tombSiegeArt.js';
import { RAMP_W } from './sim/ramp.js';
import { ready } from './sim/tomb.js';
import { WAITS } from './sim/rent.js';
import { WALL_FACE_H, WORLD_W, WORLD_H } from './castles.js';
import { clamp } from './utils.js';

const { TAU, A_INK, seg, aFill, aHatch, aLimb } = WOODCUT_KIT;
const BRICK = '#c98a55', BRICK_D = '#8f5c33', BRICK_L = '#ecc08c';
const lerp = (a, b, k) => a + (b - a) * k;

/** A block of mud brick, its middle at (x, y). */
export function block(ctx, x, y) {
  aFill(ctx, [x - 7, y - 7, x + 7, y - 7.6, x + 7.6, y + 1, x - 6.6, y + 1.4], SAND, 1.5);
  seg(ctx, x - 5, y - 5.4, x + 5, y - 5.8, 1.4, SAND_L, 'butt');
}
/** ... and those he has in his arms, over his head. */
export function load(ctx, u) {
  if (u.block > 1) for (let i = 0; i < u.block; i++) block(ctx, u.x - 8 + (i % 3) * 15 - (i > 2 ? -7 : 0), u.y - 92 - (i > 2 ? 8 : 0));
  else block(ctx, u.x + 1, u.y - 33);
}

/**
 * The ramp, k (0 to 1) of it built. It grows from its foot, a full slope at every stage: what is still
 * missing is its height. Seen as the castle is: a slope up to a south wall shows its face, one up to a side
 * wall its flank, one behind a north wall only its top.
 */
function ramp(ctx, r, k) {
  if (k <= 0.01) return;
  const d = { x: (r.edge.x - r.foot.x), y: (r.edge.y - r.foot.y) }, L = Math.hypot(d.x, d.y), ux = d.x / L, uy = d.y / L, s = r.side;
  const len = lerp(L * 0.42, L + 7, k), foot = RAMP_W + 7, top = RAMP_W - 1, n = Math.max(2, Math.round(11 * len / L));
  const w = (v) => lerp(foot, top, v), P = (v, o) => [r.foot.x + ux * len * v + s.x * o, r.foot.y + uy * len * v + s.y * o];
  ctx.save(); ctx.lineJoin = 'round';
  // the shadow at its foot, and for one up to a side wall its flank
  aFill(ctx, [...P(-0.05, -foot - 5), ...P(-0.05, foot + 5), ...P(1, top + 6), ...P(1, -top - 6)], 'rgba(23, 17, 10, 0.26)', 0.1);
  if (ux) {
    const o = s.y > 0 ? 1 : -1, h = WALL_FACE_H * k, a = P(0, o * foot), b = P(1, o * top);
    aFill(ctx, [...a, ...b, b[0], b[1] + h], BRICK_D, 1.6);
    for (let i = 1; i < 4; i++) { const v = 0.35 + i * 0.18, q = P(v, o * w(v)); seg(ctx, q[0], q[1] + h * v * 0.5, b[0], q[1] + h * v * 0.5 + (b[1] - q[1]), 0.9, A_INK, 'butt'); }
  }
  aFill(ctx, [...P(0, -foot), ...P(1, -top), ...P(1, top), ...P(0, foot)], BRICK, 1.9);
  for (let i = 0; i <= n; i++) { // courses, and the joints between bricks
    const v = i / n, a = P(v, -w(v) + 1.4), b = P(v, w(v) - 1.4);
    seg(ctx, a[0], a[1], b[0], b[1], 1.1, A_INK, 'butt');
    if (i < n) for (let j = -2; j <= 2; j++) { const o = (j + (i % 2 ? 0.5 : 0)) * 16; if (Math.abs(o) < w(v) - 5) { const p = P(v, o), q = P(v + 1 / n, o); seg(ctx, p[0], p[1], q[0], q[1], 0.8, BRICK_D, 'butt'); } }
  }
  for (const o of [-1, 1]) aFill(ctx, [...P(0, o * foot), ...P(1, o * top), ...P(1, o * (top - 5)), ...P(0, o * (foot - 6))], BRICK_L, 1.2);
  if (r.state !== 'docked') { // the last course is still being laid
    for (let i = 0; i < 3; i++) { const p = P(1, (i - 1) * 17); block(ctx, p[0], p[1] + 2); }
  }
  ctx.restore();
}

/** What is left of one who waits: the one thing he would not go without, small, flat on the ground. */
function relic(ctx, f, t) {
  const r = (f.id * 7919) % 100 / 100, a = (r - 0.5) * 1.5, s = 0.62;
  ctx.save(); ctx.translate(f.x, f.y); ctx.lineJoin = 'round';
  ctx.fillStyle = `rgba(150, 112, 220, ${(0.30 + 0.12 * Math.sin(t * 3 + f.id)).toFixed(3)})`;
  ctx.beginPath(); ctx.ellipse(0, 1, 8, 3.6, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(23, 17, 10, 0.22)'; ctx.beginPath(); ctx.ellipse(1, 1.6, 6, 2.4, 0, 0, TAU); ctx.fill();
  if (f.type === 'tomb_lidbearer') { ctx.rotate(1.35 + a * 0.5); ctx.scale(0.5, 0.5); aFill(ctx, [-3.4, -14.4, 3.4, -14.4, 6, -11, 7.2, -5, 6, 6.6, 4.2, 12, -4.2, 12, -6, 6.6, -7.2, -5, -6, -11], '#8a76b4', 1.8); aFill(ctx, [-3.4, -12, 3.4, -12, 3.4, -6, -3.4, -6], '#d9b056', 1.2); seg(ctx, 0, -4, 0, 10, 1.6, '#d9b056', 'butt'); }
  else if (f.type === 'tomb_bowman') { ctx.rotate(1.2 + a); ctx.scale(s, s); for (const [w, c] of [[4.4, A_INK], [2.4, '#6d50a4']]) { ctx.beginPath(); [[-4, -13], [0.4, -11], [4.4, -6], [2, 0], [4.4, 6], [0.4, 11], [-4, 13]].forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y)); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.stroke(); } }
  else { // a servant: a knot of his linen
    ctx.rotate(a * 0.6); ctx.scale(s, s);
    aFill(ctx, [-7, 0, -5, -4, 0, -5.6, 5, -4, 7, 0, 3, 2, -4, 2], '#f3ebd3', 1.6); seg(ctx, -5, -2, 4, -4, 1.2, '#b5a274', 'butt'); seg(ctx, -3.4, 0.6, 6, -1.4, 1.2, '#b5a274', 'butt');
    aFill(ctx, [6, -0.6, 11, 1.4, 14, 0.2, 13, 3, 8, 3.4, 4, 1.4], '#f3ebd3', 1.3);
  }
  ctx.restore();
}

/** An Embalmer's rite: the ring fills as it goes on, and in every grave round him somebody reaches for the air. */
function rite(ctx, u, t) {
  const { k, graves } = u._rite, rx = 88, ry = 64;
  ctx.save(); ctx.lineCap = 'round';
  ctx.fillStyle = `rgba(109, 80, 164, ${(0.16 + 0.12 * k + 0.04 * Math.sin(t * 5)).toFixed(3)})`;
  ctx.beginPath(); ctx.ellipse(u.x, u.y, rx, ry, 0, 0, TAU); ctx.fill();
  for (const [w, c, to] of [[7, 'rgba(29, 22, 16, 0.55)', 1], [4, 'rgba(109, 80, 164, 0.55)', 1], [4, '#cbb4ff', k]]) {
    ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(u.x, u.y, rx, ry, 0, -TAU / 4, -TAU / 4 + TAU * to); ctx.stroke();
  }
  graves.forEach((q, i) => {
    const up = clamp((k - i / graves.length * 0.6) / 0.4, 0, 1);
    if (!up) return;
    ctx.fillStyle = '#2a2013'; ctx.beginPath(); ctx.ellipse(q.x, q.y, 4 + 4 * up, 2 + 1.6 * up, 0, 0, TAU); ctx.fill();
    for (const s of [-1, 1]) {
      const h = up * (s > 0 ? 11 : 7), w = Math.sin(t * 6 + i * 2 + s) * 1.6, x = q.x + s * 2.6, y = q.y + 0.6;
      aLimb(ctx, x, y, x + w, y - h, 2.1, '#b3a2cf');
      if (up > 0.4) for (const e of [-0.6, 0, 0.6]) seg(ctx, x + w, y - h, x + w + Math.sin(e) * 3.4, y - h - Math.cos(e) * 3.4, 1.4, A_INK);
    }
  });
  ctx.restore();
}

/** On the ground, under everybody. */
export function drawTombGround(ctx, g, t) {
  for (const h of g.digs) {
    const fade = h.end === null ? 1 : clamp((9 - (g.time - h.end)) / 3, 0, 1);
    ctx.save(); ctx.globalAlpha = fade;
    pit(ctx, h.x0, h.y0, 0.8);
    burrow(ctx, h.x0, h.y0, h.x1, h.y1, h.k, t);
    if (h.end !== null) pit(ctx, h.x1, h.y1, 1);
    ctx.restore();
  }
  for (const r of g.ramps) ramp(ctx, r, r.shown);
  for (const u of g.invaders) if (u._rite) rite(ctx, u, t);
  for (const f of g.fallen) {
    if (!ready(g, f)) continue; // (he is still falling)
    relic(ctx, f, t);
  }
  if (g.blocks) for (const b of g.blocks) for (let i = 0; i < b.n; i++) block(ctx, b.x + (i % 3) * 13 - (b.n > 1 ? 13 : 0), b.y - (i > 2 ? 8 : 0));
}

/** A white flag on a pole behind him. */
function pennon(ctx, x, y, t) {
  aLimb(ctx, x, y, x, y - 50, 1.4, LACQ);
  const w = (i) => Math.sin(t * 4 - i) * i * 0.7;
  aFill(ctx, [x, y - 50, x + 13, y - 49 + w(1), x + 27, y - 46 + w(2), x + 18, y - 41 + w(1.6), x + 27, y - 35 + w(2), x + 12, y - 34 + w(1), x, y - 34], '#fbf7ec', 1.6);
}

/** Those that stand among the units, to be sorted with them: { _ry, paint(ctx, t) }. */
export function tombThings(g, out) {
  for (const s of g.souls) out.push({ _ry: s.y + 1, paint: (ctx, t) => soul(ctx, s.x, s.y - 16 - Math.sin(t * 2 + s.x) * 3, clamp((12 - (g.time - s.at)) / 2, 0, 1), t) });
  for (const e of g.tomb.line) { // on his way home, below the Keep
    const k = (g.time - e.at) / 1.8;
    if (k < 1 && e.from) out.push({ _ry: 2000, paint: (ctx, t) => soul(ctx, lerp(e.from.x, e.door.x, k) + Math.sin(k * 9) * 8, lerp(e.from.y - 14, e.door.y - 8, k) - Math.sin(k * Math.PI) * 26, Math.min(1, (1 - k) * 5), t) });
  }
  const c = g.collector;
  if (!c) return;
  out.push({ _ry: c.y, paint: (ctx, t) => {
    const moves = c.state !== 'waits';
    if (c.facing > 0) pennon(ctx, c.x - 27, c.y - 7, t); else { ctx.save(); ctx.translate(c.x + 27, 0); ctx.scale(-1, 1); pennon(ctx, 0, c.y - 7, t); ctx.restore(); }
    drawAnyUnit(ctx, 'tomb_chariot', c.x, c.y, { state: moves ? 'walk' : 'idle', phase: moves ? c.anim % 1 : 0, facing: c.facing, time: t, seed: 2, scale: 1 });
  } });
  if (c.state !== 'goes') out.push({ _ry: -1, paint: (ctx, t) => mark(ctx, g, c, t) });
}

// ------------------------------------------------------------------ the rent, asked for so that nobody can miss it
/** Over everything else on the field. */
export function drawRent(ctx, g, t) {
  const c = g.collector;
  if (!c) return;
  if (c.state !== 'goes') pointer(ctx, g, c, t);
  demand(ctx, g, c, t);
}
const PAPER = '#fbf3dc', INKY = '#1d1610', RED = '#b3261e', GOLD = '#ffc83a';
const SMALL = { tomb_chariot: [0.42, 42], tomb_colossus: [0.25, 24], tomb_queen: [0.48, 20] }; // how small, and px wide, in the bubble
const text = (ctx, x, y, s, col, size, w = 700) => { ctx.font = `${w} ${size}px "Barlow Condensed", sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = col; ctx.fillText(s, x, y); return ctx.measureText(s).width; };
function coin(ctx, x, y, r) { ctx.fillStyle = GOLD; ctx.strokeStyle = INKY; ctx.lineWidth = r * 0.2; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.stroke(); ctx.lineWidth = r * 0.13; ctx.strokeStyle = '#a86e10'; ctx.beginPath(); ctx.arc(x, y, r * 0.66, 0, TAU); ctx.stroke(); }

/** What he says, in a bubble over him from the moment he drives up till he is gone. */
function demand(ctx, g, c, t) {
  if (c.x < -20 || c.x > WORLD_W + 20 || c.y < -20 || c.y > WORLD_H + 20) return;
  const done = c.state === 'goes', says = c.says || [], width = (s, size, w) => { ctx.font = `${w} ${size}px "Barlow Condensed", sans-serif`; return ctx.measureText(s).width; };
  const W = done ? Math.max(width(says[0], 16, 700), width(says[1], 12.5, 600)) + 24 : 246, H = done ? 46 : 98;
  // where it hides neither the gate nor the wall: over his head and away from the wall, or beside him before a north or south one
  const d = c.seg.approachDir, beside = d === 'up' || d === 'down', hx = c.x - c.facing * 12, hy = c.y - 52;
  const right = c.x + 52 + W < WORLD_W - 330;
  const x = beside ? (right ? c.x + 52 : c.x - 52 - W) : clamp(c.x - W * (d === 'right' ? 0.78 : 0.22), 8, WORLD_W - 8 - W);
  const y = clamp(beside ? c.y - 34 - H / 2 : hy - H - 16, beside ? 8 : 84, WORLD_H - 8 - H);
  const tail = beside ? [[right ? x : x + W, clamp(hy, y + 18, y + H - 18)], [0, 9]] : [[clamp(hx, x + 18, x + W - 18), y + H], [9, 0]];
  ctx.save(); ctx.lineJoin = 'round';
  ctx.fillStyle = 'rgba(23, 17, 10, 0.3)'; ctx.beginPath(); ctx.roundRect(x + 3, y + 4, W, H, 9); ctx.fill();
  ctx.fillStyle = PAPER; ctx.strokeStyle = INKY; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.roundRect(x, y, W, H, 9); ctx.fill(); ctx.stroke();
  const [[tx, ty], [ox, oy]] = tail;
  ctx.beginPath(); ctx.moveTo(tx - ox, ty - oy); ctx.lineTo(hx, hy + 6); ctx.lineTo(tx + ox, ty + oy); ctx.fill(); ctx.stroke();
  ctx.fillRect(tx - (ox ? 7.6 : 2.2), ty - (oy ? 7.6 : 2.2), ox ? 15.2 : 4.4, oy ? 15.2 : 4.4);
  if (done) {
    text(ctx, x + 12, y + 19, says[0], INKY, 16);
    text(ctx, x + 12, y + 36, says[1], c.paid ? '#4c6b1f' : RED, 12.5, 600);
    ctx.restore(); return;
  }
  coin(ctx, x + 22, y + 21, 11);
  text(ctx, x + 40, y + 27, `${c.rent} GOLD, PLEASE`, INKY, 20);
  const short = g.gold < c.rent;
  text(ctx, x + 12, y + 45, short ? `You have ${Math.floor(g.gold)}. I can wait a little.` : 'Send your Commander to the coin to pay.', short ? RED : INKY, 13, 600);
  ctx.strokeStyle = 'rgba(29, 22, 16, 0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 10, y + 52.5); ctx.lineTo(x + W - 10, y + 52.5); ctx.stroke();
  let at = x + 12 + text(ctx, x + 12, y + 74, 'OR SHE SENDS', RED, 13.5) + 7;
  for (const [type, n] of c.sends) {
    if (n > 1 || type !== 'tomb_queen') at += text(ctx, at, y + 74, `${n}`, INKY, 15) + 2;
    const [k, w] = SMALL[type];
    ctx.save(); ctx.translate(at + w / 2 - 2, y + 80); ctx.scale(k, k); drawAnyUnit(ctx, type, 0, 0, { state: 'idle', phase: 0, facing: 1, time: 0, seed: 1, scale: 1 }); ctx.restore();
    at += w + 5;
  }
  // how long he still waits
  const left = c.state === 'waits' ? 1 - c.t / WAITS : 1;
  ctx.fillStyle = 'rgba(29, 22, 16, 0.2)'; ctx.beginPath(); ctx.roundRect(x + 10, y + H - 11, W - 20, 5, 2.5); ctx.fill();
  ctx.fillStyle = left < 0.34 ? RED : '#6a3fb0'; ctx.beginPath(); ctx.roundRect(x + 10, y + H - 11, Math.max(5, (W - 20) * left), 5, 2.5); ctx.fill();
  ctx.restore();
}

/** The coin on the gate: here he pays. It fills while he stands on it. */
function mark(ctx, g, c, t) {
  const { x, y } = c.pays, k = 1 + 0.06 * Math.sin(t * 5);
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k * 0.62);
  ctx.fillStyle = 'rgba(255, 200, 58, 0.34)'; ctx.beginPath(); ctx.arc(0, 0, 42, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255, 200, 58, 0.55)'; ctx.strokeStyle = INKY; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, 30, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.arc(0, 0, 30, 0, TAU); ctx.stroke();
  if (c.ring > 0) { ctx.fillStyle = GOLD; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 29, -Math.PI / 2, -Math.PI / 2 + TAU * c.ring); ctx.fill(); }
  ctx.restore();
}
// The arrow by the Commander is there to be noticed, not to nag one who won't pay: 3 seconds at normal speed
// (one to see it, one to read where it points, one to look there), from when he could first pay, and once.
const SHOWN = 2.1, FADE = 0.35; // game seconds
const since = new WeakMap(); // the Collector -> when it first showed
/** Over that coin an arrow, and beside the Commander, for a moment, another that shows him the way. */
function pointer(ctx, g, c, t) {
  const u = g.commander, p = c.pays, far = Math.hypot(p.x - u.x, p.y - u.y), hop = Math.abs(Math.sin(t * 4)) * 6;
  const arrow = (x, y, a, k) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(k, k); ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-1, -11); ctx.lineTo(-1, -5); ctx.lineTo(-13, -5); ctx.lineTo(-13, 5); ctx.lineTo(-1, 5); ctx.lineTo(-1, 11); ctx.closePath(); ctx.fillStyle = GOLD; ctx.strokeStyle = INKY; ctx.lineWidth = 2.6; ctx.lineJoin = 'round'; ctx.fill(); ctx.stroke(); ctx.restore(); };
  if (far > 34) arrow(p.x, p.y - 34 - hop, Math.PI / 2, 1);
  if (!since.has(c)) { if (u.dead || g.gold < c.rent) return; since.set(c, g.time); }
  const left = since.get(c) + SHOWN - g.time;
  if (left <= 0 || far < 70 || u.dead) return;
  const a = Math.atan2(p.y - u.y, p.x - u.x), r = 50 + hop * 0.8; // (beside him, on the way there)
  ctx.save(); ctx.globalAlpha = Math.min(1, left / FADE);
  arrow(u.x + Math.cos(a) * r, u.y - 16 + Math.sin(a) * r, a, 1.7);
  coin(ctx, u.x + Math.cos(a) * (r - 4), u.y - 16 + Math.sin(a) * (r - 4), 5.5);
  ctx.restore();
}
