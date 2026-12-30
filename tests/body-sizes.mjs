// Do the bodies in js/config.js (BODY_RADIUS) still fit the units as they are drawn?
//
//   node tests/body-sizes.mjs            check; exits 1 when a unit's art has changed width
//   node tests/body-sizes.mjs sheet.png  also draw every unit with its body circle
//
// The body's width is a judgement: a cape, a banner or a raised axe isn't body, a shield is, and
// no measurement can tell them apart for sure. So this doesn't set the radius. It measures the
// drawing the same way every time and compares it with the width noted when the radius was last
// decided (JUDGED). When they differ, look at the sheet, decide the radius, note the new width.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DRIFT = 0.12; // share a unit's drawn width may change before it needs another look
const JUDGED = {
  ork_night_goblin: 13, ork_forest_goblin: 10.8, ork_shaman: 14.5, ork_savage: 10.8,
  ork_black: 18, ork_troll: 37.5, ork_giant: 57, ork_cave_goblin: 13.3, ork_wolf_rider: 32.8,
  ork_boyz: 20.5, undead_skeleton: 10.3, undead_swordsman: 13.3, undead_archer: 8,
  undead_zombie: 19.5, undead_rider: 33.8, undead_wraith: 19, undead_hulk: 44,
  lily_peasant: 14.3, lily_footman: 19.3, lily_bowman: 13.5, lily_knight: 24,
  lily_maiden: 15.3, lily_tourney: 33, lily_pegasus: 37.8, lily_griffin: 47, dwarf_copter: 26,
  dwarf_warrior: 22.8, dwarf_gunner: 14.8, dwarf_hammer: 17.5, dwarf_berserker: 16.5, // (the warrior: his shield)
  dwarf_miner: 23.3, dwarf_crew: 14.8, dwarf_ancestor: 33.8, dwarf_king: 33.5, // (the miner: his keg)
  tomb_lidbearer: 21.5, tomb_mummy: 12.5, tomb_bowman: 13, tomb_beetle: 35.5, tomb_embalmer: 14.5,
  tomb_chariot: 23.8, tomb_soulbird: 0.5, tomb_colossus: 34.5, tomb_queen: 19.5, tomb_mason: 10.5, // (the bird flies: nothing at its feet)
  invader_raider: 19.5, invader_archer: 12.5, invader_knight: 22.8, defender_shieldbearer: 21.3,
  defender_halberdier: 22, defender_longbowman: 14, defender_crossbowman: 14,
  defender_mason: 20.5, defender_commander: 23.8, // (the mason: his pack and hammer, not his body)
};

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer(async (req, res) => {
  try {
    const p = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^[\\/]+/, '') || 'index.html';
    const body = await readFile(join(ROOT, p));
    res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' }); res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
const page = await browser.newPage({ viewport: { width: 1480, height: 1180 } });
await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'load' });
const found = await page.evaluate(async () => {
  const { BODY_RADIUS } = await import('/js/config.js');
  const { drawAnyUnit } = await import('/js/artStyle.js');
  const S = 4, W = 200, H = 170, OX = 100, OY = 140;
  const sheet = document.createElement('canvas'); sheet.width = 1480; sheet.height = 1180;
  const sx = sheet.getContext('2d'); sx.fillStyle = '#cfc7b4'; sx.fillRect(0, 0, 1480, 1180);
  const out = {}; let k = 0;
  for (const type of Object.keys(BODY_RADIUS)) {
    const still = new Uint8Array(W * S * H * S); let first; const N = 8;
    for (let p = 0; p < N; p++) {
      const c = document.createElement('canvas'); c.width = W * S; c.height = H * S;
      const x = c.getContext('2d', { willReadFrequently: true }); x.scale(S, S);
      drawAnyUnit(x, type, OX, OY, { state: 'walk', phase: p / N, facing: 1, time: p / N, scale: 1, seed: 7 });
      const d = x.getImageData(0, 0, W * S, H * S).data;
      for (let i = 0; i < still.length; i++) if (d[i * 4 + 3] > 200) still[i]++;
      first ??= c;
    }
    // Each row's unbroken run nearest the body's middle, so what is held clear of the body
    // drops out; from the belt to the shoulders, where the body is, not the legs or the hat.
    const on = (x, y) => still[y * W * S + x] > N * 0.8;
    const run = (y) => {
      let m = -1;
      for (let q = 0; q < 8 * S && m < 0; q++) { if (on(OX * S + q, y)) m = OX * S + q; else if (on(OX * S - q, y)) m = OX * S - q; }
      if (m < 0) return 0;
      let a = m, b = m; while (on(a - 1, y)) a--; while (on(b + 1, y)) b++;
      return (b - a + 1) / S;
    };
    let top = 0; while (top < OY * S && run(top) < 3) top++;
    const tall = OY * S - top, rows = [];
    for (let y = OY * S - Math.round(tall * 0.62); y < OY * S - Math.round(tall * 0.18); y++) rows.push(run(y));
    rows.sort((a, b) => a - b);
    out[type] = { r: BODY_RADIUS[type], w: +rows[Math.floor(rows.length * 0.6)].toFixed(1) };
    const cx = 74 + (k % 10) * 146, cy = 170 + Math.floor(k / 10) * 280; k++;
    sx.drawImage(first, cx - OX * 2, cy - OY * 2, W * 2, H * 2);
    sx.lineWidth = 2; sx.strokeStyle = '#d02020'; sx.beginPath(); sx.arc(cx, cy, BODY_RADIUS[type] * 2, 0, 7); sx.stroke();
    sx.strokeStyle = '#2060d0'; for (const s of [-1, 1]) { sx.beginPath(); sx.moveTo(cx + s * BODY_RADIUS[type] * 2, cy); sx.lineTo(cx + s * BODY_RADIUS[type] * 2, cy - tall / S * 1.4); sx.stroke(); }
    sx.fillStyle = '#000'; sx.font = '13px Arial'; sx.fillText(`${type.replace(/^(ork|undead|invader|defender)_/, '')} r${BODY_RADIUS[type]} drawn ${out[type].w}`, cx - 70, cy + 62);
  }
  document.body.innerHTML = ''; document.body.appendChild(sheet); sheet.style.cssText = 'position:fixed;left:0;top:0;z-index:99999';
  return out;
});
if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
await browser.close(); server.close();

let bad = 0;
for (const [type, { r, w }] of Object.entries(found)) {
  const was = JUDGED[type];
  const off = was == null ? 'NEW' : Math.abs(w - was) > was * DRIFT ? 'CHANGED' : '';
  if (off) bad++;
  console.log(`${type.padEnd(24)} body ${String(r * 2).padStart(4)} px wide, drawn ${String(w).padStart(5)}${was == null ? '' : ` (judged at ${was})`} ${off}`);
}
console.log(bad ? `${bad} unit(s) need their body width looked at again` : 'ALL BODIES FIT THEIR ART');
process.exit(bad ? 1 : 0);
