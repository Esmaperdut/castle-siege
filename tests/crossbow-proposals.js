// Proposals for the Crossbowman (tests/crossbow-proposals.html). Not used by the game.
import { drawAnyUnit, bakeAnyCastleBase } from '../js/artStyle.js';
import { CASTLES } from '../js/castles.js';
import { registerWoodcutUnit, WOODCUT_KIT, shooter } from '../js/woodcutArt.js';
import { mix, disc, gait, arm } from '../js/leanKit.js';

const { A_INK, trace, seg, aFill, aHatch, inkCurve, hBoots, SKIN, STEEL, STEEL_L } = WOODCUT_KIT;
const AZ = '#3b74c4', AZ_D = '#28549a', WHITE = '#f8f3e4', WHITE_D = '#d3cab2', GOLD = '#ecbd3f', LEATHER = '#6b4a2a', WOOD = '#8a5f35', MAIL = '#9aa1a8';
const flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); };

/** A crossbow lying flat, as it is held: the arms reach away from us and towards us, not up and down like a bow. open: 0 seen from the side, 1 seen from above. */
function crossbow(ctx, loaded, { open = 0, s = 1 } = {}) {
  ctx.save(); ctx.scale(s, s); const f = mix(4.4, 10.6, open), n = mix(6, 10.6, open), x = 7.6, sx = loaded ? 2.6 : x + 1.4;
  seg(ctx, x, -f, sx, -0.6, 0.9, WHITE); inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(x, -f); ctx.quadraticCurveTo(14.6, -f * 0.7, 14.4, 0); }, 2.6, MAIL);
  aFill(ctx, [-7, -1.4, 15, -2, 15, 1.8, 1, 2.2, -4, 4.4, -7.4, 3.4], WOOD, 1.5);
  if (loaded) aFill(ctx, [3, -1.4, 17, -1.4, 21, -0.2, 17, 1, 3, 1], STEEL_L, 0.9);
  inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(14.4, 0); ctx.quadraticCurveTo(14.6, n * 0.7, x, n); }, 3, STEEL_L); seg(ctx, x, n, sx, 0.8, 0.9, WHITE);
  for (const y of [-f, n]) disc(ctx, x, y, 1.4, GOLD, 0.9); ctx.restore();
}
/** The crossbow he has in the game (js/garrisonArt.js), line for line. */
function today(ctx, loaded) {
  aFill(ctx, [-5.4, -1.7, 14, -1.7, 14, 1.6, 2, 2, -5.4, 3.6], WOOD, 1.4); const n = loaded ? 4 : 11; seg(ctx, 9.8, -9, n, 0, 0.9, WHITE); seg(ctx, n, 0, 9.8, 9, 0.9, WHITE);
  inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(9.4, -9.4); ctx.quadraticCurveTo(17.4, 0, 9.4, 9.4); }, 2.5, STEEL_L); for (const e of [-1, 1]) disc(ctx, 9.4, e * 9.4, 1.3, GOLD, 0.9);
  if (loaded) aFill(ctx, [4, -1, 17, -1, 20.4, 0, 17, 1, 4, 1], STEEL_L, 0.8); disc(ctx, 6.6, 1.8, 1.8, SKIN);
}
/** What they all share: the walk, the shot, the kick and the reload. d: { back, body, head, sleeve, s, carry } */
function marksman(d) {
  return (ctx, k) => {
    const { isAtk, phase, isWalk } = k, { stride, bob, lag } = gait(k), c = (v) => Math.max(0, Math.min(1, v));
    if (!k.layer) hBoots(ctx, stride); ctx.save(); ctx.translate(0, bob);
    const loaded = !isAtk || phase < 0.35 || phase > 0.8, kick = isAtk && phase >= 0.35 && phase < 0.52 ? Math.sin(((phase - 0.35) / 0.17) * Math.PI) : 0, down = isAtk && phase > 0.52 ? Math.sin(c((phase - 0.52) / 0.42) * Math.PI) : 0, up = isAtk ? c(phase / 0.12) * (1 - down) : 0;
    const rest = d.carry ? (isAtk ? 1 - c(phase / 0.14) : 1) : 0;
    const hold = d.today && (() => {
      ctx.save(); ctx.translate(2.4 - kick * 2.4, -11.2 - up * 2 + down * 1.4); ctx.rotate((isWalk || !isAtk ? 0.14 : 0) + down * 0.95 - kick * 0.18); today(ctx, loaded); ctx.restore();
      arm(ctx, -3.8, -13.4, -5, -9, 0.4 - kick * 2, -9.2 - up * 1.6 + down, 2.7, d.sleeve || AZ, SKIN);
    });
    shooter(k, () => { if (d.back) d.back(ctx, lag, k); d.body(ctx, lag); ctx.save(); ctx.translate(0.2, -21.4); if (d.closed) { ctx.translate(0.4, -0.8); ctx.scale(0.88, 0.88); } else { aFill(ctx, [-5, -2, -3.4, -5.4, 4.2, -5.4, 5.8, -0.8, 7.2, 1.6, 5.9, 2.6, 5.4, 5.4, -2, 5.6, -5, 2.6], SKIN, 1.4); ctx.fillStyle = A_INK; ctx.fillRect(3, -1.4, 1.5, 2.2); } d.head(ctx, lag); ctx.restore(); }, hold || (() => {
      const x = mix(2.6 - kick * 2.4, 3.4, rest), y = mix(-11.4 - up * 2 + down * 1.4, -14 + lag * 0.3, rest), a = mix((isWalk || !isAtk ? 0.12 : 0) + down * 0.95 - kick * 0.18, -2.02, rest);
      ctx.save(); ctx.translate(x, y); ctx.rotate(a); if (rest) ctx.translate(rest * 6, 0); crossbow(ctx, loaded, { s: d.s || 1, open: d.carry ? mix(0.12, 1, rest) : 0 }); if (!rest) disc(ctx, 6.6, 2.4, 1.9, SKIN); ctx.restore();
      if (rest) disc(ctx, x + 1.6, y + 0.4, 1.9, SKIN);
      arm(ctx, -3.8, -13.4, mix(-5, 1, rest), mix(-8.6, -8.4, rest), mix(0.2 - kick * 2, x + 1.4, rest), mix(-9 - up * 1.6 + down, y + 1.2, rest), 2.8, d.sleeve || AZ, SKIN);
    })); ctx.restore();
  };
}
const jacket = (w = 6) => [-w, -14.6, -w + 1.6, -16.6, w - 1.6, -16.6, w - 0.2, -14.6, w + 0.4, -3, -w - 0.6, -3];
const belt = (ctx, c = LEATHER, w = 6) => aFill(ctx, [-w - 0.1, -9.2, w, -9.2, w + 0.1, -7, -w - 0.2, -7], c, 1);
const quilt = (ctx) => { const t = jacket(); aFill(ctx, t, WHITE, 1.6); for (const x of [-3.2, 0.4, 3.8]) seg(ctx, x, -15.8, x + 0.1, -3.6, 0.9, WHITE_D, 'butt'); aHatch(ctx, t, -2.8, 1.5, 0.35); flat(ctx, [-6.1, -5.4, 6, -5.4, 6.1, -3.7, -6.2, -3.7], AZ); };

