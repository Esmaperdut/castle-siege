// js/siegeTowerArt.js
// Siege towers (human "Belfry"; the orc Junk Tower lives in orkTowerArt.js), drawn to read as TALL.
// They follow the woodcut castle's height convention: the top surface (the fighting
// deck) sits on the engine's true map position, like a rampart top, and the timber
// face hangs BELOW it down to the ground, like the castle's stone wall faces. So:
//   - the deck and the drawbridge stay level with the rampart tops they dock onto;
//   - wheels, base skirt and the cast shadow sit H px lower (the ground);
//   - extra height cues: storeys with arrow slits, taper, a tall flag/totem pole,
//     a long south-east shadow, top-heavy sway while rolling, a drawbridge that
//     stands UP before it drops, an open back that shows the inner ladders, and a
//     wreck whose beams lie as long as the tower was tall.
// Used by every art style (js/siegeEngineArt.js).

import { WOODCUT_KIT } from './woodcutArt.js';
import { drawOrkJunkTower } from './orkTowerArt.js';

const { TAU, A_INK, A_OR, A_GULES, A_AZURE, trace, seg, aFill, aHatch, aXHatch, easeOutCubic } = WOODCUT_KIT;

export const TOWER_H = 30;   // timber face height (the castle's walls use 16, its towers 12)
const DEPTH = 44;            // along the approach axis
const WIDTH = 40;            // across the wall
const HATCH_ALL = 9999;

const PAL = {
  human: {
    wood: '#9a6b3c', woodL: '#b98a54', woodD: '#6b4524', deck: '#a77a47', hide: '#7d5a3a', hideD: '#5e4129',
    band: '#5d646b', bandL: '#8a9299', flag: A_GULES, flag2: A_OR,
  },
  ork: {
    wood: '#7a5530', woodL: '#946b40', woodD: '#4e3620', deck: '#866039', hide: '#6f6a3a', hideD: '#4f4b28',
    band: '#4b3220', bandL: '#6b4a2a', flag: A_GULES, flag2: '#e9dfc2',
  },
};

const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

function rect(x, y, w, h) { return [x, y, x + w, y, x + w, y + h, x, y + h]; }
function hatchAll(ctx, pts, gap = 1.8, alpha = 0.45) { aHatch(ctx, pts, HATCH_ALL, gap, alpha); }

function spokedWheel(ctx, x, y, r, rot, squash, pal) {
  // seen from the south: wheels turning east-west show as discs, north-south as edge-on slivers
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(squash, 1);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU);
  ctx.fillStyle = pal.woodD; ctx.fill();
  ctx.strokeStyle = A_INK; ctx.lineWidth = 1.6 / squash; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r - 1.6, 0, TAU);
  ctx.strokeStyle = pal.band; ctx.lineWidth = 1.1 / squash; ctx.stroke();
  if (squash > 0.5) {
    ctx.strokeStyle = A_INK; ctx.lineWidth = 0.9;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = rot + (i / 4) * Math.PI;
      ctx.moveTo(Math.cos(a) * (r - 1), Math.sin(a) * (r - 1));
      ctx.lineTo(-Math.cos(a) * (r - 1), -Math.sin(a) * (r - 1));
    }
    ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(0, 0, 1.6, 0, TAU); ctx.fillStyle = pal.bandL; ctx.fill(); ctx.stroke();
  ctx.restore();
}

/**
 * drawWoodcutSiegeTower(ctx, x, y, opts)
 *   opts: { faction: 'human'|'ork', dir, state: 'approach'|'docked'|'destroyed', phase (bridge 0..1),
 *           hpPct, time, reach (px from deck edge to the rampart, for the bridge),
 *           faceClip (px: max visible face, e.g. when parked just north of a wall), crew (0..n), fx }
 */
