// The listening page: old against new, on real battles and sound by sound.
import { createEngine, CUES } from '../js/sound/engine.js';
import { bank, renderBattle, measure, oldCalls } from './sound-render.js';
import { createClassic } from './classic-audio.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
const btn = (text, fn) => { const b = el('button', '', text); b.type = 'button'; b.addEventListener('click', fn); return b; };

let live = null; // { ac, engine, old }: opened on the first click, as browsers require
async function open() {
  if (!live) {
    const ac = new AudioContext();
    live = { ac, engine: createEngine(ac), old: createClassic({ ctx: ac }) };
    for (const m of await bank()) live.engine.load(m);
  }
  await live.ac.resume();
  return live;
}

// ---------------------------------------------------------------- whole battles
const MARKS = { surgeWarn: ['surge warning', '#e8a838'], surgeLaunch: ['surge', '#e8553a'], breach: ['breach', '#ff9a7a'], breachClosed: ['breach closed', '#7dd3fc'], commanderDown: ['Commander down', '#ff5a5a'], commanderBack: ['Commander back', '#f0ca72'], defeat: ['defeat', '#ff5a5a'] };
let playing = null;
function stop() { if (playing) playing.stop(); endLoop(); }

function battleCard(b) {
  const card = el('div', 'card');
  card.append(el('h3', '', b.title), el('p', '', b.note));
  const bar = el('div', 'bar');
  const cv = el('canvas');
  const status = el('span', '', '');
  let r = null; // rendered { old, neu, peaks }
  let which = 'new';
  let at = 0;
  const play = btn('PLAY', () => (playing && playing.card === card ? stop() : start(at)));
  const pick = (w) => { which = w; bOld.classList.toggle('on', w === 'old'); bNew.classList.toggle('on', w === 'new'); if (playing && playing.card === card) playing.mix(w); draw(); };
  const bOld = btn('OLD', () => pick('old'));
  const bNew = btn('NEW', () => pick('new'));
  bar.append(play, bOld, bNew, status);
  card.append(bar, cv);

  // rendered one battle after another as the page opens (each takes some seconds)
  play.disabled = true;
  status.textContent = 'Preparing…';
  card.prepare = async () => {
    const [old, neu] = await Promise.all([renderBattle(b, 'old'), renderBattle(b, 'new')]);
    const lo = measure(old).lufs;
    const ln = measure(neu).lufs;
    const to = Math.max(lo, ln); // the quieter one is raised
    r = { old, new: neu, gain: { old: 10 ** ((to - lo) / 20), new: 10 ** ((to - ln) / 20) } };
    status.textContent = '';
    play.disabled = false;
    draw();
  };

  async function start(from) {
    stop();
    const { ac } = await open();
    if (!r) return;
    if (from >= r.new.duration - 0.2) from = 0;
    const t0 = ac.currentTime + 0.05;
    const g = {};
    const srcs = ['old', 'new'].map((w) => {
      const s = ac.createBufferSource();
      s.buffer = r[w];
      g[w] = ac.createGain();
      g[w].gain.value = w === which ? r.gain[w] : 0;
      s.connect(g[w]).connect(ac.destination);
      s.start(t0, from);
      return s;
    });
    const me = {
      card,
      mix(w) { for (const k of ['old', 'new']) g[k].gain.setTargetAtTime(k === w ? r.gain[k] : 0, ac.currentTime, 0.02); },
      stop() { for (const s of srcs) s.stop(); playing = null; play.textContent = 'PLAY'; draw(); },
    };
    playing = me;
    play.textContent = 'STOP';
    const tick = () => {
      if (playing !== me) return;
      at = from + Math.max(0, ac.currentTime - t0);
      if (at >= r.new.duration) { at = 0; me.stop(); return; }
      draw();
      requestAnimationFrame(tick);
    };
    tick();
  }
  cv.addEventListener('click', (e) => { const box = cv.getBoundingClientRect(); start((e.clientX - box.left) / box.width * (b.sec + 2)); });

  function draw() {
    const w = cv.width = Math.max(300, cv.clientWidth * devicePixelRatio);
    const h = cv.height = 74 * devicePixelRatio;
    const c = cv.getContext('2d');
    const X = (t) => t / (b.sec + 2) * w;
    if (r) {
      const d = r[which].getChannelData(0);
      const step = Math.floor(d.length / w);
      c.fillStyle = which === 'new' ? '#c9a227' : '#8a8172';
      for (let x = 0; x < w; x++) { let m = 0; for (let i = x * step; i < (x + 1) * step; i += 16) m = Math.max(m, Math.abs(d[i])); const y = m * r.gain[which] * h * 0.9; c.fillRect(x, h - y - 2, 1, y + 1); }
    } else { // how busy the battle is
      const n = new Array(100).fill(0);
      for (const e of b.ev) n[Math.floor(e.t / (b.sec + 2) * 100)]++;
      const m = Math.max(...n);
      c.fillStyle = '#4a3f2a';
      n.forEach((v, i) => c.fillRect(i * w / 100, h - v / m * h * 0.6, w / 100 - 1, h));
    }
    c.font = `${12 * devicePixelRatio}px Georgia`;
    let row = 0;
    for (const e of b.ev) {
      const m = MARKS[e.name];
      if (!m) continue;
      c.fillStyle = m[1];
      c.fillRect(X(e.t), 0, 2 * devicePixelRatio, h);
      const tw = c.measureText(m[0]).width;
      const right = X(e.t) + tw + 12 > w;
      c.fillText(m[0], right ? X(e.t) - tw - 5 : X(e.t) + 6, (13 + 14 * (row++ % 3)) * devicePixelRatio);
    }
    c.fillStyle = '#fff';
    c.fillRect(X(at), 0, devicePixelRatio, h);
  }
  pick('new');
  addEventListener('resize', draw);
  requestAnimationFrame(draw);
  return card;
}