// 1. PAVISE: his own piece of wall, carried on his back.
const pavise = marksman({
  back: (ctx, lag) => { ctx.save(); ctx.translate(-8.4, -4); ctx.rotate(-0.1 - lag * 0.012); aFill(ctx, [-6.4, -21, -4, -24.4, 0, -25.6, 4, -24.4, 6.4, -21, 6, 1.4, -6, 1.4], GOLD, 1.7); aFill(ctx, [-4.6, -20.4, -2.8, -22.6, 0, -23.4, 2.8, -22.6, 4.6, -20.4, 4.3, -0.4, -4.3, -0.4], AZ, 1); flat(ctx, [-1.7, -22.6, 1.7, -22.6, 1.6, -0.9, -1.6, -0.9], WHITE); ctx.restore(); },
  body: (ctx) => { quilt(ctx); belt(ctx); },
  head: (ctx) => { const h = [-6.6, 1.6, -6.6, -3.4, -4, -7.4, 0.6, -8.8, 4.6, -6.8, 6.2, -2.4, 0.6, -2.2, -0.8, 3.6, -5.6, 4.6]; aFill(ctx, h, STEEL_L, 1.6); aHatch(ctx, h, -2.6, 1.4, 0.45); seg(ctx, 0.2, -8.2, 0.8, -2.8, 1, A_INK, 'butt'); },
});
// 2. MAIL AND WHITE: the smallest change. A grey head and a white coat.
const mail = marksman({
  body: (ctx) => { quilt(ctx); belt(ctx); aFill(ctx, [-8.4, -10, -3.6, -10, -4, -3.4, -8, -3.4], LEATHER, 1.2); for (const x of [-7.2, -5]) seg(ctx, x, -10.2, x, -12.8, 1.6, GOLD, 'butt'); },
  head: (ctx) => { const h = [-6, -2.6, -4, -7, 0.4, -8.4, 4.8, -6.6, 6, -3.6, 2.2, -3.4, 1, 0.6, 2.2, 4.4, 6.4, 5, 7.2, 8.4, 0.4, 10, -7.4, 8.4, -6.6, 3]; aFill(ctx, h, MAIL, 1.6); aHatch(ctx, h, -0.4, 1.3, 0.7); aFill(ctx, [-5.6, -4.6, 5.8, -5.4, 6, -3.4, -5.9, -2.4], AZ, 1); },
});
// 3. BIG ARBALEST: too heavy to hold all day, so it rides on the shoulder until there is somebody to shoot.
const arbalest = marksman({
  carry: true, s: 1.18, sleeve: WHITE,
  body: (ctx) => { const t = jacket(6.2); aFill(ctx, t, WHITE, 1.6); aFill(ctx, [0.2, -16.6, 4.6, -16.6, 6, -14.6, 6.6, -3, 0.2, -3], AZ, 1.1); aHatch(ctx, t, -2.8, 1.5, 0.35); belt(ctx, LEATHER, 6.2); aFill(ctx, [0, -10, 3.4, -10, 3.4, -6.2, 0, -6.2], GOLD, 1); },
  head: (ctx) => { const h = [-6, 2.6, -6.4, -3, -4, -7, 0.6, -8, 4.6, -6.2, 5.6, -3.2, 0.4, -2.8, -0.6, 2.4, 0.6, 6, -2.4, 6]; aFill(ctx, h, WHITE, 1.5); aHatch(ctx, h, -2.6, 1.4, 0.4); seg(ctx, -0.4, -7.6, -0.2, -3, 0.9, WHITE_D, 'butt'); aFill(ctx, [0, 3, 5.6, 2.4, 6.4, 5.4, 3.4, 8, -0.4, 6.4], '#9a5a2c', 1.2); },
});

