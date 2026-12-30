// Proposals for the Patient Dynasty (tests/dynasty-proposals.html): two Commanders, three warlords, one garrison. Not used by the game.
import { drawAnyUnit, bakeAnyCastleBase } from '../js/artStyle.js';
import { WOODCUT_KIT } from '../js/woodcutArt.js';
import { CASTLES } from '../js/castles.js';
import { soul, LINEN, GOLD_D, VIOLET_L, LACQ, SAND, SAND_L, openEye } from '../js/tombArt.js';
import { drawHourglass, burrow } from '../js/tombSiegeArt.js';
import './dynasty-units.js';

const { TAU, A_INK, seg, aFill, aHatch, aLimb } = WOODCUT_KIT;
const cl = (v) => Math.max(0, Math.min(1, v)), lerp = (a, b, t) => a + (b - a) * t, sm = (v) => { v = cl(v); return v * v * (3 - 2 * v); };
const still = new URLSearchParams(location.search).get('t'), base = bakeAnyCastleBase(CASTLES.stonekeep, 2);
const jobs = [], $ = (id) => document.getElementById(id);
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; c.style.width = w + 'px'; c.style.height = h + 'px'; return c; }
function row(host, title, tag, text, w, h, draw) {
  const a = document.createElement('article'), d = document.createElement('div'), c = canvas(w, h); d.innerHTML = `<h2>${title}</h2>${tag ? `<p class="tag">${tag}</p>` : ''}${text}`; a.append(d, c); $(host).append(a);
  const cx = c.getContext('2d'); jobs.push((t) => { cx.setTransform(2, 0, 0, 2, 0, 0); cx.save(); cx.beginPath(); cx.rect(0, 0, w, h); cx.clip(); draw(cx, t); cx.restore(); });
}
const unit = (cx, type, x, y, o) => drawAnyUnit(cx, type, x, y, { state: 'idle', phase: 0, facing: 1, time: 0, seed: 1, scale: 1, ...o });

// ------------------------------------------------------------------ the Commanders
const MEN = ['tomb_lidbearer', 'tomb_bowman', 'tomb_embalmer', 'tomb_mummy', 'dy_mason', 'tomb_mummy', 'tomb_bowman', 'tomb_lidbearer'], SPOTS = [[-58, -14], [-84, 12], [42, -20], [-34, 26], [74, 8], [40, 30], [-14, -34], [14, 40]];
for (const [id, name, text, fx, fy] of [
  ['dy_unsealed', '1. The Unsealed King', '<p>He slept for four thousand years. Then somebody attacked his house. He got up, and he has brought the coffin, because it is a good coffin.</p><p class="note">The open coffin on his back is taller than any head round him, so you find him at once. He fits your tomb rule best: he is the first who came back out of it.</p>', 40, 78],
  ['dy_regent', '2. The Falcon Regent', '<p>He keeps the throne warm until the king is back. It has been a while.</p><p class="note">Falcon mask, sun disc, folded wings for a cloak and your banner on his spear. Leaner and more of a warrior. In a dense crowd he is a little harder to spot than the king.</p>', 38, 86]]) {
  row('commanders', name, '', text, 884, 320, (cx, t) => {
    cx.fillStyle = '#d9c896'; cx.fillRect(0, 0, 540, 320); const big = (x, o) => { cx.save(); cx.translate(x, 276); cx.scale(3.1, 3.1); unit(cx, id, 0, 0, { time: t, scale: 1.0001, ...o }); cx.restore(); };
    big(96, {}); big(256, { state: 'walk', phase: (t * 0.9) % 1 }); big(436, { state: 'attack', phase: (t / 1.1) % 1 });
    cx.fillStyle = '#bfa97c'; cx.fillRect(546, 0, 338, 320); cx.save(); cx.beginPath(); cx.rect(546, 0, 338, 320); cx.clip(); cx.translate(690, 112); cx.scale(1.5, 1.5); cx.strokeStyle = 'rgba(255, 214, 90, .7)'; cx.lineWidth = 1.4; cx.beginPath(); cx.arc(0, 4, 62, 0, 7); cx.stroke();
    for (const u of [...SPOTS.map(([x, y], i) => ({ type: MEN[i], x, y, i })), { type: id, x: 0, y: 4, i: 1 }].sort((p, q) => p.y - q.y)) unit(cx, u.type, u.x, u.y, { facing: u.x > 20 ? 1 : -1, time: t, seed: u.i }); cx.restore();
    cx.save(); cx.translate(560, 224); cx.fillStyle = '#2c4a63'; cx.fillRect(0, 0, 84, 84); cx.save(); cx.beginPath(); cx.rect(0, 0, 84, 84); cx.clip(); cx.translate(fx, fy + 12); cx.scale(1.75, 1.75); unit(cx, id, 0, 0, { time: 0.6, seed: 3, scale: 1.0001 }); cx.restore(); cx.strokeStyle = '#17110a'; cx.lineWidth = 3; cx.strokeRect(0, 0, 84, 84); cx.restore();
    cx.save(); cx.translate(726, 300); cx.scale(1.5, 1.5); unit(cx, 'defender_commander', 0, 0, { time: t }); unit(cx, id, 62, 0, { time: t }); cx.restore();
  });
}

