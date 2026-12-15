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
 *           faceClip (px: max visible face, e.g. when parked just north of a wall), crew (0..n), fx,
 *           wreckT (seconds since it was destroyed: drives the collapse; omit for the settled wreck) }
 */
export function drawWoodcutSiegeTower(ctx, x, y, opts = {}) {
  const {
    faction = 'human', dir = 'up', state = 'approach', phase = 0, hpPct = 1, time = 0,
    reach = 30, faceClip = Infinity, crew = 3, seed = 1, wreckT = Infinity,
  } = opts;
  if (faction === 'ork') { drawOrkJunkTower(ctx, x, y, opts); return; }
  const pal = PAL[faction] || PAL.human;
  const ork = faction === 'ork';
  ctx.save();
  ctx.translate(x, y);
  if (state === 'destroyed' || hpPct <= 0) {
    drawTowerWreckKit(ctx, dir, time, seed, belfrySkin(pal), wreckT);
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

// ------------------------------------------------------------------ the wreck (shared kit)
/**
 * A toppled siege tower, shared by the Belfry and the Charnel Spire (the skin supplies the
 * materials). The bottom storey stays standing as a charred stump on its wheels, its corner
 * posts snapped at different heights; the upper storeys tip over AWAY from the wall as one
 * rigid box, smash flat into two broken chunks with their cladding still on, splinters at the
 * breaks, the deck, the bridge and the flag thrown past them, planks everywhere, then burn.
 *   wreckT: seconds since destruction (the sim's s.wreckT). Omitted = already settled.
 * Drawn in a little 3D frame: a runs away from the wall (the fall direction), b across it,
 * z up; the tower's ground footprint is centred TOWER_H below its map position, exactly where
 * the standing tower's wheels were, so the collapse starts from the standing silhouette.
 */
export function drawTowerWreckKit(ctx, dir, time, seed, skin, wreckT = Infinity) {
  const [dx, dy] = DIRV[dir] || DIRV.up;
  const f = [-dx, -dy], c = [dy, -dx];
  const TOP = skin.height || TOWER_H, HF = DEPTH / 2, HW = WIDTH / 2, SH = Math.round(TOP * 0.57), G0 = [0, TOP];
  const R = wreckRng(seed * 31 + 7);
  const q = clamp01(wreckT / 1.4);
  const P = (a, b, z) => [G0[0] + a * f[0] + b * c[0], G0[1] + a * f[1] + b * c[1] - z];
  const IMPACT = 0.42;
  const settled = q >= IMPACT;
  const k = settled ? clamp01((q - IMPACT) / 0.14) : 0; // crush progress after impact

  // scorch under everything, growing as it settles
  ctx.save();
  const [sx, sy] = P(HF + 18, 0, 0);
  ctx.globalAlpha = 0.25 + 0.75 * k;
  ctx.beginPath(); ctx.ellipse((sx + G0[0]) / 2, (sy + G0[1]) / 2, 30 + Math.abs(f[0]) * 28, 18 + Math.abs(f[1]) * 28, 0, 0, TAU);
  ctx.fillStyle = 'rgba(23, 17, 10, 0.2)'; ctx.fill();
  ctx.restore();

  // ---- final layout: two lying chunks, the bridge, the flag, scattered planks
  const chunks = [
    { a: HF + 2, L: 14, W: 36, h: 6, yaw: 0.07 + (R() - 0.5) * 0.08, lat: (R() - 0.5) * 3, s: 1 },
    { a: HF + 19, L: 16, W: 33, h: 5, yaw: -0.2 + (R() - 0.5) * 0.08, lat: 3 + (R() - 0.5) * 3, s: 2, deck: true },
  ];
  const debris = [];
  for (let i = 0; i < 8; i++) debris.push({ a: HF + 4 + R() * 44, b: (R() < 0.5 ? -1 : 1) * (HW + 2 + R() * 9), ang: R() * Math.PI, i });
  const flung = [{ kind: 'bridge', a: HF + 44, b: -11, ang: 0.45 }, { kind: 'flag', a: HF + 46, b: 13, ang: -0.3 }];
  const hop = (a0, b0, a1, b1, s) => { // a parabolic hop from the impact to the resting spot
    const u = easeOutCubic(s);
    return [a0 + (a1 - a0) * u, b0 + (b1 - b0) * u, 16 * (1 - (2 * s - 1) * (2 * s - 1)) * (s < 1 ? 1 : 0)];
  };

  const drawStump = () => drawStumpBox(ctx, P, HF, HW, SH, skin, time, seed, R, dx, dy, k);
  const drawSettled = () => {
    const ka = 1 - k;
    for (const ch of chunks) {
      // after impact the chunks start tall and close together, then crush flat and slide apart
      const h = ch.h * (1 + ka * 3), a = ch.a - ka * (ch.a - HF) * 0.35;
      drawLyingChunk(ctx, P, a, ch.lat, ch.L, ch.W, h, ch.yaw * k, ch.s, !!ch.deck, skin, time, R);
    }
    const s = clamp01((q - IMPACT) / 0.32);
    for (const d of debris) {
      const [a, b, z] = hop(HF + 10, 0, d.a, d.b, s);
      const [x, y] = P(a, b, z);
      skin.debris(ctx, x, y, d.ang + (1 - s) * 4, d.i);
    }
    for (const it of flung) {
      const [a, b, z] = hop(HF + 26, it.b * 0.3, it.a, it.b, clamp01((q - IMPACT) / 0.4));
      const [x, y] = P(a, b, z);
      const ang = Math.atan2(f[1], f[0]) + it.ang;
      if (it.kind === 'bridge') skin.bridge(ctx, x, y, ang);
      else skin.flag(ctx, x, y, ang, time);
    }
  };

  if (!settled) {
    // shudder, then tip over the far top edge of the stump, faster and faster
    const tip = easeInCubic(clamp01((q - 0.1) / (IMPACT - 0.1)));
    const shake = q < 0.12 ? Math.sin(time * 70) * 0.8 : 0;
    drawStump();
    drawTippingBox(ctx, P, HF, HW, SH, TOP, tip * 1.32, shake, skin, time);
  } else {
    const behind = f[1] < -0.5; // fell north: the wreck lies behind the stump
    if (behind) drawSettled();
    drawStump();
    if (!behind) drawSettled();
    if (skin.afterSettled) skin.afterSettled(ctx, P, chunks, time, k, HF);
  }

  // impact dust, then fire and smoke
  if (settled && q < 0.95) {
    const u = (q - IMPACT) / (0.95 - IMPACT);
    for (let i = 0; i < 9; i++) {
      const [x, y] = P(HF + 8 + (i % 3) * 12, (i - 4) * 5 * (0.6 + u), 0);
      ctx.beginPath(); ctx.arc(x + Math.sin(i * 2.3) * u * 8, y - u * 10 - (i % 2) * 3, 3 + u * 8, 0, TAU);
      ctx.fillStyle = `rgba(${skin.dust}, ${(0.5 * (1 - u)).toFixed(2)})`; ctx.fill();
    }
  }
  const burn = settled ? clamp01((q - IMPACT - 0.06) / 0.3) : 0;
  const [ex, ey] = P(0, 0, SH);
  skin.fire(ctx, ex - 4, ey + 2, 0.9 * Math.max(burn, 0.35), time, 1);
  if (burn > 0) {
    const [c1x, c1y] = P(chunks[0].a + 8, chunks[0].lat, chunks[0].h);
    const [c2x, c2y] = P(chunks[1].a + 10, chunks[1].lat, chunks[1].h);
    skin.fire(ctx, c1x, c1y, 0.75 * burn, time, 2);
    skin.fire(ctx, c2x + 3, c2y, 0.6 * burn, time, 3);
    skin.smoke(ctx, c1x, c1y - 8, time, seed);
  }
  skin.smoke(ctx, ex, ey - 8, time, seed + 3);
}

function clamp01(v) { return Math.max(0, Math.min(1, v)); }
function easeInCubic(t) { return t * t * t; }
function wreckRng(seed) {
  let s = (Math.imul(seed | 0, 2654435761) >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
/** Bilinear map over four screen corners: (u across, v down/along). */
function quadMap(p0, p1, p2, p3) {
  return (u, v) => {
    const ax = p0[0] + (p1[0] - p0[0]) * u, ay = p0[1] + (p1[1] - p0[1]) * u;
    const bx = p3[0] + (p2[0] - p3[0]) * u, by = p3[1] + (p2[1] - p3[1]) * u;
    return [ax + (bx - ax) * v, ay + (by - ay) * v];
  };
}
/**
 * The visible faces of a box a0..a1 × b0..b1 × z0..z1 after `xf` (local -> local), seen from
 * the south and above. Faces come back with a screen quad, a bilinear map and their role.
 */
function boxFaces(P, xf, a0, a1, b0, b1, z0, z1, f, c) {
  const C = [(a0 + a1) / 2, (b0 + b1) / 2, (z0 + z1) / 2];
  const defs = [
    { role: 'side', n: [1, 0, 0], q: [[a1, b0, z1], [a1, b1, z1], [a1, b1, z0], [a1, b0, z0]] },
    { role: 'side', n: [-1, 0, 0], q: [[a0, b1, z1], [a0, b0, z1], [a0, b0, z0], [a0, b1, z0]] },
    { role: 'side', n: [0, 1, 0], q: [[a1, b1, z1], [a0, b1, z1], [a0, b1, z0], [a1, b1, z0]] },
    { role: 'side', n: [0, -1, 0], q: [[a0, b0, z1], [a1, b0, z1], [a1, b0, z0], [a0, b0, z0]] },
    { role: 'top', n: [0, 0, 1], q: [[a0, b0, z1], [a1, b0, z1], [a1, b1, z1], [a0, b1, z1]] },
    { role: 'bottom', n: [0, 0, -1], q: [[a0, b1, z0], [a1, b1, z0], [a1, b0, z0], [a0, b0, z0]] },
  ];
  const c0 = xf(...C);
  const out = [];
  for (const d of defs) {
    const e = xf(C[0] + d.n[0], C[1] + d.n[1], C[2] + d.n[2]);
    const na = e[0] - c0[0], nb = e[1] - c0[1], nz = e[2] - c0[2];
    const facing = na * f[1] + nb * c[1] + nz; // toward a viewer south and above
    if (facing <= 0.04) continue;
    const pts = d.q.map((p) => P(...xf(...p)));
    out.push({ role: d.role, n: [na, nb, nz], light: facing, pts, Q: quadMap(...pts), flat: pts.flat() });
  }
  return out;
}
function drawStumpBox(ctx, P, HF, HW, SH, skin, time, seed, R, dx, dy, k) {
  const f = [-dx, -dy], c = [dy, -dx];
  const id = (a, b, z) => [a, b, z];
  const faces = boxFaces(P, id, -HF, HF, -HW, HW, 0, SH, f, c);
  // corner posts snapped off at different heights: the back ones behind the faces
  const [gx, gy] = P(0, 0, 0);
  const posts = [[-HF, -HW, 7], [-HF, HW, 3], [HF, -HW, 9], [HF, HW, 4.5]].map(([a, b, extra]) => {
    const ia = a - Math.sign(a) * 1.5, ib = b - Math.sign(b) * 1.5;
    const [x0, y0] = P(ia, ib, 0), [x1, y1] = P(ia, ib, SH + extra);
    return { x0, y0, x1, y1, back: y0 < gy - 0.5 };
  });
  for (const p of posts) if (p.back) skin.post(ctx, p.x0, p.y0, p.x1, p.y1);
  for (const fc of faces) {
    if (fc.role === 'top') {
      // looking down into the broken stump: charred inside, fallen joists, ash
      aFill(ctx, fc.flat, skin.interior, 1.4);
      for (const t of [0.3, 0.68]) seg(ctx, ...fc.Q(0.08, t), ...fc.Q(0.92, t + 0.08), 2, skin.woodD, 'butt');
      ctx.fillStyle = 'rgba(120, 110, 95, 0.35)';
      for (const [u, v] of [[0.25, 0.4], [0.6, 0.55], [0.45, 0.8]]) { const [x, y] = fc.Q(u, v); ctx.beginPath(); ctx.ellipse(x, y, 4, 2, 0, 0, TAU); ctx.fill(); }
    } else if (fc.role === 'side') {
      aFill(ctx, fc.flat, skin.wood, 1.6);
      skin.clad(ctx, fc.Q, 0, R, time, true);
      // the planks snap off above the top edge at uneven heights
      for (let u = 0.06; u < 0.96; u += 0.11) {
        const [x0, y0] = fc.Q(u, 0), [x1, y1] = fc.Q(u + 0.07, 0);
        const hgt = 1.5 + ((u * 97 + seed) % 1) * 4;
        aFill(ctx, [x0, y0, x1, y1, (x0 + x1) / 2 + 0.6, Math.min(y0, y1) - hgt], skin.woodL, 0.7);
      }
      // soot licking up the face
      ctx.fillStyle = 'rgba(20, 14, 8, 0.3)';
      for (const [u, v] of [[0.2, 0.25], [0.7, 0.4]]) { const [x, y] = fc.Q(u, v); ctx.beginPath(); ctx.ellipse(x, y, 4, 3, 0, 0, TAU); ctx.fill(); }
      if (fc.light < 0.9) hatchAll(ctx, fc.flat, 2, 0.3);
    }
  }
  for (const p of posts) if (!p.back) skin.post(ctx, p.x0, p.y0, p.x1, p.y1);
  // one wheel still on at the foot of the front face, the other knocked off and lying flat
  const front = faces.filter((fc) => fc.role === 'side').sort((f1, f2) => f2.light - f1.light)[0];
  if (front) {
    const [wx, wy] = front.Q(0.2, 1);
    skin.wheel(ctx, wx, wy - 3, 6.2, dy !== 0 ? 0.32 : 1);
    const [lx, ly] = front.Q(1.15, 1);
    skin.wheelFlat(ctx, lx + 2, ly + 3);
  }
  void k; void R;
}
function drawTippingBox(ctx, P, HF, HW, SH, TOP, th, shake, skin, time) {
  const f = [P(1, 0, 0)[0] - P(0, 0, 0)[0], P(1, 0, 0)[1] - P(0, 0, 0)[1]];
  const c = [P(0, 1, 0)[0] - P(0, 0, 0)[0], P(0, 1, 0)[1] - P(0, 0, 0)[1]];
  const cs = Math.cos(th), sn = Math.sin(th);
  // rotate about the far top edge of the stump (a = HF, z = SH), sinking as it goes over
  const sink = Math.sin(th / 1.32 * Math.PI / 2) * SH * 0.6;
  const xf = (a, b, z) => {
    const da = a - HF, dz = z - SH;
    return [HF + da * cs + dz * sn + shake, b, SH + (-da * sn + dz * cs) - sink];
  };
  const faces = boxFaces(P, xf, -HF, HF, -HW, HW, SH, TOP, f, c);
  for (const fc of faces) {
    if (fc.role === 'side') {
      aFill(ctx, fc.flat, skin.wood, 1.6);
      skin.clad(ctx, fc.Q, 1, null, time, false);
      if (fc.light < 0.9) hatchAll(ctx, fc.flat, 2, 0.3);
    } else if (fc.role === 'top') {
      aFill(ctx, fc.flat, skin.deck, 1.6);
      skin.deckTop(ctx, fc.Q);
      aFill(ctx, [...fc.Q(0.4, 0.4), ...fc.Q(0.6, 0.4), ...fc.Q(0.6, 0.6), ...fc.Q(0.4, 0.6)], skin.woodD, 1); // trapdoor
      ctx.strokeStyle = A_INK; ctx.lineWidth = 2.2; trace(ctx, [...fc.Q(0.03, 0.03), ...fc.Q(0.97, 0.03), ...fc.Q(0.97, 0.97), ...fc.Q(0.03, 0.97)]); ctx.stroke();
      ctx.strokeStyle = skin.woodL; ctx.lineWidth = 1; ctx.stroke(); // parapet rail
    } else {
      aFill(ctx, fc.flat, skin.interior, 1.4); // the torn-off underside
    }
  }
  // the pole on the deck goes over with it
  const [px0, py0] = P(...xf(-HF + 5, HW - 5, TOP)), [px1, py1] = P(...xf(-HF + 5, HW - 5, TOP + 26));
  skin.pole(ctx, px0, py0, px1, py1, time);
}
function drawLyingChunk(ctx, P, a0, lat, L, W, h, yaw, storey, deck, skin, time, R) {
  const f = [P(1, 0, 0)[0] - P(0, 0, 0)[0], P(1, 0, 0)[1] - P(0, 0, 0)[1]];
  const c = [P(0, 1, 0)[0] - P(0, 0, 0)[0], P(0, 1, 0)[1] - P(0, 0, 0)[1]];
  const cy = Math.cos(yaw), sy = Math.sin(yaw), ca = a0 + L / 2;
  const xf = (a, b, z) => { const da = a - ca, db = b; return [ca + da * cy - db * sy, lat + da * sy + db * cy, z]; };
  const faces = boxFaces(P, xf, a0, a0 + L, -W / 2, W / 2, 0, h, f, c);
  for (const fc of faces) {
    if (fc.role === 'top') {
      // the tower's outer face, now facing the sky: u across the tower, v up its height
      const Q = (u, v) => fc.Q(u, v);
      aFill(ctx, fc.flat, skin.wood, 1.5);
      skin.clad(ctx, (u, v) => Q(1 - v, u), storey, R, time, true);
      if (deck) skin.deckEnd(ctx, (u, v) => Q(1 - v, u));
    } else {
      aFill(ctx, fc.flat, skin.woodD, 1.2);
      hatchAll(ctx, fc.flat, 1.8, 0.35);
    }
  }
  // splinters and a ragged dark break at the end that tore away (toward the stump)
  const top = faces.find((fc) => fc.role === 'top');
  if (top) {
    const out = [-(f[0] * cy + c[0] * sy), -(f[1] * cy + c[1] * sy)];
    ctx.strokeStyle = A_INK; ctx.lineWidth = 1.1; ctx.beginPath();
    for (let i = 0; i <= 6; i++) { const [x, y] = top.Q(0, i / 6); ctx[i ? 'lineTo' : 'moveTo'](x + out[0] * (i % 2) * 1.4, y + out[1] * (i % 2) * 1.4); }
    ctx.stroke();
    for (let i = 0; i < 5; i++) {
      const [x, y] = top.Q(0, 0.1 + i * 0.2), len = 2.5 + ((i * 7 + storey * 3) % 5) * 0.7;
      const px = -out[1] * 0.9, py = out[0] * 0.9;
      aFill(ctx, [x + px, y + py, x - px, y - py, x + out[0] * len, y + out[1] * len], skin.woodL, 0.6);
    }
  }
}

/** Orange fire for timber. */
function woodFlame(ctx, x, y, s, time, i) {
  if (s <= 0.05) return;
  const f = 0.75 + Math.sin(time * 17 + i * 2.1) * 0.15 + Math.sin(time * 29 + i) * 0.1;
  for (const [k, col] of [[1, '#d9622b'], [0.62, '#f4c04a']]) {
    const h = 9 * s * f * k, w = 3.2 * s * k;
    trace(ctx, [x - w, y, x - w * 0.6, y - h * 0.45, x + Math.sin(time * 9 + i) * 1.2, y - h, x + w * 0.7, y - h * 0.4, x + w, y]);
    ctx.fillStyle = col; ctx.fill();
    if (k === 1) { ctx.strokeStyle = A_INK; ctx.lineWidth = 0.7; ctx.stroke(); }
  }
}
function woodSmoke(ctx, x, y, time, off) {
  for (let i = 0; i < 4; i++) {
    const k = (time * 0.5 + i / 4 + off * 0.13) % 1;
    ctx.beginPath(); ctx.arc(x + k * 6 + Math.sin(k * 6 + i) * 2, y - k * 24, 2.6 + k * 5, 0, TAU);
    ctx.fillStyle = `rgba(60, 52, 44, ${(0.4 * (1 - k)).toFixed(2)})`; ctx.fill();
  }
}

/** The Belfry's materials for the wreck kit: plank faces with wet hides, iron bands, arrow slits. */
function belfrySkin(pal) {
  return {
    wood: pal.wood, woodL: pal.woodL, woodD: pal.woodD, deck: pal.deck, interior: '#2a1d12', dust: '150, 135, 110',
    clad(ctx, Q, s, R, time, torn) {
      ctx.strokeStyle = 'rgba(23, 17, 10, 0.35)'; ctx.lineWidth = 0.7; ctx.beginPath();
      for (let u = 0.125; u < 1; u += 0.125) { ctx.moveTo(...Q(u, 0)); ctx.lineTo(...Q(u, 1)); }
      ctx.stroke();
      for (let p = 0; p < 3; p++) {
        if (torn && ((p + s * 2) % 3 === 1)) continue; // a hide torn away
        const u0 = 0.06 + p * 0.3, u1 = u0 + 0.26;
        const pts = [...Q(u0, 0.14), ...Q(u1, 0.14), ...Q(u1, 0.86), ...Q(u0, 0.86)];
        aFill(ctx, pts, s % 2 ? pal.hide : pal.hideD, 0.9);
        hatchAll(ctx, pts, 1.7, 0.35);
      }
      aFill(ctx, [...Q(0.47, 0.28), ...Q(0.53, 0.28), ...Q(0.53, 0.72), ...Q(0.47, 0.72)], '#1a120b', 0.6); // arrow slit
      for (const v of [0.05, 0.95]) { const [x0, y0] = Q(0, v), [x1, y1] = Q(1, v); seg(ctx, x0, y0, x1, y1, 1.6, A_INK, 'butt'); seg(ctx, x0, y0, x1, y1, 0.8, pal.band, 'butt'); }
      ctx.fillStyle = 'rgba(20, 14, 8, 0.28)';
      for (const [u, v] of [[0.3, 0.6], [0.78, 0.3]]) { const [x, y] = Q(u, v); ctx.beginPath(); ctx.ellipse(x, y, 3.5, 2.5, 0.4, 0, TAU); ctx.fill(); }
    },
    deckTop(ctx, Q) {
      ctx.strokeStyle = 'rgba(23, 17, 10, 0.35)'; ctx.lineWidth = 0.7; ctx.beginPath();
      for (let v = 0.12; v < 1; v += 0.12) { ctx.moveTo(...Q(0, v)); ctx.lineTo(...Q(1, v)); }
      ctx.stroke();
    },
    deckEnd(ctx, Q) {
      // the top of the tower: deck planks and the parapet boards along the end
      aFill(ctx, [...Q(0, 0), ...Q(1, 0), ...Q(1, 0.18), ...Q(0, 0.18)], pal.deck, 0.9);
      for (let u = 0.08; u < 0.95; u += 0.17) {
        const [x0, y0] = Q(u, 0), [x1, y1] = Q(u + 0.1, 0);
        seg(ctx, x0, y0, x1, y1, 2.6, A_INK, 'butt'); seg(ctx, x0, y0, x1, y1, 1.4, pal.woodL, 'butt');
      }
    },
    post(ctx, x0, y0, x1, y1) {
      seg(ctx, x0, y0, x1, y1, 4.6, A_INK, 'butt'); seg(ctx, x0, y0, x1, y1, 3, pal.woodD, 'butt');
      aFill(ctx, [x1 - 1.6, y1 + 0.5, x1 - 0.6, y1 - 2.4, x1 + 0.4, y1 - 0.6, x1 + 1.6, y1 - 3, x1 + 1.6, y1 + 0.5], pal.woodL, 0.6);
    },
    wheel(ctx, x, y, r, squash) { spokedWheel(ctx, x, y, r, 0, squash, pal); },
    wheelFlat(ctx, x, y) {
      ctx.beginPath(); ctx.ellipse(x, y, 6.5, 3.2, 0.2, 0, TAU);
      ctx.fillStyle = pal.woodD; ctx.fill(); ctx.strokeStyle = A_INK; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x, y, 1.4, 0.8, 0.2, 0, TAU); ctx.fillStyle = pal.bandL; ctx.fill();
    },
    debris(ctx, x, y, ang, i) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      const L = 6 + (i % 3) * 2.5;
      aFill(ctx, rect(-L / 2, -1.3, L, 2.6), i % 2 ? pal.woodL : pal.wood, 0.8);
      ctx.restore();
    },
    bridge(ctx, x, y, ang) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      const p = rect(-6, -10, 12, 20);
      aFill(ctx, p, pal.deck, 1.2);
      ctx.strokeStyle = 'rgba(23, 17, 10, 0.4)'; ctx.lineWidth = 0.7; ctx.beginPath();
      for (let yy = -6; yy < 10; yy += 4) { ctx.moveTo(-6, yy); ctx.lineTo(6, yy); }
      ctx.stroke();
      seg(ctx, -6, -10, 6, 10, 1, pal.band, 'butt');
      ctx.restore();
    },
    pole(ctx, x0, y0, x1, y1, time) {
      seg(ctx, x0, y0, x1, y1, 2.6, A_INK, 'butt'); seg(ctx, x0, y0, x1, y1, 1.4, pal.woodL, 'butt');
      const L = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / L, uy = (y1 - y0) / L, w = Math.sin(time * 5) * 1.2;
      aFill(ctx, [x1, y1, x1 - ux * 4 + uy * 9, y1 - uy * 4 - ux * 9 + w, x1 - ux * 6 + uy * 6, y1 - uy * 6 - ux * 6, x1 - ux * 8, y1 - uy * 8], pal.flag, 0.9);
    },
    flag(ctx, x, y, ang) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      seg(ctx, -12, 0, 4, 0, 2.4, A_INK, 'butt'); seg(ctx, -12, 0, 4, 0, 1.2, pal.woodL, 'butt');
      aFill(ctx, [4, -1, 13, -3, 10, 1.5, 14, 5, 4, 4], pal.flag, 0.9);
      ctx.restore();
    },
    fire: woodFlame,
    smoke(ctx, x, y, time, off) { woodSmoke(ctx, x, y, time, off); },
  };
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
  'Belfry damage: hides tear away at 65% HP, the frame leans and smokes at 35%. Destroyed, it collapses: the tower shudders, the upper storeys tip over away from the wall and smash flat into two broken chunks (hides, iron bands and arrow slits still on them) with a dust burst and flying planks, the deck, bridge and flag thrown past them. The bottom storey stays standing as a charred stump with snapped corner posts, one wheel knocked off, and everything burns.',
  'Parked right behind a wall (attacking a north wall), only the part of the face above the wall shows; its wheels and shadow are hidden.',
];
