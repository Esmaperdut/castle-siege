// js/hostCommanders.js
// Who leads each of the other armies when it defends for the player, and the builder each has: the Undead,
// the dwarfs and the Lily (the orks': js/warbossArt.js, js/orkWarriorArt.js). A Commander differs from the
// king in looks only (sim/commander.js), but for the Late King, who raises those he kills. The designs they were chosen from: tests/commander-proposals.html.
import { registerWoodcutUnit, WOODCUT_KIT } from './woodcutArt.js';
import { UNIT_TYPES } from './unitArt.js';
import { UNDEAD_UNIT_TYPES } from './undeadMeta.js';
import { DWARF_UNIT_TYPES } from './dwarfMeta.js';
import { LILY_UNIT_TYPES } from './lilyMeta.js';
import { mix, disc, gait, blow, arm, pole, along } from './leanKit.js';
import { boneLegs, ribs, skull } from './undeadArt.js';
import { coat, head, dome, PINE, COPPER, COPPER_L, BRASS } from './dwarfArt.js';
import { lily } from './lilyArt.js';

const { TAU, A_INK, trace, seg, aFill, aHatch, aLimb, aSlash, hBoots, SKIN, STEEL, STEEL_L } = WOODCUT_KIT;
const AZ = '#33558c', AZ_OLD = '#4a6079', GOLD = '#e0b13c', OLD_GOLD = '#b98f3a', BONE = '#f4efde', GLOW = '#7dffb4', SABLE = '#30313b';
const IRON = '#a3a8ad', WOOD = '#6d4c2c', CREAM = '#f5eedb', HAIR = '#e2b552', WHITE = '#f6f1e4', LEATHER = '#6b4a2a', STONE = '#aca897';
const flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); };
const lowSwing = (phase, low, down = 0.3) => (phase < 0.56 ? blow(phase, 0.48, low, -2.2 + TAU, down + TAU) : blow(phase, 0.48, low, -2.2, down));

/** A flag in the garrison's blue at the top of its pole, flying to the left (s 1) or right (-1). */
function flag(ctx, x, y, k, badge, col = AZ, s = 1, rag = 0) {
  const w = (i) => Math.sin(k.time * 5 + k.phase * 5 - i * 1.4) * (0.5 + i * 0.6);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, 1);
  aFill(ctx, rag ? [0, 0, -8, w(1), -16, 1 + w(2), -13, 4 + w(2), -18, 6.4 + w(2), -12.4, 8 + w(2), -15, 12.6 + w(2), -9, 10.6 + w(1), -6, 14 + w(1), 0, 11.6]
    : [0, 0, -8, w(1), -17, 0.6 + w(2), -13.4, 6.6 + w(2), -17, 13.4 + w(2), -8, 12.6 + w(1), 0, 13], col, 1.6);
  ctx.translate(-6.6, 6.4 + w(0.8)); badge(); ctx.restore();
}
const poleBack = (ctx, x0, y0, x1, y1, tip) => { aLimb(ctx, x0, y0, x1, y1, 1.4, WOOD); aFill(ctx, [x1 - 1.9, y1 - 0.4, x1, y1 - 5, x1 + 1.9, y1 - 0.4], tip, 1); };
function cloak(ctx, lag, y, col, hem, back = -15, rag = false) {
  const c = rag ? [-1, y, -7, y + 1, -11 - lag * 0.6, y * 0.5, back - lag * 1.6, -3, back + 3 - lag, -5.4, back + 3.6 - lag, -0.4, back + 6.6 - lag, -4.4, back + 8 - lag * 0.6, 0, back + 10.4, -4, -2, -1, -1, -5]
    : [-1, y, -8, y + 1, -12 - lag * 0.6, y * 0.5, back - lag * 1.6, -2.2, back + 5 - lag, -0.4, -3.6, -0.6, -1, -3];
  aFill(ctx, c, col, 1.7); aHatch(ctx, c, -6.4, 1.6, 0.45); if (hem) seg(ctx, back + 1 - lag * 1.5, -4.6, back + 6 - lag, -2.9, 1.8, hem, 'butt');
}
const crown = (ctx, x, y, s, col, gem) => { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); aFill(ctx, [-5, 0.6, -5.8, -6, -2.8, -3.2, 0, -7.6, 2.8, -3.2, 5.8, -6, 5, 0.6], col, 1.4); disc(ctx, 0, -1.4, 1.1, gem, 0.7); ctx.restore(); };
const skullBadge = (ctx, c = BONE) => { aFill(ctx, [-4.2, -1.6, -2.4, -4, 2.4, -4, 4.2, -1.6, 3, 1.8, 1.8, 4.2, -1.8, 4.2, -3, 1.8], c, 0.9); ctx.fillStyle = A_INK; ctx.fillRect(-2.8, -1.2, 2, 1.9); ctx.fillRect(0.7, -1.2, 2, 1.9); };
const anvilBadge = (ctx) => { aFill(ctx, [-5, -3, 4.6, -3, 4.6, -0.6, 1.6, 0.4, 1.6, 2, 3.4, 4, -3.4, 4, -1.6, 2, -1.6, 0.4, -5, -1.4], COPPER_L, 0.9); };

