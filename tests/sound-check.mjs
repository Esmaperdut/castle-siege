// Measures the game's sound on real recorded battles, old engine against new:
//   node tests/sound-check.mjs [port] [old|new|night] [battle 1-14]     (needs the dev server on that port, default 8771)
// loud: average loudness (LUFS) · peak · quiet..loud: 10th to 95th percentile of 400 ms blocks
// alarms: how far each alarm stands above the battle at its loudest moment, in dB (worst and middle one)
import { chromium } from 'playwright';

const port = process.argv[2] || 8771;
const part = process.argv[3] || ''; // measure only one side, about a minute
const only = process.argv[4] ? process.argv[4] - 1 : null; // one battle only
const browser = await chromium.launch({ channel: 'chrome' });
// one page per battle, side by side (all of them at once are heavy: better a few at a time)
const rows = (await Promise.all(Array.from({ length: 14 }, (_, i) => i).filter((i) => only === null || i === only).map(async (only1) => {
  const page = await browser.newPage();
  page.on('pageerror', (e) => { console.error('PAGE ERROR', e.message); process.exitCode = 1; });
  await page.goto(`http://localhost:${port}/tests/sound-lab.html?bare`);
  return page.evaluate(run, [only1, part]);
}))).flat();

async function run([only1, part]) {
  const R = await import('/tests/sound-render.js');
  const clips = await (await fetch('/tests/sound-battles.json')).json();
  const out = [];
  await R.bank();
  const jobs = [];
  clips.forEach((b, n) => { for (const w of ['old', 'new']) jobs.push([b, n, w, 1, {}]); });
  jobs.push([clips[1], 1, 'new', 5, {}], [clips[1], 1, 'new', 1, { night: true }], [clips[2], 2, 'new', 1, { night: true }]);
  await Promise.all(jobs.filter((j) => j[1] === only1 && (!part || (j[4].night ? 'night' : j[2]) === part)).map(async ([b, n, w, speed, settings]) => {
    const [all, al, rest] = await Promise.all([null, 'alarms', 'rest'].map((only) => R.renderBattle(b, w, { only, speed, settings })));
    const m = R.measure(all);
    const ma = R.measure(al).blocks;
    const mr = R.measure(rest).blocks;
    const over = b.ev.filter((e) => R.ALARMS.has(e.name)).map((e) => {
      const i = Math.floor(e.t / speed * 10);
      let best = -99;
      for (let k = i; k < Math.min(i + 12, ma.length); k++) best = Math.max(best, ma[k] - mr[k]);
      return best;
    }).sort((x, y) => x - y);
    let bad = 0;
    for (const v of all.getChannelData(0)) if (!Number.isFinite(v)) bad++;
    out.push({ clip: n + 1, engine: w, speed, night: !!settings.night, loud: +m.lufs.toFixed(1), peak: +m.peak.toFixed(1), quiet: +m.p10.toFixed(1), mid: +m.p50.toFixed(1), loudest: +m.p95.toFixed(1),
      alarmWorst: +(over[0] ?? 0).toFixed(1), alarmMid: +(over[over.length >> 1] ?? 0).toFixed(1), heard: all.heard ? `${all.heard.played}/${all.heard.asked}` : '', perSec: all.heard ? +(all.heard.played / b.sec * speed).toFixed(1) : '', bad });
  }));
  return out.sort((a, b) => (a.engine < b.engine ? 1 : -1) || a.speed - b.speed);
}
console.table(rows);
await browser.close();
if (rows.some((r) => r.bad || r.peak > 0)) { console.error('FAIL: clipped or broken samples'); process.exitCode = 1; }
