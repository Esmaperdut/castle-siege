// tests/castle-styles.js: the page of "every army its own castle" (tests/castle-styles.html)
import { drawAnyUnit, bakeAnyCastleBase } from '../js/artStyle.js';
import { getCastle, ownCopy } from '../js/castles.js';
import { standing } from '../js/wholeCastle.js';
import { drawCastleDynamic } from '../js/terrain.js';
import { TERRAIN_KIT } from '../js/woodcutTerrain.js';
import { leaf } from '../js/groveArt.js';
import { ORK, TOMB, GROVE, bakeStyled } from '../js/castleStyles.js';
import { bakeRuined } from '../js/ruinArt.js';
import { drawBreachRubble, drawTimberPatch } from '../js/breachArt.js';

const still = new URLSearchParams(location.search).get('t'), plan = getCastle('stonekeep'), { inkPoly, rectPts } = TERRAIN_KIT;
const segOf = (id) => plan.segments.find((s) => s.id === id);
const lost = (...ids) => { const c = ownCopy(plan), r = ids.map((id) => c.segments.find((s) => s.id === id)); standing(c, r); return [c, r]; };

// ---- who stands where: [x, y, which of the army's]
const POSTS = [[418, 176, 1], [396 + 30, 200, 1], [862, 176, 1], [490, 180, 0], [530, 180, 1], [570, 180, 0], [716, 180, 1], [756, 180, 0], [796, 180, 1], [418, 268, 0], [418, 318, 1], [418, 372, 0], [418, 424, 1], [858, 262, 1], [858, 314, 0], [858, 366, 1], [858, 420, 0], [410, 530, 1], [436, 546, 1], [862, 532, 1], [500, 540, 0], [534, 540, 1], [568, 540, 0], [712, 540, 0], [746, 540, 1], [782, 540, 0], [606, 452, 2], [676, 456, 2], [560, 380, 3]];
const HOSTS = {
  human: ['defender_shieldbearer', 'defender_longbowman', 'defender_halberdier', 'defender_mason', 'defender_commander'],
  ork: ['defender_ork_boyz', 'defender_ork_night_goblin', 'defender_ork_black', 'defender_ork_mason', 'defender_warboss'],
  tomb: ['defender_tomb_lidbearer', 'defender_tomb_bowman', 'defender_tomb_mummy', 'defender_tomb_mason', 'defender_unsealed'],
  grove: ['defender_grove_guard', 'defender_grove_archer', 'defender_grove_fox', 'defender_grove_gardener', 'defender_keeper'],
};
const FOES = { human: ['ork_boyz', 'ork_night_goblin'], ork: ['lily_footman', 'lily_peasant'], tomb: ['ork_boyz', 'ork_night_goblin'], grove: ['undead_skeleton', 'undead_zombie'] };
const FIELD = [[470, 600], [492, 606], [515, 598], [540, 608], [452, 612], [722, 604], [748, 598], [772, 610], [798, 600], [350, 300], [346, 326], [352, 350], [344, 376], [930, 380], [934, 404], [926, 430]];
let troops = true;
function men(ctx, id, t) {
  if (!troops) return;
  const all = [...POSTS.map(([x, y, k], i) => [x, y, HOSTS[id][k], x < 640 ? -1 : 1, i]), [640, 462, HOSTS[id][4], 1, 40], ...FIELD.map(([x, y], i) => [x, y, FOES[id][i % 2], x < 640 ? 1 : -1, 60 + i, true])];
  all.sort((a, b) => a[1] - b[1]);
  for (const [x, y, type, facing, i, foe] of all) drawAnyUnit(ctx, type, x, y, { state: foe ? 'move' : 'idle', phase: (t * 0.9 + i * 0.37) % 1, time: t + i, facing, seed: i });
}

// ---- pictures
const fallen = (ctx, c, S, s) => drawBreachRubble(ctx, { ...c, look: S?.id }, s);
const shut = (ctx, c, S, s) => { fallen(ctx, c, S, s); drawTimberPatch(ctx, { ...c, look: S?.id }, s, 1, 0, S?.id === 'grove' ? 'hedge' : false); };
const shows = [];
/** The land from (x, y), w by h, in canvas `id`. */
function show(id, [x, y, w, h], paint, z = 2) {
  const c = document.getElementById(id); c.width = w * z; c.height = h * z; const s = { c, on: false, paint: (t) => { const ctx = c.getContext('2d'); ctx.setTransform(z, 0, 0, z, -x * z, -y * z); ctx.lineJoin = 'round'; paint(ctx, t); } };
  shows.push(s); new IntersectionObserver(([e]) => { s.on = e.isIntersecting; }, { rootMargin: '100px' }).observe(c);
}
const VIEW = [336, 104, 608, 530];
const base = {}, baked = (k, make) => base[k] || (base[k] = make());
const lay = (ctx, cv) => ctx.drawImage(cv, 0, 0, 1280, 720);
const flagOf = (S, ctx, t) => S.flag(ctx, plan.keep.bannerX, plan.keep.bannerY, t);

show('c-human', VIEW, (ctx, t) => { lay(ctx, baked('human', () => bakeAnyCastleBase(plan, 2))); drawCastleDynamic(ctx, plan, { time: t }); men(ctx, 'human', t); });
for (const S of [ORK, TOMB, GROVE]) show('c-' + S.id, VIEW, (ctx, t) => { lay(ctx, baked(S.id, () => bakeStyled(plan, S))); flagOf(S, ctx, t); men(ctx, S.id, t); });

