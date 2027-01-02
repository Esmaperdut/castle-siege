// js/render.js
// World rendering only (HUD lives in js/hud.js). Draw order is strictly:
//   1 baked terrain + dynamic castle (cracks / breaches / banner)
//   2 ground decals: oil puddles, station beacons, commander aura
//   3 layer-0 entities + ladders + rams (Y-sorted)
//   4 siege towers (upper-deck drawbridge overlaps the wall edge cleanly)
//   5 layer-1 rampart / watchtower entities (Y-sorted)
//   6 projectiles, particles, popups, surge arrows

import { drawInnerGateLeaves } from './gorgeTerrain.js';
import { drawWallBar, drawWaking, drawWallDead } from './breachArt.js';
import { groundZoneBelow, getStairCorridorAt, WORLD_W, WORLD_H, WALL_FACE_H, INNER_NORTH_FACE_H, getTowerBonusAt, getZoneAt, getZoneById, getOuterRects, hasSplitGround, towerDrumH, isInCourtyardArea } from './castles.js';
import {
  drawCastleDynamic, drawKeepBar, drawCommanderAura, drawStationBeacon, drawDebugGeometry,
} from './terrain.js';
import { findPostSpot } from './game.js';
import { drawAnyUnit, drawAnyPortrait } from './artStyle.js';
import { styleOf } from './castleStyles.js';
import { bannerTowers, growsFor } from './sim/castleRules.js';
import { unitArtHalfWidth, canAim } from './woodcutArt.js';
import { drawProjectile } from './siegeArt.js';
import { UNIT_TYPES } from './unitArt.js';
import { ORK_UNIT_TYPES, drawOrkProjectile } from './orkArt.js';
import { UNDEAD_UNIT_TYPES } from './undeadMeta.js';
import { LILY_UNIT_TYPES } from './lilyMeta.js';
import { DWARF_UNIT_TYPES } from './dwarfMeta.js';
import { TOMB_UNIT_TYPES } from './tombMeta.js';
import { DROWNED_UNIT_TYPES } from './drownedMeta.js';
import { drawLane, drawLaneCount } from './nightView.js';
import { drawCourse, drawCourseCount } from './chargeView.js';
import { SIEGE, TOWER_CREW } from './config.js';
import { drawLilyBlessing } from './lilyArt.js';
import { bomb, keg } from './dwarfArt.js';
import { drawFlight, drawLandingMark, heightOf, onTheWing, overOwl } from './flightArt.js';
import { drawSiegeEngine, engineGroundOffset } from './siegeEngineArt.js';
import { ENGINE_SIZE, deckSpot } from './towerDeck.js';
import { onLadder } from './sim/invaders.js';
import { drawParticles, drawPopups } from './particles.js';
import { BREACH_SHUT, SCRATCHED, POST_RADIUS, DEFENDERS, FOOT_MARKERS, bodyRadius, partOf, garrisonOf } from './config.js';
import { clamp } from './utils.js';
import { drawFalls } from './ruinArt.js';
import { dustAt } from './sim/collapse.js';
import { drawWake, wakeThings } from './tallowArt.js';
import { drawCourt, drawMercyPart } from './courtView.js';
import { mercyAt, GREAT } from './sim/courtGuard.js';
import { budOf } from './sim/rings.js';
import { drawLeaves } from './groveGarrisonArt.js';
import { drawRent, drawTombGround, tombThings, load } from './tombView.js';
import { TURN } from './sim/hourglass.js';
import { headsOf } from './sim/invaders.js';
import { drawHauled, drawChainsMark } from './captiveView.js';
import { SLAY } from './sim/captives.js';
import { anchorThings, anchorPose } from './anchorView.js';
import { groveThings, rootPose, drawRootUp, drawWood, drawGaze, drawHunt } from './groveView.js';
import { drawSapling } from './groveArt.js';
import { GROVE_UNIT_TYPES } from './groveMeta.js';
import { GROW } from './sim/grove.js';
import { standsOff } from './sim/state.js';
import { isHost, artOf } from './garrisons.js';
import { ARROW_ARC, siegeStrikePoint } from './sim/combat.js';

function hpColor(pct) {
  if (pct > 0.6) return '#6fbf5e';
  if (pct > 0.3) return '#e8a838';
  return '#d9483b';
}

function drawBar(ctx, x, y, w, h, pct, color, alpha = 1) {
  const fillW = Math.max(0, w * clamp(pct, 0, 1));
  const prevA = ctx.globalAlpha;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(12, 9, 6, 0.82)';
  ctx.fillRect(x - w * 0.5 - 1, y - 1, w + 2, h + 2);
  if (fillW > 0.4) {
    ctx.fillStyle = color;
    ctx.fillRect(x - w * 0.5, y, fillW, h);
  }
  ctx.globalAlpha = prevA;
}