export function drawWoodcutSiegeTower(ctx, x, y, opts = {}) {
  const {
    faction = 'human', dir = 'up', state = 'approach', phase = 0, hpPct = 1, time = 0,
    reach = 30, faceClip = Infinity, crew = 3, seed = 1,
  } = opts;
  if (faction === 'ork') { drawOrkJunkTower(ctx, x, y, opts); return; }
  const pal = PAL[faction] || PAL.human;
  const ork = faction === 'ork';
  ctx.save();
  ctx.translate(x, y);
  if (state === 'destroyed' || hpPct <= 0) {
    drawWreck(ctx, pal, dir, ork, time, seed);
    ctx.restore();
    return;
  }

  const [dx, dy] = DIRV[dir] || DIRV.up;
  const vertical = dir === 'up' || dir === 'down';
  const fw = vertical ? WIDTH : DEPTH;   // footprint width on screen
  const fh = vertical ? DEPTH : WIDTH;   // footprint height on screen
  const x0 = -fw / 2, y0 = -fh / 2, x1 = fw / 2, y1 = fh / 2;
  const rolling = state === 'approach';
  const H = Math.min(TOWER_H, faceClip);
  const groundY = y1 + TOWER_H; // the base line on the ground (always the full height below)
  // top-heavy sway while rolling, a lean when badly damaged
  const sway = (rolling ? Math.sin(time * 3.1 + seed) * 1.3 : 0) + (hpPct < 0.35 ? 2.2 : 0);

  // ---- ground parts (shadow, wheels) are hidden when a wall stands in front of the tower
  const groundHidden = faceClip < TOWER_H;
  // ---- cast shadow: long, toward the south-east, from the ground footprint
  const gy0 = y0 + TOWER_H, gy1 = y1 + TOWER_H;
  if (!groundHidden) {
  const sh = [x0 + 2, gy1, x1 + 2, gy1, x1 + 2 + TOWER_H * 0.75, gy1 - TOWER_H * 0.25, x1 + 2 + TOWER_H * 0.75, gy0 - TOWER_H * 0.25 + 6, x1, gy0 + 4];
  trace(ctx, sh);
  ctx.fillStyle = 'rgba(23, 17, 10, 0.2)';
  ctx.fill();
  aXHatch(ctx, sh, HATCH_ALL, 2.4, 0.28);

  // ---- wheels on the ground, front pair visible below the face
  const wheelRot = rolling ? time * 2.2 : 0;
  const squash = vertical ? 0.32 : 1;
  for (const wx of [x0 + 7, x1 - 7]) spokedWheel(ctx, wx, groundY - 3, 6.2, wheelRot, squash, pal);
  }

  // ---- the south face, hanging from the deck to the ground (tapered: wider at the base)
  const fy0 = y1, fy1 = y1 + H;
  const taper = 3 * (H / TOWER_H);
  const face = [x0 + sway, fy0, x1 + sway, fy0, x1 + taper, fy1, x0 - taper, fy1];
  aFill(ctx, face, pal.wood, 1.8);
  // vertical planks
  ctx.strokeStyle = 'rgba(23, 17, 10, 0.35)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  for (let px = x0 + 5; px < x1 - 2; px += 5) {
    const t0 = (px - x0) / fw;
    ctx.moveTo(px + sway, fy0);
    ctx.lineTo(x0 - taper + t0 * (fw + taper * 2), fy1);
  }
  ctx.stroke();
  const backOpen = dir === 'up'; // the south face is the BACK: open frame with the inner ladders
  const storeys = 3;
  const lerpX = (t, yy) => {
    const k = (yy - fy0) / Math.max(1, fy1 - fy0);
    const l = x0 + sway * (1 - k) - taper * k;
    const r = x1 + sway * (1 - k) + taper * k;
    return l + (r - l) * t;
  };
  for (let s = 1; s < storeys; s++) {
    const sy = fy0 + (TOWER_H * s) / storeys;
    if (sy >= fy1 - 1) break;
    // storey beam
    aFill(ctx, [lerpX(0, sy - 1.4), sy - 1.4, lerpX(1, sy - 1.4), sy - 1.4, lerpX(1, sy + 1.4), sy + 1.4, lerpX(0, sy + 1.4), sy + 1.4], pal.woodD, 0.9);
  }
  if (backOpen) {
    // open back: dark interior, inner ladder rungs, a climber or two
    const ix0 = lerpX(0.18, fy0), ix1 = lerpX(0.82, fy0);
    const inner = [ix0, fy0 + 2, ix1, fy0 + 2, lerpX(0.82, fy1 - 3), fy1 - 3, lerpX(0.18, fy1 - 3), fy1 - 3];
    aFill(ctx, inner, '#2a1d12', 1.2);
    const lx = (ix0 + ix1) / 2;
    seg(ctx, lx - 4, fy0 + 2, lx - 4.5, fy1 - 3, 1.2, pal.woodL, 'butt');
    seg(ctx, lx + 4, fy0 + 2, lx + 4.5, fy1 - 3, 1.2, pal.woodL, 'butt');
    ctx.strokeStyle = pal.woodL; ctx.lineWidth = 0.9; ctx.beginPath();
    for (let ry = fy0 + 5; ry < fy1 - 3; ry += 3.6) { ctx.moveTo(lx - 4.3, ry); ctx.lineTo(lx + 4.3, ry); }
    ctx.stroke();
    if (crew > 0) {
      const cy = fy0 + 6 + ((time * 9) % Math.max(4, H - 10));
      ctx.beginPath(); ctx.arc(lx, cy, 2.2, 0, TAU);
      ctx.fillStyle = ork ? '#6f8f3a' : '#9aa2aa'; ctx.fill();
      ctx.strokeStyle = A_INK; ctx.lineWidth = 0.8; ctx.stroke();
    }
  } else {
    // armoured face: wet hides (human) / stitched hide plates + war paint (ork), arrow slits per storey
    const panels = ork ? 4 : 3;
    for (let s = 0; s < storeys; s++) {
      const sy0 = fy0 + (TOWER_H * s) / storeys + 1.8;
      const sy1 = Math.min(fy1, fy0 + (TOWER_H * (s + 1)) / storeys - 1.8);
      if (sy1 - sy0 < 2) break;
      for (let p = 0; p < panels; p++) {
        const torn = hpPct < 0.65 && (p + s + seed) % 3 === 0;
        if (torn) continue;
        const t0 = 0.06 + (p / panels) * 0.88, t1 = t0 + 0.88 / panels - 0.04;
        const pts = ork
          ? [lerpX(t0, sy0), sy0 + 0.6, lerpX(t1, sy0), sy0, lerpX(t1, sy1), sy1 - 0.4, lerpX((t0 + t1) / 2, sy1 + 1), sy1 + 1, lerpX(t0, sy1), sy1]
          : [lerpX(t0, sy0), sy0, lerpX(t1, sy0), sy0, lerpX(t1, sy1), sy1, lerpX(t0, sy1), sy1];
        aFill(ctx, pts, s % 2 ? pal.hide : pal.hideD, 0.9);
        hatchAll(ctx, pts, 1.7, 0.35);
        if (ork) {
          // stitches
          ctx.strokeStyle = '#d8c79a'; ctx.lineWidth = 0.5; ctx.beginPath();
          const mx = lerpX((t0 + t1) / 2, sy0);
          for (let k = sy0 + 1.5; k < sy1 - 1; k += 2) { ctx.moveTo(mx - 0.9, k); ctx.lineTo(mx + 0.9, k + 0.8); }
          ctx.stroke();
        }
      }
      // arrow slit in the middle of each storey
      const mx = lerpX(0.5, (sy0 + sy1) / 2);
      aFill(ctx, rect(mx - 1, sy0 + 1.5, 2, Math.max(2, sy1 - sy0 - 3)), '#1a120b', 0.6);
    }
    if (ork) {
      // red war-paint fang zigzag across the middle storey
      const zy = fy0 + TOWER_H * 0.5;
      if (zy < fy1 - 2) {
        ctx.strokeStyle = A_GULES; ctx.lineWidth = 1.6; ctx.beginPath();
        for (let i = 0; i <= 8; i++) {
          const t = i / 8;
          const px = lerpX(t, zy);
          ctx[i ? 'lineTo' : 'moveTo'](px, zy + (i % 2 ? 2.4 : -2.4));
        }
        ctx.stroke();
      }
    }
  }
  // corner posts / iron (human) or rope (ork) bands
  for (const t of [0, 1]) {
    seg(ctx, lerpX(t, fy0) + (t ? -1.2 : 1.2), fy0, lerpX(t, fy1) + (t ? -1.2 : 1.2), fy1, 2.2, pal.woodD, 'butt');
  }
  ctx.strokeStyle = pal.band; ctx.lineWidth = ork ? 1.4 : 1.6;
  ctx.beginPath();
  for (const k of [0.15, 0.85]) {
    const by = fy0 + (fy1 - fy0) * k;
    ctx.moveTo(lerpX(0, by), by); ctx.lineTo(lerpX(1, by), by);
  }
  ctx.stroke();
  // inked face outline + dark hatch on the west third (light from the east, like the castle)
  hatchAll(ctx, [face[0], face[1], lerpX(0.3, fy0), fy0, lerpX(0.3, fy1), fy1, face[6], face[7]], 2.2, 0.35);
  trace(ctx, face); ctx.strokeStyle = A_INK; ctx.lineWidth = 1.8; ctx.stroke();

  // ---- the deck (top surface at the true position, level with rampart tops)
  ctx.save();
  ctx.translate(sway, 0);
  const deck = rect(x0, y0, fw, fh);
  // the deck's own north/west lip: a thin inner face band shows it has thickness
  aFill(ctx, deck, pal.deck, 2);
  ctx.strokeStyle = 'rgba(23, 17, 10, 0.4)'; ctx.lineWidth = 0.8; ctx.beginPath();
  if (vertical) for (let py = y0 + 5; py < y1; py += 5) { ctx.moveTo(x0, py); ctx.lineTo(x1, py); }
  else for (let px = x0 + 5; px < x1; px += 5) { ctx.moveTo(px, y0); ctx.lineTo(px, y1); }
  ctx.stroke();
  // trapdoor where the inner ladder comes up
  aFill(ctx, rect(-dx * 9 - 4, -dy * 9 - 4, 8, 8), pal.woodD, 1);
  // parapet on the three sides away from the wall (merlons / bone spikes)
  drawParapet(ctx, pal, ork, dir, x0, y0, x1, y1);
  // crew helmets peeking over the parapet
  for (let i = 0; i < Math.min(crew, 4); i++) {
    const t = (i + 1) / 5;
    const cx = vertical ? x0 + fw * t : -dx * 6 + (i % 2 ? 4 : -4);
    const cy = vertical ? -dy * 6 + (i % 2 ? 3 : -3) : y0 + fh * t;
    const bob = Math.sin(time * 4 + i * 1.7) * 0.4;
    ctx.beginPath(); ctx.arc(cx, cy + bob, 2.6, 0, TAU);
    ctx.fillStyle = ork ? (i % 2 ? '#6f8f3a' : '#2a2a30') : (i % 2 ? '#9aa2aa' : '#b9b6a6');
    ctx.fill(); ctx.strokeStyle = A_INK; ctx.lineWidth = 0.9; ctx.stroke();
  }
  // a tall pole on the back corner: pennant (human) or skull totem (ork) — reads as height
  drawPole(ctx, pal, ork, -dx * (fw / 2 - 5) + (vertical ? x0 + 6 : 0), -dy * (fh / 2 - 5) + (vertical ? 0 : y0 + 6), time, seed);
  ctx.restore();

  // ---- the drawbridge, hinged at the deck edge facing the wall
  const open = state === 'docked' ? easeOutCubic(Math.max(0, Math.min(1, phase))) : 0;
  drawBridge(ctx, pal, ork, dir, sway, x0, y0, x1, y1, open, reach, time);

  // ---- damage: cracks, smoke
  if (hpPct < 0.65) {
    ctx.strokeStyle = A_INK; ctx.lineWidth = 1.3; ctx.beginPath();
    ctx.moveTo(x0 + 8, fy0 + 3); ctx.lineTo(x0 + 13, fy0 + 10); ctx.lineTo(x0 + 10, fy0 + 17);
    ctx.moveTo(x1 - 9 + sway, y0 + 6); ctx.lineTo(x1 - 15 + sway, y0 + 13);
    ctx.stroke();
  }
  if (hpPct < 0.35) {
    for (let i = 0; i < 3; i++) {
      const k = ((time * 0.6 + i / 3) % 1);
      ctx.beginPath(); ctx.arc(x1 - 8 + sway + k * 6, y0 - k * 26, 3 + k * 4, 0, TAU);
      ctx.fillStyle = `rgba(60, 52, 44, ${(0.45 * (1 - k)).toFixed(2)})`; ctx.fill();
    }
  }
  ctx.restore();
}