// 4. STEEL CAP: number 1 without the shield. White to the wrists, and a fat case of bolts at the hip.
const boltCase = (ctx) => { for (const x of [-9.4, -7, -4.6]) { seg(ctx, x, -9, x - 1, -14, 2.4, A_INK); seg(ctx, x, -9, x - 1, -14, 1.1, GOLD, 'butt'); } aFill(ctx, [-11, -10.4, -3.4, -10.4, -3.8, -2.4, -10, -2.4], LEATHER, 1.4); };
const cap = marksman({
  s: 1.14, sleeve: WHITE,
  body: (ctx) => { quilt(ctx); belt(ctx); boltCase(ctx); },
  head: (ctx) => { const h = [-6.6, 1.6, -6.6, -3.4, -4, -7.4, 0.6, -8.8, 4.6, -6.8, 6.2, -2.4, 0.6, -2.2, -0.8, 3.6, -5.6, 4.6]; aFill(ctx, h, STEEL_L, 1.6); aHatch(ctx, h, -2.6, 1.4, 0.45); seg(ctx, 0.2, -8.2, 0.8, -2.8, 1, A_INK, 'butt'); },
});
// 5. LONG-TAILED HELMET: a smooth steel helmet that ends in a point behind the neck, and a coat down to the shins.
const sallet = marksman({
  s: 1.14,
  body: (ctx, lag) => { const t = [-6, -14.6, -4.4, -16.6, 4.4, -16.6, 5.8, -14.6, 6.8, -1.6, -8.4 - lag * 0.5, -1.6]; aFill(ctx, t, WHITE, 1.6); for (const x of [-3.2, 0.4, 3.8]) seg(ctx, x, -15.8, x * 1.2, -2.2, 0.9, WHITE_D, 'butt'); aHatch(ctx, t, -2.8, 1.5, 0.35); flat(ctx, [-7.7 - lag * 0.4, -4.4, 6.1, -4.4, 6.2, -2.4, -7.8 - lag * 0.4, -2.4], AZ); belt(ctx, AZ_D); disc(ctx, 0.6, -8.1, 1.5, GOLD, 0.9); },
  head: (ctx) => { const h = [-12.6, 8.4, -8.2, 2.4, -7, -3.8, -4.4, -7.8, -0.4, -9.4, 3.8, -8, 6.4, -4.4, 6.8, -1.8, 0.8, -1.8, -1.6, 4.4, -6.4, 7]; aFill(ctx, h, STEEL_L, 1.6); aHatch(ctx, h, -3.6, 1.5, 0.45); aFill(ctx, [-6.9, -3.6, 6.6, -4.4, 6.8, -1.9, 0.4, -1.8, -7.4, -0.8], AZ, 1); },
});

