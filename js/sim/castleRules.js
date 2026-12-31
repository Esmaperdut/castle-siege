// js/sim/castleRules.js
// What an army's own castle means for the siege (GARRISONS[..].castle, js/config.js). One rule for each:
//   Ork Horde         ruins, gold: nobody ever mended it. It begins with a tower down, a stretch of wall open and two
//                     shut with planks, others every match and never a gate; and with the gold nobody spent on masons.
//                     planks, close: and nobody ever will. What has fallen goes up again in half the time, but it is of
//                     planks from then on, and only so strong as planks are.
//   Patient Dynasty   wall, close: built once. Stronger walls, but a fallen one takes long to close, whoever does it.
//                     seal: the north gate, where there is another one, was walled up: a stretch of wall like the others.
//   Walking Wood      wall, grows: it is alive. Weaker walls that never stop growing back, even while they are struck: a few
//                     enemies get nowhere, a crowd is soon through. A gap grows shut as a hedge (js/sim/rings.js).
//   Undead Host       wall, dead: it is a grave. Weaker walls, but whenever a stretch falls the dead in it stand up in the
//                     gap and hold it (js/sim/wallDead.js).
//   Grudge Hold       better, gold: they are never finished. Whatever a mason mends comes out stronger than it was, and with
//                     nothing to mend he builds on (bronze bands show it: js/breachArt.js), until it falls; and such
//                     masons cost them some of the gold they begin with.
//   Lily Kingdom      banners: the Lady Marshal's circle stays with her banner on the last two towers she was at; all her
//                     circles are smaller than the other Commanders' (js/sim/commander.js).
//   Black Court       wall, blades: whoever comes over the battlements is cut (js/sim/sieges.js, ramp.js, nightflight.js); weaker walls.
// How the castle looks is no part of this: js/castleStyles.js.
import { BREACH_SHUT, WORLD_SPEED, garrisonOf } from '../config.js';
import { faceOf } from '../wholeCastle.js';
import { asItStands, joinGaps, touch } from './collapse.js';
import { cornerSpace, pictureOf } from '../ruinArt.js';
import { closeGap, madeWhole } from './defenders.js';
import { inGap } from './holdGap.js';
import { emitBurst, emitPopup, emitRing } from '../particles.js';
import { sfxAt } from './state.js';

/** Before anything is worked out from it: the match's own copy of the castle, as strong as those who hold it build. */
export function fitCastle(castle, rules) {
  if (!rules || !castle.plan) return; // (a castle every match shares is never changed)
  if (rules.seal) {
    const gates = castle.segments.filter((s) => s.kind === 'gate' && !s.inner), north = gates.find((s) => s.side === 'N');
    if (north && gates.length > 1) {
      const walls = castle.segments.filter((s) => s.kind === 'wall' && faceOf(s) === 'N').map((s) => s.maxHp);
      Object.assign(north, { kind: 'wall', sealed: true, name: 'Sealed Door', maxHp: Math.max(north.maxHp, ...walls) });
    }
  }
  if (rules.wall) for (const s of castle.segments) s.maxHp = Math.round(s.maxHp * rules.wall);
}

/** An old ruin: what lay in pieces before the first enemy came. */
export function layRuins(g) {
  const R = garrisonOf(g).castle?.ruins, c = g.castle;
  if (!R || !c.plan) return;
  const out = [], picked = (list, n) => {
    for (let i = 0; i < n; i++) {
      const free = list.filter((s) => !out.includes(s) && !out.some((o) => touch(o, s)));
      if (!free.length) return;
      out.push(free[Math.floor(g.rng.next() * free.length) % free.length]);
    }
  };
  const may = c.segments.filter((s) => s.kind !== 'gate' && !s.inner && !s.sealed);
  picked(may.filter((s) => s.kind === 'tower'), R.towers);
  const down = out.length, walls = may.filter((s) => s.kind === 'wall');
  picked(walls, R.open + R.planks);
  if (!out.length) return;
  for (const s of out) { g.breached.add(s.id); g.segmentHp[s.id] = 0; hasFallen(g, s); }
  asItStands(g);
  for (const s of out) if (s.takes?.tower || s.corner) { s.space = cornerSpace(c, s); if (g.base && typeof document !== 'undefined') s.ruin = pictureOf(g.base, s); }
  for (const s of out.slice(down + R.open)) { g.breached.delete(s.id); g.patched[s.id] = true; g.segmentHp[s.id] = s.maxHp; }
  asItStands(g);
  joinGaps(g);
  g.nav.markDirty();
  g.nav.ensureBuilt(g);
}

/** Stretch `s` has fallen: whatever closes it in an ork castle will be of planks, and what dwarfs had built on is lost. */
export function hasFallen(g, s) {
  const P = garrisonOf(g).castle?.planks;
  if (P && !s.planks) { s.planks = true; s.maxHp = Math.round(s.maxHp * P); }
  if (g.bettered[s.id]) { s.maxHp = s.built; delete g.bettered[s.id]; }
  delete g.growing[s.id];
}