function drawParapet(ctx, pal, ork, dir, x0, y0, x1, y1) {
  const sides = { up: ['down', 'left', 'right'], down: ['up', 'left', 'right'], left: ['right', 'up', 'down'], right: ['left', 'up', 'down'] }[dir];
  for (const s of sides) {
    const horiz = s === 'up' || s === 'down';
    const len = horiz ? x1 - x0 : y1 - y0;
    for (let a = 3; a < len - 4; a += 9) {
      if (ork) {
        // sharpened bone/stake spikes
        const px = horiz ? x0 + a + 2.5 : (s === 'left' ? x0 + 1.5 : x1 - 1.5);
        const py = horiz ? (s === 'up' ? y0 + 1.5 : y1 - 1.5) : y0 + a + 2.5;
        aFill(ctx, [px - 2, py + 1.2, px, py - 5, px + 2, py + 1.2], a % 18 < 9 ? '#e9dfc2' : pal.woodL, 0.8);
      } else {
        const r = horiz
          ? rect(x0 + a, s === 'up' ? y0 - 1 : y1 - 4, 6, 5)
          : rect(s === 'left' ? x0 - 1 : x1 - 4, y0 + a, 5, 6);
        aFill(ctx, r, pal.woodL, 1);
      }
    }
  }
}