// 6. WHITE HOOD: no hat at all. A big white hood over the shoulders, and a brown leather coat.
const HIDE = '#8f6238', HIDE_D = '#5f3f22';
const hood = marksman({
  today: true, sleeve: WHITE,
  body: (ctx) => { const t = jacket(); aFill(ctx, t, HIDE, 1.6); aHatch(ctx, t, -2.4, 1.5, 0.35); flat(ctx, [-6.1, -5.4, 6, -5.4, 6.1, -3.7, -6.2, -3.7], AZ); belt(ctx, HIDE_D); boltCase(ctx); },
  head: (ctx, lag) => { const h = [-7, -1.6, -5.6, -6.6, -1.6, -9.6, 3, -9, 6, -5.4, 6.4, -2.6, 3, -3, 1.6, 0.6, 2.6, 4.4, 6.2, 5.6, 7.6, 8.8, 3, 10.6, -3, 10.8, -8.6 - lag * 0.2, 8.6, -7.4, 3.4]; aFill(ctx, h, WHITE, 1.6); aHatch(ctx, h, -1.6, 1.4, 0.4); aFill(ctx, [-8.7 - lag * 0.2, 7.4, -3, 9.2, 3, 9, 7.2, 7.4, 7.8, 9.2, 3, 11.2, -3, 11.4, -9.2 - lag * 0.2, 9.2], AZ, 1.1); },
});
// 7. POINTED HELMET: a tall steel cone with mail hanging behind the neck, and a coat of white and blue quarters.
const spire = marksman({
  today: true, sleeve: WHITE,
  body: (ctx) => { const t = jacket(); aFill(ctx, t, WHITE, 1.6); flat(ctx, [0.4, -15.8, 4.1, -15.8, 5.2, -14.4, 5.4, -9.2, 0.4, -9.2], AZ); flat(ctx, [-6, -7, 0.4, -7, 0.4, -3.8, -6, -3.8], AZ); aHatch(ctx, t, -2.8, 1.5, 0.35); belt(ctx); boltCase(ctx); },
  head: (ctx) => { const m = [-6, -2.4, -0.8, -2.4, -1.4, 4, 0.4, 7.4, -7.4, 6.6]; aFill(ctx, m, '#7f868d', 1.3); aHatch(ctx, m, -1, 1.2, 0.7); const h = [-6.8, -1.8, -5.6, -6.6, -2.6, -11.6, 0.4, -17.4, 3, -11.2, 5.6, -6.2, 6.6, -2.2]; aFill(ctx, h, STEEL_L, 1.6); aHatch(ctx, h, -1.6, 1.4, 0.45); aFill(ctx, [-7.2, -3.6, 6.8, -4, 7, -1.7, -7.3, -1.2], AZ, 1); aFill(ctx, [5, -2, 6.8, -2, 7.4, 2, 5.8, 2.2], STEEL_L, 0.9); },
});