// ------------------------------------------------------------------ scenes: a piece of Stonekeep, twice the game size
const W = 884, H = 440, Z = 2;
function scene(cx, x, y, draw) { cx.drawImage(base, x * 2, y * 2, W / Z * 2, H / Z * 2, 0, 0, W, H); cx.save(); cx.scale(Z, Z); cx.translate(-x, -y); draw(); cx.restore(); }
/** draws a list of things from back to front */
const layers = (list) => list.sort((a, b) => a[0] - b[0]).forEach(([, f]) => f());
function tag(cx, x, y, s, col = '#ffe9a6', size = 9) { cx.font = `700 ${size}px 'Barlow Condensed', sans-serif`; cx.textAlign = 'center'; const w = cx.measureText(s).width + 9; cx.fillStyle = 'rgba(13, 16, 20, .88)'; cx.beginPath(); cx.roundRect(x - w / 2, y - size, w, size + 5, 3); cx.fill(); cx.fillStyle = col; cx.fillText(s, x, y); }
const rand = (i) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
/** one who lies where he fell; up 0..1: getting to his feet */
const fallen = (cx, type, x, y, i, up, t, f = 1) => { if (up <= 0) { cx.fillStyle = `rgba(109, 80, 164, ${0.2 + 0.1 * Math.sin(t * 3 + i)})`; cx.beginPath(); cx.ellipse(x, y, 13, 5.4, 0, 0, TAU); cx.fill(); } unit(cx, type, x, y, up >= 1 ? { state: 'walk', phase: (t + i * 0.3) % 1, facing: f, time: t, seed: i } : { state: 'death', phase: 0.86 * (1 - up), facing: f, time: t, seed: i }); };