// THE LATE KING: he was king of this castle. Nobody has told him.
function lateKing(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k), c = BONE;
  cloak(ctx, lag, -21, AZ_OLD, null, -16, true); boneLegs(ctx, k, c);
  ctx.save(); ctx.translate(0, bob - 3.4);
  poleBack(ctx, -6, -6, -8, -39, OLD_GOLD); flag(ctx, -7.8, -39, k, () => skullBadge(ctx), AZ_OLD, 1, 1);
  arm(ctx, 3.6, -17, 9, -13.6, 7.6 + lag * 0.3, -8.6, 2.1, c, c);
  ribs(ctx, c);
  aFill(ctx, [-4.4, -9.4, 4.4, -9.4, 5.4 + lag * 0.4, -1.4, 2.6, -4, 0.6, 0.4, -1.8, -3.4, -5 + lag * 0.4, -0.6], AZ_OLD, 1.4); seg(ctx, -4.2, -9, 4.4, -9, 1.9, OLD_GOLD, 'butt');
  aFill(ctx, [-8.6, -16.6, -7, -20.6, -3, -21.8, 4, -21.8, 7.4, -19.8, 8, -16.4, 5, -17.6, 3.4, -15, 0.8, -17.2, -2, -14.8, -4.4, -17.2, -6.6, -14.6], '#e8e2d0', 1.4); for (const [x, y] of [[-6, -19], [-1, -19.6], [4.4, -19]]) { ctx.fillStyle = A_INK; ctx.fillRect(x, y, 1.1, 2); }
  ctx.save(); ctx.translate(0.6, -25.6);
  aFill(ctx, [0.4, 4, 6, 3.6, 7.6, 8, 5.6, 14 + lag * 0.6, 3, 11, 1.4, 13], '#dedccb', 1.3); // the beard stayed
  skull(ctx, 0, 0, 1, c, { crack: true, gape: isAtk ? 1.6 * Math.sin(phase * Math.PI) : 0 }); ctx.rotate(-0.12); crown(ctx, -0.4, -6.4, 0.98, GOLD, GLOW); ctx.restore();
  const b = isAtk ? lowSwing(phase, 1.95) : { a: 1.95 + stride * 0.18, slash: 0 };
  ctx.save(); ctx.translate(-4.6, -17); ctx.rotate(b.a); aSlash(ctx, 25, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 7, 0, 2.2, c);
  ctx.save(); ctx.translate(7, 0); ctx.rotate(isAtk ? mix(0.5, 0, phase / 0.3) : 0.5); aFill(ctx, [1, -2.2, 14.6, -2.2, 12.6, -0.4, 16.8, 0.6, 13.4, 2.2, 1, 2.2], IRON, 1.4); aFill(ctx, [-0.2, -4.8, 2, -4.8, 2, 4.8, -0.2, 4.8], OLD_GOLD, 1.1); ctx.restore(); disc(ctx, 7, 0, 1.8, c); ctx.restore();
  ctx.restore();
}
// GRAVEDIGGER: the dead man who sees to the walls.
function gravedigger(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k), c = BONE;
  boneLegs(ctx, k, c); ctx.save(); ctx.translate(0, bob - 3.4);
  ctx.save(); ctx.translate(-6.4, -13); ctx.rotate(-0.16); aFill(ctx, [-4, 9, -5.4, -7, -2.6, -11.6, 2.6, -11.6, 5, -7, 4, 9], '#8a6238', 1.6); seg(ctx, 0, -9, 0, 6, 1.1, '#4d3418', 'butt'); seg(ctx, -3, -5, 3, -5, 1.1, '#4d3418', 'butt'); ctx.restore();
  const p = pole(isAtk, phase, 0.48, [10, -11 + stride * 0.5, -1.45], [0, -18, -2.3], [9, -9, 0.7]), a = along(p, 3), b = along(p, -5);
  arm(ctx, 3.4, -16.8, 7.6, -14, a[0], a[1], 2, c, c); ribs(ctx, c);
  aFill(ctx, [-4.4, -9.6, 4.6, -9.6, 5.2 + lag * 0.4, -1, -4.8 + lag * 0.4, -1], AZ_OLD, 1.4);
  ctx.save(); ctx.translate(0.8, -23.4); skull(ctx, 0, 0, 0.84, c, {}); aFill(ctx, [-8.4, -3.4, 8.6, -4.4, 8.6, -2.6, -8.2, -1.6], SABLE, 1.3); aFill(ctx, [-4.8, -3.6, -4.4, -10.6, 4, -11, 4.8, -4.2], SABLE, 1.4); seg(ctx, -4.6, -5, 4.6, -5.4, 1.6, AZ, 'butt'); ctx.restore();
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 22, -1, 0.1, p.slash); aLimb(ctx, -10, 0, 13, 0, 1.5, WOOD); aFill(ctx, [12, -3.8, 18, -4, 21.6, 0, 18, 4, 12, 3.8], IRON, 1.4); ctx.restore();
  disc(ctx, a[0], a[1], 1.7, c); arm(ctx, -3.8, -17, -5, -12.4, mix(b[0], -2, isAtk ? 0 : 0.5), b[1], 2, c, c);
  ctx.restore();
}

