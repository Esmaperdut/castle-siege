// tests/breach-proposals.js
// Breach art review page: every castle's destroyed walls/gates, open, being shut and mended,
// drawn with the real game code (js/terrain.js + js/breachArt.js).

import { bakeAnyCastleBase } from '../js/artStyle.js';
import { drawCastleDynamic } from '../js/terrain.js';
import { drawWallBar } from '../js/breachArt.js';
import { BREACH_SHUT } from '../js/config.js';
import { CASTLES, WALL_FACE_H } from '../js/castles.js';

// ------------------------------------------------------------------ page
const CASES = [
  ['greyhorn', 'wall_west', 'Greyhorn · west wall'],
  ['greyhorn', 'inner_gate', 'Greyhorn · inner gate'],
  ['stonekeep', 'south_gate', 'Stonekeep · south gate'],
  ['stonekeep', 'west_wall', 'Stonekeep · west wall'],
  ['ironcrag', 'south_wall', 'Ironcrag · south wall'],
  ['emberhold', 'north_gate', 'Emberhold · north gate'],
  ['frostmarch', 'east_gate', 'Frostmarch · east gate'],
  ['riverwatch', 'west_gate', 'Riverwatch · west gate'],
];
const COLS = ['Breach', 'Being shut', 'Shut with timber', 'Mended to 70%'];
const CW = 276, CH = 210, HEAD = 26, LEFT = 0;
const bases = {};
const base = (id) => bases[id] || (bases[id] = bakeAnyCastleBase(CASTLES[id], 2));

const host = document.getElementById('grid');
const canvas = document.createElement('canvas');
const W = COLS.length * CW, H = HEAD + CASES.length * (CH + 18);
canvas.width = W * 2; canvas.height = H * 2;
canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
host.appendChild(canvas);
const ctx = canvas.getContext('2d');

function cell(col, row, t) {
  const [cid, sid] = CASES[row];
  const castle = CASTLES[cid];
  const seg = castle.segments.find((s) => s.id === sid);
  const x0 = col * CW, y0 = HEAD + row * (CH + 18);
  const pad = 34;
  const bh = seg.side === 'S' ? seg.h + WALL_FACE_H : seg.h;
  const vw = seg.w + pad * 2, vh = bh + pad * 2;
  const k = Math.min((CW - 6) / vw, (CH - 6) / vh);
  const wx = seg.x + seg.w / 2 - (CW - 6) / k / 2, wy = seg.y + bh / 2 - (CH - 6) / k / 2;
  ctx.save();
  ctx.beginPath(); ctx.rect(x0 + 3, y0 + 3, CW - 6, CH - 6); ctx.clip();
  ctx.translate(x0 + 3, y0 + 3);
  ctx.scale(k, k);
  ctx.translate(-wx, -wy);
  ctx.drawImage(base(cid), 0, 0, 1280 * 2, 720 * 2, 0, 0, 1280, 720);
  const hp = {}; for (const s of castle.segments) hp[s.id] = s.maxHp;
  const open = col < 2, pct = [0, BREACH_SHUT * 0.6, BREACH_SHUT, 0.7][col];
  hp[seg.id] = open ? 0 : pct * seg.maxHp;
  drawCastleDynamic(ctx, castle, {
    time: t, segmentHp: hp, breached: new Set(open ? [seg.id] : []),
    rebuildProgress: { [seg.id]: open ? pct * seg.maxHp : 0 }, patched: { [seg.id]: !open },
  });
  if (col) drawWallBar(ctx, seg, pct, { notch: open ? BREACH_SHUT : 0, time: t });
  ctx.restore();
  if (col === 0) {
    ctx.fillStyle = '#f1e2b8'; ctx.font = 'bold 12px Georgia, serif'; ctx.textAlign = 'left';
    ctx.fillText(CASES[row][2], x0 + 4, y0 + CH + 12);
  }
}

const T0 = performance.now();
function frame(now) {
  const t = (now - T0) / 1000;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.fillStyle = '#1a1712'; ctx.fillRect(0, 0, W, H);
  ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
  COLS.forEach((c, i) => { ctx.fillStyle = '#f1e2b8'; ctx.fillText(c, i * CW + CW / 2, 17); });
  for (let r = 0; r < CASES.length; r++) for (let c = 0; c < COLS.length; c++) cell(c, r, t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__READY__ = true;