function drawPole(ctx, pal, ork, px, py, time, seed) {
  const top = py - 26;
  seg(ctx, px, py, px, top, 1.4, pal.woodD, 'butt');
  ctx.strokeStyle = A_INK; ctx.lineWidth = 0.6;
  ctx.beginPath(); ctx.moveTo(px - 0.7, py); ctx.lineTo(px - 0.7, top); ctx.stroke();
  if (ork) {
    // skull with a gules rag
    const w = Math.sin(time * 5 + seed) * 1.4;
    aFill(ctx, [px + 1, top + 4, px + 9 + w, top + 6, px + 7 + w, top + 9, px + 1, top + 8], pal.flag, 0.8);
    ctx.beginPath(); ctx.arc(px, top, 3, 0, TAU);
    ctx.fillStyle = '#e9dfc2'; ctx.fill(); ctx.strokeStyle = A_INK; ctx.lineWidth = 0.9; ctx.stroke();
    ctx.fillStyle = A_INK; ctx.fillRect(px - 1.6, top - 0.8, 1.1, 1.1); ctx.fillRect(px + 0.5, top - 0.8, 1.1, 1.1);
    for (const hx of [-1, 1]) aFill(ctx, [px + hx * 2.4, top - 1.5, px + hx * 5.5, top - 6, px + hx * 3.2, top - 0.6], '#e9dfc2', 0.6);
  } else {
    // swallow-tailed pennant, gules with an or bar
    const w1 = Math.sin(time * 6 + seed) * 1.6, w2 = Math.sin(time * 6 + seed - 1) * 2.2;
    const flag = [px, top, px + 9, top + 1 + w1 * 0.4, px + 15, top + w2, px + 11, top + 3.6 + w1 * 0.4, px + 15, top + 7 + w2, px + 9, top + 6 + w1 * 0.4, px, top + 6];
    aFill(ctx, flag, pal.flag, 0.9);
    seg(ctx, px + 1, top + 3, px + 10, top + 3.4 + w1 * 0.4, 1.1, pal.flag2, 'butt');
    ctx.beginPath(); ctx.arc(px, top - 1, 1.5, 0, TAU); ctx.fillStyle = pal.flag2; ctx.fill(); ctx.strokeStyle = A_INK; ctx.lineWidth = 0.6; ctx.stroke();
  }
}