const wing = (ctx, x, y, s, col) => aFill(ctx, [x, y, x - s * 2, y - 5, x - s * 7, y - 11, x - s * 3.4, y - 9, x - s * 5, y - 14, x - s * 0.6, y - 9.4, x + s * 1.6, y - 3], col, 1.3);
// THE KEYWARDEN: nobody comes in. That is the whole job.
function keywarden(ctx, k) {
  const { isAtk, phase } = k, g = gait(k), stride = g.stride * 0.8, { bob, lag } = g;
  cloak(ctx, lag, -13, AZ, BRASS, -13); hBoots(ctx, stride); ctx.save(); ctx.translate(0, bob);
  poleBack(ctx, -5, -5, -7, -35, BRASS); flag(ctx, -6.8, -35, k, () => anvilBadge(ctx));
  const p = pole(isAtk, phase, 0.48, [12, -8 + stride * 0.4, -1.45], [0, -14, -2.4], [10, -8, 0.4]), a = along(p, 3), b = along(p, -4);
  arm(ctx, 4.4, -9.8, 8, -9, a[0], a[1], 3, PINE, SKIN);
  if (!isAtk) arm(ctx, -4.8, -9.6, -7.6, -6.4, -7 - stride * 1.6, -2.8, 3, PINE, SKIN);
  coat(ctx, PINE, 6.6, AZ);
  head(ctx, 0, -15.4, WHITE, 'long', () => { wing(ctx, -4, -4, 1, CREAM); dome(ctx, BRASS, COPPER, COPPER); wing(ctx, 1.4, -5, -0.8, CREAM); }, null, () => { aFill(ctx, [0.6, 11, 6, 11, 5, 15.6, 3, 13.6, 1.6, 15], WHITE, 1.2); aFill(ctx, [0.8, 9.4, 6, 9.4, 6, 11.4, 0.8, 11.4], BRASS, 0.9); });
  // the key of the hold: ring below, two great teeth above
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 26, -1, 0.1, p.slash);
  ctx.beginPath(); ctx.arc(-10, 0, 3.6, 0, TAU); ctx.strokeStyle = A_INK; ctx.lineWidth = 4.6; ctx.stroke(); ctx.strokeStyle = BRASS; ctx.lineWidth = 2.4; ctx.stroke();
  aLimb(ctx, -6, 0, 22, 0, 2.4, BRASS); aFill(ctx, [11, 1, 11, 9, 14.4, 9, 14.4, 5.4, 16.6, 5.4, 16.6, 10.4, 21.4, 10.4, 21.4, 1], BRASS, 1.5); disc(ctx, 23, 0, 2.6, COPPER, 1.2); ctx.restore();
  disc(ctx, a[0], a[1], 2, SKIN); if (isAtk) arm(ctx, -4.6, -9.8, -6.4, -6.2, b[0], b[1], 3, PINE, SKIN);
  ctx.restore();
}
// HOLD MASON: a course of stone on his back, and the hammer to set it.
function holdMason(ctx, k) {
  const { isAtk, phase } = k, g = gait(k), stride = g.stride * 0.8, { bob, lag } = g;
  hBoots(ctx, stride); ctx.save(); ctx.translate(0, bob);
  ctx.save(); ctx.translate(-9, -11); ctx.rotate(-0.12); for (const [x, y, w] of [[-4.6, 1, 9], [-4, -5, 8.6], [-3, -11, 7]]) { const s = [x, y, x + w, y, x + w, y + 6, x, y + 6]; aFill(ctx, s, STONE, 1.5); aHatch(ctx, s, x + 3.4, 1.4, 0.4); } seg(ctx, 0, -12, 0, 7.6, 1.6, LEATHER, 'butt'); ctx.restore();
  coat(ctx, AZ, 6, CREAM); aFill(ctx, [-1, -9.6, 5.6, -9.6, 6, -2.4, -1, -2.4], LEATHER, 1.1);
  head(ctx, 0, -14.8, '#8f5426', 'square', () => { const h = [-6, 1.6, -6.4, -3, -4.4, -6.8, 0.8, -7.8, 5, -5.8, 6, -3.2, -1.8, -3, -2.8, 1.6]; aFill(ctx, h, STEEL, 1.5); aHatch(ctx, h, -2, 1.4, 0.4); disc(ctx, 3.8, -5, 1.9, '#ffb53d', 1.1); });
  const b = isAtk ? lowSwing(phase, 1.9) : { a: 1.5 + stride * 0.2, slash: 0 };
  ctx.save(); ctx.translate(4, -9.8); ctx.rotate(isAtk ? b.a : 0.7); aSlash(ctx, 17, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 5, 0, 2.8, AZ); ctx.save(); ctx.translate(5, 0); ctx.rotate(isAtk ? 0 : -1.9); aLimb(ctx, -2, 0, 8, 0, 1.6, WOOD); aFill(ctx, [6, -4.4, 11.4, -4.4, 11.4, 4.4, 6, 4.4], '#8d939b', 1.4); ctx.restore(); disc(ctx, 5, 0, 1.9, SKIN); ctx.restore();
  ctx.restore();
}