// Readability add-on: a faction-tinted footprint under every unit, drawn
// beneath all bodies so each unit's position reads even inside a dense melee.
function drawFootMarkers(ctx, g, list, cull = null) {
  // (always under another army in the player's service, and on mobile small screens for instant clarity)
  const all = g.footMarkers ?? (g.mobile || FOOT_MARKERS);
  if (!all && g.defenderRace === 'human') return;
  let hasDef = false, hasInv = false;
  ctx.save();
  ctx.lineWidth = 1.2;
  // Pass 1: all defenders in a single batched path (1 fill + 1 stroke)
  ctx.beginPath();
  for (let i = 0; i < list.length; i++) {
    const u = list[i];
    if (!u.type || u.state === 'death' || u.insideTower || u.climbing) continue;
    if (!all && !isHost(u.type)) continue;
    if (cull && (u.x < cull.x0 || u.x > cull.x1 || u.y < cull.y0 || u.y > cull.y1)) continue;
    if (u.type.charCodeAt(0) === 100 && u.type.indexOf('defender_') === 0) {
      const r = bodyRadius(u);
      ctx.moveTo(u.x + r, u.y + 1);
      ctx.ellipse(u.x, u.y + 1, r, r * 0.5, 0, 0, Math.PI * 2);
      hasDef = true;
    } else {
      hasInv = true;
    }
  }
  if (hasDef) {
    ctx.fillStyle = 'rgba(70, 140, 230, 0.30)';
    ctx.strokeStyle = 'rgba(120, 190, 255, 0.85)';
    ctx.fill();
    ctx.stroke();
  }
  // Pass 2: all invaders in a single batched path (1 fill + 1 stroke)
  if (hasInv) {
    ctx.beginPath();
    for (let i = 0; i < list.length; i++) {
      const u = list[i];
      if (!u.type || u.state === 'death' || u.insideTower || u.climbing) continue;
      if (!all && !isHost(u.type)) continue;
      if (cull && (u.x < cull.x0 || u.x > cull.x1 || u.y < cull.y0 || u.y > cull.y1)) continue;
      if (!(u.type.charCodeAt(0) === 100 && u.type.indexOf('defender_') === 0)) {
        const r = bodyRadius(u);
        ctx.moveTo(u.x + r, u.y + 1);
        ctx.ellipse(u.x, u.y + 1, r, r * 0.5, 0, 0, Math.PI * 2);
      }
    }
    ctx.fillStyle = 'rgba(190, 50, 35, 0.26)';
    ctx.strokeStyle = 'rgba(225, 80, 55, 0.75)';
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------
//  Masonry in front of ground units. The castle is baked under every unit, so a man standing
//  against a wall had his spear and shoulder painted across its top. A ground unit beside or
//  behind a wall or tower is hidden wherever the masonry is drawn: the walls read as tall.
//  (A towering unit - a giant, a charnel hulk - stands over them: only its lower body, up to
//  the wall's height, is hidden, so the club it swings at the men on the wall-walk shows. A unit in front of a wall's visible face
//  is not behind it at all.)
// ---------------------------------------------------------------------

/** The wall bands and towers that can hide ground units, with breached stretches cut out (per frame). */
function unitOccluders(g) {
  const key = g.breached ? g.breached.size : 0;
  if (g._unitOcc && g._unitOcc.key === key && g._unitOcc.castle === g.castle) return g._unitOcc.list;
  const c = g.castle;
  const list = [];
  const gaps = c.segments.filter((sg) => g.breached && g.breached.has(sg.id));
  // the ink outline is drawn centred on the stone's edge: half its width lies outside
  const INK = 1.5;
  // the wall-walks, and the gatehouses (drawn on their own rectangles, which stand a few
  // pixels proud of the wall on some maps). Not an inner gate (Greyhorn's citadel gate): that
  // is a passage at ground level with two wooden leaves, nothing to stand behind
  const gates = c.segments.filter((sg) => (sg.kind === 'gate' || sg.sealed) && !sg.inner && !(g.breached && g.breached.has(sg.id)));
  for (const r of [...(c.ramparts || []), ...gates]) {
    const horiz = r.w >= r.h;
    // its visible south face: the inner north wall's is shorter
    const faceH = isInCourtyardArea(c, r.x + r.w * 0.5, r.y + r.h + 2, 0) ? INNER_NORTH_FACE_H : WALL_FACE_H;
    let spans = [[horiz ? r.x : r.y, horiz ? r.x + r.w : r.y + r.h]];
    for (const sg of gaps) {
      const inBand = sg.x < r.x + r.w && sg.x + sg.w > r.x && sg.y < r.y + r.h && sg.y + sg.h > r.y;
      if (!inBand) continue;
      const g0 = horiz ? sg.x : sg.y;
      const g1 = horiz ? sg.x + sg.w : sg.y + sg.h;
      spans = spans.flatMap(([a, b]) => [[a, Math.min(b, g0)], [Math.max(a, g1), b]]).filter(([a, b]) => b - a > 1);
    }
    for (const [a, b] of spans) {
      const x = horiz ? a : r.x;
      const y = horiz ? r.y : a;
      const w = horiz ? b - a : r.w;
      const h = (horiz ? r.h : b - a) + faceH;
      list.push({ kind: 'rect', x: x - INK, y: y - INK, w: w + INK * 2, h: h + INK, frontY: y + h - faceH, height: WALL_FACE_H }); // (nobody stands on its face: below its edge he is before it)
    }
  }
  for (const tw of c.towers) {
    const drum = towerDrumH(c, tw);
    list.push({ kind: 'tower', x: tw.x, y: tw.y, r: tw.r + INK, drum, frontY: tw.y + drum, height: Math.max(drum, WALL_FACE_H) });
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const o of list) {
    if (o.kind === 'rect') {
      if (o.x < minX) minX = o.x;
      if (o.y < minY) minY = o.y;
      if (o.x + o.w > maxX) maxX = o.x + o.w;
      if (o.y + o.h > maxY) maxY = o.y + o.h;
    } else {
      if (o.x - o.r < minX) minX = o.x - o.r;
      if (o.y - o.r < minY) minY = o.y - o.r;
      if (o.x + o.r > maxX) maxX = o.x + o.r;
      if (o.y + o.drum + o.r > maxY) maxY = o.y + o.drum + o.r;
    }
  }
  g._unitOcc = { key, castle: c, list, bounds: { minX, minY, maxX, maxY } };
  return list;
}

/** Adds to the path the part of a circle at or below `top` (a closed circular segment). */
function circleBelow(ctx, cx, cy, r, top) {
  const s0 = Math.max(-1, Math.min(1, (top - cy) / r));
  const a0 = Math.asin(s0);
  ctx.moveTo(cx + r * Math.cos(a0), cy + r * s0);
  ctx.arc(cx, cy, r, a0, Math.PI - a0);
  ctx.closePath();
}

/** Clips `ctx` so a ground unit at (ux, uy) is not painted over the masonry it stands behind. */
function clipUnitBehindMasonry(ctx, g, u) {
  const occs = unitOccluders(g);
  const reach = unitArtHalfWidth(u.type, u.state === 'death'); // this unit's art, left and right of its feet
  const below = 12;  // how far unit art reaches below the feet (shields, blades, a stride)
  const b = g._unitOcc && g._unitOcc.bounds;
  if (b && (u.x + reach < b.minX || u.x - reach > b.maxX || u.y + below < b.minY || u.y >= b.maxY)) return false;
  const BIG = 600;
  let clipped = false;
  const tall = !!(u.cfg && u.cfg.towering);
  const ux = u.x, uy = u.y;
  for (let i = 0; i < occs.length; i++) {
    const o = occs[i];
    if (uy >= o.frontY) continue; // in front of it
    const top = tall ? uy - o.height : -Infinity; // a towering unit clears the masonry above its height
    if (o.kind === 'rect') {
      const y0 = Math.max(o.y, top);
      const y1 = o.y + o.h;
      if (y1 <= y0 || o.x > ux + reach || o.x + o.w < ux - reach || y0 > uy + below) continue;
      if (!clipped) { ctx.save(); clipped = true; }
      ctx.beginPath();
      ctx.rect(ux - BIG, uy - BIG, BIG * 2, BIG * 2);
      ctx.rect(o.x, y0, o.w, y1 - y0);
      ctx.clip('evenodd');
    } else {
      if (Math.abs(o.x - ux) > o.r + reach || o.y - o.r > uy + below || o.y + o.drum + o.r <= top) continue;
      // its round top, its drum and its round foot, each cut at `top` (each its own clip: an
      // even-odd path of overlapping parts would leave holes where they overlap)
      if (o.y + o.r > top) {
        if (!clipped) { ctx.save(); clipped = true; }
        ctx.beginPath();
        ctx.rect(ux - BIG, uy - BIG, BIG * 2, BIG * 2);
        circleBelow(ctx, o.x, o.y, o.r, top);
        ctx.clip('evenodd');
      }
      if (o.drum > 0) {
        const y0 = Math.max(o.y, top);
        if (o.y + o.drum > y0) {
          if (!clipped) { ctx.save(); clipped = true; }
          ctx.beginPath();
          ctx.rect(ux - BIG, uy - BIG, BIG * 2, BIG * 2);
          ctx.rect(o.x - o.r, y0, o.r * 2, o.y + o.drum - y0);
          ctx.clip('evenodd');
        }
        if (o.y + o.drum + o.r > top) {
          if (!clipped) { ctx.save(); clipped = true; }
          ctx.beginPath();
          ctx.rect(ux - BIG, uy - BIG, BIG * 2, BIG * 2);
          circleBelow(ctx, o.x, o.y + o.drum, o.r, top);
          ctx.clip('evenodd');
        }
      }
    }
  }
  return clipped;
}

const HURL_S = 0.6; // s
function drawUnitEntity(ctx, g, u, t) {
  if (u.hurled) { // thrown clear of a wall that came down under him: over in an arc to where he is now
    const k = (t - u.hurled.t0) / HURL_S, q = 1 - (1 - k) * (1 - k);
    if (k >= 1 || u.state === 'death') u.hurled = null;
    else {
      ctx.save();
      ctx.translate((u.hurled.x - u.x) * (1 - q), (u.hurled.y - u.y) * (1 - q) - 30 * 4 * k * (1 - k));
      ctx.translate(u.x, u.y - 12); ctx.rotate((u.x < u.hurled.x ? -1 : 1) * 0.5 * Math.sin(k * Math.PI)); ctx.translate(-u.x, 12 - u.y);
      drawUnitBody(ctx, g, u, t);
      ctx.restore();
      return;
    }
  }
  if (u.gate?.dead) { drawWallDead(ctx, g.castle, u, g.time - u.gate.t0, u.state === 'death' ? u.deathT + 0.001 : 0, () => drawUnitBody(ctx, g, u.state === 'death' ? { ...u, state: 'idle', animState: 'idle', phase: 0 } : u, t)); return; }
  if (u.insideTower && !u.bridgeOf) return; // on the inner stair (those on the deck and bridge show)
  if (u.bridgeOf && u.rise < 1) { // coming up through a siege tower's trapdoor
    ctx.save();
    ctx.beginPath();
    ctx.rect(u.x - 40, u.y - 80, 80, 83);
    ctx.clip();
    ctx.translate(0, (1 - u.rise) * 30);
    drawUnitBody(ctx, g, u, t);
    ctx.restore();
    return;
  }
  // a ground unit is hidden where the masonry it stands behind or beside is in front of it
  // (one on a stair, or on its edge along the wall, is on the masonry, not behind it)
  if (u.layer === 0 && !u.climbing && !u.scale && !u.bridgeOf && !u.descending && !getStairCorridorAt(g.castle, u.x, u.y) && clipUnitBehindMasonry(ctx, g, u)) {
    try { drawUnitBody(ctx, g, u, t); } finally { ctx.restore(); }
    return;
  }
  if (u.scale) { // a drake on its way up the wall: nose to the top
    const { dir } = u.scale;
    ctx.save();
    ctx.translate(u.x, u.y - 6);
    ctx.rotate(u.facing * (dir === 'up' ? -1.2 : dir === 'down' ? 0.8 : -0.6));
    ctx.translate(-u.x, 10 - u.y);
    drawUnitBody(ctx, g, u, t);
    ctx.restore();
    return;
  }
  drawUnitBody(ctx, g, u, t);
}

const AIM_UP = Math.PI / 4, AIM_DOWN = 0.2; // the highest and lowest a weapon is held (radians)
const AIM_TURN = 12;                        // how fast it is brought round (share of the way per second)
const held = new WeakMap();                 // shooter -> { a: angle shown, want, t }

/**
 * The way a weapon points, 0 = straight ahead, up is negative: along the arrow as it leaves for a
 * target (dx, dy) px away. An arrow rises as it flies (sim/combat.js), at first pi x arc for each px
 * of its way: it is loosed upwards, seldom down, even at those below.
 */
export function launchAngle(dx, dy, arc) {
  const d = Math.hypot(dx, dy) || 1;
  // (one straight above or below is shot at past the shoulder, not through the own feet)
  return clamp(Math.atan2(dy - Math.PI * arc * d, Math.max(Math.abs(dx), 0.35 * d)), -AIM_UP, AIM_DOWN);
}

/** How shooter `u` holds its weapon now; undefined = as painted. */
function aimOf(g, u) {
  if (!u.cfg || !canAim(u.type)) return undefined;
  let h = held.get(u);
  if (u.state !== 'attack') { if (h) h.a = h.want = 0; return undefined; }
  if (!h) held.set(u, h = { a: 0, want: 0, t: g.time });
  // (its target gone, it holds on until it has another)
  let to = u._aimTarget, high = 0;
  if (!to && u.targetId != null) {
    to = g.invaders.find((o) => o.id === u.targetId);
    if (to) high = heightOf(to);
    else { const s = g.sieges.find((o) => o.id === u.targetId); to = s && siegeStrikePoint(s); }
  }
  if (to) h.want = launchAngle(to.x - u.x, to.y - 10 - high - (u.y - 16), u.cfg.arrowArc ?? ARROW_ARC[u.cfg.proj] ?? 0.3);
  h.a += (h.want - h.a) * (1 - Math.exp(-AIM_TURN * Math.max(0, g.time - h.t)));
  h.t = g.time;
  return h.a;
}

function drawUnitBody(ctx, g, u, t) {
  if (u.state !== 'death' && u.cfg && u.cfg.ranged && u.onTower) {
    ctx.save();
    ctx.strokeStyle = 'rgba(130, 215, 255, 0.72)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(u.x, u.y + 1, 10, 5.2, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const orkMeta = ORK_UNIT_TYPES[artOf(u.type)] || UNDEAD_UNIT_TYPES[u.type] || LILY_UNIT_TYPES[u.type] || DWARF_UNIT_TYPES[u.type] || TOMB_UNIT_TYPES[u.type] || DROWNED_UNIT_TYPES[u.type] || GROVE_UNIT_TYPES[u.type] || (isHost(u.type) && UNIT_TYPES[u.type]) || undefined; // horde units carry their own bar sizes
  if (u.ward > 0 && u.state !== 'death') drawLilyBlessing(ctx, u.x, u.y, t + u.id, bodyRadius(u) / 9);
  if (u.hauled) return drawHauled(ctx, u, t, u.type);
  if (u.cfg && u.cfg.grows) drawSapling(ctx, u.x, u.y, clamp(u.growT / GROW, 0, 1), t + u.id, u.state === 'death' ? Math.min(1, u.deathT / 0.5) : 0);
  else if (onTheWing(u, g.time)) drawFlight(ctx, u, g.time, t);
  else drawAnyUnit(ctx, u.kegSet ? 'dwarf_miner_bare' : u.woken && u.type === 'tomb_mummy' ? 'tomb_mummy_woken' : u.type === 'drowned_sisters' && u.state !== 'death' && headsOf(u) < 3 ? `drowned_sisters_${headsOf(u)}` : u === g.commander ? garrisonOf(g).commander : u.type, u.x, u.y, {
    state: u.animState || u.state, // walk/idle pose from how it actually moves
    phase: u.phase,
    aim: aimOf(g, u),
    facing: u.facing,
    time: t,
    buffed: !!u.buffed,
    flash: u.flash,
    scale: 1,
    seed: u.id,
  });

  if (u.state === 'death') return;

  if (u.block) load(ctx, u);
  if (u.gripT > 0) { // held fast in a Mummy's wrappings, or an Old Birch's roots
    ctx.save();
    for (const [w, c] of [[3.6, '#17110a'], [2, g.defenderRace === 'grove' ? '#937560' : '#f5eeda']]) {
      ctx.strokeStyle = c; ctx.lineWidth = w;
      ctx.beginPath(); ctx.ellipse(u.x, u.y - 2, bodyRadius(u) + 1, 4.4, 0.12, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(u.x, u.y - 6, bodyRadius(u), 4, -0.14, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }
  if (u.chillT > 0) {
    ctx.save();
    ctx.strokeStyle = `rgba(150, 240, 200, ${(0.5 + 0.25 * Math.sin(t * 5)).toFixed(2)})`;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([3, 2]);
    ctx.beginPath();
    ctx.ellipse(u.x, u.y + 1, 10.5, 5.4, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (u.poisonT > 0) {
    ctx.save();
    ctx.strokeStyle = `rgba(${(u.poisonBy || g.faction).includes('drowned') ? '190, 130, 240' : '150, 225, 90'}, ${(0.45 + 0.25 * Math.sin(t * 8)).toFixed(2)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(u.x, u.y + 1, 9, 4.6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (u.frenzyT > 0 && isHost(u.type)) { // whipped up by a Shaman
    ctx.save();
    ctx.strokeStyle = `rgba(140, 240, 90, ${(0.55 + 0.25 * Math.sin(t * 10 + u.id)).toFixed(2)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(u.x, u.y + 1, bodyRadius(u) + 3, (bodyRadius(u) + 3) * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (orkMeta && u.fleeT > 0) {
    ctx.save();
    ctx.fillStyle = '#f2f2d0';
    ctx.font = '700 11.5px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!!', u.x, u.y + orkMeta.barY - 4);
    ctx.restore();
  }

  const isCmd = u.type === 'defender_commander';
  if (g.defenderRace === 'grove' && !isCmd && u.type.startsWith('defender_')) {
    const n = u.rings || 0, bud = u.buffed && n < garrisonOf(g).rings.most && g.timeLeft > 0 ? budOf(g, u) : 0;
    if (n || bud) drawLeaves(ctx, u.x, u.y - 5 - (u.cfg.fly ? overOwl(u) : -orkMeta.barY), n, bud, g.time - (u.ringAt ?? -9));
  }
  const pct = u.hp / u.maxHp;
  if (pct >= 0.999) return;
  const isDefender = u.type && u.type.indexOf('defender_') === 0;
  const isKnight = u.type === 'invader_knight';
  const w = orkMeta ? orkMeta.barW : isCmd ? 30 : (isDefender || isKnight ? 20 : 16);
  const h = isCmd ? 4 : (orkMeta && orkMeta.barW >= 28) ? 4.5 : (isDefender || isKnight || (orkMeta && orkMeta.barW >= 18) ? 3.5 : 3);
  const alpha = (!isDefender && pct > 0.85) ? 0.72 : 0.96;
  const barY = u.type === 'defender_grove_owl' ? -overOwl(u) : (orkMeta ? orkMeta.barY : (isCmd ? -40 : -34)) - heightOf(u);
  drawBar(ctx, u.x, u.y + barY, w, h, pct, hpColor(pct), alpha);
  const mercy = !isDefender && !isCmd && u.maxHp <= GREAT && mercyAt(g, u.x, u.y);
  if (mercy) drawMercyPart(ctx, u.x, u.y + barY, w, h, pct, mercy);
  if (orkMeta && u.burnT > 0 && u.cfg && u.cfg.regen) {
    ctx.save();
    ctx.fillStyle = '#ffb43c';
    ctx.font = '700 9.2px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NO REGEN', u.x, u.y + barY - 3);
    ctx.restore();
  }
}

/** Distance from a ram's centre to where its head strikes the segment it targets. */
function ramReach(g, s) {
  if (s._reachSeg === s.segId && s._reachDir === s.dir) return s._reach;
  const seg = g.castle.segments.find((sg) => sg.id === s.segId);
  let r = 20;
  if (seg && seg.dockPoint) {
    const d = seg.dockPoint;
    // south faces: the door sits in the stone face hanging below the rampart
    r = s.dir === 'up' ? d.y - (seg.y + seg.h) - WALL_FACE_H
      : s.dir === 'down' ? seg.y - d.y
      : s.dir === 'left' ? d.x - (seg.x + seg.w) : seg.x - d.x;
    r = clamp(r, 4, 90); // the painter moves the rig forward for long reaches
  }
  s._reachSeg = s.segId; s._reachDir = s.dir; s._reach = r;
  return r;
}

/** A tower against a north wall hides the part of its body behind that wall. */
function towerFaceClip(g, s) {
  if (s.dir !== 'down') return Infinity;
  const half = 22;
  let clip = Infinity;
  for (const r of getOuterRects(g.castle)) {
    if (s.x < r.x - 10 || s.x > r.x + r.w + 10 || r.y < s.y) continue;
    clip = Math.min(clip, r.y - (s.y + half));
  }
  return clip < 40 ? Math.max(0, clip) : Infinity;
}

/**
 * Masonry that stands in front of a siege engine: a curtain-wall block (with its south face)
 * or a round tower (with its drum) whose top lies south of the engine's deck. An engine rolls
 * along the outside of the walls and its body hangs ~50 px below its sim point, so without
 * this it is painted over the wall and the corner towers it passes (all engines draw after
 * the baked castle). Docked engines keep their own face clip: their bridge must reach the rampart.
 * Adds the shapes to the current path; returns false when nothing is in front.
 */
function traceEngineOccluders(ctx, g, s) {
  const reachX = 84;   // widest engine body (ork junk tower) plus margin
  const reachY = 144;  // deck-to-ground drop plus shadow
  let any = false;
  for (const r of getOuterRects(g.castle)) {
    if (r.y < s.y || r.y > s.y + reachY) continue;
    if (s.x < r.x - reachX || s.x > r.x + r.w + reachX) continue;
    ctx.rect(r.x, r.y, r.w, r.h + WALL_FACE_H);
    any = true;
  }
  for (const t of g.castle.towers) {
    if (t.y < s.y || t.y - t.r > s.y + reachY) continue;
    if (Math.abs(t.x - s.x) > t.r + reachX) continue;
    const drum = towerDrumH(g.castle, t);
    ctx.moveTo(t.x + t.r, t.y);
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.rect(t.x - t.r, t.y, t.r * 2, drum);
    ctx.moveTo(t.x + t.r, t.y + drum);
    ctx.arc(t.x, t.y + drum, t.r, 0, Math.PI);
    any = true;
  }
  return any;
}

const ENGINE_BUF = 340; // px: room for the largest engine sprite, its bridge and shadow
let _engBuf = null;
/**
 * Draws a siege engine, hiding the parts that are behind masonry. Engines that are rolling or
 * wrecked go to an offscreen buffer first, then the masonry in front of them is erased from it.
 */
function drawEngineOccluded(ctx, g, s, opts) {
  const occlude = s.state !== 'docked' && s.state !== 'attack';
  if (!occlude || typeof document === 'undefined') { drawSiegeEngine(ctx, s.kind, s.x, s.y, opts); return; }
  // match the buffer to the screen scale so the engine stays crisp
  const m = ctx.getTransform();
  const sc = Math.min(g.mobile ? 2 : 4, Math.max(1, Math.ceil(Math.hypot(m.a, m.b) * 2) / 2));
  const px = Math.ceil(ENGINE_BUF * sc);
  if (!_engBuf) _engBuf = document.createElement('canvas');
  if (_engBuf.width !== px) { _engBuf.width = px; _engBuf.height = px; }
  const b = _engBuf.getContext('2d');
  const ox = Math.round(s.x) - ENGINE_BUF / 2;
  const oy = Math.round(s.y) - ENGINE_BUF / 2 + 30; // the body hangs below the sim point
  b.setTransform(1, 0, 0, 1, 0, 0);
  b.clearRect(0, 0, px, px);
  b.setTransform(sc, 0, 0, sc, -ox * sc, -oy * sc);
  b.beginPath();
  if (!traceEngineOccluders(b, g, s)) { drawSiegeEngine(ctx, s.kind, s.x, s.y, opts); return; }
  b.beginPath();
  drawSiegeEngine(b, s.kind, s.x, s.y, opts);
  b.globalCompositeOperation = 'destination-out';
  b.beginPath();
  traceEngineOccluders(b, g, s);
  b.fillStyle = '#000';
  b.fill('nonzero');
  b.globalCompositeOperation = 'source-over';
  b.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(_engBuf, ox, oy, ENGINE_BUF, ENGINE_BUF);
}

const byRenderY = (a, b) => a._ry - b._ry;
// a hooked ladder's art, around its sim point, at its widest (any faction, any facing)
const LADDER_ART_HALF = { x: 48, y: 47 };
// where a docked siege tower's bridge and its sides cover the wall-walk, from its hook point
// (along the wall: the tower's width and a body; across it: the wall-walk's depth)
const TOWER_BRIDGE_HALF = { along: 36, across: 40 };

/** The squad still aboard a siege tower, as units to draw: each keeps its place till it runs off. */
function towerCrew(s, t, out) {
  if (s.kind !== 'tower' || s.state === 'destroyed' || !s.squadQueue || s.caged) return; // (under a cage they wait inside)
  const gone = s.squadOut || 0;
  const seed = engineSeed(s);
  const sway = s.state === 'approach' ? Math.sin(t * (s.faction === 'ork' ? 2.3 : 3.1) + seed) * 1.6 : 0;
  for (let i = gone; i < Math.min(4, gone + s.squadQueue.length); i++) {
    const a = deckSpot(s.dir, i);
    out.push({
      type: s.squadQueue[i - gone], x: s.x + a.x + sway, y: s.y + a.y,
      facing: s.dir === 'left' ? -1 : s.dir === 'right' ? 1 : i % 2 ? -1 : 1,
      state: 'idle', phase: 0, id: seed * 7 + i, hp: 1, maxHp: 1,
      bridgeOf: s.id, rise: 1, layer: 1, climbing: true,
      _ry: s._ry + 0.002 + (a.y + 200) * 1e-5,
    });
  }
}

/** The docked ladder a climbing invader is on (towers hide their climbers inside). */
function climbLadderOf(g, inv) {
  if (!inv.ladderId || inv.insideTower) return null;
  for (const s of g.sieges) if (s.id === inv.ladderId) return s.kind === 'ladder' ? s : null;
  return null;
}

function engineSeed(s) {
  if (typeof s.id === 'number') return s.id;
  let h = 7;
  for (const ch of String(s.id)) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(h);
}

function drawSiegeEntity(ctx, g, s, t) {
  const opts = {
    faction: s.faction || 'human',
    dir: s.dir,
    state: s.state,
    phase: s.kind === 'tower' ? s.phase : s.state === 'attack' ? s.phase : 0,
    hpPct: clamp(s.hp / s.maxHp, 0, 1),
    time: t,
    flash: s.flash,
    seed: engineSeed(s),
    size: ENGINE_SIZE[s.kind],
  };
  if (s.state === 'destroyed') opts.wreckT = s.wreckT || 0;
  if (s.kind === 'ladder') {
    opts.raise = s.state === 'docked' ? clamp((s.dockT || 0) / 0.45, 0, 1) : 1;
  } else if (s.kind === 'tower') {
    opts.reach = s.state === 'docked' && s.rampartX !== undefined
      ? clamp(Math.hypot(s.rampartX - s.x, s.rampartY - s.y) - 22, 14, 48) : 26;
    opts.faceClip = towerFaceClip(g, s);
    if (s.caged) Object.assign(opts, { cage: s.cage.map((e) => e.type), axe: s.cageSeen && s.cage.length ? 1 - s.slayT / SLAY : null, fell: g.time - (s.slainT ?? -9) });
    opts.crew = 0; // the squad itself is drawn on the deck (towerCrew)
    opts.inside = g.invaders.some((c) => c.insideTower && !c.bridgeOf && c.ladderId === s.id);
  } else if (s.kind === 'cannon') {
    // the shot and its recoil, then it stands while they load
    const k = s.state === 'attack' ? s.atkT / SIEGE.cannon.shot : 1;
    if (s.state !== 'destroyed') opts.state = s.state === 'approach' && s.carrierIds.length ? 'move' : k < 1 ? 'fire' : 'idle';
    opts.phase = Math.min(1, k);
  } else if (s.kind === 'anchor') {
    if (s.state !== 'destroyed') Object.assign(opts, anchorPose(s, g.time));
  } else if (s.kind === 'root') {
    if (s.state !== 'destroyed') Object.assign(opts, rootPose(s));
  } else if (s.kind === 'hourglass') {
    const turn = s.turnT > 0 ? 1 - s.turnT / TURN : 0;
    if (s.state !== 'destroyed') opts.state = s.state === 'approach' ? 'move' : 'idle';
    opts.run = s.run || 0;
    opts.turn = turn * turn * (3 - 2 * turn);
    opts.lit = turn && Math.min(1, turn * 4, (1 - turn) * 4);
  } else if (s.kind === 'ram') {
    opts.reach = ramReach(g, s);
    // a ram waiting for a rebuilt wall rolls back out (wheels turning), then stands
    if (s.state === 'parked') opts.state = s._backing ? 'approach' : 'idle';
    opts.faceH = s.dir === 'up' ? WALL_FACE_H : 0;
    if (s._probe) opts.probe = s._probe; // validation hook (tests/siege-validate.html)
  }
  drawEngineOccluded(ctx, g, s, opts);

  if (s.state === 'destroyed') return;
  const pct = s.hp / s.maxHp;
  // towers stand tall (deck, poles, a raised bridge): keep their bar and squad above all that
  const barY = s.y - (s.caged ? 83 : s.kind === 'tower' ? 62 : s.kind === 'hourglass' || s.kind === 'root' ? 58 : s.kind === 'ram' || s.kind === 'anchor' ? 38 : 34) * ENGINE_SIZE[s.kind];
  if (pct < 0.999) drawBar(ctx, s.x, barY, 30, 4, pct, hpColor(pct), 0.95);

  if (s.kind === 'tower' && (s.squadLeft > 0 || (s.climberIds && s.climberIds.length > 0))) {
    const queue = (s.squadQueue && s.squadQueue.length === s.squadLeft)
      ? s.squadQueue
      : Array(s.squadLeft || 0).fill(TOWER_CREW[s.faction || 'human']);
    const climbers = s.climberIds ? s.climberIds.length : 0;
    const total = queue.length + climbers;
    const spacing = 7;
    const x0 = s.x - ((total - 1) * spacing) * 0.5;
    const py = barY + 8;
    ctx.save();
    for (let i = 0; i < total; i++) {
      const isQueued = i < queue.length;
      const isKnight = isQueued && (queue[i] === 'invader_knight' || queue[i] === 'ork_black' || queue[i] === 'undead_wraith' || queue[i] === 'lily_knight' || queue[i] === 'dwarf_hammer' || queue[i] === 'tomb_lidbearer' || queue[i] === 'drowned_headsman');
      const isGob = isQueued && queue[i] === 'ork_night_goblin';
      const isBone = isQueued && (s.faction === 'undead' || s.faction === 'tomb');
      ctx.fillStyle = isQueued ? (isKnight ? '#f0ca72' : isGob ? '#9bc24a' : isBone ? '#d8d2b8' : '#e05848') : '#fb923c';
      ctx.strokeStyle = '#18130d';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x0 + i * spacing, py, isKnight ? 2.9 : 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** A cannonball, or a handgun's bullet with the streak behind it; its shadow on the ground. */
function drawBall(ctx, p) {
  const big = p.kind === 'ball', r = big ? 3.8 : 1.7, l = Math.hypot(p.ex - p.sx, p.ey - p.sy) || 1;
  ctx.save();
  ctx.fillStyle = 'rgba(23, 17, 10, 0.3)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 14, r * 1.1, r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = big ? 'rgba(243, 238, 224, 0.4)' : 'rgba(255, 240, 184, 0.8)';
  ctx.lineWidth = big ? 4 : 1.4;
  ctx.beginPath(); ctx.moveTo(p.x - (p.ex - p.sx) / l * 13, p.y - p.z - (p.ey - p.sy) / l * 13); ctx.lineTo(p.x, p.y - p.z); ctx.stroke();
  ctx.fillStyle = '#2c2c33'; ctx.strokeStyle = '#17110a'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(p.x, p.y - p.z, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawPuddles(ctx, g, t) {
  for (const p of g.puddles) {
    const a = clamp(p.life / p.max, 0, 1);
    ctx.save();
    ctx.globalAlpha = a * 0.75;
    ctx.fillStyle = '#3a2410';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.r, p.r * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = a * (0.35 + 0.2 * Math.sin(t * 6 + p.x));
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.r * 0.62, p.r * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

let _zoneScratch = null;
function getZoneScratch() {
  if (!_zoneScratch) {
    _zoneScratch = document.createElement('canvas');
    _zoneScratch.width = WORLD_W;
    _zoneScratch.height = WORLD_H;
  }
  return _zoneScratch;
}

const _zoneFillCache = new WeakMap();
function getBakedZoneFill(g, zone, fill) {
  let byCastle = _zoneFillCache.get(g.castle);
  if (!byCastle) {
    byCastle = new Map();
    _zoneFillCache.set(g.castle, byCastle);
  }
  const key = `${zone.id}|${fill}`;
  let entry = byCastle.get(key);
  if (entry) return entry;

  const zRects = zone.rects || [zone.rect];
  let minX = WORLD_W, minY = WORLD_H, maxX = 0, maxY = 0;
  for (const r of zRects) {
    if (r.x < minX) minX = r.x;
    if (r.y < minY) minY = r.y;
    if (r.x + r.w > maxX) maxX = r.x + r.w;
    if (r.y + r.h > maxY) maxY = r.y + r.h;
  }
  for (const tw of (zone.towers || [])) {
    if (tw.x - tw.r < minX) minX = tw.x - tw.r;
    if (tw.y - tw.r < minY) minY = tw.y - tw.r;
    if (tw.x + tw.r > maxX) maxX = tw.x + tw.r;
    if (tw.y + tw.r > maxY) maxY = tw.y + tw.r;
  }
  const pad = 6;
  const x = Math.max(0, Math.floor(minX - pad));
  const y = Math.max(0, Math.floor(minY - pad));
  const w = Math.max(1, Math.min(WORLD_W, Math.ceil(maxX + pad)) - x);
  const h = Math.max(1, Math.min(WORLD_H, Math.ceil(maxY + pad)) - y);

  const fillCanvas = document.createElement('canvas');
  fillCanvas.width = w;
  fillCanvas.height = h;
  const fctx = fillCanvas.getContext('2d');
  fctx.save();
  fctx.translate(-x, -y);
  fctx.fillStyle = fill;
  for (const r of zRects) fctx.fillRect(r.x, r.y, r.w, r.h);
  for (const tw of (zone.towers || [])) {
    fctx.beginPath();
    fctx.arc(tw.x, tw.y, tw.r - 3, 0, Math.PI * 2);
    fctx.fill();
  }
  if (zone.layer === 0) {
    fctx.globalCompositeOperation = 'destination-out';
    const k = g.castle.keep;
    fctx.fillRect(k.x - 2, k.y - 2, k.w + 4, k.h + 4);
    for (const tw of g.castle.towers) {
      fctx.beginPath();
      fctx.arc(tw.x, tw.y, tw.r + 1, 0, Math.PI * 2);
      fctx.fill();
    }
  }
  fctx.restore();
  entry = { bbox: { x, y, w, h }, fillCanvas };
  byCastle.set(key, entry);
  return entry;
}

const _postSpotCache = { g: null, key: '', spot: null };
function getCachedPostSpot(g, c) {
  const key = `${Math.round(c.x)}|${Math.round(c.y)}|${c.layer}|${g.defenders.length}|${g.nav ? g.nav.version : 0}`;
  if (_postSpotCache.g === g && _postSpotCache.key === key) return _postSpotCache.spot;
  const spot = findPostSpot(g, c.x, c.y, c.layer, getZoneAt(g.castle, c.x, c.y, c.layer, c.zoneId));
  _postSpotCache.g = g;
  _postSpotCache.key = key;
  _postSpotCache.spot = spot;
  return spot;
}

const _rangeFillCache = new Map();
function getRangeFillStamp(radius, fill) {
  const r = Math.max(1, Math.round(radius));
  const key = `${r}|${fill}`;
  let stamp = _rangeFillCache.get(key);
  if (stamp) return stamp;
  if (_rangeFillCache.size >= 48) {
    _rangeFillCache.delete(_rangeFillCache.keys().next().value);
  }
  const dim = r * 2 + 4;
  stamp = document.createElement('canvas');
  stamp.width = dim;
  stamp.height = dim;
  const sctx = stamp.getContext('2d');
  const cx = dim * 0.5;
  const grad = sctx.createRadialGradient(cx, cx, radius * 0.25, cx, cx, radius);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, fill);
  sctx.fillStyle = grad;
  sctx.beginPath();
  sctx.arc(cx, cx, radius, 0, Math.PI * 2);
  sctx.fill();
  _rangeFillCache.set(key, stamp);
  return stamp;
}

function zoneThemeForType(type) {
  if (partOf({ type, cfg: DEFENDERS[type] }) === 'defender_halberdier') {
    return { stroke: 'rgba(245, 180, 75, 0.92)', fill: '#f5a638', fillAlpha: 0.17 };
  }
  if (DEFENDERS[type].repair) {
    return { stroke: 'rgba(121, 205, 118, 0.90)', fill: '#6bc96a', fillAlpha: 0.15 };
  }
  return { stroke: 'rgba(125, 211, 252, 0.92)', fill: '#60b8ff', fillAlpha: 0.17 };
}

function drawZoneOverlay(ctx, g, zone, style) {
  if (!zone) return;
  const {
    stroke = 'rgba(125, 211, 252, 0.90)',
    fill = '#60b8ff',
    fillAlpha = 0.16,
    alpha = 1,
    t = g.time,
  } = style || {};

  const zRects = zone.rects || [zone.rect];
  const aClamp = clamp(alpha, 0, 1);

  // Fast direct path for simple rectangular non-courtyard zones with no watchtowers
  if (zRects.length === 1 && !(zone.towers && zone.towers.length) && zone.layer !== 0) {
    const r = zRects[0];
    ctx.save();
    ctx.globalAlpha = aClamp * fillAlpha;
    ctx.fillStyle = fill;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.globalAlpha = aClamp;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.0;
    ctx.setLineDash([7, 5]);
    ctx.lineDashOffset = -t * 18;
    ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
    ctx.setLineDash([]);
    ctx.restore();
    return;
  }

  const { bbox, fillCanvas } = getBakedZoneFill(g, zone, fill);
  ctx.save();
  ctx.globalAlpha = aClamp * fillAlpha;
  ctx.drawImage(fillCanvas, bbox.x, bbox.y);

  ctx.globalAlpha = aClamp;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2.0;
  ctx.setLineDash([7, 5]);
  ctx.lineDashOffset = -t * 18;
  if (zRects.length === 1) {
    const r = zRects[0];
    ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
  } else {
    const scratch = getZoneScratch();
    const sctx = scratch.getContext('2d');
    sctx.clearRect(0, 0, bbox.w, bbox.h);
    sctx.save();
    sctx.translate(-bbox.x, -bbox.y);
    sctx.strokeStyle = stroke;
    sctx.lineWidth = 2.0;
    sctx.setLineDash([7, 5]);
    sctx.lineDashOffset = -t * 18;
    for (const r of zRects) sctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
    sctx.setLineDash([]);
    sctx.globalCompositeOperation = 'destination-out';
    for (const r of zRects) sctx.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
    // erase the dashes where two rects of the zone touch, so only the outer outline remains
    for (let i = 0; i < zRects.length; i++) {
      for (let j = 0; j < zRects.length; j++) {
        if (i === j) continue;
        const a = zRects[i], b = zRects[j];
        if (Math.abs(a.x + a.w - b.x) <= 1) {
          const y0 = Math.max(a.y, b.y) + 2, y1 = Math.min(a.y + a.h, b.y + b.h) - 2;
          if (y1 > y0) sctx.fillRect(b.x - 3, y0, 6, y1 - y0);
        }
        if (Math.abs(a.y + a.h - b.y) <= 1) {
          const x0 = Math.max(a.x, b.x) + 2, x1 = Math.min(a.x + a.w, b.x + b.w) - 2;
          if (x1 > x0) sctx.fillRect(x0, b.y - 3, x1 - x0, 6);
        }
      }
    }
    sctx.restore();
    ctx.drawImage(scratch, 0, 0, bbox.w, bbox.h, bbox.x, bbox.y, bbox.w, bbox.h);
  }
  for (const tw of (zone.towers || [])) {
    ctx.beginPath();
    ctx.arc(tw.x, tw.y, tw.r - 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (zone.layer === 0) {
    const k = g.castle.keep;
    ctx.strokeRect(k.x - 2, k.y - 2, k.w + 4, k.h + 4);
  }
  ctx.setLineDash([]);
  ctx.restore();
}

function drawZoneBanner(ctx, zone, text, stroke, alpha = 1) {
  if (!zone || !zone.labelPt || !text) return;
  const { x, y } = zone.labelPt;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.font = '600 11px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(text).width + 16;
  const h = 17;
  const rx = clamp(x, w * 0.5 + 8, WORLD_W - w * 0.5 - 8);
  const ry = clamp(y, 58, WORLD_H - 68);
  ctx.fillStyle = 'rgba(16, 13, 9, 0.90)';
  ctx.strokeStyle = stroke || 'rgba(125, 211, 252, 0.90)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(rx - w * 0.5, ry - h * 0.5, w, h, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#efe4ca';
  ctx.fillText(text, rx, ry + 0.5);
  ctx.restore();
}

function collectActiveZoneHighlights(g, uiState) {
  const list = [];
  if (g.phase !== 'playing') return list;
  const c = g.commander;

  if (uiState && uiState.dragPreview && !uiState.dragPreview.cancel && !c.dead) {
    const dp = uiState.dragPreview;
    const cfg = DEFENDERS[dp.type];
    if (cfg && !cfg.ranged) {
      const theme = zoneThemeForType(dp.type);
      if (cfg.repair && !hasSplitGround(g.castle)) {
        for (const z of g.castle.zones) {
          list.push({ zone: z, label: z.id === 'courtyard' ? `FULL CASTLE · ${cfg.name.toUpperCase()}` : null, ...theme, alpha: 0.95 });
        }
        return list;
      }
      if (!cfg.fly?.roosts) {
        let zone = getZoneAt(g.castle, dp.x, dp.y, dp.layer);
        if (cfg.yard || cfg.repair) zone = groundZoneBelow(g.castle, zone) || getZoneAt(g.castle, dp.x, dp.y, 0);
        if (zone) {
          list.push({ zone, label: `${zone.shortName} · ${cfg.name.toUpperCase()}`, ...theme, alpha: 0.95 });
          return list;
        }
      }
    }
  }

  if (uiState && uiState.hoverUnitType && !c.dead) {
    const cfg = DEFENDERS[uiState.hoverUnitType];
    if (cfg && !cfg.ranged) {
      const theme = zoneThemeForType(uiState.hoverUnitType);
      if (cfg.repair && hasSplitGround(g.castle)) {
        // split ground (Greyhorn Deep): the mason works the courtyard nearest the commander
        const zone = getZoneAt(g.castle, c.x, c.y, 0);
        list.push({ zone, label: `${zone.shortName} · ${cfg.name.toUpperCase()} ZONE`, ...theme, alpha: 0.95 });
        return list;
      }
      if (cfg.repair) {
        for (const z of g.castle.zones) {
          list.push({
            zone: z,
            label: z.id === 'courtyard' ? `FULL CASTLE · ${cfg.name.toUpperCase()}` : null,
            ...theme,
            alpha: 0.95,
          });
        }
        return list;
      }
      if (cfg.fly && cfg.fly.roosts) return list; // (it waits on the Keep)
      let zone = getZoneAt(g.castle, c.x, c.y, c.layer, c.zoneId);
      if (cfg.yard) zone = groundZoneBelow(g.castle, zone) || zone; // (too heavy for the stairs)
      list.push({
        zone,
        label: `${zone.shortName} · ${cfg.name.toUpperCase()} ZONE`,
        ...theme,
        alpha: 0.95,
      });
      return list;
    }
  }

  if (g.lastStationPreview && g.lastStationPreview.isZone && g.lastStationPreview.t > 0) {
    const p = g.lastStationPreview;
    const cfg = DEFENDERS[p.type];
    const alpha = clamp(p.t / 0.55, 0, 1) * 0.9;
    if (cfg && p.fullCastle) {
      const theme = zoneThemeForType(p.type);
      for (const z of g.castle.zones) {
        list.push({
          zone: z,
          label: z.id === 'courtyard' ? `FULL CASTLE · ${cfg.name.toUpperCase()} ASSIGNED` : null,
          ...theme,
          alpha,
        });
      }
      return list;
    }
    const zone = getZoneById(g.castle, p.zoneId);
    if (cfg && zone) {
      const theme = zoneThemeForType(p.type);
      list.push({
        zone,
        label: `${zone.shortName} · ${cfg.name.toUpperCase()} ASSIGNED`,
        ...theme,
        alpha,
      });
      return list;
    }
  }

  if (uiState && uiState.showRanges) {
    const counts = new Map();
    for (const d of g.defenders) {
      if (d.state === 'death' || d.remove || !d.cfg || d.cfg.ranged || !d.zoneId) continue;
      counts.set(d.zoneId, (counts.get(d.zoneId) || 0) + 1);
    }
    const cmdZone = !c.dead ? getZoneAt(g.castle, c.x, c.y, c.layer, c.zoneId) : null;
    if (cmdZone && !counts.has(cmdZone.id)) counts.set(cmdZone.id, 0);
    for (const [zid, cnt] of counts.entries()) {
      const zone = getZoneById(g.castle, zid);
      if (!zone) continue;
      const lbl = cnt > 0
        ? `${zone.shortName} · ${cnt} GUARD${cnt > 1 ? 'S' : ''}`
        : `${zone.shortName} · UNGUARDED`;
      list.push({
        zone,
        label: lbl,
        stroke: cnt > 0 ? 'rgba(125, 211, 252, 0.80)' : 'rgba(240, 202, 114, 0.72)',
        fill: cnt > 0 ? '#60b8ff' : '#f0ca72',
        fillAlpha: cnt > 0 ? 0.13 : 0.08,
        alpha: 0.85,
      });
    }
    return list;
  }

  if (g.zoneEnterFlash && g.zoneEnterFlash.t > 0) {
    const zone = getZoneById(g.castle, g.zoneEnterFlash.zoneId);
    if (zone) {
      list.push({
        zone,
        label: zone.shortName,
        stroke: 'rgba(240, 202, 114, 0.65)',
        fill: '#f0ca72',
        fillAlpha: 0.09,
        alpha: clamp(g.zoneEnterFlash.t / 0.45, 0, 1) * 0.75,
      });
    }
  }
  return list;
}

function drawPostPreview(ctx, g, uiState) {
  const c = g.commander;
  if (c.dead || g.phase !== 'playing') return;
  if (uiState && uiState.hoverUnitType && DEFENDERS[uiState.hoverUnitType] && !DEFENDERS[uiState.hoverUnitType].ranged) {
    return;
  }
  const spot = getCachedPostSpot(g, c);
  const px = spot ? spot.x : c.x;
  const py = spot ? spot.y : c.y;
  const onTower = spot && c.layer === 1 && getTowerBonusAt(g.castle, spot.x, spot.y).onTower;
  ctx.save();
  ctx.globalAlpha = onTower ? 0.82 : 0.6;
  ctx.strokeStyle = !spot ? '#e8735c' : onTower ? '#38bdf8' : '#8fd0ff';
  ctx.lineWidth = onTower ? 2.0 : 1.6;
  ctx.setLineDash([5, 4]);
  ctx.lineDashOffset = -g.time * 14;
  ctx.beginPath();
  ctx.ellipse(px, py + 1, POST_RADIUS, POST_RADIUS * 0.62, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawSingleRangeRing(ctx, x, y, radius, stroke, fill, label, dash = [7, 5], alpha = 1, t = 0) {
  ctx.save();
  ctx.globalAlpha = alpha;
  if (fill) {
    const stamp = getRangeFillStamp(radius, fill);
    ctx.drawImage(stamp, x - stamp.width * 0.5, y - stamp.height * 0.5);
  }
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.6;
  ctx.setLineDash(dash);
  ctx.lineDashOffset = -t * 18;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  if (label) {
    ctx.font = '700 10.9px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const w = ctx.measureText(label).width + 14;
    const ly = Math.max(60, y - radius - 10);
    ctx.fillStyle = 'rgba(16, 13, 9, 0.88)';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(x - w * 0.5, ly - 8, w, 16, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ede2c8';
    ctx.fillText(label, x, ly + 0.5);
  }
  ctx.restore();
}

function drawRangePreview(ctx, g, uiState) {
  if (g.phase !== 'playing') return;
  const t = g.time;
  const c = g.commander;

  let active = null;
  if (uiState && uiState.dragPreview && !uiState.dragPreview.cancel && !c.dead) {
    const dp = uiState.dragPreview;
    const cfg = DEFENDERS[dp.type];
    if (cfg && cfg.ranged) {
      active = { x: dp.x, y: dp.y, layer: dp.layer, type: dp.type, alpha: 0.95 };
    }
  } else if (uiState && uiState.hoverUnitType && !c.dead) {
    const cfg = DEFENDERS[uiState.hoverUnitType];
    if (!cfg || !cfg.ranged) return;
    const spot = getCachedPostSpot(g, c) || { x: c.x, y: c.y };
    active = { x: spot.x, y: spot.y, layer: c.layer, type: uiState.hoverUnitType, alpha: 0.92 };
  } else if (g.lastStationPreview && g.lastStationPreview.t > 0) {
    const p = g.lastStationPreview;
    if (p.isZone) return;
    active = {
      x: p.x, y: p.y, layer: p.layer, type: p.type,
      alpha: clamp(p.t / 0.45, 0, 1) * 0.85,
    };
  }

  if (active) {
    const cfg = DEFENDERS[active.type];
    if (cfg) {
      const tb = active.layer === 1 ? getTowerBonusAt(g.castle, active.x, active.y) : { onTower: false, rangeMult: 1 };
      if (cfg.ranged) {
        const r = Math.round(cfg.range * (tb.onTower ? tb.rangeMult : 1));
        const bonusNote = tb.onTower ? ` (×${tb.rangeMult.toFixed(2)} · -25% RANGED)` : '';
        drawSingleRangeRing(
          ctx, active.x, active.y, r,
          'rgba(125, 211, 252, 0.85)', 'rgba(125, 211, 252, 0.10)',
          `${cfg.name.toUpperCase()} · ${r}px${bonusNote}`, [7, 5], active.alpha, t,
        );
      } else if (cfg.repair) {
        drawSingleRangeRing(
          ctx, active.x, active.y, cfg.repairRange,
          'rgba(121, 201, 106, 0.85)', 'rgba(121, 201, 106, 0.10)',
          `${cfg.name.toUpperCase()} REPAIR · ${cfg.repairRange}px`, [6, 5], active.alpha, t,
        );
      } else if (cfg.oil && active.layer === 1) {
        drawSingleRangeRing(
          ctx, active.x, active.y, cfg.oil.triggerRange,
          'rgba(245, 158, 11, 0.82)', 'rgba(245, 158, 11, 0.08)',
          `BOILING OIL · ${cfg.oil.triggerRange}px`, [5, 5], active.alpha, t,
        );
        drawSingleRangeRing(
          ctx, active.x, active.y, cfg.range,
          'rgba(240, 202, 114, 0.78)', null, null, [3, 3], active.alpha, t,
        );
      } else {
        drawSingleRangeRing(
          ctx, active.x, active.y, cfg.range,
          'rgba(240, 202, 114, 0.85)', 'rgba(240, 202, 114, 0.12)',
          `${cfg.name.toUpperCase()} · MELEE`, [4, 4], active.alpha, t,
        );
      }
    }
    return;
  }

  if (uiState && uiState.showRanges) {
    for (const d of g.defenders) {
      if (d.state === 'death' || d.remove) continue;
      const cfg = d.cfg;
      if (cfg.ranged) {
        const tb = d.layer === 1 ? getTowerBonusAt(g.castle, d.x, d.y) : { onTower: false, rangeMult: 1 };
        const r = cfg.range * (tb.onTower ? tb.rangeMult : 1);
        drawSingleRangeRing(ctx, d.x, d.y, r, 'rgba(125, 211, 252, 0.45)', null, null, [6, 6], 0.85, t);
      } else if (cfg.repair) {
        drawSingleRangeRing(ctx, d.x, d.y, cfg.repairRange, 'rgba(121, 201, 106, 0.42)', null, null, [5, 6], 0.85, t);
      } else if (cfg.oil && d.layer === 1) {
        drawSingleRangeRing(ctx, d.x, d.y, cfg.oil.triggerRange, 'rgba(245, 158, 11, 0.42)', null, null, [5, 6], 0.85, t);
      }
    }
    if (!c.dead && c.layer === 1) {
      const tb = getTowerBonusAt(g.castle, c.x, c.y);
      if (tb.onTower) {
        const r = Math.round(DEFENDERS.defender_longbowman.range * tb.rangeMult);
        drawSingleRangeRing(
          ctx, c.x, c.y, r,
          'rgba(125, 211, 252, 0.72)', 'rgba(125, 211, 252, 0.08)',
          `WATCHTOWER REACH · ${r}px (×${tb.rangeMult.toFixed(2)})`, [7, 5], 0.9, t,
        );
      }
    }
  }
}

/** The strength of every damaged wall and gate; at a breach, only while masons are closing it. */
function drawWallBars(ctx, g) {
  for (const seg of g.castle.segments) {
    const open = g.breached.has(seg.id);
    const pct = (open ? g.rebuildProgress[seg.id] || 0 : g.segmentHp[seg.id]) / seg.maxHp;
    if (open ? pct <= 0 || !g.defenders.some((d) => d.activeRepairId === seg.id && d.state !== 'death') : pct > SCRATCHED) continue;
    drawWallBar(ctx, seg, pct, { notch: open ? BREACH_SHUT : 0, time: g.time });
  }
}

/** While a surge is announced: an arrow at the very edge of the visible field, on every road it may come by. */
function drawSurgeArrows(ctx, g, t, viewBounds = null) {
  const warn = g.surgeWarn;
  if (!warn || !warn.sides) return;
  const push = 5 * Math.abs(Math.sin(t * 5)), M = 15;
  const bx0 = viewBounds ? viewBounds.x0 + M : M;
  const bx1 = viewBounds ? viewBounds.x1 - M : WORLD_W - M;
  const by0 = viewBounds ? viewBounds.y0 + M : M;
  const by1 = viewBounds ? viewBounds.y1 - M : WORLD_H - M;
  const midX = (bx0 + bx1) * 0.5;
  const midY = (by0 + by1) * 0.5;
  ctx.save();
  ctx.lineJoin = 'round';
  const arrow = (x, y, ang) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.translate(push, 0);
    ctx.beginPath();
    ctx.moveTo(-11, -13);
    ctx.lineTo(13, 0);
    ctx.lineTo(-11, 13);
    ctx.lineTo(-5, 0);
    ctx.closePath();
    ctx.strokeStyle = '#1a0a06';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = '#ff4a2e';
    ctx.fill();
    ctx.strokeStyle = '#ffd9c8';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  };
  const IN = { N: [midX, by0, Math.PI / 2], S: [midX, by1, -Math.PI / 2], W: [bx0, midY, 0], E: [bx1, midY, Math.PI] };
  for (const side of warn.sides) {
    const roads = (g.freeRoads ? g.freeRoads.filter((r) => r.deg % 15 === 0) : g.castle.approachRoads).filter((r) => r.side === side);
    if (!roads.length && IN[side]) arrow(...IN[side]);
    for (const r of roads) {
      const [a, b] = r.waypoints, x = clamp(a.x, bx0, bx1), y = clamp(a.y, by0, by1);
      arrow(x, y, Math.atan2(b.y - y, b.x - x));
    }
  }
  ctx.restore();
}

function drawDebugPaths(ctx, g) {
  ctx.save();
  ctx.lineWidth = 1.6;
  ctx.setLineDash([5, 4]);
  // Marching defenders (cyan)
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
  for (const d of g.defenders) {
    if (d.state === 'death' || d.remove || !d.route || !d.route.length) continue;
    ctx.beginPath();
    ctx.moveTo(d.x, d.y);
    for (const wp of d.route) ctx.lineTo(wp.x, wp.y);
    ctx.stroke();
  }
  // Approaching siege engines (orange)
  ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)';
  for (const s of g.sieges) {
    if (s.state === 'destroyed' || s.remove || !s.path || !s.path.length) continue;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    for (const wp of s.path) ctx.lineTo(wp.x, wp.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
}

function drawTowerBadges(ctx, g) {
  const c = g.commander;
  if (c.dead || c.layer !== 1) return;
  const cmdTowerId = getTowerBonusAt(g.castle, c.x, c.y).towerId;
  if (!cmdTowerId) return;

  const t = g.castle.towers.find((tw) => tw.id === cmdTowerId);
  if (!t) return;

  ctx.save();
  ctx.font = '700 10.3px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const label = `RANGE ×${t.rangeBonus.toFixed(2)} · -25% RANGED`;
  const w = ctx.measureText(label).width + 12;
  const h = 14;
  const bx = t.x;
  const by = t.y - t.r - 9;

  ctx.fillStyle = 'rgba(16, 14, 10, 0.82)';
  ctx.strokeStyle = 'rgba(135, 210, 255, 0.65)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(bx - w * 0.5, by - h * 0.5, w, h, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#9fe0ff';
  ctx.fillText(label, bx, by + 0.5);
  ctx.restore();
}

let _ground = [];
let _towers = [];
let _upper = [];
const _air = [];

/** Draws mobile Tap-to-Move dashed gold path, Walk & Post destination beacon, tap ripples, hold-gap cue, and rubble-climb progress. */
function drawCommanderNavigation(ctx, g, uiState, t) {
  const c = g.commander;
  if (g.phase !== 'playing') return;

  // Crisp expanding ground ripples from touch taps (animated in real time so they show even at 0x freeze)
  if (uiState && uiState.ripples && uiState.ripples.length) {
    const now = performance.now();
    ctx.save();
    for (let i = uiState.ripples.length - 1; i >= 0; i--) {
      const rp = uiState.ripples[i];
      const k = (now - rp.t0) / 420;
      if (k >= 1) { uiState.ripples.splice(i, 1); continue; }
      const r = 6 + k * 24;
      ctx.globalAlpha = (1 - k) * 0.85;
      ctx.strokeStyle = rp.color || '#eebd57';
      ctx.lineWidth = 2.2 * (1 - k * 0.4);
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y + 1, r, r * 0.58, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (c.dead) return;

  // Subtle commander visibility beacon on small mobile screens
  if (g.mobile) {
    ctx.save();
    const pulse = 0.65 + 0.25 * Math.sin(t * 4);
    ctx.strokeStyle = `rgba(240, 202, 114, ${pulse.toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + 1, 15, 8.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Hold-gap tactical cue on touch devices (lets player time stepping out for the mason's last plank)
  if (g.mobile && c.holds && g.time - c.holds.t < 1.6 && g.breached.has(c.holds.id)) {
    const seg = g.segmentById.get(c.holds.id);
    if (seg) {
      const pct = (g.rebuildProgress[seg.id] || 0) / Math.max(1, seg.maxHp * BREACH_SHUT);
      const almost = pct >= 0.84;
      const lbl = almost ? 'STEP OUT TO SHUT!' : 'HOLDING GAP';
      ctx.save();
      ctx.font = '700 10.5px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const w = ctx.measureText(lbl).width + 14;
      const bx = c.x, by = c.y - 54;
      ctx.fillStyle = almost ? 'rgba(42, 24, 8, 0.94)' : 'rgba(14, 22, 32, 0.90)';
      ctx.strokeStyle = almost ? '#f0ca72' : '#7dd3fc';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(bx - w * 0.5, by - 8.5, w, 17, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = almost ? '#ffe6a3' : '#d6f0ff';
      ctx.fillText(lbl, bx, by + 0.5);
      ctx.restore();
    }
  }

  // Radial progress ring while holding against a broken wall edge to scramble down rubble
  if (c.pushT > 0.05) {
    const pct = clamp(c.pushT / 0.5, 0, 1);
    ctx.save();
    ctx.strokeStyle = '#f0ca72';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(c.x, c.y - 16, 16, -Math.PI * 0.5, -Math.PI * 0.5 + pct * Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Active Tap-to-Move / Walk & Post route
  if (c.moveRoute && c.moveRoute.length) {
    const queued = c.queuedStation;
    const stroke = queued ? 'rgba(125, 211, 252, 0.92)' : 'rgba(240, 202, 114, 0.88)';
    ctx.save();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([7, 5]);
    ctx.lineDashOffset = -t * 28;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    let lx = c.x, ly = c.y;
    for (const wp of c.moveRoute) {
      const tx = wp.x !== undefined ? wp.x : (wp.stair ? wp.stair.to.x : lx);
      const ty = wp.y !== undefined ? wp.y : (wp.stair ? wp.stair.to.y : ly);
      ctx.lineTo(tx, ty);
      lx = tx; ly = ty;
    }
    ctx.stroke();
    ctx.setLineDash([]);

    const r = 10 + 2.5 * Math.sin(t * 6);
    ctx.fillStyle = queued ? 'rgba(125, 211, 252, 0.22)' : 'rgba(240, 202, 114, 0.20)';
    ctx.beginPath();
    ctx.ellipse(lx, ly + 1, r, r * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (queued && DEFENDERS[queued.type]) {
      const label = `POST ${DEFENDERS[queued.type].short || DEFENDERS[queued.type].name}`.toUpperCase();
      ctx.font = '700 11px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const w = ctx.measureText(label).width + 14;
      ctx.fillStyle = 'rgba(14, 18, 24, 0.9)';
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(lx - w * 0.5, ly - 26, w, 17, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e8f6ff';
      ctx.fillText(label, lx, ly - 17.5);
    }
    ctx.restore();
  }

  // Live Drag-to-Post ghost reticle + floating portrait badge while dragging a recruit card onto the battlefield
  if (uiState && uiState.dragPreview && !uiState.dragPreview.cancel) {
    const dp = uiState.dragPreview;
    const cfg = DEFENDERS[dp.type];
    ctx.save();
    ctx.strokeStyle = '#7dd3fc';
    ctx.fillStyle = 'rgba(125, 211, 252, 0.22)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(dp.x, dp.y + 1, 14, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (cfg) {
      const onTower = dp.layer === 1 && cfg.ranged && getTowerBonusAt(g.castle, dp.x, dp.y).onTower;
      const lbl = `${cfg.short || cfg.name} · ${cfg.cost}g${onTower ? ' · TOWER' : ''}`;
      ctx.font = '700 12px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const textW = ctx.measureText(lbl).width;
      const pSize = 24;
      const boxW = pSize + textW + 18;
      const bx = clamp(dp.x - boxW * 0.5, 10, WORLD_W - boxW - 10);
      const by = clamp(dp.y - 44, 14, WORLD_H - 36);
      ctx.fillStyle = 'rgba(14, 18, 24, 0.94)';
      ctx.strokeStyle = onTower ? '#38bdf8' : '#eebd57';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, 26, 13);
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.beginPath();
      ctx.arc(bx + 14, by + 13, 11, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#243040';
      ctx.fillRect(bx + 2, by + 1, 24, 24);
      drawAnyPortrait(ctx, dp.type, bx + 14, by + 13, 22);
      ctx.restore();
      ctx.fillStyle = '#f5f2ea';
      ctx.fillText(lbl, bx + pSize + 6, by + 13.5);
    }
    ctx.restore();
  }
}

export function renderWorld(ctx, g, uiState = null) {
  const t = g.time;

  ctx.save();

  // ---- 1. baked terrain + dynamic castle -------------------------------
  ctx.drawImage(g.base, 0, 0, WORLD_W, WORLD_H);
  drawCastleDynamic(ctx, g.castle, {
    time: t,
    segmentHp: g.segmentHp,
    breached: g.breached,
    rebuildProgress: g.rebuildProgress,
    patched: g.patched, bettered: g.bettered, boards: !!garrisonOf(g).castle?.planks, hedges: !!garrisonOf(g).rings,
    keepHpPct: g.keepHp / g.keepMaxHp,
    flag: styleOf(g.castle)?.flag,
  });
  if (garrisonOf(g).castle?.grows) for (const s of g.castle.segments) { const t = growsFor(g, s); if (t > 0) styleOf(g.castle).shoots(ctx, g.castle, s, t, g.time); }
  drawFalls(ctx, g, (x, y) => dustAt(g, x, y));
  for (const b of g.buried) drawWaking(ctx, g.segmentById.get(b.id), 1 - Math.max(0, b.t - g.time) / garrisonOf(g).castle.dead.after, t);
  drawWake(ctx, g, WORLD_W, WORLD_H);
  // inner gates (Greyhorn Deep): open until attacked, then shut
  if (g.castle.innerWard) {
    for (const s of g.castle.segments) {
      if (!s.inner || g.breached.has(s.id) || g.patched[s.id]) continue;
      drawInnerGateLeaves(ctx, s, !!(g.closedGates && g.closedGates.has(s.id)), g.segmentHp[s.id] / s.maxHp);
    }
  }
  if (g.debug) {
    drawDebugGeometry(ctx, g.castle);
    drawDebugPaths(ctx, g);
  }

  // ---- 2. ground decals -------------------------------------------------
  const zoneHighlights = collectActiveZoneHighlights(g, uiState);
  for (const zh of zoneHighlights) {
    if (zh.zone.layer === 0) drawZoneOverlay(ctx, g, zh.zone, { ...zh, t });
  }
  drawPuddles(ctx, g, t);
  drawTombGround(ctx, g, t);
  drawLane(ctx, g, t);
  drawCourse(ctx, g, t);
  for (const p of g.posts) {
    const occupied = g.defenders.some((d) => d.id === p.ownerId && d.state !== 'death');
    ctx.save();
    ctx.globalAlpha = occupied ? 0.34 : 1;
    drawStationBeacon(ctx, p.x, p.y, t);
    ctx.restore();
  }
  for (const tw of bannerTowers(g)) drawCommanderAura(ctx, tw.x, tw.y, g.auraRadius, t, false);
  const c = g.commander;
  if (!c.dead) {
    drawCommanderAura(ctx, c.x, c.y, g.auraRadius, t, false);
  }
  drawPostPreview(ctx, g, uiState);
  drawRangePreview(ctx, g, uiState);
  drawCommanderNavigation(ctx, g, uiState, t);

  // ---- collect renderables ---------------------------------------------
  const ground = _ground;
  const towers = _towers;
  const upper = _upper;
  const air = _air;
  air.length = 0;
  ground.length = 0;
  towers.length = 0;
  upper.length = 0;

  const pushUnit = (u) => {
    u._ry = u.y;
    if (u.layer === 1) upper.push(u);
    else if (u.layer === 2) air.push(u);
    else ground.push(u);
  };

  for (const s of g.sieges) {
    if (s.earth) continue; // (a ramp lies on the ground: tombView.js)
    // sorted where its art meets the ground (a tower's wheels hang ~50 px below its deck)
    s._ry = s.y + engineGroundOffset(s.kind, s.faction || 'human', s.dir);
    ground.push(s);
    towerCrew(s, t, upper);
  }
  for (const d of g.defenders) pushUnit(d);
  for (const inv of g.invaders) {
    pushUnit(inv);
    if (inv.insideTower && !inv.bridgeOf) {
      // inside a siege tower: just behind it
      const tw = g.sieges.find((s) => s.id === inv.ladderId);
      if (tw) inv._ry = tw._ry - 0.001;
    } else if (inv.bridgeOf) {
      // on a siege tower's deck or bridge: in front of the tower, sorted among themselves
      const tw = g.sieges.find((s) => s.id === inv.bridgeOf);
      if (tw) inv._ry = Math.max(inv.y, tw._ry + 0.002 + (inv.y - tw.y + 200) * 1e-5);
    } else if (inv.climbing && inv.climbT > 0) {
      // a climber is on the ladder's face: always in front of it, whichever way the ladder points
      const lad = climbLadderOf(g, inv);
      // (several climbers past the ladder's centre keep their own order: lower on screen = in front)
      if (lad && inv.y <= lad.y) inv._ry = lad.y + 0.001 + (inv.y - lad.y + 200) * 1e-5;
    }
  }
  if (!c.dead) {
    c._ry = c.y;
    if (c.layer === 1) upper.push(c);
    else ground.push(c);
  }
  // a hooked ladder lies against the wall's face, its top over the parapet: whoever stands
  // on the wall-walk where it is drawn stands on top of the wall, in front of it. (Sorted by
  // its foot on the ground, a ladder lying sideways on an east or west wall drew over the
  // men at its top whose feet were higher on screen than its foot.)
  for (const lad of g.sieges) {
    if (lad.kind !== 'ladder' || lad.state !== 'docked') continue;
    for (const u of upper) {
      if (u.climbing || u._ry > lad._ry) continue;
      if (Math.abs(u.x - lad.x) <= LADDER_ART_HALF.x && Math.abs(u.y - lad.y) <= LADDER_ART_HALF.y) u._ry = lad._ry + 0.002;
    }
  }
  // ... and it leans over the ground before the wall: whoever passes there, and is not on it, passes under it
  for (const lad of g.sieges) {
    if (lad.kind !== 'ladder' || lad.state !== 'docked') continue;
    for (const u of ground) if (u._ry > lad._ry && !(u.climbing && u.climbT > 0) && u.hp !== undefined && !u.kind && onLadder(lad, u)) u._ry = lad._ry - 0.001;
  }
  // the same for a docked siege tower: its bridge lies on the wall-walk, so whoever stands on
  // the wall-walk where it reaches is on the bridge or the wall beside it, in front of the
  // tower (sorted by its wheels, a tower docked on a north wall drew over the men on its bridge)
  for (const tw of g.sieges) {
    if (tw.kind !== 'tower' || tw.state !== 'docked' || tw.rampartX === undefined) continue;
    const across = tw.dir === 'up' || tw.dir === 'down';
    const hx = across ? TOWER_BRIDGE_HALF.along : TOWER_BRIDGE_HALF.across;
    const hy = across ? TOWER_BRIDGE_HALF.across : TOWER_BRIDGE_HALF.along;
    for (const u of upper) {
      if (u.insideTower || u.bridgeOf || u._ry > tw._ry) continue;
      if (Math.abs(u.x - tw.rampartX) <= hx && Math.abs(u.y - tw.rampartY) <= hy) u._ry = tw._ry + 0.002;
    }
  }

  // ---- 3. every unit and engine, ground and wall-walk alike, in one pass: whoever stands
  // lower on screen is in front (a giant in a breach covers the wall-walk behind it)
  for (const zh of zoneHighlights) {
    if (zh.zone.layer === 1) drawZoneOverlay(ctx, g, zh.zone, { ...zh, t });
  }
  for (const u of air) drawLandingMark(ctx, u, t);
  if (g.faction === 'grove') { drawGaze(ctx, g); drawHunt(ctx, g, t); }
  // Generous viewport frustum culling (64px margin prevents any pop-in for towering units / rings)
  const vb = uiState && uiState.viewBounds;
  const CULL = 64;
  const cull = {
    x0: (vb ? vb.x0 : 0) - CULL,
    x1: (vb ? vb.x1 : WORLD_W) + CULL,
    y0: (vb ? vb.y0 : 0) - CULL,
    y1: (vb ? vb.y1 : WORLD_H) + CULL,
  };
  drawFootMarkers(ctx, g, ground, cull);
  drawFootMarkers(ctx, g, upper, cull);
  const all = towers;
  for (const e of ground) all.push(e);
  for (const e of upper) all.push(e);
  for (const tw of bannerTowers(g)) all.push({ _ry: tw.y - tw.r * 0.6, paint: () => styleOf(g.castle).banner(ctx, tw.x, tw.y, tw.r, t) });
  wakeThings(g, all);
  tombThings(g, all);
  const smallBar = (c2, x, y, pct) => drawBar(c2, x, y, 26, 4, pct, hpColor(pct), 0.95);
  anchorThings(g, all, smallBar);
  if (g.faction === 'grove') groveThings(g, all, smallBar);
  all.sort(byRenderY);
  for (const e of all) {
    if (!e.paint && e.x !== undefined && (e.x < cull.x0 || e.x > cull.x1 || e.y < cull.y0 || e.y > cull.y1)) continue;
    if (e.paint) e.paint(ctx, t);
    else if (e.root) drawRootUp(ctx, g, e, t, smallBar);
    else if (e.kind === 'wood') drawWood(ctx, g, e, t, smallBar);
    else if (e.kind === 'ladder' || e.kind === 'ram' || e.kind === 'tower' || standsOff(e.kind)) drawSiegeEntity(ctx, g, e, t);
    else drawUnitEntity(ctx, g, e, t);
  }
  // those in the air pass over everything
  air.sort(byRenderY);
  for (const e of air) {
    if (e.x < cull.x0 || e.x > cull.x1 || e.y < cull.y0 || e.y > cull.y1) continue;
    drawUnitEntity(ctx, g, e, t);
  }
  drawLaneCount(ctx, g);
  drawCourseCount(ctx, g);
  drawChainsMark(ctx, g, t);
  drawTowerBadges(ctx, g);
  for (const zh of zoneHighlights) {
    drawZoneBanner(ctx, zh.zone, zh.label, zh.stroke, zh.alpha);
  }
  drawWallBars(ctx, g);
  drawKeepBar(ctx, g.castle.keep, g.keepHp / g.keepMaxHp, g.keepHit);

  // ---- 6. projectiles, particles, popups, surge arrows -----------------
  for (const p of g.projectiles) {
    if (p.kind === 'greenbolt') drawOrkProjectile(ctx, p.kind, p.x, p.y, p.ex - p.sx, p.ey - p.sy, p.z, { time: t });
    else if (p.kind === 'bomb') bomb(ctx, p.x, p.y);
    else if (p.kind === 'keg') keg(ctx, p.x, p.y + 10, 1, 1, t);
    else if (p.kind === 'powder') keg(ctx, p.x, p.y + 10 - p.z, 1, 1, t);
    else if (p.kind === 'ball' || p.kind === 'shot') drawBall(ctx, p);
    else drawProjectile(ctx, p.kind, p.x, p.y, p.ex - p.sx, p.ey - p.sy, p.z, { faction: p.faction, rise: p.arc * Math.PI * Math.cos(Math.PI * clamp(p.t / p.dur, 0, 1)) });
  }
  drawParticles(ctx, g.fx);
  drawPopups(ctx, g.fx);
  drawSurgeArrows(ctx, g, t, uiState && uiState.viewBounds);
  drawRent(ctx, g, t);
  drawCourt(ctx, g, t);

  ctx.restore();

  // damage vignette
  if (g.redFlash > 0.01) {
    ctx.save();
    const grad = ctx.createRadialGradient(WORLD_W * 0.5, WORLD_H * 0.5, WORLD_W * 0.28, WORLD_W * 0.5, WORLD_H * 0.5, WORLD_W * 0.62);
    grad.addColorStop(0, 'rgba(180, 30, 20, 0)');
    grad.addColorStop(1, `rgba(180, 30, 20, ${(g.redFlash * 0.55).toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    ctx.restore();
  }
}

/** Dimmed castle backdrop used behind the title screen. */
export function renderTitleBackdrop(ctx, base) {
  ctx.drawImage(base, 0, 0, WORLD_W, WORLD_H);
  ctx.save();
  ctx.fillStyle = 'rgba(13, 16, 20, 0.95)';
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  ctx.restore();
}