// 8 and 9: closed war helmets. The face is a dark gap, the coat has a breastplate over it.
const NIGHT = '#17131a', DARK = '#59616e', DARK_L = '#8690a0';
const warCoat = (steel) => (ctx) => { quilt(ctx); belt(ctx); boltCase(ctx); const b = [-5.8, -14.8, -4.4, -16.8, 4.6, -16.8, 6, -14.6, 6, -11, 0.4, -9.2, -5.8, -10.8]; aFill(ctx, b, steel, 1.4); aHatch(ctx, b, -2, 1.4, 0.4); };
const barbute = marksman({
  today: true, closed: true, sleeve: WHITE, body: warCoat(STEEL_L),
  head: (ctx) => {
    aFill(ctx, [4.6, -7.6, 3, -12.6, -2.4, -14, -7.6, -11.6, -10.4, -6.6, -10.4, -0.6, -6.4, -3], AZ, 1.4); for (const [a, b, c, d] of [[-0.6, -9.4, -1.4, -13], [-3.8, -8.4, -6, -11.6], [-5.8, -5.8, -9, -7.8]]) seg(ctx, a, b, c, d, 0.9, AZ_D, 'butt'); // a low crest, brow to neck
    const h = [-6.8, 7, -5.8, 2, -6.8, -2.4, -5.4, -6.8, -1.4, -9.4, 3.2, -8.6, 6.4, -4.8, 7.8, 0, 7.8, 6.2, 5.2, 8.6, -3, 8.2]; aFill(ctx, h, STEEL_L, 1.6); aHatch(ctx, h, -2.4, 1.5, 0.45);
    aFill(ctx, [0.4, -3, 7.2, -2.6, 8, 0.2, 7.9, 6.6, 6, 7.8, 5.2, 1.4, 1.4, 0.8], NIGHT, 0.8); aFill(ctx, [3, -1.6, 5.6, -1.2, 5.2, 0, 3.2, -0.2], WHITE, 0); seg(ctx, -0.2, -3.9, 7, -3.5, 1.4, GOLD, 'butt'); // a T of darkness, and one eye in it
  },
});
const visor = marksman({
  today: true, closed: true, sleeve: WHITE, body: warCoat(DARK),
  head: (ctx) => {
    aFill(ctx, [-6, 4.6, 5.8, 3.8, 6.6, 8.2, 0, 10.4, -7, 8.8], AZ, 1.3); // a scarf in the castle's blue
    const b = [-2.6, 1, 8.2, 0, 8.8, 2.6, 6.4, 6.6, 1.6, 8, -3, 6]; aFill(ctx, b, DARK, 1.5); for (const x of [3.6, 5.8]) seg(ctx, x, 3, x - 0.2, 5, 0.9, NIGHT, 'butt');
    const h = [-11.2, 5.2, -7.8, 0.4, -7, -4.2, -4, -8, 0.8, -9.2, 5.2, -6.8, 8, -2.8, 9.8, 1, 3, 0.8, -2.6, 2.2, -6.6, 5.4]; aFill(ctx, h, DARK, 1.7); flat(ctx, [-3.2, -6.8, 0.8, -8, 4.4, -6, 5.8, -4.2, -0.6, -4.8], DARK_L);
    aFill(ctx, [1.4, -3, 7.6, -2.3, 8.7, -0.7, 1.2, -1.2], NIGHT, 0.6); seg(ctx, 4.8, -1.9, 6.4, -1.7, 1.1, WHITE, 'butt'); seg(ctx, -10, 4.6, -6.4, 4.4, 1.2, GOLD, 'butt'); seg(ctx, -6.2, 4.2, -2.6, 1.6, 1.2, GOLD, 'butt'); seg(ctx, -2.4, 1.6, 8.6, 0.4, 1.2, GOLD, 'butt'); // one slit to aim through, a gold rim
  },
});