// ---------------------------------------------------------------- sound by sound
// [label, what it is for, event name, args]
const GROUPS = [
  ['Alarms', [
    ['Surge warning, human', 'Four seconds ahead, from the side it announces', 'surgeWarn', [['W'], 'human']],
    ['Surge, human', 'Horn, drums and a recorded crowd', 'surgeLaunch', [['W'], 'human']],
    ['Surge warning, orks', 'War drums and a low horn', 'surgeWarn', [['E'], 'ork']],
    ['Surge, orks', 'Drums, horn and the mob (recorded voices)', 'surgeLaunch', [['E'], 'ork']],
    ['Surge warning, undead', 'A bell and the recorded choir', 'surgeWarn', [['N'], 'undead']],
    ['Surge, undead', 'Two tolls and the recorded choir', 'surgeLaunch', [['N'], 'undead']],
    ['Wall about to fall', 'New: under a quarter of its strength', 'wallCritical', []],
    ['Breach', 'The wall is down', 'breach', []],
    ['Breach closed', 'Your masons shut the gap', 'breachClosed', []],
    ['Wall saved', 'New: a wall that nearly fell is strong again', 'wallSaved', []],
    ['Commander down', 'Was the same sound as any goblin; now his own cry', 'commanderDown', []],
    ['Commander back', '', 'commanderBack', []],
    ['Commander hit', 'New: was silent; half of them with a grunt', 'commanderHurt', []],
    ['One of your soldiers falls', 'Was the same sound as an enemy; now a recorded cry and a falling shield', 'defenderDeath', []],
    ['Keep in danger', 'New: a heartbeat while the Keep is hit under 35%', 'heartbeat', []],
    ['A hold has fallen', 'Castles with more than one keep', 'keepFallen', []],
    ['The enemy routs', 'Was the surge horn; now your men cheer', 'rout', []],
    ['Victory', 'Your men cheer', 'victory', []],
    ['Defeat', '', 'defeat', []],
  ]],
  ['Your own hand', [
    ['Shieldbearer', 'Recruited: he answers', 'recruit', ['defender_shieldbearer']],
    ['Longbowman', 'Recruited: he answers', 'recruit', ['defender_longbowman']],
    ['Crossbowman', 'Recruited: he answers', 'recruit', ['defender_crossbowman']],
    ['Halberdier', 'Recruited: he answers', 'recruit', ['defender_halberdier']],
    ['Castle Mason', 'Recruited: he answers', 'recruit', ['defender_mason']],
    ['Can\'t do that', 'Two dull knocks instead of a buzzer', 'error', []],
    ['The Commander strikes', 'One in three with his voice', 'commanderHit', []],
    ['Menu click', '', 'uiClick', []],
  ]],
  ['Rewards', [
    ['Coin', 'Press quickly: fast kills climb a scale', 'coin', [false]],
    ['Coin in the aura', 'The Commander\'s bonus gold', 'coin', [true]],
  ]],
  ['Weight', [
    ['Ram on a gate', '', 'ramImpact', ['gate']],
    ['Ram on a wall', '', 'ramImpact', ['wall']],
    ['Ladder hooks on', '', 'ladderHook', []],
    ['Ladder destroyed', '', 'engineDown', ['ladder']],
    ['Siege tower opens', '', 'bridgeDrop', []],
    ['Tower or ram destroyed', '', 'engineDown', ['tower']],
    ['Troll or Hulk blow', '', 'orkSmash', []],
    ['Giant stomps', '', 'giantStomp', []],
    ['Giant falls', '', 'giantFall', []],
    ['Cave-in', '', 'caveIn', []],
    ['The Keep is hit', '', 'keepHit', []],
    ['Inner gate shuts', '', 'gateShut', []],
    ['Inner gate opens', '', 'gateOpen', []],
  ]],
  ['The fight', [
    ['Blade on blade', '', 'clang', [false]],
    ['Heavy blow', '', 'clang', [true]],
    ['Hacking at stone', 'Was nearly half of all you heard', 'axeHit', ['wall']],
    ['Hacking at a gate', '', 'axeHit', ['gate']],
    ['Bow', '', 'bowTwang', []],
    ['Crossbow', '', 'crossbowSnap', []],
    ['A man falls', 'Recorded voice', 'unitDeath', ['human']],
    ['An ork falls', 'Recorded voice', 'unitDeath', ['ork', 'ork_savage']],
    ['A goblin falls', 'Recorded voice', 'unitDeath', ['ork', 'ork_night_goblin']],
    ['A troll falls', 'Recorded voice', 'unitDeath', ['ork', 'ork_troll']],
    ['A skeleton falls', '', 'unitDeath', ['undead']],
    ['Mason\'s hammer', '', 'hammerTap', []],
    ['Oil thrown', '', 'oilHiss', []],
    ['Oil lands', '', 'oilSplash', []],
    ['Shaman bolt', '', 'shamanZap', []],
    ['Green burst', '', 'greenBurst', []],
  ]],
  ['Voices of the horde (recorded)', [
    ['Warlord roars', '', 'orkRoar', [true]],
    ['Ork roar', '', 'orkRoar', [false]],
    ['Goblin shriek', '', 'gobShriek', []],
    ['Shaman chant', '', 'shamanChant', []],
    ['Gorgrak speaks', 'New: each speech bubble has a voice', 'bark', ['normal', 'gorgrak']],
    ['Gorgrak rages', 'New', 'bark', ['rage', 'gorgrak']],
    ['Skabnatch sniggers', 'New', 'bark', ['glee', 'skabnatch']],
    ['Grubnak speaks', 'New', 'bark', ['normal', 'grubnak']],
    ['Ulka rages', 'New', 'bark', ['rage', 'ulka']],
  ]],
  ['Voices of the dead (recorded)', [
    ['Vaelith speaks', 'New', 'bark', ['normal', 'vaelith']],
    ['Vaelith rages', 'New', 'bark', ['rage', 'vaelith']],
    ['Vaelith laughs', 'New', 'bark', ['glee', 'vaelith']],
    ['Grave moan', '', 'graveMoan', []],
    ['Bones rattle', '', 'boneRattle', []],
  ]],
];