/** For how long stretch `s` of a living castle has been growing (s); 0: whole, or a gap with an enemy in it. */
export function growsFor(g, s) {
  const t = g.growing[s.id];
  return t === undefined ? 0 : g.time - t;
}

const ABOUT = 60; // px round a gap: no enemy so near it while it grows, whoever holds him there
const foeAt = (g, s) => g.invaders.some((u) => u.layer === 0 && u.state !== 'death' && !u.remove && !u.climbing && inGap(s, u.x, u.y, ABOUT));

/** The living wall. */
export function growWalls(g, dt) {
  const rate = garrisonOf(g).castle?.grows;
  if (!rate) return;
  for (const s of g.castle.segments) {
    const open = g.breached.has(s.id), more = rate * s.maxHp * dt / WORLD_SPEED;
    if (!open && g.segmentHp[s.id] >= s.maxHp) { delete g.growing[s.id]; continue; }
    // (a gap grows while no enemy is in it or about it: he is looked for four times a second, and once more before it shuts)
    if (!open) g.growing[s.id] ??= g.time;
    else if (g.tick % 15 === 0 || (g.rebuildProgress[s.id] || 0) + more >= s.maxHp * BREACH_SHUT) { if (foeAt(g, s)) delete g.growing[s.id]; else g.growing[s.id] ??= g.time; }
    if (g.growing[s.id] === undefined) continue;
    if (open) { closeGap(g, s, more, s.entryPoint, null); continue; }
    g.segmentHp[s.id] = Math.min(s.maxHp, g.segmentHp[s.id] + more);
    if (g.segmentHp[s.id] >= s.maxHp && g.patched[s.id]) madeWhole(g, s);
  }
}

/** Is stretch `s` of a dwarf castle still to be made stronger than it was built? */
export function canBuildOn(g, s) {
  return !!garrisonOf(g).castle?.better && !s.inner && !g.breached.has(s.id) && !g.patched[s.id] && !((g.bettered[s.id] || 0) >= 1);
}
/** A mason has done `work` on stretch `s`, mending it or not: some of it goes into making it stronger. */
export function buildOn(g, s, work) {
  const B = garrisonOf(g).castle?.better;
  if (!canBuildOn(g, s)) return;
  s.built ??= s.maxHp;
  const top = Math.round(s.built * (1 + B.by));
  s.maxHp = Math.min(top, s.maxHp + work * B.pace);
  g.bettered[s.id] = (s.maxHp - s.built) / (top - s.built);
  if (s.maxHp >= top) emitPopup(g.fx, s.x + s.w / 2, s.y + s.h / 2 - 20, 'BUILT STRONGER!', '#e6b364', 13, { priority: true });
}

/** Lady Marshal's banner goes up on tower t; she has only so many, and the oldest comes down. */
export function plantBanner(g, t) {
  const at = g.banners.indexOf(t.id);
  if (at >= 0) g.banners.splice(at, 1); // (hers already: it is the newest again)
  g.banners.push(t.id);
  if (g.banners.length > garrisonOf(g).castle.banners.n) g.banners.shift();
  if (at >= 0) return;
  emitRing(g.fx, t.x, t.y, { r0: 14, r1: g.auraRadius, life: 0.7, color: 'rgba(255, 226, 132, 0.8)', width: 2.6 });
  sfxAt(g, t, 'marshalWard');
}
/** The towers her banner flies over, the oldest first. */
export const bannerTowers = (g) => g.banners.map((id) => g.castle.towers.find((t) => t.id === id && !t.timber)).filter(Boolean);
/** She plants one where she stands; and a tower that has fallen, or is only planks, flies none. */
export function tickBanners(g) {
  if (!garrisonOf(g).castle?.banners) return;
  const c = g.commander;
  g.banners = bannerTowers(g).map((t) => t.id);
  if (c.dead || c.layer !== 1) return;
  const t = g.castle.towers.find((q) => !q.timber && (q.x - c.x) ** 2 + (q.y - c.y) ** 2 < q.r ** 2);
  if (t && g.banners.at(-1) !== t.id) plantBanner(g, t);
}

/** An attacker has come over the battlements of the Black Court. */
export function cutClimber(g, u) {
  const K = garrisonOf(g).castle?.blades;
  if (!K || u.state === 'death') return;
  const cut = Math.min(u.maxHp * K.share, K.most, u.hp - 1);
  if (!(cut > 0)) return;
  u.hp -= cut; u.flash = 1;
  g.stats.damageDealt += cut;
  emitBurst(g.fx, u.x, u.y - 10, { count: 7, kind: 'blood', color: '#a9263f', speed: 80, life: 0.45, size: 2.2, gravity: 160 });
  emitBurst(g.fx, u.x, u.y - 10, { count: 4, kind: 'spark', color: '#e2e6f0', speed: 90, life: 0.25, size: 1.8 });
}
