// tests/polish-capture.mjs
// Screenshot pass for the visual-polish audit (.claude/skills/battlefield-polish).
// Drives the real rendered game in headless Chromium and saves a fixed, repeatable set
// of frames: title, codex, every castle mid-battle, a breach, close-ups of the densest
// fight, pause and end screens. Math.random / Date.now are pinned so a re-run after an
// art change gives comparable before/after shots.
//
//   OUT=/path/to/dir node tests/polish-capture.mjs
//   OUT=... ONLY=battle-greyhorn,closeup node tests/polish-capture.mjs   (name filter)

import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = 8797;
const OUT = process.env.OUT || join(tmpdir(), 'kr-polish');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

const server = createServer(async (req, res) => {
  // the game's local match recorder (js/matchLog.js): accept and drop, audits are not logged
  if (req.method === 'POST' && req.url.startsWith('/__matchlog/')) { req.resume(); res.writeHead(204); res.end(); return; }
  try {
    const path = normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^([.][.][/\\])+/, '');
    const rel = (path === '/' || path === '\\' || path === '') ? 'index.html' : path;
    const file = join(ROOT, rel);
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404); res.end('nope');
  }
});
await new Promise((r) => server.listen(PORT, r));
await mkdir(OUT, { recursive: true });

// Deterministic randomness + clock so every run frames the same battle.
const PIN = () => {
  let s = 0x9e3779b9;
  Math.random = () => {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
  Date.now = () => 1765000000000;
};

const browser = await chromium.launch();
const errors = [];
const saved = [];
const want = (name) => !ONLY.length || ONLY.some((o) => name.includes(o));

async function openPage(dpr = 1) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: dpr });
  await ctx.addInitScript(PIN);
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e.stack || e.message)));
  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__KR_TEST__ && !!window.__KR_AUDIT_API__, null, { timeout: 15000 });
  await page.waitForTimeout(400);
  return { ctx, page };
}

async function shot(page, name, clip) {
  if (!want(name)) return;
  const file = join(OUT, `${name}.png`);
  await page.screenshot({ path: file, clip });
  saved.push(file);
}

// Start a match, freeze the clock, step the sim synchronously, station a garrison.
async function battle(page, { castle, director, diff = 'siege', secs = 60, breach = null }) {
  await page.evaluate(({ castle, director, diff, secs, breach }) => {
    const T = window.__KR_TEST__;
    const A = window.__KR_AUDIT_API__;
    T.start(castle, diff, director);
    T.setSpeed(0);
    const g = T.game;
    const roster = ['defender_shieldbearer', 'defender_longbowman', 'defender_halberdier',
      'defender_crossbowman', 'defender_mason', 'defender_longbowman'];
    const DT = 1 / 60;
    let ri = 0;
    for (let t = 0; t < secs; t += DT) {
      const tick = Math.round(t / DT);
      if (tick % 300 === 0 && ri < 10) { g.gold = Math.max(g.gold, 400); A.station(g, roster[ri++ % roster.length]); }
      if (breach && Math.abs(t - secs * 0.5) < DT / 2) {
        const seg = g.castle.segments.find((s) => s.kind === breach) || g.castle.segments[0];
        T.damageSegment(seg.id, 1e6);
      }
      if (g.keeps) for (const k of g.keeps) k.hp = Math.max(k.hp, k.maxHp * 0.5);
      g.keepHp = Math.max(g.keepHp, g.keepMaxHp * 0.5);
      A.stepGameSeconds(g, DT);
      if (g.phase !== 'playing') break;
    }
  }, { castle, director, diff, secs, breach });
  await page.waitForTimeout(250); // let the paused frame + HUD repaint
}

// Page-space clip around the densest knot of live units (world 1280x720 -> canvas rect).
async function densestClip(page, w = 360, h = 220) {
  return page.evaluate(({ w, h }) => {
    const g = window.__KR_TEST__.game;
    const units = [...g.invaders, ...g.defenders].filter((u) => u.state !== 'death');
    let best = { x: 640, y: 360, n: -1 };
    for (const u of units) {
      let n = 0;
      for (const v of units) if (Math.abs(v.x - u.x) < w / 2 && Math.abs(v.y - u.y) < h / 2) n++;
      if (n > best.n) best = { x: u.x, y: u.y, n };
    }
    const r = document.getElementById('cv').getBoundingClientRect();
    const k = r.width / 1280;
    const cx = Math.min(Math.max(best.x, w / 2), 1280 - w / 2);
    const cy = Math.min(Math.max(best.y, h / 2), 720 - h / 2);
    return { x: r.left + (cx - w / 2) * k, y: r.top + (cy - h / 2) * k, width: w * k, height: h * k };
  }, { w, h });
}

const CASTLES = [
  ['stonekeep', 'ironmaw'], ['ironcrag', 'gorgrak'], ['riverwatch', 'vesper'],
  ['emberhold', 'skabnatch'], ['frostmarch', 'grubnak'], ['greyhorn', 'vaelith'],
];

{
  const { ctx, page } = await openPage(1);
  await shot(page, '01-title');
  await page.evaluate(() => window.__KR_TEST__.openCodex());
  await page.waitForTimeout(250);
  await shot(page, '02-codex');
  await page.evaluate(() => window.__KR_TEST__.closeCodex());

  for (const [castle, director] of CASTLES) {
    if (!want(`battle-${castle}`)) continue;
    await battle(page, { castle, director, secs: 60 });
    await shot(page, `10-battle-${castle}-${director}`);
  }
  if (want('breach')) {
    await battle(page, { castle: 'stonekeep', director: 'ironmaw', secs: 150, breach: 'gate' });
    await shot(page, '20-breach-stonekeep');
  }
  if (want('pause')) {
    await page.keyboard.press('KeyP');
    await page.waitForTimeout(250);
    await shot(page, '30-pause');
    await page.keyboard.press('KeyP');
  }
  if (want('end')) {
    await page.evaluate(() => window.__KR_TEST__.endNow('victory'));
    await page.waitForTimeout(400);
    await shot(page, '40-end-victory');
    await battle(page, { castle: 'greyhorn', director: 'vaelith', secs: 20 });
    await page.evaluate(() => window.__KR_TEST__.endNow('defeat'));
    await page.waitForTimeout(400);
    await shot(page, '41-end-defeat');
  }
  await ctx.close();
}

// Close-ups at 2x so unit silhouettes, outlines and spacing can be judged.
if (want('closeup')) {
  const { ctx, page } = await openPage(2);
  for (const [castle, director] of [['stonekeep', 'ironmaw'], ['ironcrag', 'gorgrak'], ['greyhorn', 'vaelith']]) {
    await battle(page, { castle, director, secs: 90 });
    await shot(page, `50-closeup-${castle}-${director}`, await densestClip(page));
  }
  await ctx.close();
}

await browser.close();
server.close();
for (const f of saved) console.log(f);
if (errors.length) { console.error('CONSOLE ERRORS:', errors.slice(0, 8)); process.exit(1); }
console.log(`POLISH CAPTURE: ${saved.length} shot(s) in ${OUT}`);