/** The bridge stands UP (a plank wall rising above the deck), then swings down flat onto the rampart. */
function drawBridge(ctx, pal, ork, dir, sway, x0, y0, x1, y1, open, reach, time) {
  const [dx, dy] = DIRV[dir];
  const bw = 22;
  const L = Math.max(16, reach + 4);
  const Lup = 16; // how tall it stands while raised
  const ang = open * Math.PI * 0.5; // 0 = upright, 1 = flat
  const along = Math.sin(ang), up = Math.cos(ang);
  const len = Lup + (L - Lup) * open;
  // hinge line at the deck edge facing the wall
  let hx0, hy0, hx1, hy1;
  if (dir === 'up') { hx0 = -bw / 2; hx1 = bw / 2; hy0 = hy1 = y0; }
  else if (dir === 'down') { hx0 = -bw / 2; hx1 = bw / 2; hy0 = hy1 = y1; }
  else if (dir === 'left') { hy0 = -bw / 2; hy1 = bw / 2; hx0 = hx1 = x0; }
  else { hy0 = -bw / 2; hy1 = bw / 2; hx0 = hx1 = x1; }
  hx0 += sway; hx1 += sway;
  const tx = dx * len * along, ty = dy * len * along - len * up;
  const pts = [hx0, hy0, hx1, hy1, hx1 + tx, hy1 + ty, hx0 + tx, hy0 + ty];
  // chains from the parapet to the bridge tip
  if (open > 0.05) {
    ctx.strokeStyle = 'rgba(40, 40, 46, 0.9)'; ctx.lineWidth = 1.1; ctx.setLineDash([1.6, 1.4]);
    ctx.beginPath();
    ctx.moveTo(hx0 - dx * 6, hy0 - dy * 6 - 10); ctx.lineTo(hx0 + tx, hy0 + ty);
    ctx.moveTo(hx1 - dx * 6, hy1 - dy * 6 - 10); ctx.lineTo(hx1 + tx, hy1 + ty);
    ctx.stroke(); ctx.setLineDash([]);
  }
  // underside shows while it's upright and the hinge is on the far (north) edge: the jaw's painted maw
  aFill(ctx, pts, open > 0.5 ? pal.woodL : pal.wood, 1.6);
  // planks across the bridge
  ctx.strokeStyle = 'rgba(23, 17, 10, 0.4)'; ctx.lineWidth = 0.8; ctx.beginPath();
  for (let k = 0.15; k < 1; k += 0.15) {
    ctx.moveTo(hx0 + tx * k, hy0 + ty * k); ctx.lineTo(hx1 + tx * k, hy1 + ty * k);
  }
  ctx.stroke();
  if (open < 0.5) hatchAll(ctx, pts, 2, 0.35);
  if (ork) {
    // the JAW: a row of teeth along the bridge tip, a red gum line
    const n = 6;
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n;
      const ax = hx0 + (hx1 - hx0) * t0 + tx, ay = hy0 + (hy1 - hy0) * t0 + ty;
      const bx = hx0 + (hx1 - hx0) * t1 + tx, by = hy0 + (hy1 - hy0) * t1 + ty;
      const mx = (ax + bx) / 2 + dx * 3.6 * (0.3 + along * 0.7), my = (ay + by) / 2 + dy * 3.6 * (0.3 + along * 0.7) - 3.6 * up;
      aFill(ctx, [ax, ay, mx, my, bx, by], '#e9dfc2', 0.6);
    }
    seg(ctx, hx0 + tx, hy0 + ty, hx1 + tx, hy1 + ty, 1.2, A_GULES, 'butt');
  } else {
    // iron hooks on the tip
    for (const k of [0.2, 0.8]) {
      const hx = hx0 + (hx1 - hx0) * k + tx, hy = hy0 + (hy1 - hy0) * k + ty;
      aFill(ctx, [hx - 1.2, hy - 1.2, hx + 1.2, hy - 1.2, hx + 1.2 + dx * 2.6, hy + 1.2 + dy * 2.6, hx - 1.2 + dx * 2.6, hy + 1.2 + dy * 2.6], '#5d646b', 0.6);
    }
  }
}