// 10. HOOD AND MASK: a white hood pulled low over a steel mask.
const mask = marksman({
  today: true, closed: true, sleeve: DARK, body: (ctx) => { const t = jacket(); aFill(ctx, t, WHITE, 1.6); aHatch(ctx, t, -2.4, 1.5, 0.35); flat(ctx, [-6.1, -5.4, 6, -5.4, 6.1, -3.7, -6.2, -3.7], AZ); belt(ctx); boltCase(ctx); },
  head: (ctx, lag) => {
    aFill(ctx, [0, -5, 6.8, -4.6, 7.6, 0, 7.4, 5, 4.6, 8.4, -1, 8], NIGHT, 1.2); aFill(ctx, [0.6, 1.4, 5, 0.6, 8.6, 1.2, 8, 5.4, 4.8, 8.8, 0.4, 7.6], STEEL_L, 1.4); seg(ctx, 5, 0.8, 5, 8, 0.9, A_INK, 'butt'); for (const x of [6, 7.4]) seg(ctx, x, 3.4, x - 0.3, 5.4, 0.8, NIGHT, 'butt');
    aFill(ctx, [3.2, -1.8, 6.6, -0.7, 6.2, 0.2, 3.4, -0.3], WHITE, 0); // a slit of an eye
    const h = [9.4, -2.6, 6, -7.2, 0.8, -10.4, -4.4, -8.8, -7.4, -4, -7.8, 2, -11 - lag * 0.4, 7.6, -7.4, 10.6, -1, 11.4, 4.4, 10.4, 2, 7, 0.8, 2.6, 2.2, -2.2]; aFill(ctx, h, WHITE, 1.7); aHatch(ctx, h, -2.6, 1.5, 0.45); seg(ctx, 8.6, -2.7, 2.2, -2.1, 1.7, AZ, 'butt'); seg(ctx, 2, -1.6, 0.9, 2.6, 1.7, AZ, 'butt'); seg(ctx, 0.9, 2.6, 2.2, 6.6, 1.7, AZ, 'butt');
  },
});
// 11. GREAT HELM: a flat-topped steel helmet with a gold cross on the face, and a long white war coat.
const great = marksman({
  today: true, closed: true, sleeve: MAIL,
  body: (ctx, lag) => { const t = [-6, -14.6, -4.4, -16.8, 4.4, -16.8, 5.8, -14.6, 6.8, -1.8, 0.8, -3, -7.6 - lag * 0.4, -1.8]; aFill(ctx, t, WHITE, 1.6); aHatch(ctx, t, -2.6, 1.5, 0.35); flat(ctx, [-6.2, -6.4, 6, -6.4, 6.2, -3.9, -6.6, -3.9], AZ); belt(ctx); boltCase(ctx); },
  head: (ctx) => {
    aFill(ctx, [-6, 5, 5.6, 5, 7, 9, 0, 11, -7.4, 9.4], AZ, 1.3);
    const h = [-6.4, -7.6, -3.8, -9.4, 4.4, -9.4, 6.4, -7.4, 7.6, -1.6, 7.2, 6, 4, 8.6, -3.4, 7.8, -6.6, 5]; aFill(ctx, h, STEEL_L, 1.7); aHatch(ctx, h, -2.6, 1.5, 0.5); flat(ctx, [-5.6, -7.4, -3.4, -8.6, 4.2, -8.6, 5.7, -7.2], MAIL); seg(ctx, -6.2, -6.9, 6.4, -6.9, 1, A_INK, 'butt');
    aFill(ctx, [3, -6.4, 5, -6.4, 5.4, 7.6, 3.2, 8.2], GOLD, 0.9); aFill(ctx, [-1.6, -3.4, 7.4, -3.4, 7.7, 0.4, -1.6, 0.4], GOLD, 0.9); aFill(ctx, [-0.4, -2.2, 7.6, -2.2, 7.8, -0.8, -0.4, -0.8], NIGHT, 0); for (const [x, y] of [[0.4, 3], [0.4, 5.2], [6.4, 3]]) { ctx.fillStyle = NIGHT; ctx.fillRect(x, y, 1.1, 1.1); }
  },
});

