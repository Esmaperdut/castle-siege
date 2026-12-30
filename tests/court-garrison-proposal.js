// Proposal: defending with the Black Court (tests/court-garrison-proposal.html). Two Commanders, the soldiers, and how they play. Not used by the game.
import { drawAnyUnit, bakeAnyCastleBase } from '../js/artStyle.js';
import { wearBlue } from '../js/woodcutArt.js';
import { CASTLES } from '../js/castles.js';
import { drawDrownedDragon } from '../js/drownedArt.js';
import './court-garrison-units.js';

const TAU = Math.PI * 2, INK = '#1d1610', PUR = '#6b2f8f', SOFT = '#4d402c', FW = 730, FH = 360;
const sheet = (id, w, h) => { const c = document.createElement('canvas'); c.id = id; c.width = w; c.height = h; document.body.append(c); const x = c.getContext('2d'); x.fillStyle = '#e7dcc0'; x.fillRect(0, 0, w, h); return x; };
const text = (c, t, x, y, f = '19px', col = INK, al = 'left') => { c.font = f + ' Segoe UI'; c.fillStyle = col; c.textAlign = al; c.fillText(t, x, y); };
/** Whatever `draw` paints round (0, 0), with the attackers' purple turned into the garrison's blue. */
function blued(c, x, y, k, draw) {
  const R = 130, q = 2 * Math.max(1, k), o = document.createElement('canvas'); o.width = o.height = Math.ceil(R * 2 * q); const p = o.getContext('2d'); p.scale(q, q); p.translate(R, R + 40); draw(p); wearBlue(p, o, 'tomb_'); c.drawImage(o, x - R * k, y - (R + 40) * k, R * 2 * k, R * 2 * k);
}
const pose = { state: 'idle', phase: 0, facing: 1, time: 1, seed: 3, scale: 1 };
const ours = (c, t, x, y, k = 1, o = {}) => (t.startsWith('drowned') ? blued(c, x, y, k, (p) => drawAnyUnit(p, t, 0, 0, { ...pose, ...o, scale: 1.0001 })) : (c.save(), c.translate(x, y), c.scale(k, k), drawAnyUnit(c, t, 0, 0, { ...pose, ...o }), c.restore()));
const B = 'drowned_blade', S = 'drowned_spiner', D = 'drowned_dancer', H = 'drowned_headsman', K = 'drowned_drake', R = 'drowned_rest', W = 'bc_wright', Q = 'bc_queen', V = 'bc_warden';
const hit = { state: 'attack', phase: 0.5 };

// ------------------------------------------------------------------ the Commander: two designs
{ const c = sheet('commanders', 1520, 900);
  [[Q, '1. The Merciful Queen', 'She carries two blades. The small one is for the wounded.', 'A fan of blades taller than any head round her: you find her at once in a crowd.'],
    [V, '2. The Black Warden', 'He has never raised his voice, because the helmet is shut.', 'Your banner on his back, a shut helmet with swept blades. More of a soldier, less of a ruler.']].forEach(([id, n, a, b], r) => {
    const Y = 390 + r * 440; text(c, n, 26, Y - 354, 'bold 30px'); text(c, a, 26, Y - 324, '20px', SOFT); text(c, b, 26, Y - 298, '20px', SOFT);
    ours(c, id, 170, Y, 4.2); ours(c, id, 440, Y, 3.4, { state: 'walk', phase: 0.2 }); [0.3, 0.52].forEach((p, i) => ours(c, id, 690 + i * 210, Y, 3.4, { state: 'attack', phase: p }));
    c.save(); c.beginPath(); c.rect(1080, Y - 250, 414, 262); c.clip(); c.fillStyle = '#bfa97c'; c.fillRect(1080, Y - 250, 414, 262); c.translate(1287, Y - 86); c.scale(1.5, 1.5); c.strokeStyle = 'rgba(250,222,126,.95)'; c.lineWidth = 1.8; c.beginPath(); c.ellipse(0, 0, 96, 60, 0, 0, TAU); c.stroke();
    [[-58, -20, B], [-92, 10, S], [44, -26, D], [-36, 30, B], [82, 6, H], [46, 38, S], [-14, -44, H], [12, 50, D], [100, -34, B], [-100, -38, S], [id, 0, 4]].map((u) => (typeof u[0] === 'string' ? [u[1], u[2], u[0]] : u)).sort((p, q) => p[1] - q[1]).forEach(([x, y, t], i) => ours(c, t, x, y, 1, { seed: i, facing: x > 60 ? -1 : 1 })); c.restore(); c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(1080, Y - 250, 414, 262); text(c, 'in the game, among the soldiers', 1287, Y + 36, '17px', SOFT, 'center');
  });
}

