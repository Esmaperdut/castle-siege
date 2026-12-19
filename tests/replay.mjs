// Play a recorded match again, step for step, on the very code it ran (js/matchLog.js + server.cjs).
//   node tests/replay.mjs <id>                    replay it whole and check every state fingerprint
//   node tests/replay.mjs <id> --to <t>           stop at game time t
//   node tests/replay.mjs <id> --to <t> --eval "<expr>"   then print <expr>, with the match as `g`
//        e.g. --eval "g.invaders.filter(u => u.dbg === 'hack-wait').length"
//   node tests/replay.mjs <id> --current          on this checkout's js/ instead of the recorded code
//   node tests/replay.mjs <id> --node             in Node instead of Chrome (see below)
// It replays in Chrome, the engine the match was played in: Node's engine is another version
// whose Math functions can differ in the last bit, and a replay there drifts apart after a while
// (the fingerprints say when). The code comes from logs/code/<hash>.json.gz (kept by the server
// as each page loads), unpacked once into the system's temp folder.
import fs from 'fs';
import os from 'os';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath, pathToFileURL } from 'url';

const here = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const logDirs = [path.join(here, 'logs', 'matches'),
  ...fs.readdirSync(path.dirname(here)).map((d) => path.join(path.dirname(here), d, 'logs', 'matches'))]
  .filter((d, i, a) => a.indexOf(d) === i && fs.existsSync(d));

export function readLog(id) {
  const file = logDirs.map((d) => path.join(d, `${id}.jsonl.gz`)).find((f) => fs.existsSync(f));
  if (!file) throw new Error(`no log ${id} in ${logDirs.join(', ')}`);
  const lines = zlib.gunzipSync(fs.readFileSync(file)).toString('utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  return { file, lines };
}

/** The js/ folder to replay on: the recorded code, unpacked (or this checkout's). */
function codeRoot(file, code, current) {
  if (current || !code) return path.join(here, 'js');
  const snap = path.join(path.dirname(path.dirname(file)), 'code', `${code.hash}.json.gz`);
  if (!fs.existsSync(snap)) throw new Error(`the code it ran (${code.hash}) is no longer kept: ${snap} (--current replays on this checkout)`);
  const dir = path.join(os.tmpdir(), 'kr-replay', code.hash);
  if (!fs.existsSync(path.join(dir, '.done'))) {
    const { files } = JSON.parse(zlib.gunzipSync(fs.readFileSync(snap)).toString('utf8'));
    for (const [rel, text] of Object.entries(files)) {
      const f = path.join(dir, ...rel.split('/'));
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.writeFileSync(f, text);
    }
    fs.writeFileSync(path.join(dir, '.done'), '');
  }
  return path.join(dir, 'js');
}

/**
 * The replay itself, run where the code is (a page, or Node): creates the match, applies each
 * recorded action before the step it came before, steps, checks the fingerprints.
 * `imp` imports a module of the replayed js/ by its path in there.
 */
async function runReplay({ header, acts, sums, to, ex }, imp) {
  const G = await imp('game.js');
  const D = await imp('sim/digest.js');
  const g = G.createGame(header.opts);
  const want = new Map(sums);
  const lastN = Math.max(0, ...want.keys(), ...acts.map((a) => a.n));
  let n = 0;
  let ai = 0;
  let checked = 0;
  let diverged = null;
  const apply = (a) => {
    switch (a.k) {
      case 'move': {
        const i = g.input;
        i.up = !!(a.v & 1); i.down = !!(a.v & 2); i.left = !!(a.v & 4); i.right = !!(a.v & 8);
        break;
      }
      case 'station': G.tryStation(g, a.type); break;
      case 'pace': g.worldPace = a.v; break;
      case 'rule': G.setBattleRule(g, a.key, a.value); break;
      case 'dev': {
        const [x, y] = a.args;
        if (a.fn === 'setGold') g.gold = x;
        else if (a.fn === 'damageSegment') G.devDamageSegment(g, x, y);
        else if (a.fn === 'skip') { g.time += x; g.director.elapsed += x; }
        else if (a.fn === 'spawnSiege') G.spawnSiege(g, x, y);
        else if (a.fn === 'killSiege') G.devDestroySiege(g, x);
        break;
      }
      default: throw new Error(`unknown recorded action ${a.k}`);
    }
  };
  while (n < lastN && g.time < to - 1e-9) {
    while (ai < acts.length && acts[ai].n === n) apply(acts[ai++]);
    G.stepGame(g, header.fixedDt);
    n++;
    const w = want.get(n);
    if (w !== undefined && !diverged) {
      checked++;
      if (w !== D.stateDigest(g)) diverged = { n, t: g.time };
    }
  }
  let value;
  if (ex) {
    try { value = (0, eval)(`(g) => (${ex})`)(g); } catch (e) { value = `eval failed: ${e.message}`; }
    value = typeof value === 'string' ? value : JSON.stringify(value, null, 1);
  }
  return { n, t: g.time, checked, diverged, value };
}

async function inChrome(root, job) {
  const { chromium } = await import(pathToFileURL(path.join(here, 'node_modules', 'playwright', 'index.mjs')).href);
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage();
    // the replayed js/ served from disk under a made-up origin
    await page.route('http://replay.invalid/**', (route) => {
      const rel = decodeURIComponent(new URL(route.request().url()).pathname).replace(/^\/js\//, '');
      const f = path.join(root, ...rel.split('/'));
      if (rel.endsWith('.js') && fs.existsSync(f)) route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(f) });
      else route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>replay</title>' });
    });
    await page.goto('http://replay.invalid/');
    const ua = await page.evaluate(() => navigator.userAgent);
    const src = `(${runReplay.toString()})`;
    const res = await page.evaluate(([s, j]) => (0, eval)(s)(j, (m) => import(`/js/${m}`)), [src, job]);
    return { ...res, engine: ua.match(/Chrome\/[\d.]+/)?.[0] || ua };
  } finally {
    await browser.close();
  }
}