/** Wreck: the tower toppled backwards; its frame lies as long as it stood tall. */
function drawWreck(ctx, pal, dir, ork, time, seed) {
  const [dx, dy] = DIRV[dir] || DIRV.up;
  const len = DEPTH + TOWER_H; // the fallen height
  ctx.save();
  // fall axis: away from the wall; draw in a frame where +X runs along the fallen tower
  ctx.rotate(Math.atan2(-dy, -dx) + 0.12);
  ctx.translate(-DEPTH * 0.35, 0);
  // scorch + dust
  ctx.beginPath(); ctx.ellipse(len * 0.45, 0, len * 0.62, 24, 0, 0, TAU);
  ctx.fillStyle = 'rgba(23, 17, 10, 0.2)'; ctx.fill();
  // the two long side posts, one snapped
  const post = (y, L, rot) => {
    ctx.save(); ctx.translate(0, y); ctx.rotate(rot);
    const p = rect(0, -2.6, L, 5.2);
    aFill(ctx, p, pal.woodD, 1.3);
    hatchAll(ctx, p, 1.8, 0.3);
    aFill(ctx, [L - 1, -2.6, L + 5, -4, L + 1, 0, L + 6, 2.2, L - 1, 2.6], pal.woodL, 0.8);
    ctx.restore();
  };
  post(-13, len * 0.96, 0.02);
  post(13, len * 0.62, -0.04);
  aFill(ctx, rect(len * 0.66, 6, len * 0.3, 5), pal.woodD, 1.2); // the snapped-off end
  // storey cross-beams still pinned across the frame
  for (let i = 0; i < 4; i++) {
    const bx = 6 + i * (len * 0.24);
    const tilt = (i % 2 ? 0.12 : -0.08);
    ctx.save(); ctx.translate(bx, 0); ctx.rotate(Math.PI / 2 + tilt);
    const p = rect(-17, -2, 34, 4);
    aFill(ctx, p, pal.wood, 1.1);
    ctx.restore();
  }
  // deck planks and a hide sheet spilled at the top end
  const top = len * 0.9;
  for (let i = 0; i < 4; i++) {
    ctx.save(); ctx.translate(top + (i % 2) * 6, -10 + i * 7); ctx.rotate(0.3 * (i - 1.5));
    aFill(ctx, rect(-7, -1.8, 14, 3.6), pal.deck, 0.9);
    ctx.restore();
  }
  const hp = [len * 0.3, -9, len * 0.5, -11, len * 0.52, 8, len * 0.28, 10];
  aFill(ctx, hp, pal.hideD, 1.1);
  hatchAll(ctx, hp, 1.6, 0.4);
  // a wheel on its side at the base, the flag / totem thrown past the top
  ctx.beginPath(); ctx.ellipse(-4, 18, 6.5, 3.6, 0.3, 0, TAU);
  ctx.fillStyle = pal.woodD; ctx.fill(); ctx.strokeStyle = A_INK; ctx.lineWidth = 1.2; ctx.stroke();
  const fx = len + 8, fy = -6;
  if (ork) {
    ctx.beginPath(); ctx.arc(fx, fy, 3, 0, TAU); ctx.fillStyle = '#e9dfc2'; ctx.fill(); ctx.strokeStyle = A_INK; ctx.lineWidth = 0.9; ctx.stroke();
  } else {
    aFill(ctx, [fx, fy, fx + 9, fy - 3, fx + 6, fy + 2, fx + 10, fy + 5, fx, fy + 4], A_GULES, 0.9);
  }
  ctx.restore();
  // smoke rises straight up in screen space
  for (let i = 0; i < 3; i++) {
    const k = ((time * 0.5 + i / 3 + seed * 0.1) % 1);
    const sx = -dx * 22 + k * 5, sy = -dy * 22 - k * 22;
    ctx.beginPath(); ctx.arc(sx, sy, 3 + k * 5, 0, TAU);
    ctx.fillStyle = `rgba(60, 52, 44, ${(0.4 * (1 - k)).toFixed(2)})`; ctx.fill();
  }
}