// 1. TIARET at the south gate
function pennon(cx, x, y, t) { aLimb(cx, x, y, x, y - 44, 1.4, LACQ); const w = (i) => Math.sin(t * 4 - i) * i * 0.7; aFill(cx, [x, y - 44, x + 11, y - 43 + w(1), x + 22, y - 40 + w(2), x + 15, y - 36 + w(1.6), x + 22, y - 31 + w(2), x + 10, y - 30 + w(1), x, y - 29], LINEN, 1.4); openEye(cx, x + 8.4, y - 36.6 + w(1), 4); }
row('attack', 'Queen Tiaret', 'The Rent: she attacks your gold', `<p>This hill is hers. Before each of the three big assaults her <b>Collector</b> drives up to one gate under a white flag and names the rent. He waits 12 seconds, and nobody shoots.</p>
<p><b>Pay:</b> stand your Commander on that gate. The gold goes, and the chariots and the Colossus stay at home this time.</p><p><b>Refuse:</b> stay away. You keep the gold, the whole assault comes, and the debt is written down. In the last assault she collects in person, stronger for every bill you left open. Pay them all and she never comes.</p>
<p class="note">Lidbearers in good order, chariots, a Colossus. New for you: every assault is a choice between gold now and men later.</p>`, W, H, (cx, t) => scene(cx, 450, 484, () => {
  const L = []; [[472, 536], [512, 530], [552, 538], [728, 534], [768, 528], [808, 538]].forEach(([x, y], i) => L.push([y, () => unit(cx, ['defender_shieldbearer', 'defender_longbowman', 'defender_crossbowman'][i % 3], x, y, { facing: i < 3 ? 1 : -1, time: t, seed: i })]));
  L.push([529, () => unit(cx, 'defender_commander', 641, 530, { time: t })]);
  L.push([628, () => { unit(cx, 'tomb_chariot', 632, 628, { time: t, seed: 2 }); pennon(cx, 604, 620, t); }]);
  for (let r = 0; r < 2; r++) for (let i = 0; i < 13; i++) { const x = 466 + i * 34 + r * 14, y = 672 + r * 24; L.push([y, () => unit(cx, r || i % 3 ? 'tomb_lidbearer' : 'tomb_bowman', x, y, { facing: x < 640 ? 1 : -1, time: t, seed: i + r * 13 })]); }
  L.push([668, () => unit(cx, 'tomb_colossus', 806, 668, { facing: -1, time: t, seed: 1 })]); layers(L);
  tag(cx, 641, 566, 'RENT: 180 GOLD', '#ffe9a6', 11); cx.strokeStyle = 'rgba(255, 226, 132, .9)'; cx.lineWidth = 2; cx.beginPath(); cx.arc(641, 526, 15, -Math.PI / 2, -Math.PI / 2 + TAU * ((t / 6) % 1)); cx.stroke();
}));

// 2. NEBAMUN: the glass turns
row('attack', 'Nebamun, Keeper of the Hours', 'The Second Time: he attacks your clock', `<p>His <b>Great Hourglass</b> stops far out, where only longbows on the nearest tower can reach it. The sand runs for 45 seconds and you can see it. Then it turns over, and <b>everybody who fell since the last turn gets up where he lies</b>, at half health, once.</p>
<p><b>So it matters where you kill them:</b> those who fell in your yard get up in your yard.</p><p><b>Against it:</b> break the glass and the next one only comes with the next assault. Boiling oil burns those lying below the wall for good.</p>
<p class="note">Mummies in very big numbers, Embalmers, Soul Birds. New for you: a rhythm. Every 45 seconds the field fills up again.</p>`, W, H, (cx, t) => scene(cx, 0, 380, () => {
  const T = still !== null ? 5.62 : t % 9, run = cl(T / 4), turn = sm((T - 4.2) / 0.9), up = cl((T - 5.0) / 1.0), L = [];
  L.push([440, () => drawHourglass(cx, 88, 452, { dir: 'right', run: T > 5.1 ? 0 : run, turn: T > 7.5 ? 0 : turn, lit: sm((T - 4.6) / 0.4) * (1 - sm((T - 7) / 0.6)), time: t })]);
  L.push([470, () => unit(cx, 'dy_keeper', 136, 470, { time: t, state: T > 4 && T < 5.2 ? 'attack' : 'idle', phase: cl((T - 4) / 1.2) })]);
  for (let i = 0; i < 30; i++) { const x = 172 + rand(i) * 212, y = 404 + ((i * 37) % 170) + rand(i + 50) * 10, ty = i % 6 === 2 ? 'tomb_lidbearer' : i % 9 === 4 ? 'tomb_bowman' : 'tomb_mummy'; if (y > 582) continue; L.push([y, () => fallen(cx, ty, x, y, i, cl(up * 1.6 - (x - 170) / 212 * 0.6), t)]); }
  [[424, 520], [410, 548], [430, 420], [428, 460]].forEach(([x, y], i) => L.push([y + 200, () => unit(cx, i < 2 ? 'defender_longbowman' : 'defender_halberdier', x, y, { facing: -1, time: t, seed: i })])); layers(L);
}));

