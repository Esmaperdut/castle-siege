// Crowd pressure. An attacker that has reached its objective — the wall/gate it is breaking, or the base
// of a hold — but can't strike it (every slot taken, or the way up held) still pushes on
// it: it adds a share of its blow. Numbers then count even where the front is narrow.
import { CROWD_PRESSURE, MORALE, wallDmgMul } from '../config.js';
import { rectDist } from '../utils.js';
import { isPointInZone } from '../castles.js';
import { getSegment } from './state.js';
import { damageSegment, damageKeep } from './combat.js';
import { invaderIsKeepRush } from './invaders.js';

const REACH = 80; // px from the hold's base that counts as "at it"
// px from a wall or gate: its whole waiting crowd (a narrow gate's queue runs well back). Only
// those waiting for that wall count, so this only guards against stragglers flagged as waiting
const SEG_REACH = 140;
const PULSE = 0.5; // s between applications (keeps hit effects sparse)

// a hold on a walled platform is pressed at the platform's foot, any other at its walls
function holdBase(g, ks) {
  const k = ks.def;
  const p = g.castle.keepPlatform;
  const cx = k.x + k.w * 0.5;
  const cy = k.y + k.h * 0.5;
  return p && cx >= p.x && cx <= p.x + p.w && cy >= p.y && cy <= p.y + p.h ? p : k;
}

// Morale rule. Steps: one per wall section and yard (g.moraleMax). The target (g.morale) is the
// zones where living defenders outnumber attackers (a zone without defenders is not held; the
// commander doesn't count), minus open breaches. The applied morale (g.moraleShown, what the HUD
// bar shows) walks toward the target one step per MORALE.stepS seconds.
function updateMorale(g, dt) {
  const zones = g.castle.zones || [];
  if (g._moraleT == null || g.time - g._moraleT >= MORALE.tick) {
    g._moraleT = g.time;
    let held = 0;
    for (const z of zones) {
      let nd = 0, na = 0;
      for (const d of g.defenders) if (d.state !== 'death' && !d.remove && d.layer === z.layer && isPointInZone(g.castle, z, d.x, d.y, 2)) nd++;
      if (!nd) continue;
      for (const u of g.invaders) if (u.state !== 'death' && !u.remove && u.entered && u.layer === z.layer && isPointInZone(g.castle, z, u.x, u.y, 2)) na++;
      if (nd > na) held++;
    }
    g.moraleMax = zones.length;
    g.morale = Math.max(0, Math.min(zones.length, held - g.breached.size));
    if (g.moraleShown == null) g.moraleShown = g.morale;
  }
  const step = dt / MORALE.stepS;
  g.moraleShown += Math.max(-step, Math.min(step, g.morale - g.moraleShown));
  g._moraleSum = (g._moraleSum || 0) + g.moraleShown / g.moraleMax * dt; g._moraleN = (g._moraleN || 0) + dt; // lab stats
}

export function applyCrowdPressure(g, dt) {
  if ((g.rules && g.rules.morale) || (g.__exp && g.__exp.territory)) updateMorale(g, dt);
  const share = g.crowdPressure ?? CROWD_PRESSURE; // g.crowdPressure: per-game override (tests)
  if (!share) return;
  const acc = g._pressAcc || (g._pressAcc = { t: 0, seg: {}, keep: new Map() });
  for (const inv of g.invaders) {
    if (inv.state === 'death' || inv.remove || inv.layer !== 0 || inv.role === 'archer') continue;
    if (inv.attacking || inv.climbing || inv.descending || !inv.entered || !inv.cfg) continue;
    const per = share * dt / (inv.cfg.atkDur || 1);
    // the wall or gate it is waiting at (an inner gate, past the outer wall it was sent to)
    const waitSeg = inv._hackSeg || inv.segId;
    // waiting its turn: queued behind the line, or in the second row with a short weapon
    if ((inv.hackWait || inv.dbg === 'hack-backrow') && waitSeg && !g.breached.has(waitSeg)) {
      const seg = getSegment(g, waitSeg);
      if (seg && rectDist(inv.x, inv.y, seg) <= SEG_REACH) {
        acc.seg[seg.id] = (acc.seg[seg.id] || 0) + per * (inv.cfg.chip || 0) * g.diff.dmgMul * wallDmgMul(inv.cfg);
        continue;
      }
    }
    // only attackers ordered against the hold press it (not ones passing by or hunting
    // its defenders, and not before the horde is big enough to storm the hold at all)
    if (!invaderIsKeepRush(g, inv)) continue;
    for (const ks of g.keeps) {
      if (ks.fallen) continue;
      if (rectDist(inv.x, inv.y, holdBase(g, ks)) > REACH) continue;
      acc.keep.set(ks, (acc.keep.get(ks) || 0) + per * inv.dmg * wallDmgMul(inv.cfg));
      break;
    }
  }
  acc.t += dt;
  if (acc.t < PULSE) return;
  acc.t = 0;
  const st = g._pressStats || (g._pressStats = { seg: 0, keep: 0 });
  for (const id in acc.seg) { damageSegment(g, id, acc.seg[id]); st.seg += acc.seg[id]; }
  for (const [ks, amt] of acc.keep) { damageKeep(g, amt, ks.def); st.keep += amt; }
  acc.seg = {};
  acc.keep.clear();
}