// ---- fallen, and shut again
for (const S of [null, ORK, TOMB, GROVE]) {
  const id = S ? S.id : 'human';
  show('r-' + id, [484, 480, 312, 128], (ctx, t) => {
    lay(ctx, baked(id, () => (S ? bakeStyled(plan, S) : bakeAnyCastleBase(plan, 2)))); fallen(ctx, plan, S, segOf('S520')); shut(ctx, plan, S, segOf('S688'));
    if (troops) for (const [x, y, k, f] of [[724, 538, 0, 1], [548, 500, 0, -1], [566, 486, 2, -1], [708, 486, 3, 1]]) drawAnyUnit(ctx, HOSTS[id][k], x, y, { state: 'idle', phase: 0, time: t + k, facing: f, seed: k });
  });
}

// ---- how each begins
const [ruined, gone] = lost('tower_ne'); ruined.look = 'ork';
show('p-ork', VIEW, (ctx, t) => { lay(ctx, baked('ork-start', () => bakeRuined(ruined, gone, bakeStyled(ruined, ORK), gone))); fallen(ctx, plan, ORK, segOf('S520')); shut(ctx, plan, ORK, segOf('W360')); shut(ctx, plan, ORK, segOf('N520')); flagOf(ORK, ctx, t);
  if (troops) for (const [x, y, k, f] of [[418, 176, 1, -1], [640, 462, 4, 1], [586, 470, 0, -1], [560, 478, 0, -1], [776, 262, 2, 1], [752, 286, 0, 1], [530, 470, 3, -1], [858, 380, 1, 1], [418, 300, 0, -1], [862, 532, 1, 1]].sort((a, b) => a[1] - b[1])) drawAnyUnit(ctx, HOSTS.ork[k], x, y, { state: k === 3 ? 'attack' : 'idle', phase: (t * 0.8) % 1, time: t + x, facing: f, seed: x }); });
const walled = ownCopy(plan); Object.assign(walled.segments.find((q) => q.kind === 'gate' && q.side === 'N'), { kind: 'wall', sealed: true });
show('p-tomb', [500, 130, 280, 180], (ctx, t) => { lay(ctx, baked('sealed', () => bakeStyled(walled, TOMB))); flagOf(TOMB, ctx, t); if (troops) for (const [x, y, k] of [[540, 190, 1], [580, 190, 0], [700, 190, 0], [738, 190, 1]]) drawAnyUnit(ctx, HOSTS.tomb[k], x, y, { state: 'idle', phase: 0, time: t + x, facing: x < 640 ? -1 : 1, seed: x }); }, 3);
show('p-grove', [376, 130, 280, 180], (ctx, t) => {
  lay(ctx, baked('grove', () => bakeStyled(plan, GROVE)));
  // N520 has been struck: bare wood, and new shoots coming out of the cuts
  const s = segOf('N520'), g = (t * 0.14 + 0.35) % 1; ctx.save();
  for (const [x, y, l, k0] of [[8, 20, 30, 0], [46, 31, 32, 0.12], [16, 44, 26, 0.24]]) {
    const X = s.x + x, Y = s.y + y, k = Math.max(0, Math.min(1, (g - k0) * 2.2));
    inkPoly(ctx, [X, Y, X + l * 0.3, Y - 5, X + l * 0.55, Y - 3, X + l, Y - 1, X + l * 0.7, Y + 2, X + l * 0.75, Y + 5, X + l * 0.35, Y + 4], '#4b382d', 1.6);
    if (k > 0) for (const [u, h] of [[0.25, 13], [0.6, 11]]) for (const e of [-2.4, -1.57, -0.75]) leaf(ctx, X + l * u, Y + 1, e, h * k * (e === -1.57 ? 1.15 : 0.9) + 0.1, 3.6 * k, e === -1.57 ? '#ebb63a' : '#8dab4c', 1.2);
  }
  ctx.restore(); flagOf(GROVE, ctx, t); if (troops) for (const [x, y, k] of [[478, 190, 0], [418, 176, 1], [624, 190, 1]]) drawAnyUnit(ctx, HOSTS.grove[k], x, y, { state: 'idle', phase: 0, time: t + x, facing: -1, seed: x });
}, 3);

document.getElementById('men').onchange = (e) => { troops = e.target.checked; if (still !== null) for (const s of shows) s.paint(+still); };
if (still !== null) { for (const s of shows) s.paint(+still); document.title = 'ready'; } else { let last = 0; const loop = (ms) => { if (ms - last > 40) { last = ms; for (const s of shows) if (s.on) s.paint(ms / 1000); } requestAnimationFrame(loop); }; requestAnimationFrame(loop); }

// ---- the Undead, the dwarfs, the Lily and the Court
for (const look of ['undead', 'dwarf', 'lily', 'drowned']) { const c = document.getElementById(`n-${look}`); c.width = 1050; c.height = 840; c.getContext('2d').drawImage(bakeAnyCastleBase({ ...plan, look }, 2), 580, 160, 1400, 1120, 0, 0, 1050, 840); }

// ---- the other castles
for (const id of ['ironcrag', 'riverwatch', 'emberhold', 'frostmarch', 'greyhorn']) for (const look of ['ork', 'tomb', 'grove', 'undead', 'dwarf', 'lily', 'drowned']) {
  const c = document.createElement('canvas'), v = id === 'greyhorn' ? [0, 0, 1280, 720] : [290, 80, 700, 560]; c.width = v[2] * 1.5; c.height = v[3] * 1.5;
  c.getContext('2d').drawImage(bakeAnyCastleBase({ ...getCastle(id), look }, 2), ...v.map((n) => n * 2), 0, 0, c.width, c.height);
  document.getElementById('others').appendChild(c);
}