// 3. SENU: the ramp
function ramp(cx, x, k, t) { // against the south wall, its foot at y 648; k 0..1 built
  const top = lerp(646, 562, k), foot = 652, wT = lerp(46, 36, k), wF = 50, n = Math.round(9 * k); aFill(cx, [x - wF - 3, foot, x - wT - 3, 580, x + wT + 3, 580, x + wF + 12, foot + 4], 'rgba(23, 17, 10, 0.25)', 0.1);
  aFill(cx, [x - wF, foot, x - wT, top, x + wT, top, x + wF, foot], '#c98a55', 1.9); aHatch(cx, [x + wT * 0.5, top, x + wT, top, x + wF, foot, x + wF * 0.55, foot], x + wT * 0.6, 2, 0.4);
  for (let i = 0; i <= n; i++) { const u = i / Math.max(1, n), y = lerp(foot - 5, top + 3, u), w = lerp(wF, wT, u) - 1.4; seg(cx, x - w, y, x + w, y, 1.1, A_INK, 'butt'); for (let j = -2; j <= 2; j++) { const X = x + (j + (i % 2 ? 0.5 : 0)) * 15; if (Math.abs(X - x) < w - 3 && i < n) seg(cx, X, y, X, y - (foot - 5 - top - 3) / Math.max(1, n), 0.9, '#8d5a31', 'butt'); } }
  for (const s of [-1, 1]) aFill(cx, [x + s * wF, foot, x + s * wT, top, x + s * (wT - 5), top, x + s * (wF - 6), foot], '#ecc08c', 1.2);
}
const block = (cx, x, y) => { aFill(cx, [x - 7, y - 7, x + 7, y - 7.6, x + 7.6, y + 1, x - 6.6, y + 1.4], SAND, 1.5); seg(cx, x - 5, y - 5.4, x + 5, y - 5.8, 1.4, SAND_L, 'butt'); };
row('attack', 'Senu, the Royal Architect', 'The Great Ramp: he attacks the ground', `<p>He has looked at your wall. He has remarks. He picks one stretch, and his servants carry stone to it, block by block, until there is a <b>ramp, wide enough for four men side by side</b>. Then his whole army walks up onto your wall. A ramp has no ladder to cut down and no gate to hold.</p>
<p><b>Against it:</b> kill the carriers, best with oil. A block stays where it falls and the next one picks it up. When nobody is on it, your <b>mason</b> takes the ramp down again from the top.</p>
<p>Meanwhile <b>Grave Beetles</b> dig under that wall and come up behind it; the moving earth shows where.</p>
<p class="note">Carriers by the dozen, Lidbearers who cover them, a Colossus who carries five blocks at a time. New for you: you have to stop a building site.</p>`, W, H, (cx, t) => scene(cx, 420, 488, () => {
  const L = []; L.push([590, () => ramp(cx, 522, 0.55, t)]); L.push([590, () => ramp(cx, 762, 1, t)]);
  for (let i = 0; i < 9; i++) { const u = (t * 0.05 + i / 9) % 1, x = lerp(440 + (i % 5) * 30, 500 + (i % 3) * 22, u), y = lerp(712, 606, u); L.push([y, () => { unit(cx, 'tomb_mummy', x, y, { state: 'walk', phase: (t * 0.8 + i * 0.37) % 1, time: t, seed: i }); block(cx, x + 1, y - 33); }]); }
  for (let i = 0; i < 11; i++) { const u = (t * 0.045 + i / 11) % 1, x = 762 + ((i * 3) % 4 - 1.5) * lerp(24, 16, u), y = lerp(716, 540, u); L.push([y + (y < 600 ? 60 : 0), () => unit(cx, ['tomb_lidbearer', 'tomb_mummy', 'tomb_lidbearer', 'tomb_bowman'][i % 4], x, y, { state: 'walk', phase: (t * 0.9 + i * 0.29) % 1, time: t, seed: i, facing: i % 2 ? 1 : -1 })]); }
  L.push([660, () => unit(cx, 'dy_architect', 642, 660, { time: t, facing: -1, state: 'attack', phase: 0.4 + 0.1 * Math.sin(t) })]); { const k = (t * 0.12 + 0.4) % 1; L.push([400, () => { burrow(cx, 668, 700, 690, 570, k, t); }]); }
  [[486, 536, 'halberdier'], [548, 540, 'longbowman'], [516, 530, 'mason'], [724, 536, 'shieldbearer'], [802, 540, 'halberdier']].forEach(([x, y, d], i) => L.push([y, () => unit(cx, 'defender_' + d, x, y, { state: i > 2 ? 'attack' : 'idle', phase: (t * 0.9 + i * 0.3) % 1, facing: x > 762 ? -1 : 1, time: t, seed: i })])); layers(L);
  tag(cx, 522, 580, 'RAMP 55%'); tag(cx, 762, 580, 'FINISHED'); tag(cx, 678, 640, 'BEETLE');
}));