const LIST = [
  { id: 'defender_crossbowman', name: 'In the game', say: 'Number 11, Great helm, was chosen. The old one had a brimmed blue hat and a mostly blue body, too like the Longbowman.', note: '' },
  { id: 'xb_mask', name: '10. Hood and mask', paint: mask, say: 'A white hood pulled low over a steel mask: one narrow eye in the shadow. White coat, dark sleeves. Today\'s crossbow.', note: '' },
  { id: 'xb_great', name: '11. Great helm', paint: great, say: 'A flat-topped steel helmet with a gold cross and an eye slit across it, over a blue collar and a long white war coat. Today\'s crossbow.', note: '' },
  { id: 'xb_barbute', name: '8. Crested war helmet', paint: barbute, say: 'A closed steel helmet with a T-shaped opening: all you see of him is one eye in the dark. A low blue crest from brow to neck, a steel breastplate over the white coat. Today\'s crossbow.', note: '' },
  { id: 'xb_visor', name: '9. Black visor', paint: visor, say: 'Blackened steel with a gold rim, swept back over the neck, and a single slit to aim through. A blue scarf, a dark breastplate over the white coat. Today\'s crossbow.', note: '' },
  { id: 'xb_hood', name: '6. White hood', paint: hood, say: 'No hat at all: a big white hood that covers his shoulders. Brown leather coat, white sleeves, bolts at his hip. Today\'s crossbow.', note: '' },
  { id: 'xb_spire', name: '7. Pointed helmet', paint: spire, say: 'A tall pointed steel helmet with a blue band and mail behind the neck. A coat in white and blue quarters, white sleeves. Today\'s crossbow.', note: '' },
  { id: 'xb_cap', name: '4. Steel cap', paint: cap, say: 'Number 1 without the shield: the same steel cap and white padded coat. White sleeves too, a bigger crossbow, and a fat case of bolts at his hip.', note: 'The simplest one.' },
  { id: 'xb_sallet', name: '5. Long-tailed helmet', paint: sallet, say: 'The same white coat, longer, and a round steel helmet with a blue band, that sweeps down to a point behind his neck.', note: 'The tail of the helmet does what the shield did: a head no other man in the garrison has.' },
  { id: 'xb_pavise', name: '1. Pavise', paint: pavise, say: 'He carries his own piece of wall on his back: a tall painted shield. White padded coat, plain steel cap without a brim.', note: 'A new outline from every distance, and it says "slow and well protected", which he is.' },
  { id: 'xb_mail', name: '2. Mail and white', paint: mail, say: 'A mail hood instead of the hat, and a white coat instead of the blue one.', note: 'The smallest change. Told apart mostly by colour, less by shape.' },
  { id: 'xb_arbalest', name: '3. Big arbalest', paint: arbalest, say: 'A crossbow too heavy to hold all day. It rides on his shoulder, and comes down when there is somebody to shoot. White cap, red beard, coat half white and half blue.', note: 'The clearest weapon while he waits. While he shoots he is less different than number 1.' },
];
for (const b of LIST) if (b.paint) registerWoodcutUnit(b.id, { meta: { id: b.id, name: b.name, faction: 'defender', hitPhase: 0.35, baseScale: 0.98 }, paint: b.paint, wide: true, shadow: [8.5, 4.2], ranged: true, aim: -11.2, over: true, box: { w: 110, h: 100, ax: 52, ay: 76 } });