async function inNode(root, job) {
  // the browser bits the simulation touches (the castle-art bake draws into an offscreen canvas)
  const noop = () => {};
  const ctx = new Proxy({}, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'canvas') return fakeCanvas;
      if (/^(create(Linear|Radial|Conic)Gradient|createPattern)$/.test(k)) return () => ({ addColorStop: noop, setTransform: noop });
      if (k === 'measureText') return () => ({ width: 0 });
      if (k === 'getImageData' || k === 'createImageData') return (x, y, w = 1, h = 1) => ({ data: new Uint8ClampedArray(Math.max(1, w * h * 4)), width: w, height: h });
      if (k === 'getTransform') return () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
      if (k === 'isPointInPath' || k === 'isPointInStroke') return () => false;
      return noop;
    },
    set(t, k, v) { t[k] = v; return true; },
  });
  const fakeCanvas = { width: 0, height: 0, style: {}, getContext: () => ctx, toDataURL: () => '' };
  if (typeof globalThis.document === 'undefined') globalThis.document = { createElement: () => ({ ...fakeCanvas }) };
  if (typeof globalThis.Path2D === 'undefined') globalThis.Path2D = class { addPath() {} moveTo() {} lineTo() {} arc() {} rect() {} closePath() {} bezierCurveTo() {} quadraticCurveTo() {} ellipse() {} };
  if (typeof globalThis.window === 'undefined') globalThis.window = globalThis;
  const res = await runReplay(job, (m) => import(pathToFileURL(path.join(root, m)).href));
  return { ...res, engine: `Node ${process.version}` };
}

/** Replays match `id` (to game time `to`), then evaluates `ex` on it; returns the report. */
export async function replay(id, { to = Infinity, ex = null, current = false, node = false } = {}) {
  const { file, lines } = readLog(id);
  const header = lines.find((l) => l.kind === 'header');
  const code = lines.find((l) => l.kind === 'code');
  if (!header || !header.opts) throw new Error('this match was recorded before replays were possible (no createGame options in its log)');
  const root = codeRoot(file, code, current);
  const job = {
    header,
    acts: lines.filter((l) => l.kind === 'in'),
    sums: lines.filter((l) => l.kind === 'sum').map((l) => [l.n, l.h]),
    to,
    ex,
  };
  const res = await (node ? inNode : inChrome)(root, job);
  return { ...res, header, code, sums: job.sums.length };
}

// ---------------------------------------------------------------- command line
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [id, ...rest] = process.argv.slice(2);
  if (!id) { console.error('usage: node tests/replay.mjs <id> [--to <t>] [--eval "<expr>"] [--current] [--node]'); process.exit(2); }
  const opt = (k) => { const i = rest.indexOf(k); return i >= 0 ? rest[i + 1] : undefined; };
  const t0 = Date.now();
  const r = await replay(id, {
    to: opt('--to') !== undefined ? Number(opt('--to')) : Infinity,
    ex: opt('--eval') || null,
    current: rest.includes('--current'),
    node: rest.includes('--node'),
  });
  const c = r.code;
  console.log(`${id}  ${r.header.castle} ${r.header.difficulty} seed ${r.header.seed}  code ${c ? `${c.hash} (${c.branch}@${c.commit}${c.dirty && c.dirty.length ? ` + ${c.dirty.length} uncommitted` : ''})` : 'not recorded: this checkout'}`
    + `  played in ${r.header.engine || '?'}, replayed in ${r.engine}`);
  console.log(`replayed ${r.n} steps to ${r.t.toFixed(2)} s in ${((Date.now() - t0) / 1000).toFixed(1)} s: `
    + (r.diverged ? `DIVERGED at step ${r.diverged.n} (${r.diverged.t.toFixed(2)} s) after ${r.checked - 1} matching fingerprints`
      : `${r.checked} of ${r.sums} fingerprints checked, all identical`));
  if (r.value !== undefined) console.log(r.value);
  process.exit(r.diverged ? 1 : 0);
}