// ------------------------------------------------------------------ in your service
row('defend', 'The Tomb', 'You lose time, not men', `<p>A man of yours who falls is not lost. His soul goes home, the tomb below the Keep puts him together, and he walks back to the post you gave him. You never buy the same man twice.</p>
<p><b>The price:</b> the tomb mends one at a time, 8 gold of soldier a second: a Mummy in 3 seconds, a Lidbearer in 9, the Colossus in 45. The rest wait in line. Lose three men and you hardly notice; lose fifteen at once and your walls stand empty for two minutes.</p>
<p>They are also the <b>dearest</b> soldiers in the game, so you start with few.</p>
<p class="note">Different from the Undead Host: there a skeleton gets up once, on the spot. Here everybody comes back every time, but from the Keep, and in line. New for you: you spend on more men, never on new ones, and you must not lose them all at once.</p>`, W, H, (cx, t) => scene(cx, 430, 318, () => {
  const L = []; const Q = ['tomb_lidbearer', 'tomb_bowman', 'tomb_mummy', 'tomb_lidbearer', 'tomb_mummy'];
  aFill(cx, [628, 402, 630, 380, 640, 374, 650, 380, 652, 402], '#1b1622', 1.6); cx.fillStyle = `rgba(185, 163, 230, ${0.4 + 0.2 * Math.sin(t * 3)})`; cx.beginPath(); cx.ellipse(640, 396, 9, 13, 0, 0, TAU); cx.fill();
  const u = (t * 0.12) % 1, wx = lerp(640, 500, u), wy = lerp(408, 470, u); L.push([wy, () => unit(cx, 'tomb_lidbearer', wx, wy, { state: 'walk', phase: (t * 0.9) % 1, facing: -1, time: t })]);
  [[480, 528, 'tomb_lidbearer'], [518, 534, 'tomb_bowman'], [556, 528, 'tomb_lidbearer'], [736, 528, 'tomb_bowman'], [774, 534, 'tomb_lidbearer'], [812, 528, 'tomb_bowman']].forEach(([x, y, k], i) => L.push([y, () => unit(cx, k, x, y, { time: t, seed: i, facing: i < 3 ? 1 : -1, state: i % 2 ? 'attack' : 'idle', phase: (t * 0.6 + i * 0.2) % 1 })]));
  L.push([462, () => unit(cx, 'tomb_colossus', 748, 470, { time: t, facing: -1 })]); L.push([440, () => unit(cx, 'tomb_embalmer', 688, 428, { time: t, facing: -1 })]); L.push([489, () => unit(cx, 'dy_unsealed', 640, 484, { time: t })]);
  L.push([533, () => unit(cx, 'tomb_lidbearer', 600, 532, { state: 'death', phase: 0.8, time: t })]); layers(L);
  const s = (t * 0.25 + 0.4) % 1; soul(cx, lerp(600, 640, s) + Math.sin(s * 9) * 8, lerp(520, 402, s), 1 - sm((s - 0.85) / 0.15), t);
  cx.save(); cx.translate(536, 336); cx.fillStyle = 'rgba(13, 16, 20, .9)'; cx.strokeStyle = GOLD_D; cx.lineWidth = 1.4; cx.beginPath(); cx.roundRect(-94, -12, 140, 50, 4); cx.fill(); cx.stroke(); cx.font = "700 9px 'Barlow Condensed', sans-serif"; cx.textAlign = 'left'; cx.fillStyle = '#ffe9a6'; cx.fillText('THE TOMB', -88, -2); cx.fillStyle = '#b3b8bd'; cx.fillText('5 waiting, 34 s', -50, -2);
  Q.forEach((k, i) => { cx.save(); cx.translate(-78 + i * 27, 32); cx.scale(0.86, 0.86); if (i) cx.globalAlpha = 0.55; unit(cx, k, 0, 0, { time: 0, seed: i }); cx.restore(); }); cx.fillStyle = '#3a3448'; cx.fillRect(-90, 33.6, 24, 2.4); cx.fillStyle = VIOLET_L; cx.fillRect(-90, 33.6, 24 * ((t * 0.12) % 1), 2.4); cx.restore();
}));
const TROOPS = [
  ['tomb_mummy', 'Mummy', 25, 'Weak, and holds on: whoever he grips cannot walk away. In the tomb for only 3 seconds.'],
  ['tomb_lidbearer', 'Lidbearer', 70, 'Your line. The coffin lid stops much of what is shot at him.'],
  ['tomb_bowman', 'Tomb Bowman', 80, 'Slow shots that turn in the air: shields do not stop them.'],
  ['tomb_embalmer', 'Embalmer', 120, 'Stands in the yard. With him the tomb mends half as fast again.'],
  ['tomb_chariot', 'Chariot', 190, 'Yard only. Drives through a whole line of intruders and out on the other side.'],
  ['tomb_colossus', 'Colossus', 360, 'Yard only. Living stone: arrows only chip him. 45 seconds in the tomb, and everybody behind him waits.'],
  ['dy_mason', 'Pyramid Mason (new)', 170, 'Your builder. Slow and thorough, and he comes back like the others.'],
];
{ const tb = document.createElement('table'); tb.innerHTML = '<tr><th></th><th>Garrison</th><th>Gold</th><th>What he does for you</th></tr>'; const k = { tomb_colossus: 0.4, tomb_chariot: 0.56, dy_mason: 0.86, tomb_embalmer: 0.84 };
  for (const [id, name, cost, say] of TROOPS) { const r = document.createElement('tr'), c = document.createElement('td'), cv = canvas(74, 62); c.append(cv); c.style.width = '90px'; r.append(c); r.insertAdjacentHTML('beforeend', `<td>${name}</td><td>${cost}</td><td>${say}</td>`); tb.append(r); const cx = cv.getContext('2d'); jobs.push((t) => { cx.setTransform(2, 0, 0, 2, 0, 0); cx.fillStyle = '#d9c896'; cx.fillRect(0, 0, 74, 62); cx.translate(35, 55); const s = 1.4 * (k[id] || 1); cx.scale(s, s); unit(cx, id, 0, 0, { time: t, scale: 1.0001 }); }); }
  $('defend').append(tb); }

function frame(ms) { const t = still !== null ? +still : ms / 1000; for (const j of jobs) j(t); if (still === null) requestAnimationFrame(frame); }
document.fonts.ready.then(() => requestAnimationFrame(frame));
