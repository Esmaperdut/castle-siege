// js/sim/castleRules.js
// What an army's own castle means for the siege (GARRISONS[..].castle, js/config.js). One rule for each:
//   Ork Horde         ruins, gold: nobody ever mended it. It begins with a tower down, a stretch of wall open and two
//                     shut with planks, others every match and never a gate; and with the gold nobody spent on masons.
//   Patient Dynasty   wall, close: built once. Stronger walls, but a fallen one takes long to close, whoever does it.
//                     seal: the north gate, where there is another one, was walled up: a stretch of wall like the others.
//   Walking Wood      wall, heal: it is alive. Weaker walls, but a stretch that has been left alone for a while mends itself.
//   Undead Host       wall, dead: it is a grave. Weaker walls, but whenever a stretch falls the dead in it stand up in the
//                     gap and hold it (js/sim/wallDead.js).
//   Grudge Hold       better, gold: they learn. A stretch that fell and is whole again is stronger than it was built (bronze
//                     bands show it: js/breachArt.js); and such masons cost them some of the gold they begin with.
//   Lily Kingdom      tower, banners: a banner on every tower that stands shields the soldiers near it; the towers are weaker.
//   Black Court       wall, blades: whoever climbs over the battlements is cut (js/sim/sieges.js, nightflight.js); weaker walls.
// How the castle looks is no part of this: js/castleStyles.js.
import { WORLD_SPEED, garrisonOf } from '../config.js';
import { faceOf } from '../wholeCastle.js';
import { asItStands, joinGaps, touch } from './collapse.js';
import { cornerSpace, pictureOf } from '../ruinArt.js';
import { madeWhole } from './defenders.js';
import { emitBurst, emitPopup } from '../particles.js';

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
  if (rules.tower) for (const s of castle.segments) if (s.kind === 'tower' || s.takes?.tower) s.maxHp = Math.round(s.maxHp * rules.tower);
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
  for (const s of out) { g.breached.add(s.id); g.segmentHp[s.id] = 0; }
  asItStands(g);
  for (const s of out) if (s.takes?.tower || s.corner) { s.space = cornerSpace(c, s); if (g.base && typeof document !== 'undefined') s.ruin = pictureOf(g.base, s); }
  for (const s of out.slice(down + R.open)) { g.breached.delete(s.id); g.patched[s.id] = true; g.segmentHp[s.id] = s.maxHp * R.left; }
  asItStands(g);
  joinGaps(g);
  g.nav.markDirty();
  g.nav.ensureBuilt(g);
}

/** The living wall. */
export function healWalls(g, dt) {
  const H = garrisonOf(g).castle?.heal;
  if (!H) return;
  for (const s of g.castle.segments) {
    const hp = g.segmentHp[s.id];
    if (hp >= s.maxHp || g.breached.has(s.id) || g.patched[s.id]?.hedge || g.time - (g.struckAt[s.id] ?? -1e9) < H.after * WORLD_SPEED) continue; // (a hedge mends itself already: js/sim/rings.js)
    g.segmentHp[s.id] = Math.min(s.maxHp, hp + H.rate * s.maxHp * dt / WORLD_SPEED);
    if (g.segmentHp[s.id] >= s.maxHp && g.patched[s.id]) madeWhole(g, s);
  }
}

/** Whole again: and the dwarfs have seen where it gave way. */
export function buildBetter(g, seg) {
  const B = garrisonOf(g).castle?.better, n = g.bettered[seg.id] || 0;
  if (!B || seg.inner || n >= B.most) return;
  const built = seg.maxHp / (1 + n * B.by);
  g.bettered[seg.id] = n + 1;
  g.segmentHp[seg.id] = seg.maxHp = Math.round(built * (1 + (n + 1) * B.by));
  emitPopup(g.fx, seg.x + seg.w / 2, seg.y + seg.h / 2 - 20, 'BUILT BETTER!', '#e6b364', 13, { priority: true });
}

/** Does a banner fly over this tower? Not while it is patched with planks (and one that lies in ruins is not among them). */
export const fliesBanner = (t) => !t.timber;
/** Is soldier d near a banner of the Lily's? */
export function underBanner(g, d) {
  const B = garrisonOf(g).castle?.banners;
  return !!B && g.castle.towers.some((t) => fliesBanner(t) && (t.x - d.x) ** 2 + (t.y - d.y) ** 2 < B.reach ** 2);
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
