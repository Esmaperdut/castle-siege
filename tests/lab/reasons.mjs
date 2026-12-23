// Why a unit did what the yardstick (lab/viewer.mjs) calls a fault. The yardstick only knows that it
// turned back, stopped or stood; a person watching also sees the reason: its ladder fell, its foe
// died, a wall came down. Those are counted apart; what is left had no reason anybody could see.
// Each reason is an event in the match, never "the game meant to".

const WIN = { nervous: 18, aimless: 28, yoyo: 60, treadmill: 7, overlap: 4, slides: 5, jam: 35, 'gap ahead': 10, 'looks on': 18, 'ignores foe': 10, jump: 3, frozen: 25 }; // samples looked back over (5 a second)

export class Reasons {
  constructor(g, { CONFIG, NAV }) { this.g = g; this.r = CONFIG.bodyRadius; this.nav = NAV; this.log = new Map(); this.up = new Map(); this.alive = new Map(); }

  /** Once a sample, before the yardstick is fed. */
  feed() {
    const { g } = this, A = g.invaders.filter((u) => !u.remove), D = g.defenders.filter((u) => !u.remove);
    this.alive = new Map(); for (const u of [...A, ...D, ...(g.commander.dead ? [] : [g.commander])]) if (u.state !== 'death') this.alive.set(u.id, u);
    for (const s of g.sieges) if (s.state === 'docked' && !this.up.has(s.id)) this.up.set(s.id, g.time);
    const ladders = A.filter((u) => u.ladderId && u.role === 'carrier'), passing = [...A, ...D].filter((u) => u._squeezeT > g.time - 0.2);
    for (const L of [A, D]) for (const u of L) {
      const foe = u._meleeTargetId ?? (u.zoneTarget?.kind === 'unit' ? u.zoneTarget.ref.id : null) ?? null, f = foe != null ? this.alive.get(foe) : null;
      const lad = u.waitClimb && u.ladderId ? g.sieges.find((z) => z.id === u.ladderId) : null;
      const q = { t: g.time, x: u.x, y: u.y, foe, fx: f?.x, fy: f?.y, fl: f?.layer, ver: g.nav.version, seg: u.segId, mason: !!u.repairRoute || !!u.activeRepairId,
        eng: u.ladderId ?? (g.time - (u._ascentAt ?? -9) < 0.3 ? u.ascentId : null) ?? (u.zoneTarget?.isSiege ? u.zoneTarget.ref.id : null) ?? null,
        fight: !!u.attacking || g.time - (u._shoveT ?? -9) < 0.2, turn: !!(lad && lad.climberIds?.length), line: this.inLine(u),
        ladder: ladders.some((w) => w !== u && w.layer === u.layer && Math.hypot(w.x - u.x, w.y - u.y) < 30),
        passed: u._squeezeT > g.time - 0.2 || passing.some((w) => w !== u && w.layer === u.layer && Math.abs(w.x - u.x) < 20 && Math.abs(w.y - u.y) < 20) };
      let l = this.log.get(u.id); if (!l) this.log.set(u.id, l = []);
      l.push(q); if (l.length > 62) l.shift();
    }
  }

  /** It stands right behind another who waits for the next ..., up to one who strikes, shoots or moves. */
  inLine(u) {
    for (let k = 0; k < 40 && u; k++) {
      if (u.attacking || !u._held) return k > 0;
      const w = u._waitFor;
      if (!w || Math.hypot(w.x - u.x, w.y - u.y) > this.r(u) + this.r(w) + 18) return false;
      u = w;
    }
    return false;
  }

  why(kind, u) {
    const { g } = this, w = (this.log.get(u.id) || []).slice(-(WIN[kind] || 10)); if (!w.length) return null;
    const a = w[0], z = w[w.length - 1], moved = Math.hypot(a.x - z.x, a.y - z.y);
    for (const q of w) if (q.eng != null) { const s = g.sieges.find((e) => e.id === q.eng); if (!s || s.remove || s.state === 'destroyed') return 'its ladder or tower fell'; }
    const seen = new Set();
    for (const q of w) if (q.foe != null && !seen.has(q.foe)) { seen.add(q.foe); const f = this.alive.get(q.foe); if (!f) return 'its foe died'; if (f.layer !== q.fl || Math.hypot(f.x - q.fx, f.y - q.fy) > 25) return 'its foe moved'; }
    if (w.some((q) => q.fight)) return 'in the press of a fight';
    if (w.some((q) => q.eng != null && (this.up.get(q.eng) ?? -9) > a.t)) return 'a ladder went up';
    if (a.ver !== z.ver) return 'a wall fell or a gate shut';
    if (moved < 60 && w.some((q) => q.ladder)) return 'made way for a ladder';
    if (z.turn && w.filter((q) => q.turn).length > w.length * 0.6) return 'waits its turn at a ladder';
    if (a.seg && a.seg !== z.seg && g.breached.has(z.seg)) return 'goes for an open breach';
    if (/mason/.test(u.type) && z.mason && !a.mason) return 'called to a repair';
    if (kind === 'aimless' && !this.nav.hasGridLOS(u.side === 'a' ? g.nav.invGround : u.layer ? g.nav.defL1 : g.nav.defL0, a.x, a.y, z.x, z.y)) return 'walked round a wall';
    if (kind === 'jam' && z.line) return 'stands in the queue behind those at work';
    if (kind === 'overlap' && w.some((q) => q.passed)) return 'passing';
    return null;
  }
}

/** Soldiers on the march who don't get on, though nothing holds them there: (d) => seconds stood, or 0. */
export class Frozen {
  constructor() { this.m = new Map(); }
  check(g, d) {
    if (d.state === 'death' || !d.route?.length || d.attacking || d.route[0].hold) { this.m.delete(d.id); return 0; }
    const m = this.m.get(d.id);
    if (!m || Math.hypot(d.x - m.x, d.y - m.y) > 12) { this.m.set(d.id, { x: d.x, y: d.y, t: g.time }); return 0; }
    return g.time - m.t;
  }
}