// [label, note, what plays until it is pressed again: a mood of the music, or the air of a castle]
const LOOPS = [
  ['Music (it is written as it plays, so press twice and hear another piece)', [
    ['Title theme', 'Lute, strings, horn and flute', { mood: 'title', army: 'human' }],
    ['Before the storm', 'Between surges; in a match it plays about half the time and leaves the rest to the wind', { mood: 'calm', army: 'human' }],
    ['Before the storm, orks', 'Camp drums out in the dark', { mood: 'calm', army: 'ork', lord: 'gorgrak' }],
    ['Before the storm, undead', 'Strings and a far bell', { mood: 'calm', army: 'undead', lord: 'vaelith' }],
    ['Tension', 'A surge is announced, or a breach stands open', { mood: 'tension', army: 'human', lord: 'ironmaw' }],
    ['Assault: Ironmaw', 'Each warlord has his own call', { mood: 'surge', army: 'human', lord: 'ironmaw' }],
    ['Assault: Vesper', '', { mood: 'surge', army: 'human', lord: 'vesper' }],
    ['Assault: Gorgrak', '', { mood: 'surge', army: 'ork', lord: 'gorgrak' }],
    ['Assault: Skabnatch', '', { mood: 'surge', army: 'ork', lord: 'skabnatch' }],
    ['Assault: Grubnak', '', { mood: 'surge', army: 'ork', lord: 'grubnak' }],
    ['Assault: Ulka', '', { mood: 'surge', army: 'ork', lord: 'ulka' }],
    ['Assault: Vaelith', '', { mood: 'surge', army: 'undead', lord: 'vaelith' }],
    ['The Keep is falling', 'While the Keep is hit under 35%', { mood: 'last', army: 'human' }],
  ]],
  ['The air of each castle', [
    ['Stonekeep', 'Meadow wind and birds', { place: 'plains' }],
    ['Ironcrag', 'Mountain wind, falling stones', { place: 'highlands' }],
    ['Riverwatch', 'Running water', { place: 'river' }],
    ['Emberhold', 'Lava and embers', { place: 'volcanic' }],
    ['Frostmarch', 'Cold wind, cracking ice', { place: 'frost' }],
    ['Greyhorn', 'Wind in the gorge, thunder', { place: 'gorge' }],
  ]],
];