// ------------------------------------------------------------------ the soldiers
{ const c = sheet('soldiers', 1520, 800); text(c, 'The soldiers', 26, 52, 'bold 30px'); text(c, 'About three quarters of the health of other armies\' men, and harder blows. Prices are a first guess: I set them by matches once built.', 26, 82, '20px', SOFT);
  const L = [[B, 'Spite Blade', '40', 'The line', ['Strikes hard and fast.', 'One good blow drops him.'], 2.5], [S, 'Barb Bow', '55', 'Poisons', ['Each barb hurts for four', 'more seconds.'], 2.5], [D, 'Knife Dancer', '75', 'Wounds four at once', ['Her spin cuts all round her.', 'Arrows stop her.'], 2.5], [H, 'Headsman', '95', 'Finishes', ['Whoever his blow leaves with', 'under a third, he finishes.'], 2.3],
    [K, 'Drake Rider', '150', 'Yard, and climbs', ['The only yard soldier who', 'gets up to the walls.'], 2.1], [R, 'Court Dragon', '320', 'Yard, and flies', ['Flies along the wall where', 'your Commander stands.'], 1.9], [W, 'Thorn Wright', '150', 'Builder', ['Gaps he closes have thorns', 'that hurt whoever strikes.'], 2.5]];
  L.forEach(([t, n, g, role, d, k], i) => { const row = i < 4 ? 0 : 1, w = row ? 480 : 366, X = 26 + (row ? i - 4 : i) * w + 0, Y = 262 + row * 380, cx = X + (row ? 190 : 130); ours(c, t, cx, Y, k); ours(c, t, X + (row ? 380 : 270), Y, 1, { facing: -1 }); text(c, n, X, Y + 46, 'bold 25px'); text(c, g + ' gold', X + c.measureText(n).width + 14, Y + 46, 'bold 20px', '#8a5a00'); text(c, role, X, Y + 74, 'bold 20px', PUR); d.forEach((s, j) => text(c, s, X, Y + 102 + j * 25, '20px', SOFT)); });
}