const W = 914, H = 270, GAME = 1.5, still = new URLSearchParams(location.search).get('t'); // GAME: a 1920 px wide window
let ground = null;
const rows = LIST.map((b) => {
  const art = document.createElement('article'), txt = document.createElement('div'), cv = document.createElement('canvas');
  txt.innerHTML = `<h2>${b.name}</h2><p>${b.say}</p><p class="note">${b.note}</p>`; cv.width = W * 2; cv.height = H * 2; art.append(txt, cv); document.getElementById('list').append(art);
  return { b, cx: cv.getContext('2d') };
});
const tmp = document.createElement('canvas'); tmp.width = 420; tmp.height = 200; const tx = tmp.getContext('2d');
const BOW = 'defender_longbowman', WALL = [BOW, 'X', BOW, 'defender_shieldbearer', 'X', 'defender_halberdier', BOW, 'X', 'X', BOW];
function draw(ms) {
  const t = still !== null ? +still : ms / 1000; ground ||= bakeAnyCastleBase(CASTLES.stonekeep, 2);
  for (const { b, cx } of rows) {
    cx.setTransform(2, 0, 0, 2, 0, 0); cx.fillStyle = '#d9c896'; cx.fillRect(0, 0, 560, H);
    const at = (type, x, y, s, o) => { cx.save(); cx.translate(x, y); cx.scale(s, s); drawAnyUnit(cx, type, 0, 0, { facing: 1, time: t, seed: 1, scale: 1.0001, ...o }); cx.restore(); };
    at(BOW, 74, 200, 3, { state: 'idle' }); at(b.id, 212, 200, 3, { state: 'idle' }); at(b.id, 340, 200, 3, { state: 'walk', phase: (t * 0.9) % 1 }); at(b.id, 466, 200, 3, { state: 'attack', phase: (t / 1.75 + 0.25) % 1 });
    cx.font = '500 15px "Barlow Condensed", sans-serif'; cx.textAlign = 'center'; cx.fillStyle = '#6b5a3a'; ['Longbowman', 'waiting', 'walking', 'shooting'].forEach((l, i) => cx.fillText(l, [74, 212, 340, 466][i], 236));
    // a wall with both of them on it, at game size
    cx.save(); cx.beginPath(); cx.rect(566, 0, 348, 160); cx.clip(); cx.translate(566, 0); cx.scale(GAME, GAME); cx.drawImage(ground, 480 * 2, 130 * 2, 232 * 2, 107 * 2, 0, 0, 232, 107);
    WALL.forEach((u, i) => drawAnyUnit(cx, u === 'X' ? b.id : u, 16 + i * 22, 70 + (i % 2) * 8, { state: i % 3 ? 'idle' : 'attack', phase: (t / 1.75 + i * 0.13) % 1, facing: i < 5 ? -1 : 1, time: t, seed: i, scale: 1 })); cx.restore();
    // outlines only
    cx.fillStyle = '#e7dcc0'; cx.fillRect(566, 166, 348, H - 166); tx.setTransform(1, 0, 0, 1, 0, 0); tx.clearRect(0, 0, 420, 200); tx.setTransform(2, 0, 0, 2, 0, 0);
    [[BOW, 'idle'], [b.id, 'idle'], [BOW, 'attack'], [b.id, 'attack']].forEach(([u, st], i) => drawAnyUnit(tx, u, 28 + i * 48, 72, { state: st, phase: 0.3, facing: 1, time: 0.5, seed: 1, scale: 1.0001 }));
    tx.globalCompositeOperation = 'source-in'; tx.fillStyle = '#2a2018'; tx.fillRect(0, 0, 420, 200); tx.globalCompositeOperation = 'source-over'; cx.drawImage(tmp, 582, 150, 315, 150 * 0.9);
  }
  if (still === null) requestAnimationFrame(draw); else document.title = 'ready';
}
document.fonts.ready.then(() => requestAnimationFrame(draw));