const LS = 'kr_sound_marks';
let marks = {};
try { marks = JSON.parse(localStorage.getItem(LS) || '{}'); } catch (e) { /* none yet */ }
function writeOut() {
  const of = (v) => Object.keys(marks).filter((k) => marks[k] === v);
  $('out').value = Object.keys(marks).length ? `KEEP: ${of('keep').join(', ') || '-'}\nCHANGE: ${of('change').join(', ') || '-'}` : '';
}

function soundRow([label, note, name, args]) {
  const row = el('div', 'row');
  const listen = el('div', 'bar2');
  let lastCombo = 0;
  listen.append(btn('NEW', async () => {
    stop();
    const { engine } = await open();
    if (!CUES[name].combo || performance.now() - lastCombo > 1500) engine.reset();
    lastCombo = performance.now();
    engine.event({ name, args });
    engine.frame(null);
  }));
  const calls = oldCalls({ name, args });
  const o = btn(calls.length ? 'OLD' : 'none', async () => { stop(); const { old } = await open(); for (const [n, ...a] of calls) old[n](...a); });
  o.disabled = !calls.length;
  listen.append(o);
  row.append(el('b', '', label), el('span', '', note), listen, judging(label));
  return row;
}

let looping = null; // the loop row now playing
function endLoop() { if (looping) looping(); }
function loopRow([label, note, what]) {
  const row = el('div', 'row');
  const b = btn('PLAY', async () => {
    const mine = b.textContent === 'STOP';
    stop();
    endLoop();
    if (mine) return;
    const { engine } = await open();
    endLoop();
    b.textContent = 'STOP';
    let on = true;
    engine.lead(what.army || 'human', what.lord);
    engine.setPlace(what.place || null);
    const tick = () => { if (!on) return; engine.frame(null, { scene: what.mood || 'off' }); requestAnimationFrame(tick); };
    looping = () => { on = false; looping = null; b.textContent = 'PLAY'; engine.setPlace(null); engine.frame(null, { scene: 'off' }); };
    tick();
  });
  const listen = el('div', 'bar2');
  listen.append(b);
  row.append(el('b', '', label), el('span', '', note), listen, judging(label));
  return row;
}

function judging(label) {
  const judge = el('div', 'bar2');
  const bs = ['keep', 'change'].map((v) => { const b = btn(v.toUpperCase(), () => { if (marks[label] === v) delete marks[label]; else marks[label] = v; paint(); try { localStorage.setItem(LS, JSON.stringify(marks)); } catch (e) { /* private mode */ } }); b.dataset.v = v; return b; });
  const paint = () => { for (const b of bs) b.classList.toggle('on', marks[label] === b.dataset.v); writeOut(); };
  judge.append(...bs);
  paint();
  return judge;
}

for (const [title, list] of LOOPS) {
  const card = el('div', 'card');
  card.append(el('h3', '', title));
  for (const s of list) card.append(loopRow(s));
  $('music').append(card);
}
for (const [title, list] of GROUPS) {
  const card = el('div', 'card');
  card.append(el('h3', '', title));
  for (const s of list) card.append(soundRow(s));
  $('sounds').append(card);
}
$('copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('out').value); $('copy').textContent = 'COPIED'; } catch (e) { $('out').select(); } });
writeOut();
bank(); // start rendering the sounds at once
const clips = await (await fetch('sound-battles.json')).json();
const cards = clips.map(battleCard);
$('battles').append(...cards);
if (!new URLSearchParams(location.search).has('bare')) for (const c of cards) await c.prepare();
document.body.dataset.ready = '1';
