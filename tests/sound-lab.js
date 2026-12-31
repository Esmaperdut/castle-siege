// The listening page: old against new, on real battles and sound by sound.
import { createEngine, CUES } from '../js/sound/engine.js';
import { bank, renderBattle, measure, oldCalls } from './sound-render.js';
import { createClassic } from './classic-audio.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
const btn = (text, fn) => { const b = el('button', '', text); b.type = 'button'; b.addEventListener('click', fn); return b; };

let live = null; // { ac, engine, old }: opened on the first click, as browsers require
const ears = {}; // the same engine twice: with the recordings, and all generated
let recorded = true;
async function open() {
  if (!live) { const ac = new AudioContext(); live = { ac, old: createClassic({ ctx: ac }) }; }
  const which = recorded;
  const sounds = await bank(which);
  if (!ears[which]) {
    const e = ears[which] = createEngine(live.ac);
    for (const m of sounds) e.load(m);
    for (const side of ['ork', 'undead', 'dwarf', 'lily', 'tomb']) for (const m of await bank(which, side)) e.load(m);
  }
  live.engine = ears[recorded] || ears[which];
  await live.ac.resume();
  return live;
}

for (const b of document.querySelectorAll('[data-recorded]')) {
  b.addEventListener('click', () => {
    stop();
    recorded = b.dataset.recorded === 'true';
    for (const x of document.querySelectorAll('[data-recorded]')) x.classList.toggle('on', x === b);
    const name = b.textContent;
    b.textContent = 'PREPARING…'; // a few seconds, the first time only
    b.disabled = true;
    bank(recorded).finally(() => { b.textContent = name; b.disabled = false; });
  });
}