function maidenFace(ctx) { aFill(ctx, [-4.6, -2, -3.2, -5.6, 4, -5.6, 5.4, -1, 6.6, 1.4, 5.2, 2.4, 4.4, 5, -1.6, 5.2, -4.4, 2.4], SKIN, 1.4); ctx.fillStyle = A_INK; ctx.fillRect(2.6, -1.4, 1.6, 2.4); seg(ctx, 1.8, -2.9, 5, -2.6, 1, '#a8762c', 'butt'); }
// THE LADY MARSHAL: the king rode out to be a hero. She stayed and won the war.
function ladyMarshal(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k);
  cloak(ctx, lag, -18, AZ, GOLD, -16); hBoots(ctx, stride, '#8d949b'); ctx.save(); ctx.translate(0, bob);
  const lift = isAtk ? Math.sin(phase * Math.PI) * 2.4 : 0;
  aLimb(ctx, 13, -1 - bob, 13, -40 - lift, 1.5, WOOD); aFill(ctx, [11, -40 - lift, 13, -45.6 - lift, 15, -40 - lift], GOLD, 1.1); flag(ctx, 13, -40 - lift, k, () => lily(ctx, 0, 0, 4.4, GOLD, 0.7), AZ, -1);
  arm(ctx, 4, -14.4, 8.4, -11.4, 13, -12.4 - lift, 2.8, STEEL_L, STEEL);
  aFill(ctx, [-4.8, -9.6, 5, -9.6, 7.4 + lag * 0.4, -2, 1, -1.2, -6.6 + lag * 0.4, -2], CREAM, 1.6); flat(ctx, [0.8, -9, 4.4, -9, 6.4 + lag * 0.4, -2.6, 1.4, -2], AZ);
  const t = [-5.4, -14.8, -3.8, -17, 4, -17, 5.6, -14.6, 4.6, -9, -4.4, -9]; aFill(ctx, t, STEEL_L, 1.6); aHatch(ctx, t, -1.6, 1.4, 0.4); lily(ctx, 1, -12.8, 2.6, GOLD, 0.6); seg(ctx, -4.8, -9, 5, -9, 2, GOLD, 'butt');
  ctx.save(); ctx.translate(0.4, -21.4);
  const h = [-1, -6.4, -5.6, -4.6, -7.4, 1, -10 - lag * 0.6, 8, -7.6 - lag, 14.6, -4.6 - lag * 0.6, 12, -3.4, 6, -2, 2]; aFill(ctx, h, HAIR, 1.5); aHatch(ctx, h, -5, 1.6, 0.4);
  maidenFace(ctx); aFill(ctx, [-5, 0.4, -5.4, -4.6, -2, -7.6, 3, -7.4, 5.4, -4.4, 0.4, -4.6, -2.4, -1.6], HAIR, 1.3); ctx.rotate(-0.06); crown(ctx, 0, -5.6, 0.92, GOLD, '#c23a30'); ctx.restore();
  const b = isAtk ? lowSwing(phase, 1.95) : { a: 1.95 + stride * 0.18, slash: 0 };
  ctx.save(); ctx.translate(-4.2, -14.4); ctx.rotate(b.a); aSlash(ctx, 25, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 6.4, 0, 2.8, STEEL_L);
  ctx.save(); ctx.translate(6.4, 0); ctx.rotate(isAtk ? mix(0.5, 0, phase / 0.3) : 0.5); aFill(ctx, [1, -1.8, 15.6, -1.4, 19, 0, 15.6, 1.4, 1, 1.8], '#eef2f4', 1.3); aFill(ctx, [-0.4, -4.6, 1.8, -4.6, 1.8, 4.6, -0.4, 4.6], GOLD, 1.1); ctx.restore(); disc(ctx, 6.4, 0, 2, STEEL); ctx.restore();
  aFill(ctx, [-7.4, -13, -7, -16.6, -3.6, -17.8, -1.4, -15.4, -2.4, -12.6], STEEL_L, 1.3);
  ctx.restore();
}
// CATHEDRAL MASON: a pair of compasses on his back, and an opinion about your arches.
function cathedralMason(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k);
  hBoots(ctx, stride, LEATHER); ctx.save(); ctx.translate(0, bob);
  aLimb(ctx, -7, -29, -12.6, -7, 1.6, GOLD); aLimb(ctx, -7, -29, -2.4, -8, 1.6, GOLD); disc(ctx, -7, -29, 2.4, GOLD, 1.2); seg(ctx, -10.6, -16, -3.8, -16, 1.4, A_INK, 'butt');
  const t = [-5.8, -14.8, -4.2, -16.8, 4.2, -16.8, 5.8, -14.8, 6.4, -3.2, -6.4, -3.2]; aFill(ctx, t, AZ, 1.6); aHatch(ctx, t, -2, 1.5, 0.45); aFill(ctx, [-1.4, -14, 5, -14, 5.8, -3.8, -1.8, -3.8], CREAM, 1.2); seg(ctx, -5.8, -9, 5.8, -9, 1.8, LEATHER, 'butt');
  ctx.save(); ctx.translate(0.2, -21); maidenFace(ctx); aFill(ctx, [-0.6, 3, 5.6, 2.6, 5, 7, 2, 8, -1.4, 5.4], '#8a8378', 1.2); aFill(ctx, [-6.2, -1, -6.4, -5.6, -3, -9.4, 4.4, -9.4, 6.4, -5.6, 5.8, -3.4, -2, -3.6, -3, -0.6], CREAM, 1.5); seg(ctx, -5.6, -4.6, 5.8, -4.9, 1.8, AZ, 'butt'); ctx.restore();
  const b = isAtk ? lowSwing(phase, 1.9) : { a: 0.8 + stride * 0.1, slash: 0 };
  arm(ctx, -4, -13.8, -4.4, -9.6, 3, -8, 2.7, AZ, SKIN); aFill(ctx, [3, -12, 11.4, -12, 11.4, -5.6, 3, -5.6], '#e7e1cf', 1.5); seg(ctx, 5, -9, 9.4, -9, 0.9, '#a8a08a', 'butt');
  ctx.save(); ctx.translate(3.6, -14); ctx.rotate(isAtk ? b.a : -0.5); aSlash(ctx, 18, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 5.6, 0, 2.7, AZ); ctx.save(); ctx.translate(5.6, 0); ctx.rotate(isAtk ? 0 : -0.9); aLimb(ctx, -2, 0, 7, 0, 1.5, WOOD); aFill(ctx, [6, -3.6, 11.4, -4.2, 11.4, 4.2, 6, 3.6], '#a87845', 1.4); ctx.restore(); disc(ctx, 5.6, 0, 1.8, SKIN); ctx.restore();
  ctx.restore();
}

const leader = (id, paint) => registerWoodcutUnit(id, { meta: UNIT_TYPES[id], paint, shadow: [11, 5], reach: [24, -10], wide: true });
leader('defender_lateking', lateKing);
leader('defender_keywarden', keywarden);
leader('defender_ladymarshal', ladyMarshal);
const builder = (meta, paint) => registerWoodcutUnit(meta.id, { meta, paint, shadow: [8.5, 4.2], reach: [20, -8], wide: true });
builder(UNDEAD_UNIT_TYPES.undead_gravedigger, gravedigger);
builder(DWARF_UNIT_TYPES.dwarf_mason, holdMason);
builder(LILY_UNIT_TYPES.lily_mason, cathedralMason);