export const TOWER_NOTES = [
  'Same height rule as the woodcut castle: the fighting deck sits on the tower\'s map position, level with the rampart tops it docks onto; the timber face hangs below it down to the wheels.',
  'Taller than the walls on purpose: a 30px face (walls 16, castle towers 12) split into three storeys with arrow slits and iron bands, tapering out toward the base.',
  'Height cues: a long south-east shadow, a 26px pennant pole (skull totem for orks), top-heavy sway while rolling, wheels that turn as discs or show edge-on depending on travel direction.',
  'The drawbridge stands upright above the deck while rolling, then swings down flat onto the rampart, its length fitted to the gap.',
  'Seen from behind (towers attacking the south wall) the back is open: you see the inner ladder and soldiers climbing it.',
  'Orc Junk Tower: built the way orks would: mismatched junk stacked on a cart bed (log cage, patched hides with a looted human shield nailed on upside-down, crooked planks). It pinches in the middle and is top-heavy, with an overhanging deck and a ragged stake parapet.',
  'It is unstable on purpose: it wobbles hard while rolling (the top sways most), sheds planks, and lists on a big spoked wheel paired with a small log slice. A shoring pole and two goblins hauling on guy ropes keep it up, and one goblin hangs off the edge kicking.',
  'Its bridge is two unequal planks lashed together that flail on ropes, then slam down with a bounce and a dust puff that jolts the whole tower. Hurt, it tears open, catches fire and leans further; destroyed, it comes apart into a wide burning sprawl.',
  'Belfry damage: hides tear away at 65% HP, the frame leans and smokes at 35%, and the wreck is the whole frame lying flat, as long as the tower stood tall.',
  'Parked right behind a wall (attacking a north wall), only the part of the face above the wall shows; its wheels and shadow are hidden.',
];