// ---------------------------------------------------------------- whole battles
const MARKS = { surgeWarn: ['surge warning', '#e8a838'], surgeLaunch: ['surge', '#e8553a'], breach: ['breach', '#ff9a7a'], breachClosed: ['breach closed', '#7dd3fc'], caveInStart: ['ground rumbles', '#d8c08a'], finalAssault: ['final assault', '#f0ca72'], commanderDown: ['Commander down', '#ff5a5a'], commanderBack: ['Commander back', '#f0ca72'], defeat: ['defeat', '#ff5a5a'] };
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
  const pick = (w) => { which = w; bOld.classList.toggle('on', w === 'old'); bNew.classList.toggle('on', w === 'new'); bAge.classList.toggle('on', w === 'aged'); if (playing && playing.card === card) playing.mix(w); draw(); };
  const bOld = btn('OLD', () => pick('old'));
  const bNew = btn('NEW', () => pick('new'));
  const bAge = btn('NEW, AFTER HOURS OF PLAY', async () => { // rendered when first asked for
    if (!r) return;
    stop();
    if (!r.aged) {
      bAge.disabled = play.disabled = true;
      status.textContent = 'Preparing…';
      r.aged = await renderBattle(b, 'new', { age: 1 });
      r.gain.aged = r.gain.new; // as loud as it really is
      bAge.disabled = play.disabled = false;
      status.textContent = '';
    }
    pick('aged');
  });
  bar.append(play, bOld, bNew, bAge, status);
  card.append(bar, cv);

  // the first ones are rendered as the page opens, the rest when first played (each takes some seconds)
  bAge.disabled = true;
  card.prepare = async () => {
    if (r) return;
    play.disabled = true;
    status.textContent = 'Preparing…';
    const [old, neu] = await Promise.all([renderBattle(b, 'old'), renderBattle(b, 'new')]);
    const lo = measure(old).lufs;
    const ln = measure(neu).lufs;
    const to = Math.max(lo, ln); // the quieter one is raised
    r = { old, new: neu, gain: { old: 10 ** ((to - lo) / 20), new: 10 ** ((to - ln) / 20) } };
    status.textContent = '';
    play.disabled = bAge.disabled = false;
    draw();
  };

  async function start(from) {
    stop();
    const { ac } = await open();
    if (!r) { if (play.disabled) return; await card.prepare(); }
    if (from >= r.new.duration - 0.2) from = 0;
    const t0 = ac.currentTime + 0.05;
    const g = {};
    const all = ['old', 'new', 'aged'].filter((w) => r[w]);
    const srcs = all.map((w) => {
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
      mix(w) { for (const k of all) g[k].gain.setTargetAtTime(k === w ? r.gain[k] : 0, ac.currentTime, 0.02); },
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
      c.fillStyle = which === 'old' ? '#8a8172' : '#c9a227';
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
  ['Commanders (newest)', [
    ['The Lady Marshal\'s ward', 'One soft harp note, at most every 12 seconds', 'marshalWard', [], 'lily'],
    ['The Maiden\'s blessing, to compare', '', 'blessing', [], 'lily'],
    ['The Warboss hits one', '', 'commanderHit', [], 'ork'],
    ['The Warboss hits a second one', 'This chop is added under his blow', 'commanderCleave', [], 'ork'],
  ]],
  ['The Patient Dynasty: louder, warned and voiced (newest)', [
    ['Louder: not paid', 'The pen, the lid, and horns: they are coming', 'rentRefused', []],
    ['Louder: surge warning', 'The reed pipe now has horns under it', 'surgeWarn', [['N'], 'tomb']],
    ['Louder: the Hourglass is set down', 'With a bell', 'glassSet', []],
    ['Louder: a Colossus falls', 'The battle steps back further', 'unitDeath', ['tomb', 'tomb_colossus']],
    ['No longer lost: a Chariot drives through', '', 'chariot', []],
    ['No longer lost: a Soul Bird takes a soul', 'Shoot it down', 'soulTaken', []],
    ['New: 8 seconds of sand left', 'Counted at 8, 6, 4, 3, 2 and 1', 'sandLow', [8]],
    ['New: 3 seconds of sand left', 'Higher and louder', 'sandLow', [3]],
    ['New: 1 second of sand left', '', 'sandLow', [1]],
    ['New: the glass turned for nobody', 'Instead of the great bell', 'glassEmpty', []],
    ['New: a ramp is planned', 'A string, three pegs, a horn from that side', 'rampPlanned', []],
    ['New: the ramp is nearly up', 'At three quarters; a call without its last note', 'rampNear', []],
    ['New: the Collector is about to go', 'Four seconds left to pay', 'rentLast', []],
    ['New: Tiaret speaks', 'A woman under the reed pipe', 'bark', ['normal', 'tiaret']],
    ['New: Tiaret is angry', '', 'bark', ['rage', 'tiaret']],
    ['New: Tiaret comes herself', 'With her own shout', 'warlordPower', ['tiaret']],
  ]],
  ['The Patient Dynasty (new army)', [
    ['Surge warning, Patient Dynasty', 'Little cymbals and a reed pipe', 'surgeWarn', [['N'], 'tomb']],
    ['Surge, Patient Dynasty', 'A slow march under low horns', 'surgeLaunch', [['N'], 'tomb']],
    ['Queen Tiaret comes herself', 'Silver trumpets', 'warlordPower', ['tiaret']],
    ['The glass turns (Nebamun)', 'It creaks over, one great bell, and they all sit up', 'warlordPower', ['nebamun']],
    ['The ramp is done (Senu)', 'The last block, and a thousand feet', 'warlordPower', ['senu']],
    ['The Collector stops at the gate', 'A small gong and a polite trumpet', 'rentCalled', []],
    ['The rent is paid', 'Coins into a chest', 'rentPaid', []],
    ['Not paid', 'A pen across papyrus, and the lid shut', 'rentRefused', []],
    ['The Hourglass is set down', 'The sand starts', 'glassSet', []],
    ['The Hourglass breaks', '', 'engineDown', ['hourglass']],
    ['An Embalmer wakes one', '', 'embalm', []],
    ['A Soul Bird takes a soul', '', 'soulTaken', []],
    ['... and brings it to one of the fallen', '', 'soulHome', []],
    ['A Soul Bird is shot down', '', 'unitDeath', ['tomb', 'tomb_soulbird']],
    ['A Grave Beetle digs in', '', 'digIn', []],
    ['... and comes up in the yard', '', 'digOut', []],
    ['A block is laid', '', 'blockLaid', []],
    ['A Chariot drives through', '', 'chariot', []],
    ['One of them falls', 'Dry linen and sand', 'unitDeath', ['tomb', 'tomb_mummy']],
    ['A Grave Beetle falls', '', 'unitDeath', ['tomb', 'tomb_beetle']],
    ['Queen Tiaret falls', '', 'unitDeath', ['tomb', 'tomb_queen']],
    ['Tiaret speaks', 'A reed pipe speaks for her', 'bark', ['normal', 'tiaret']],
    ['Nebamun speaks', 'Running sand, two bells and a mutter', 'bark', ['normal', 'nebamun']],
    ['Senu speaks', '', 'bark', ['normal', 'senu']],
    ['Senu rages', '', 'bark', ['rage', 'senu']],
  ]],
  ['Your garrison: the Patient Dynasty (new)', [
    ['Patient Dynasty: Mummy', 'Recruited', 'recruit', ['defender_tomb_mummy'], 'tomb'],
    ['Patient Dynasty: Lidbearer', 'Recruited', 'recruit', ['defender_tomb_lidbearer'], 'tomb'],
    ['Patient Dynasty: Tomb Bowman', 'Recruited', 'recruit', ['defender_tomb_bowman'], 'tomb'],
    ['Patient Dynasty: Embalmer', 'Recruited', 'recruit', ['defender_tomb_embalmer'], 'tomb'],
    ['Patient Dynasty: Chariot', 'Recruited', 'recruit', ['defender_tomb_chariot'], 'tomb'],
    ['Patient Dynasty: Colossus', 'Recruited', 'recruit', ['defender_tomb_colossus'], 'tomb'],
    ['Patient Dynasty: Pyramid Mason', 'Recruited', 'recruit', ['defender_tomb_mason'], 'tomb'],
    ['Patient Dynasty: The Unsealed King strikes', 'Bronze', 'commanderHit', [], 'tomb'],
    ['Patient Dynasty: The Unsealed King is hit', '', 'commanderHurt', [], 'tomb'],
    ['Patient Dynasty: The Unsealed King is down', '', 'commanderDown', [], 'tomb'],
    ['Patient Dynasty: The Unsealed King is back', '', 'commanderBack', [], 'tomb'],
    ['Patient Dynasty: A soldier of yours falls', 'With the ring of a falling shield, as always; and sand', 'defenderDeath', ['tomb_lidbearer'], 'tomb'],
    ['Patient Dynasty: Your Chariot falls', '', 'defenderDeath', ['tomb_chariot'], 'tomb'],
    ['Patient Dynasty: Your Colossus falls', '', 'defenderDeath', ['tomb_colossus'], 'tomb'],
    ['Patient Dynasty: One comes back out of the tomb', 'A stone moved aside, and a small bell', 'riseOurs', [], 'tomb'],
    ['Patient Dynasty: "Here!"', '', 'callHere', ['defender_tomb_lidbearer'], 'tomb'],
    ['Patient Dynasty: "No!"', '', 'callNo', ['defender_tomb_lidbearer'], 'tomb'],
    ['Patient Dynasty: "Whoa!"', '', 'callWhoa', ['defender_tomb_lidbearer'], 'tomb'],
    ['Patient Dynasty: Glad', '', 'callGlad', ['defender_tomb_lidbearer'], 'tomb'],
    ['Patient Dynasty: Final assault', '', 'finalAssault', [], 'tomb'],
    ['Patient Dynasty: Breach closed', '', 'breachClosed', [], 'tomb'],
    ['Patient Dynasty: The enemy routs', '', 'rout', [], 'tomb'],
    ['Patient Dynasty: Victory', '', 'victory', [], 'tomb'],
    ['Patient Dynasty: Defeat', '', 'defeat', [], 'tomb'],
  ]],
  ['Your garrison: the Ork Horde (new)', [
    ['Ork Horde: Night Goblin', 'Recruited', 'recruit', ['defender_ork_night_goblin'], 'ork'],
    ['Ork Horde: Forest Goblin', 'Recruited', 'recruit', ['defender_ork_forest_goblin'], 'ork'],
    ['Ork Horde: Orc Boyz', 'Recruited', 'recruit', ['defender_ork_boyz'], 'ork'],
    ['Ork Horde: Savage Ork', 'Recruited', 'recruit', ['defender_ork_savage'], 'ork'],
    ['Ork Horde: Black Ork', 'Recruited', 'recruit', ['defender_ork_black'], 'ork'],
    ['Ork Horde: Ork Shaman', 'Recruited', 'recruit', ['defender_ork_shaman'], 'ork'],
    ['Ork Horde: Troll', 'Recruited', 'recruit', ['defender_ork_troll'], 'ork'],
    ['Ork Horde: Giant', 'Recruited', 'recruit', ['defender_ork_giant'], 'ork'],
    ['Ork Horde: Scrap Mason', 'Recruited', 'recruit', ['defender_ork_mason'], 'ork'],
    ['Ork Horde: The Warboss strikes', '', 'commanderHit', [], 'ork'],
    ['Ork Horde: The Warboss is hit', '', 'commanderHurt', [], 'ork'],
    ['Ork Horde: The Warboss is down', '', 'commanderDown', [], 'ork'],
    ['Ork Horde: The Warboss is back', '', 'commanderBack', [], 'ork'],
    ['Ork Horde: A goblin of yours falls', 'Always with the ring of a falling shield: one of yours', 'defenderDeath', ['ork_night_goblin'], 'ork'],
    ['Ork Horde: An ork of yours falls', 'Always with the ring of a falling shield: one of yours', 'defenderDeath', ['ork_boyz'], 'ork'],
    ['Ork Horde: Your Troll falls', 'Always with the ring of a falling shield: one of yours', 'defenderDeath', ['ork_troll'], 'ork'],
    ['Ork Horde: "Here!"', '', 'callHere', ['defender_ork_boyz'], 'ork'],
    ['Ork Horde: "No!"', '', 'callNo', ['defender_ork_boyz'], 'ork'],
    ['Ork Horde: "Whoa!"', '', 'callWhoa', ['defender_ork_boyz'], 'ork'],
    ['Ork Horde: Glad', '', 'callGlad', ['defender_ork_boyz'], 'ork'],
    ['Ork Horde: Final assault', '', 'finalAssault', [], 'ork'],
    ['Ork Horde: Breach closed', '', 'breachClosed', [], 'ork'],
    ['Ork Horde: The enemy routs', '', 'rout', [], 'ork'],
    ['Ork Horde: Victory', '', 'victory', [], 'ork'],
    ['Ork Horde: Defeat', '', 'defeat', [], 'ork'],
  ]],
  ['Your garrison: the Undead Host (new)', [
    ['Undead Host: Plague Zombie', 'Recruited', 'recruit', ['defender_undead_zombie'], 'undead'],
    ['Undead Host: Skeleton Spearman', 'Recruited', 'recruit', ['defender_undead_skeleton'], 'undead'],
    ['Undead Host: Barrow Bowman', 'Recruited', 'recruit', ['defender_undead_archer'], 'undead'],
    ['Undead Host: Skeleton Swordsman', 'Recruited', 'recruit', ['defender_undead_swordsman'], 'undead'],
    ['Undead Host: Shroud Reaper', 'Recruited', 'recruit', ['defender_undead_wraith'], 'undead'],
    ['Undead Host: Dread Rider', 'Recruited', 'recruit', ['defender_undead_rider'], 'undead'],
    ['Undead Host: Charnel Hulk', 'Recruited', 'recruit', ['defender_undead_hulk'], 'undead'],
    ['Undead Host: Gravedigger', 'Recruited', 'recruit', ['defender_undead_gravedigger'], 'undead'],
    ['Undead Host: The Late King strikes', '', 'commanderHit', [], 'undead'],
    ['Undead Host: The Late King is hit', '', 'commanderHurt', [], 'undead'],
    ['Undead Host: The Late King is down', '', 'commanderDown', [], 'undead'],
    ['Undead Host: The Late King is back', '', 'commanderBack', [], 'undead'],
    ['Undead Host: A dead man gets up for you', 'The Late King\'s kills, and your zombies\'', 'riseOurs', [], 'undead'],
    ['Undead Host: A skeleton of yours falls', 'Always with the ring of a falling shield: one of yours', 'defenderDeath', ['undead_skeleton'], 'undead'],
    ['Undead Host: Your Hulk falls', 'Always with the ring of a falling shield: one of yours', 'defenderDeath', ['undead_hulk'], 'undead'],
    ['Undead Host: "Here!"', '', 'callHere', ['defender_undead_swordsman'], 'undead'],
    ['Undead Host: "No!"', '', 'callNo', ['defender_undead_swordsman'], 'undead'],
    ['Undead Host: "Whoa!"', '', 'callWhoa', ['defender_undead_swordsman'], 'undead'],
    ['Undead Host: Glad', '', 'callGlad', ['defender_undead_swordsman'], 'undead'],
    ['Undead Host: Final assault', '', 'finalAssault', [], 'undead'],
    ['Undead Host: Breach closed', '', 'breachClosed', [], 'undead'],
    ['Undead Host: The enemy routs', '', 'rout', [], 'undead'],
    ['Undead Host: Victory', '', 'victory', [], 'undead'],
    ['Undead Host: Defeat', '', 'defeat', [], 'undead'],
  ]],
  ['Your garrison: the Grudge Hold (new)', [
    ['Grudge Hold: Hold Warrior', 'Recruited', 'recruit', ['defender_dwarf_warrior'], 'dwarf'],
    ['Grudge Hold: Oathless Berserker', 'Recruited', 'recruit', ['defender_dwarf_berserker'], 'dwarf'],
    ['Grudge Hold: Handgunner', 'Recruited', 'recruit', ['defender_dwarf_gunner'], 'dwarf'],
    ['Grudge Hold: Powder Miner', 'Recruited', 'recruit', ['defender_dwarf_miner'], 'dwarf'],
    ['Grudge Hold: Hammer Guard', 'Recruited', 'recruit', ['defender_dwarf_hammer'], 'dwarf'],
    ['Grudge Hold: Stone Ancestor', 'Recruited', 'recruit', ['defender_dwarf_ancestor'], 'dwarf'],
    ['Grudge Hold: Hold Mason', 'Recruited', 'recruit', ['defender_dwarf_mason'], 'dwarf'],
    ['Grudge Hold: The Keywarden strikes', 'With the key', 'commanderHit', [], 'dwarf'],
    ['Grudge Hold: The Keywarden is hit', '', 'commanderHurt', [], 'dwarf'],
    ['Grudge Hold: The Keywarden is down', '', 'commanderDown', [], 'dwarf'],
    ['Grudge Hold: The Keywarden is back', '', 'commanderBack', [], 'dwarf'],
    ['Grudge Hold: A dwarf of yours falls', 'Always with the ring of a falling shield: one of yours', 'defenderDeath', ['dwarf_warrior'], 'dwarf'],
    ['Grudge Hold: Your Stone Ancestor falls', 'Always with the ring of a falling shield: one of yours', 'defenderDeath', ['dwarf_ancestor'], 'dwarf'],
    ['Grudge Hold: "Here!"', '', 'callHere', ['defender_dwarf_warrior'], 'dwarf'],
    ['Grudge Hold: "No!"', '', 'callNo', ['defender_dwarf_warrior'], 'dwarf'],
    ['Grudge Hold: "Whoa!"', '', 'callWhoa', ['defender_dwarf_warrior'], 'dwarf'],
    ['Grudge Hold: Glad', '', 'callGlad', ['defender_dwarf_warrior'], 'dwarf'],
    ['Grudge Hold: Final assault', '', 'finalAssault', [], 'dwarf'],
    ['Grudge Hold: Breach closed', '', 'breachClosed', [], 'dwarf'],
    ['Grudge Hold: The enemy routs', '', 'rout', [], 'dwarf'],
    ['Grudge Hold: Victory', '', 'victory', [], 'dwarf'],
    ['Grudge Hold: Defeat', '', 'defeat', [], 'dwarf'],
  ]],
  ['Your garrison: the Lily Kingdom (new)', [
    ['Lily Kingdom: Peasant Mob', 'Recruited', 'recruit', ['defender_lily_peasant'], 'lily'],
    ['Lily Kingdom: Man-at-Arms', 'Recruited', 'recruit', ['defender_lily_footman'], 'lily'],
    ['Lily Kingdom: Village Bowman', 'Recruited', 'recruit', ['defender_lily_bowman'], 'lily'],
    ['Lily Kingdom: Knight of the Lily', 'Recruited', 'recruit', ['defender_lily_knight'], 'lily'],
    ['Lily Kingdom: Maiden of the Lake', 'Recruited', 'recruit', ['defender_lily_maiden'], 'lily'],
    ['Lily Kingdom: Tourney Knight', 'Recruited', 'recruit', ['defender_lily_tourney'], 'lily'],
    ['Lily Kingdom: Cathedral Mason', 'Recruited', 'recruit', ['defender_lily_mason'], 'lily'],
    ['Lily Kingdom: The Lady Marshal strikes', '', 'commanderHit', [], 'lily'],
    ['Lily Kingdom: The Lady Marshal is hit', '', 'commanderHurt', [], 'lily'],
    ['Lily Kingdom: The Lady Marshal is down', 'Her cry, a broken-off horn, a harp and her sword on the stones', 'commanderDown', [], 'lily'],
    ['Lily Kingdom: The Lady Marshal is back', '', 'commanderBack', [], 'lily'],
    ['Lily Kingdom: A soldier of yours falls', 'Always with the ring of a falling shield: one of yours', 'defenderDeath', ['lily_footman'], 'lily'],
    ['Lily Kingdom: Your Tourney Knight falls', 'Always with the ring of a falling shield: one of yours', 'defenderDeath', ['lily_tourney'], 'lily'],
    ['Lily Kingdom: Your Maiden falls', 'Always with the ring of a falling shield: one of yours', 'defenderDeath', ['lily_maiden'], 'lily'],
    ['Lily Kingdom: "Here!"', '', 'callHere', ['defender_lily_footman'], 'lily'],
    ['Lily Kingdom: "No!"', '', 'callNo', ['defender_lily_footman'], 'lily'],
    ['Lily Kingdom: "Whoa!"', '', 'callWhoa', ['defender_lily_footman'], 'lily'],
    ['Lily Kingdom: Glad', '', 'callGlad', ['defender_lily_footman'], 'lily'],
    ['Lily Kingdom: Final assault', '', 'finalAssault', [], 'lily'],
    ['Lily Kingdom: Breach closed', '', 'breachClosed', [], 'lily'],
    ['Lily Kingdom: The enemy routs', '', 'rout', [], 'lily'],
    ['Lily Kingdom: Victory', '', 'victory', [], 'lily'],
    ['Lily Kingdom: Defeat', '', 'defeat', [], 'lily'],
  ]],
  ['New recordings', [
    ['The Lady Marshal strikes', 'A woman\'s voice, on three blows out of eight', 'commanderHit', [], 'lily'],
    ['The Lady Marshal is hit', 'Her voice on four out of five', 'commanderHurt', [], 'lily'],
    ['The Lady Marshal is down', '', 'commanderDown', [], 'lily'],
    ['The Lady Marshal is back', 'She shouts to her people', 'commanderBack', [], 'lily'],
    ['The Lady Marshal calls for the final assault', '', 'finalAssault', [], 'lily'],
    ['A Tourney Knight joins', 'A real horse', 'recruit', ['defender_lily_tourney'], 'lily'],
    ['Your Tourney Knight falls', '', 'defenderDeath', ['lily_tourney'], 'lily'],
    ['A Dread Rider joins', 'The same horse, from the grave', 'recruit', ['defender_undead_rider'], 'undead'],
    ['An enemy Griffin takes off', 'A real eagle, lowered, over the lion\'s chest', 'takeWing', ['lily_griffin']],
    ['An enemy Griffin falls', '', 'unitDeath', ['lily', 'lily_griffin']],
    ['Brunna\'s power', 'Real steam whistles, tuned to the music', 'warlordPower', ['brunna']],
    ['A siege tower comes', 'A real old beam creaks in it', 'engineSeen', ['tower']],
  ]],
  ['Castles that fall whole (new)', [
    ['A tower comes down', 'It groans, leans, and goes in three falls; it sounded like any breach', 'breach', ['tower']],
    ['Another wall comes down', 'Within 16 seconds of the last one: the stones, without the full alarm', 'breachMore', []],
    ['Another wall is failing', 'Soon after the last alarm: only the stones, no bell', 'wallGroans', []],
    ['The Commander holds a gap', 'While masons close it', 'gapHeld', []],
    ['The gap shuts behind him', 'On whoever was still in it', 'gapShut', []],
    ['Brunna picks a tower', 'All her cannons turn to it', 'towerMarked', []],
  ]],
  ['Mother Tallow (new)', [
    ['A Mourner lights the first candle', 'The note climbs as the ring fills', 'candleLit', [1, 24]],
    ['A Mourner lights the last', '', 'candleLit', [24, 24]],
    ['You leave a gap in the ring', 'A Mourner killed before he was done', 'candleDark', []],
    ['Her bell, the first stroke', 'Eleven to count, each a little louder; they were often dropped', 'tollStroke', [1]],
    ['Her bell, the eleventh', '', 'tollStroke', [11]],
    ['Midnight', 'The twelfth stroke, her music box, and the coffin opens; it was lost under the surge call', 'midnight', []],
    ['Lord Tallow falls', 'His bier breaks, and the lights go out one after another', 'unitDeath', ['undead', 'undead_lord']],
    ['Mother Tallow speaks', '', 'bark', ['normal', 'tallow']],
  ]],
  ['Alarms', [
    ['Surge warning, human', 'Four seconds ahead, from the side it announces', 'surgeWarn', [['W'], 'human']],
    ['Surge, human', 'Recorded horns, drums and crowd', 'surgeLaunch', [['W'], 'human']],
    ['Surge warning, orks', 'War drums and a recorded conch horn', 'surgeWarn', [['E'], 'ork']],
    ['Surge, orks', 'Drums, conch horn and the mob', 'surgeLaunch', [['E'], 'ork']],
    ['Surge warning, undead', 'A bell and the recorded choir', 'surgeWarn', [['N'], 'undead']],
    ['Surge, undead', 'Two tolls and the recorded choir', 'surgeLaunch', [['N'], 'undead']],
    ['Surge warning, Lily Kingdom', 'New army: bright horns; Duke Valmont\'s comes 10 seconds ahead', 'surgeWarn', [['W'], 'lily']],
    ['Surge, Lily Kingdom', 'New army: horns, horses and men', 'surgeLaunch', [['W'], 'lily']],
    ['Surge warning, Grudge Hold', 'New army: three anvil blows and a low horn, 7 seconds ahead', 'surgeWarn', [['E'], 'dwarf']],
    ['Surge, Grudge Hold', 'New army: a marching drum, anvils, deep voices', 'surgeLaunch', [['E'], 'dwarf']],
    ['Tunnel about to open', 'New: about 3 seconds before goblins climb out, from where they dig', 'tunnelDig', []],
    ['The ground rumbles', 'New: six seconds to kill the sappers', 'caveInStart', []],
    ['Final assault', 'New: every enemy is on the field; your own horns answer', 'finalAssault', []],
    ['A siege tower comes', 'New: as it enters the field', 'engineSeen', ['tower']],
    ['A ram comes', 'New: as it enters the field', 'engineSeen', ['ram']],
    ['A Great Cannon comes', 'New army: iron wheels', 'engineSeen', ['cannon']],
    ['Wall about to fall', 'New: under a quarter of its strength', 'wallCritical', []],
    ['Breach', 'The wall is down; now with recorded brick and gravel', 'breach', []],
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
  ['The Lily Kingdom (new army)', [
    ['Grand Charge (Valmont)', 'His meter is full: horns over a gallop coming nearer', 'warlordPower', ['valmont']],
    ['Jehanne\'s assault', 'The village bell, one trumpet, and everybody', 'warlordPower', ['jehanne']],
    ['The Sky Falls (Perrin)', 'A quick high horn and many wings', 'warlordPower', ['perrin']],
    ['A Pegasus takes wing', 'About 2 seconds before it lands, from where it will land', 'takeWing', ['lily_pegasus']],
    ['A Pegasus lands', '', 'landing', ['lily_pegasus']],
    ['A Griffin takes wing', 'The same warning, louder: get your men off that spot', 'takeWing', ['lily_griffin']],
    ['A Griffin lands', '', 'landing', ['lily_griffin']],
    ['A Griffin falls', '', 'unitDeath', ['lily', 'lily_griffin']],
    ['A knight falls with his horse', '', 'unitDeath', ['lily', 'lily_tourney']],
    ['A Maiden blesses', 'Her soldiers take less harm', 'blessing', []],
    ['A Maiden falls', 'Her chalice on the stones', 'unitDeath', ['lily', 'lily_maiden']],
    ['A crowd runs away', 'You killed half of it quickly', 'crowdRuns', []],
    ['Valmont speaks', '', 'bark', ['normal', 'valmont']],
    ['Valmont rages', '', 'bark', ['rage', 'valmont']],
    ['Perrin laughs', '', 'bark', ['glee', 'perrin']],
    ['Jehanne speaks', 'I have no woman\'s voice, so a harp and a choir speak for her', 'bark', ['normal', 'jehanne']],
  ]],
  ['The Grudge Hold (new army)', [
    ['The First King Wakes (Hargrim)', 'Stone grinds, then walks', 'warlordPower', ['hargrim']],
    ['Broadside (Brunna)', 'A steam whistle: get off that wall', 'warlordPower', ['brunna']],
    ['The Last Oath (Skarn)', 'Axes on shields and a shout', 'warlordPower', ['skarn']],
    ['Great Cannon fires', '', 'cannonShot', []],
    ['The ball hits the wall', 'Powder kegs too', 'blast', []],
    ['Great Cannon destroyed', '', 'engineDown', ['cannon']],
    ['Handgun', '', 'gunShot', []],
    ['A keg\'s fuse', 'At the foot of your wall', 'kegFuse', []],
    ['A copter\'s bomb', '', 'bombBurst', []],
    ['A copter is hit', 'Its boiler goes', 'unitDeath', ['dwarf', 'dwarf_copter']],
    ['A dwarf falls', 'The same recorded men, lower', 'unitDeath', ['dwarf', 'dwarf_warrior']],
    ['A Stone Ancestor falls', '', 'unitDeath', ['dwarf', 'dwarf_ancestor']],
    ['King Hargrim falls', '', 'unitDeath', ['dwarf', 'dwarf_king']],
    ['Hargrim speaks', '', 'bark', ['normal', 'hargrim']],
    ['Hargrim rages', '', 'bark', ['rage', 'hargrim']],
    ['Skarn laughs', '', 'bark', ['glee', 'skarn']],
    ['Brunna speaks', 'She is nearly deaf, so she uses the steam whistle', 'bark', ['normal', 'brunna']],
  ]],
  ['Soldiers call out (recorded; only from where a soldier stands, at most every 6 seconds)', [
    ['"Here!": the wall is about to fall', 'New: just after the wall\'s own alarm', 'callHere', ['defender_shieldbearer']],
    ['"No!": the wall is down', 'New', 'callNo', ['defender_halberdier']],
    ['"Whoa!": the enemy is on the wall', 'New: when climbers reach a stretch that was free', 'callWhoa', ['defender_longbowman']],
    ['Glad: the assault has passed', 'New', 'callGlad', ['defender_crossbowman']],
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
    ['Ladder destroyed', 'Now a recorded crate breaking', 'engineDown', ['ladder']],
    ['Siege tower opens', '', 'bridgeDrop', []],
    ['Tower or ram destroyed', 'Now a recorded ship and barrel breaking', 'engineDown', ['tower']],
    ['Troll or Hulk blow', '', 'orkSmash', []],
    ['Giant stomps', '', 'giantStomp', []],
    ['Giant falls', '', 'giantFall', []],
    ['Cave-in', '', 'caveIn', []],
    ['The Keep is hit', '', 'keepHit', []],
    ['Inner gate shuts', '', 'gateShut', []],
    ['Inner gate opens', '', 'gateOpen', []],
  ]],
  ['The fight', [
    ['Blade on blade', 'Now with recorded steel', 'clang', [false]],
    ['Heavy blow', 'Now with recorded steel', 'clang', [true]],
    ['Hacking at stone', 'Was nearly half of all you heard', 'axeHit', ['wall']],
    ['Hacking at a gate', '', 'axeHit', ['gate']],
    ['Bow', 'Now with the arrow landing', 'bowTwang', []],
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
  ['Your song, for each garrison (new)', [
    ['Ork Horde: before the storm', 'War horns and camp drums', { mood: 'calm', place: 'plains', quiet: true, side: 'ork' }],
    ['Ork Horde: title theme', '', { mood: 'title', side: 'ork' }],
    ['Ork Horde: the walls hold', 'The warlord calls, your side answers', { mood: 'surge', army: 'lily', lord: 'valmont', side: 'ork' }],
    ['Ork Horde: a surge is beaten off', 'Ten seconds of assault, then the song comes home', { held: true, army: 'human', lord: 'ironmaw', side: 'ork' }],
    ['Undead Host: before the storm', 'A choir, bells and strings', { mood: 'calm', place: 'plains', quiet: true, side: 'undead' }],
    ['Undead Host: title theme', '', { mood: 'title', side: 'undead' }],
    ['Undead Host: the walls hold', 'The warlord calls, your side answers', { mood: 'surge', army: 'ork', lord: 'gorgrak', side: 'undead' }],
    ['Undead Host: a surge is beaten off', 'Ten seconds of assault, then the song comes home', { held: true, army: 'human', lord: 'ironmaw', side: 'undead' }],
    ['Grudge Hold: before the storm', 'Low horns and an anvil', { mood: 'calm', place: 'plains', quiet: true, side: 'dwarf' }],
    ['Grudge Hold: title theme', '', { mood: 'title', side: 'dwarf' }],
    ['Grudge Hold: the walls hold', 'The warlord calls, your side answers', { mood: 'surge', army: 'undead', lord: 'vaelith', side: 'dwarf' }],
    ['Grudge Hold: a surge is beaten off', 'Ten seconds of assault, then the song comes home', { held: true, army: 'human', lord: 'ironmaw', side: 'dwarf' }],
    ['Lily Kingdom: before the storm', 'Harp and recorder', { mood: 'calm', place: 'plains', quiet: true, side: 'lily' }],
    ['Lily Kingdom: title theme', '', { mood: 'title', side: 'lily' }],
    ['Lily Kingdom: the walls hold', 'The warlord calls, your side answers', { mood: 'surge', army: 'undead', lord: 'vaelith', side: 'lily' }],
    ['Lily Kingdom: a surge is beaten off', 'Ten seconds of assault, then the song comes home', { held: true, army: 'human', lord: 'ironmaw', side: 'lily' }],
    ['Patient Dynasty: before the storm', 'A reed flute and little cymbals', { mood: 'calm', place: 'plains', quiet: true, side: 'tomb' }],
    ['Patient Dynasty: title theme', '', { mood: 'title', side: 'tomb' }],
    ['Patient Dynasty: the walls hold', 'The warlord calls, your side answers', { mood: 'surge', army: 'undead', lord: 'vaelith', side: 'tomb' }],
    ['Patient Dynasty: a surge is beaten off', 'Ten seconds of assault, then the song comes home', { held: true, army: 'human', lord: 'ironmaw', side: 'tomb' }],
    ['Orks against orks', 'The hardest case to tell apart: the warlord calls first, yours answers', { mood: 'surge', army: 'ork', lord: 'gorgrak', side: 'ork' }],
  ]],
  ["New: your side's song (the title melody, played by each castle in its own way)", [
    ['Stonekeep sings', 'Recorder over a harp', { mood: 'calm', place: 'plains', quiet: true }],
    ['Ironcrag sings', 'Recorder over a held fifth, as from a bagpipe', { mood: 'calm', place: 'highlands', quiet: true }],
    ['Riverwatch sings', 'The harp itself, over running notes', { mood: 'calm', place: 'river', quiet: true }],
    ['Emberhold sings', 'Horn over a slow pulse', { mood: 'calm', place: 'volcanic', quiet: true }],
    ['Frostmarch sings', 'Recorder and bells', { mood: 'calm', place: 'frost', quiet: true }],
    ['Greyhorn sings', 'A lone horn', { mood: 'calm', place: 'gorge', quiet: true }],
    ['Your walls hold', 'The warlord calls, your side answers', { mood: 'surge', army: 'ork', lord: 'gorgrak' }],
    ['A wall is open', 'The same assault: nobody answers him', { mood: 'surge', army: 'ork', lord: 'gorgrak', open: true }],
    ['A surge is beaten off', 'Ten seconds of assault, then the song comes home', { held: true, army: 'ork', lord: 'gorgrak' }],
  ]],
  ['Music (it is written as it plays, so press twice and hear another piece)', [
    ['Title theme', 'Harp, strings, horn and recorder', { mood: 'title', army: 'human' }],
    ['Before the storm', 'Between surges; in a match it plays about half the time and leaves the rest to the wind', { mood: 'calm', army: 'human' }],
    ['Before the storm, orks', 'Camp drums out in the dark', { mood: 'calm', army: 'ork', lord: 'gorgrak' }],
    ['Before the storm, undead', 'Strings and a far bell', { mood: 'calm', army: 'undead', lord: 'vaelith' }],
    ['Before the storm, Grudge Hold', 'New army: anvils under the hill', { mood: 'calm', army: 'dwarf', lord: 'hargrim' }],
    ['Tension', 'A surge is announced, or a breach stands open', { mood: 'tension', army: 'human', lord: 'ironmaw' }],
    ['A surge builds and breaks, orks', 'New: a drum roll climbs for four seconds; the first beat lands with the charge', { surge: true, army: 'ork', lord: 'gorgrak' }],
    ['A surge builds and breaks, undead', 'New', { surge: true, army: 'undead', lord: 'vaelith' }],
    ['A surge builds and breaks, human', 'New', { surge: true, army: 'human', lord: 'ironmaw' }],
    ['A surge builds and breaks, Lily Kingdom', 'New army', { surge: true, army: 'lily', lord: 'valmont' }],
    ['A surge builds and breaks, Grudge Hold', 'New army', { surge: true, army: 'dwarf', lord: 'hargrim' }],
    ['Assault: Ironmaw', 'Each warlord has his own call', { mood: 'surge', army: 'human', lord: 'ironmaw' }],
    ['Assault: Vesper', '', { mood: 'surge', army: 'human', lord: 'vesper' }],
    ['Assault: Gorgrak', '', { mood: 'surge', army: 'ork', lord: 'gorgrak' }],
    ['Assault: Skabnatch', '', { mood: 'surge', army: 'ork', lord: 'skabnatch' }],
    ['Assault: Grubnak', '', { mood: 'surge', army: 'ork', lord: 'grubnak' }],
    ['Assault: Ulka', '', { mood: 'surge', army: 'ork', lord: 'ulka' }],
    ['Assault: Vaelith', '', { mood: 'surge', army: 'undead', lord: 'vaelith' }],
    ['Assault: Valmont', 'New army: a gallop on the small drums', { mood: 'surge', army: 'lily', lord: 'valmont' }],
    ['Assault: Jehanne', 'New army', { mood: 'surge', army: 'lily', lord: 'jehanne' }],
    ['Assault: Perrin', 'New army', { mood: 'surge', army: 'lily', lord: 'perrin' }],
    ['Assault: Hargrim', 'New army: a slow march, with an anvil', { mood: 'surge', army: 'dwarf', lord: 'hargrim' }],
    ['Assault: Brunna', 'New army', { mood: 'surge', army: 'dwarf', lord: 'brunna' }],
    ['Assault: Skarn', 'New army', { mood: 'surge', army: 'dwarf', lord: 'skarn' }],
    ['Assault: Tiaret', 'New army: a slow step and little cymbals', { mood: 'surge', army: 'tomb', lord: 'tiaret' }],
    ['Assault: Nebamun', 'New army: a slow step and little cymbals', { mood: 'surge', army: 'tomb', lord: 'nebamun' }],
    ['Assault: Senu', 'New army: a slow step and little cymbals', { mood: 'surge', army: 'tomb', lord: 'senu' }],
    ['The Keep is falling', 'While the Keep is hit under 35%; new: your song, slow, on the horn', { mood: 'last', army: 'human' }],
  ]],
  ['Mother Tallow\'s march (new: it gains weight with every stroke of her bell)', [
    ['The wake', 'Her music box, over a slow drum', { mood: 'calm', army: 'undead', lord: 'tallow', funeral: { toll: 0.2 } }],
    ['Close to midnight', '', { mood: 'calm', army: 'undead', lord: 'tallow', funeral: { toll: 0.9 } }],
    ['Her assault, before midnight', 'A choir hums her call instead of a horn', { mood: 'surge', army: 'undead', lord: 'tallow', funeral: { toll: 0.6 } }],
    ['Her assault, after midnight', 'Lord Tallow walks; when he falls the march thins out', { mood: 'surge', army: 'undead', lord: 'tallow', funeral: { toll: 1, risen: true } }],
  ]],
  ['Engines on the move', [
    ['The funeral goes by', 'New: drum, feet, the coffin\'s wood and a hand bell, from where it walks', { rolls: 'funeral' }],
    ['Chariots', 'Newest: wheels, loose bronze and hooves', { rolls: 'chariots' }],
    ['The last of the sand', 'Newest: faint while it runs, then faster and louder for eight seconds, counted', { rolls: 'glass' }],
    ['Knights at the gallop', 'New army: louder the more there are, and the nearer', { rolls: 'riders' }],
    ['Copters overhead', 'New army', { rolls: 'copters' }],
    ['A tower rolls up from the west', 'New: clearer and fuller the closer it gets to your wall', { rolls: true }],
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
  let moments = [];
  try { moments = JSON.parse(localStorage.getItem('kr_sound_moments') || '[]'); } catch (e) { /* none yet */ }
  const said = moments.map((m) => `SOUNDED WRONG: ${m.id || `${m.castle} ${m.director}`} at ${m.t} s, music ${m.mood}: ${m.sounds.slice(-8).map(([ago, n]) => `${n} -${ago}s`).join(', ')}`);
  $('out').value = [Object.keys(marks).length ? `KEEP: ${of('keep').join(', ') || '-'}\nCHANGE: ${of('change').join(', ') || '-'}` : '', ...said].filter(Boolean).join('\n');
}

function soundRow([label, note, name, args, side]) {
  const row = el('div', 'row');
  const listen = el('div', 'bar2');
  let lastCombo = 0;
  listen.append(btn('NEW', async () => {
    stop();
    const { engine } = await open();
    if (!CUES[name].combo || performance.now() - lastCombo > 1500) engine.reset();
    lastCombo = performance.now();
    engine.lead('human', null, side);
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
    engine.lead(what.army || 'human', what.lord, what.side);
    engine.reset();
    engine.setPlace(what.place || null);
    engine.set({ scenery: what.quiet ? 0 : 1 });
    const t0 = performance.now();
    let told = 0;
    const tick = () => {
      if (!on) return;
      const s = (performance.now() - t0) / 1000;
      if (what.surge) {
        if (told === 0 && s > 5) { told = 1; engine.event({ name: 'surgeWarn', args: [['W'], what.army] }); }
        if (told === 1 && s > 9) { told = 2; engine.event({ name: 'surgeLaunch', args: [['W'], what.army] }); }
        engine.frame(null, { scene: told === 2 ? 'surge' : 'tension' });
      } else if (what.rolls) {
        const u = Math.min(1, s / 14);
        const x = 40 + 340 * u;
        const s0 = { cx: 640, cy: 360, keep: 1, segs: [], over: true };
        engine.frame(what.rolls === 'glass' ? { ...s0, over: false, glass: [500, 200, 16 - s % 17 < 0 ? null : 16 - s % 17] } : what.rolls === 'funeral' ? { ...s0, over: false, funeral: { at: [[40 + 1200 * Math.min(1, s / 20), 620]], toll: 0.3 } } : what.rolls === true ? { ...s0, engines: [[1, 'tower', x, 360, u]] } : { ...s0, [what.rolls]: [0, 1, 2, 3, 4].slice(0, what.rolls === 'copters' ? 2 : 5).map((k) => [x - k * 12, 360 + k * 9]) });
      } else if (what.held) {
        if (!told && s > 10) { told = 1; engine.held(); }
        engine.frame(null, { scene: told ? 'calm' : 'surge' });
      } else engine.frame(null, { scene: what.mood || 'off', well: !what.open, funeral: what.funeral });
      requestAnimationFrame(tick);
    };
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
const cards = [...clips.slice(8), ...clips.slice(4, 8), ...clips.slice(0, 4)].map(battleCard); // the newest first
$('battles').append(...cards);
if (!new URLSearchParams(location.search).has('bare')) for (const c of cards.slice(0, 4)) await c.prepare(); // (the others when they are played)
document.body.dataset.ready = '1';