// ------------------------------------------------------------------ how they play
const base = bakeAnyCastleBase(CASTLES.stonekeep, 2);
function step(c, col, row, n, title, line, sx, sy, k, draw) {
  const X = 20 + col * (FW + 20), Y = 20 + row * (FH + 110); c.fillStyle = PUR; c.beginPath(); c.arc(X + 17, Y + 17, 17, 0, TAU); c.fill(); text(c, n, X + 17, Y + 25, 'bold 21px', '#fff', 'center'); text(c, title, X + 44, Y + 26, 'bold 25px'); text(c, line, X, Y + 58, '19px', SOFT);
  c.save(); c.beginPath(); c.rect(X, Y + 70, FW, FH); c.clip(); c.translate(X, Y + 70); c.scale(k, k); c.translate(-sx, -sy); c.drawImage(base.canvas || base, 0, 0, 1280, 720); const L = [], s = { c, at: (z, f) => L.push([z, f]) };
  const bar = (x, y, f, aura) => L.push([970, () => { c.fillStyle = '#17110a'; c.fillRect(x - 13, y - 1.5, 26, 6); c.fillStyle = aura ? '#b57bd4' : '#5b2a2a'; c.fillRect(x - 12, y - 0.5, 8, 4); c.fillStyle = '#d8323c'; c.fillRect(x - 12, y - 0.5, 24 * f, 4); if (aura) { c.fillStyle = '#b57bd4'; c.fillRect(x - 12, y - 0.5, 24 * Math.min(f, 1 / 3), 4); c.fillStyle = '#fff'; c.fillRect(x - 4.4, y - 2.5, 1.2, 8); } }]);
  s.foe = (t, x, y, f, aura, o = {}) => { L.push([o.z ?? y, () => drawAnyUnit(c, t, x, y, { state: 'walk', phase: ((x * 7 + y * 3) % 10) / 10, facing: 1, time: 2, seed: x | 0, scale: 1, ...o })]); if (f) bar(x, y - 45, f, aura); };
  s.us = (t, x, y, o = {}) => L.push([o.z ?? y, () => ours(c, t, x, y, 1, { time: 2, seed: x | 0, ...o })]);
  s.bar = (x, y, f) => bar(x, y - 50, f, false);
  s.lead = (x, y, o = {}) => { L.push([-2, () => { c.strokeStyle = 'rgba(250,222,126,.95)'; c.lineWidth = 2; c.setLineDash([7, 5]); c.fillStyle = 'rgba(132,64,168,.16)'; c.beginPath(); c.ellipse(x, y - 4, 105, 66, 0, 0, TAU); c.fill(); c.stroke(); c.setLineDash([]); }]); L.push([y, () => ours(c, Q, x, y, 1, { time: 2, ...o })]); };
  s.mercy = (t, x, y) => { L.push([y, () => { c.save(); c.translate(x, y); c.rotate(-0.9); c.globalAlpha = 0.75; drawAnyUnit(c, t, 0, 0, { ...pose, facing: 1 }); c.restore(); }]); L.push([975, () => { c.save(); c.translate(x, y - 26); for (const [r, col] of [[15, INK], [12, '#f3e4ff']]) { c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, q = i % 2 ? r * 0.26 : r * (i === 4 ? 1.35 : 1); c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.fillStyle = col; c.fill(); } c.restore(); }]); };
  s.poison = (x, y) => L.push([y + 1, () => { for (const [a, b, r] of [[-7, -24, 3], [6, -30, 4], [1, -38, 2.6]]) { c.beginPath(); c.arc(x + a, y + b, r, 0, TAU); c.fillStyle = '#a988c9'; c.fill(); c.strokeStyle = '#4b3560'; c.lineWidth = 1.2; c.stroke(); } }]);
  s.shot = (x0, y0, x1, y1, f = 0.6) => L.push([950, () => { c.save(); c.translate(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f); c.rotate(Math.atan2(y1 - y0, x1 - x0)); c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(-9, 0); c.lineTo(5, 0); c.stroke(); c.fillStyle = PUR; c.beginPath(); c.moveTo(9, 0); c.lineTo(2, -3.4); c.lineTo(2, 3.4); c.fill(); c.restore(); }]);
  s.go = (x0, y0, x1, y1, bend = 0) => L.push([960, () => { const mx = (x0 + x1) / 2 + bend, my = (y0 + y1) / 2, a = Math.atan2(y1 - my, x1 - mx); c.save(); c.lineCap = 'round'; for (const [w, q] of [[7, INK], [4, '#ffd866']]) { c.strokeStyle = q; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(mx, my, x1, y1); c.stroke(); } c.translate(x1, y1); c.rotate(a); c.beginPath(); c.moveTo(13, 0); c.lineTo(-3, -9); c.lineTo(-3, 9); c.closePath(); c.fillStyle = '#ffd866'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); c.restore(); }]);
  s.tag = (t, x, y, col = INK) => L.push([990, () => { c.font = 'bold 12px Segoe UI'; const w = c.measureText(t).width + 12; c.fillStyle = '#fffaf0'; c.strokeStyle = col; c.lineWidth = 1.5; c.beginPath(); c.roundRect(x - w / 2, y - 13, w, 19, 5); c.fill(); c.stroke(); c.fillStyle = col; c.textAlign = 'center'; c.fillText(t, x, y + 1); }]);
  s.ladder = (x, y0, y1) => L.push([y1 - 40, () => { for (const [w, q] of [[5, INK], [2.6, '#9a7040']]) { c.strokeStyle = q; c.lineWidth = w; for (const e of [-6, 6]) { c.beginPath(); c.moveTo(x + e, y0); c.lineTo(x + e, y1); c.stroke(); } for (let y = y0 + 6; y < y1; y += 9) { c.beginPath(); c.moveTo(x - 6, y); c.lineTo(x + 6, y); c.stroke(); } } }]);
  draw(s); L.sort((a, b) => a[0] - b[0]).forEach((e) => e[1]()); c.restore(); c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(X, Y + 70, FW, FH);
}
const OB = 'ork_boyz', OS = 'ork_savage', OK = 'ork_black', OG = 'ork_forest_goblin';
{ const c = sheet('plays', 1520, 1430);
  step(c, 0, 0, '1', 'Mercy: near your Commander, the wounded die', 'Any enemy in the circle who falls under a third of his health dies at once', 470, 60, 1.6, (s) => {
    s.lead(640, 196, { ...hit, facing: 1 }); s.ladder(600, 116, 166); s.ladder(716, 116, 166);
    s.foe(OS, 672, 196, 0.62, true, { state: 'attack', facing: -1 }); s.foe(OB, 602, 180, 0.8, true, { state: 'attack', facing: -1 }); s.mercy(OB, 700, 206); s.mercy(OS, 566, 208); s.foe(OB, 717, 182, 0.42, true, { facing: -1 });
    s.us(B, 546, 192, { ...hit }); s.us(S, 506, 190, hit); s.us(D, 760, 198, { ...hit, facing: -1 }); s.us(S, 812, 190, { ...hit, facing: -1 }); s.foe(OB, 600, 112, 0.9, true); s.foe(OB, 716, 114); s.foe(OS, 660, 110); s.foe(OB, 770, 108); s.foe(OB, 540, 110); s.tag('under a third: dead', 690, 236, PUR); });
  step(c, 1, 0, '2', 'Your soldiers wound many, not one', 'Poisoned barbs, a spin that cuts four. Alone they leave half-dead enemies everywhere', 470, 60, 1.6, (s) => {
    for (const [x, y, f] of [[540, 118, 0.5], [580, 100, 0.4], [620, 120, 0.3], [662, 102, 0.45], [704, 120, 0.35], [746, 104, 0.5]]) { s.foe(x % 3 ? OB : OS, x, y, f, false); s.poison(x, y); } for (const [x, tx] of [[520, 580], [566, 620], [612, 662], [800, 746]]) { s.us(S, x, 190, { ...hit, facing: tx < x ? -1 : 1 }); s.shot(x, 168, tx, 96); }
    s.us(D, 706, 200, { state: 'attack', phase: 0.45 }); s.foe(OB, 680, 188, 0.4, false, { state: 'attack' }); s.foe(OS, 732, 188, 0.45, false, { state: 'attack', facing: -1 }); s.foe(OB, 690, 214, 0.5, false, { state: 'attack' }); s.foe(OB, 736, 212, 0.36, false, { state: 'attack', facing: -1 }); });
  step(c, 0, 1, '3', 'So you walk her to where the wounded are', 'Two walls of half-dead enemies, one Commander. Elsewhere, Headsmen finish', 330, 130, 1.27, (s) => {
    s.lead(700, 288, { state: 'walk', phase: 0.2 }); s.go(724, 262, 760, 214, 10); s.go(664, 290, 500, 300, 0); s.tag('here?', 770, 244); s.tag('or here?', 560, 322);
    for (const [x, y, f] of [[640, 186, 0.36], [676, 204, 0.5], [710, 184, 0.4], [748, 200, 0.34], [782, 184, 0.45]]) { s.foe(x % 2 ? OS : OB, x, y, f, false, { state: 'attack', facing: x > 700 ? 1 : -1 }); s.poison(x, y); } s.us(D, 810, 200, { ...hit, facing: -1 }); s.us(B, 612, 196, hit); s.us(S, 560, 190);
    for (const [x, y, f] of [[424, 300, 0.4], [412, 334, 0.5], [434, 356, 0.36]]) { s.foe(OB, x, y, f, false, { state: 'attack' }); s.poison(x, y); } s.us(H, 440, 268, { state: 'attack', phase: 0.55, facing: -1 }); s.mercy(OB, 408, 262); s.us(B, 432, 388, { ...hit, facing: -1 }); s.us(S, 424, 236); });
  step(c, 1, 1, '4', 'Her Dragon flies along the wall she stands on', 'Every 30 seconds it poisons everybody at the foot of that wall. It never leaves the castle', 330, 60, 1.27, (s) => {
    s.lead(560, 204, {}); s.us(S, 700, 192, hit); s.us(S, 800, 190, hit); s.us(B, 470, 196); s.at(900, () => { blued(s.c, 676, 212, 1.12, (p) => drawDrownedDragon(p, 0, 0, { h: 48, facing: 1, time: 1.2, glide: 0.4 })); });
    s.at(890, () => { for (let i = 0; i < 26; i++) { const t = (i * 0.382) % 1, x = 716 - t * 26 + Math.sin(i * 5) * 16, y = 158 - t * 52, r = 4 + t * 9; s.c.beginPath(); s.c.arc(x, y, r + 1.2, 0, TAU); s.c.fillStyle = '#4b3560'; s.c.fill(); } for (let i = 0; i < 26; i++) { const t = (i * 0.382) % 1, x = 716 - t * 26 + Math.sin(i * 5) * 16, y = 158 - t * 52, r = 4 + t * 9; s.c.beginPath(); s.c.arc(x, y, r, 0, TAU); s.c.fillStyle = '#a988c9'; s.c.fill(); } });
    for (let i = 0; i < 15; i++) { const x = 420 + i * 31, y = 96 + (i % 3) * 17, p = x < 700; s.foe([OB, OS, OB, OK][i % 4], x, y, p ? (Math.abs(x - 560) < 90 ? 0.38 : 0.5) : 0, Math.abs(x - 560) < 90); if (p) s.poison(x, y); } s.go(440, 262, 830, 262); s.tag('its flight, inside your castle', 640, 290); });
  step(c, 0, 2, '5', 'The Drake climbs to a wall she is not on', 'He waits in the yard. When enemies hold a wall without her, he runs straight up to it', 470, 330, 1.6, (s) => {
    s.at(800, () => { s.c.save(); s.c.translate(660, 494); s.c.rotate(1.15); ours(s.c, K, 0, 10, 1, { state: 'walk', phase: 0.3 }); s.c.restore(); }); s.go(580, 440, 640, 474, 10); s.us(K, 545, 452, { state: 'walk', phase: 0.6 });
    s.foe(OS, 716, 536, 0.6, false, { state: 'attack', facing: 1 }); s.foe(OB, 748, 524, 0.8, false, { state: 'attack' }); s.foe(OB, 632, 542, 0.5, false, { state: 'attack', facing: -1 }); s.us(B, 780, 538, { ...hit, facing: -1 }); s.us(S, 560, 532, { ...hit }); s.us(H, 600, 540, hit); s.tag('no stairs needed', 712, 462); });
  step(c, 1, 2, '6', 'What he mends, bites', 'Until a gap is stone again, whoever strikes its thorns is hurt. In her circle, that kills', 470, 60, 1.6, (s) => {
    s.at(150, () => { const q = s.c; q.fillStyle = '#c2b088'; q.beginPath(); [[584, 152], [700, 152], [694, 224], [592, 224]].forEach((p, i) => q[i ? 'lineTo' : 'moveTo'](...p)); q.fill(); q.strokeStyle = INK; q.lineWidth = 2.2; q.stroke(); for (let i = 0; i < 8; i++) { q.fillStyle = i % 2 ? '#8a6238' : '#75512c'; q.beginPath(); q.rect(588 + i * 13.6, 162 + (i % 3) * 3, 12.4, 48); q.fill(); q.stroke(); } q.fillStyle = '#5d4126'; for (const y of [178, 198]) { q.beginPath(); q.rect(586, y, 110, 7); q.fill(); q.stroke(); }
      for (let i = 0; i < 10; i++) { const x = 592 + i * 11; q.fillStyle = '#6d6580'; q.beginPath(); q.moveTo(x - 3.6, 176); q.lineTo(x + (i % 2 ? 4 : -4), 140 - (i % 3) * 4); q.lineTo(x + 3.6, 176); q.closePath(); q.fill(); q.stroke(); } });
    for (const [x, y, f] of [[606, 136, 0.7], [640, 130, 0.45], [676, 136, 0.55]]) s.foe(x === 640 ? OK : OB, x, y, f, false, { state: 'attack', phase: 0.5, z: 149 }); s.foe(OB, 575, 112); s.foe(OS, 622, 98); s.foe(OB, 666, 96); s.foe(OB, 716, 110); s.us(W, 628, 250, { ...hit, z: 250 }); s.us(B, 676, 254); s.us(B, 590, 256); s.us(S, 540, 192, hit); s.us(S, 744, 192, { ...hit, facing: -1 }); s.shot(740, 168, 690, 110); s.shot(545, 168, 610, 104); });
}
