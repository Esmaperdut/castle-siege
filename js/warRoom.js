// js/warRoom.js
// The start screen: one table with everything a siege is made of. Left the fortresses and the
// difficulty, in the middle the chosen fortress from above with the ways the enemy comes in, right
// the warlords by army and what is known of the chosen one. It only shows and reports picks; what is
// chosen, and kept, is js/main.js's business.

import { bakeAnyCastleBase } from './artStyle.js';
import { lookOf } from './castleStyles.js';
import { paintPortraitCanvas, paintFigureCanvas } from './hud.js';
import { ARMY_NAMES, WARLORD_FACE, emblemSvg } from './hudThemes.js';
import { INVADERS, DEFENDERS } from './config.js';
import { WARLORD_TROOPS } from './warlordTroops.js';

const $ = (id) => document.getElementById(id);
const SIDES = { N: 'North', E: 'East', S: 'South', W: 'West' };
const armyOf = (d) => d.faction || (d.id === 'random' ? 'random' : 'human');

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}
function face(type, size, cls) {
  const c = el('canvas', cls);
  paintPortraitCanvas(c, type, size);
  return c;
}
/** The whole soldier, feet on the canvas's lower edge: a row of them stands on one line. */
function figure(type, w, h, cls) {
  const c = el('canvas', cls);
  paintFigureCanvas(c, type, w, h);
  return c;
}

let data = null;
const maps = {};   // castle id (and look) -> its picture at full size, baked when first looked at
let shown = null, holder = 'human'; // the fortress on the table, and who defends it
let mapTimer = 0;
let inspectedUnit = null;
let warlordPickerOpen = false;
const thumbEls = {};
const lazyFigures = [];

function paintCastleThumb(c) {
  if (!data.thumbs[c.id]) data.thumbs[c.id] = bakeAnyCastleBase(c, 0.5);
  const thumb = thumbEls[c.id];
  if (thumb && !thumb.dataset.painted) {
    thumb.dataset.painted = '1';
    const tx = thumb.getContext('2d');
    tx.imageSmoothingQuality = 'high';
    tx.drawImage(data.thumbs[c.id], 0, 0, thumb.width, thumb.height);
  }
}

function flushLazyQueue(queue, batch = 1) {
  if (!queue.length) return;
  const run = () => {
    for (let i = 0; i < batch && queue.length; i++) queue.shift()();
    if (queue.length) setTimeout(run, 16);
  };
  setTimeout(run, 24);
}

/**
 * data: { castles, difficulties, directors, thumbs, garrisons, armies: { [army]: { ladder, ram...: its name for each engine } } }
 * pick: { castle(id), diff(id), director(id), garrison(id) }
 */
export function initWarRoom(d, pick) {
  data = d;
  const castleRow = $('castleRow');
  castleRow.innerHTML = '';
  const thumbJobs = [];
  for (const c of d.castles) {
    const card = el('button', 'castle-card');
    card.type = 'button';
    card.dataset.id = c.id;
    const thumb = el('canvas', 'thumb');
    thumb.width = 192;
    thumb.height = 108;
    thumbEls[c.id] = thumb;
    thumbJobs.push(() => paintCastleThumb(c));
    const txt = el('span', 'card-text');
    txt.append(el('span', 'card-name', c.name), el('span', 'card-sub', c.subtitle.split('·')[0].trim()));
    card.append(thumb, txt);
    card.addEventListener('click', () => { card.blur(); pick.castle(c.id); });
    castleRow.appendChild(card);
  }
  flushLazyQueue(thumbJobs, 1);

  $('raceRow').replaceChildren(...d.garrisons.map((r) => {
    const b = el('button', 'race-btn');
    b.type = 'button';
    b.dataset.id = r.id;
    b.title = `${r.name}. ${r.desc}${r.castle ? ` ${r.castle.says}` : ''}`;
    b.setAttribute('aria-label', r.name);
    b.innerHTML = emblemSvg(r.id === 'human' ? 'castle' : r.id);
    b.addEventListener('click', () => { b.blur(); pick.garrison(r.id); });
    return b;
  }));

  const diffRow = $('diffRow');
  diffRow.innerHTML = '';
  for (const x of d.difficulties) {
    const b = el('button', 'diff-seg', x.name);
    b.type = 'button';
    b.dataset.id = x.id;
    b.addEventListener('click', () => { b.blur(); pick.diff(x.id); });
    diffRow.appendChild(b);
  }

  const row = $('directorRow');
  row.innerHTML = '';
  const armies = [...new Set(d.directors.map(armyOf))].filter((a) => a !== 'random');
  for (const army of armies) {
    const line = el('div', 'army-line');
    line.dataset.army = army;
    const label = el('span', 'army-label');
    label.innerHTML = emblemSvg(army);
    label.appendChild(el('span', '', ARMY_NAMES[army] || army));
    line.appendChild(label);
    for (const w of d.directors.filter((x) => armyOf(x) === army)) line.appendChild(warlordTile(w, pick));
    row.appendChild(line);
  }
  const any = d.directors.find((x) => x.id === 'random');
  if (any) {
    const tile = warlordTile(any, pick);
    tile.classList.add('any-tile');
    row.querySelector('.army-line').appendChild(tile);
  }
  flushLazyQueue(lazyFigures, 3);
}

function warlordTile(w, pick) {
  const b = el('button', 'warlord-tile');
  b.type = 'button';
  b.dataset.id = w.id;
  b.title = `${w.name}: ${w.tag}`;
  b.setAttribute('aria-label', w.name);
  if (WARLORD_FACE[w.id]) {
    const cv = el('canvas', 'tile-figure');
    cv.width = 120; cv.height = 60;
    lazyFigures.push(() => paintFigureCanvas(cv, WARLORD_FACE[w.id], 60, 30));
    b.appendChild(cv);
  } else b.innerHTML = emblemSvg('random', 'emblem tile-face');
  b.appendChild(el('span', 'tile-name', w.id === 'random' ? 'Random' : shortName(w)));
  b.addEventListener('click', () => {
    b.blur();
    warlordPickerOpen = false;
    pick.director(w.id);
    const cols = document.querySelector('.wr-cols');
    if (cols && document.documentElement.classList.contains('mobile-ui')) cols.scrollTop = 0;
  });
  return b;
}
const shortName = (w) => {
  const s = w.short || w.name.split(' ').pop();
  return s[0].toUpperCase() + s.slice(1).toLowerCase();
};
const mark = (box, id) => { for (const b of box) { const on = b.dataset.id === id; b.classList.toggle('selected', on); b.setAttribute('aria-pressed', on); } };

// ---------------------------------------------------------------- the fortress
export function showCastle(id) {
  const c = data.castles.find((x) => x.id === id), look = lookOf(holder), key = id + (look || '');
  shown = id;
  paintCastleThumb(c);
  mark($('castleRow').children, id);
  const cv = $('mapCanvas'), cx = cv.getContext('2d');
  cx.imageSmoothingQuality = 'high';
  cx.drawImage(maps[key] || data.thumbs[id], 0, 0, cv.width, cv.height);
  // the sharp picture takes a moment to paint: only for a fortress that is looked at, not passed over
  clearTimeout(mapTimer);
  if (!maps[key]) {
    mapTimer = setTimeout(() => {
      maps[key] = bakeAnyCastleBase({ ...c, look }, 1);
      cx.drawImage(maps[key], 0, 0, cv.width, cv.height);
    }, 180);
  }

  const sides = ['N', 'E', 'S', 'W'].filter((s) => c.approachRoads.some((r) => r.side === s));
  const keepHp = (c.keeps || [c.keep]).filter(Boolean).reduce((a, k) => a + (k.maxHp || 0), 0);
  $('castleName').textContent = c.name;
  $('castleDesc').textContent = c.description;
  const facts = [
    [sides.length === 4 ? 'All sides' : sides.map((s) => SIDES[s]).join(', '), 'attacked from'],
    [c.segments.length, 'walls and gates'],
    [c.dockSlots.length, 'ladder spots'],
    [c.towers.length, 'watchtowers'],
    [c.stairs.length, 'stairs'],
  ];
  if (keepHp) facts.push([keepHp, 'keep health']);
  $('castleFacts').replaceChildren(...facts.map(([v, k]) => { const f = el('div', 'fact'); f.append(el('b', '', String(v)), el('span', '', k)); return f; }));
}

/** What is their own about the castle those who hold it live in. */
function showCastleRule(r) {
  const p = $('castleRule');
  p.hidden = !r.castle;
  p.textContent = r.castle ? `${r.name}. ${r.castle.says}` : '';
  $('castleDesc').hidden = !!r.castle; // (there is room for one of the two)
}

// ---------------------------------------------------------------- who defends it
function renderRaceDetails(r) {
  const box = $('raceDetails');
  if (!box) return;
  const parts = [];

  if (inspectedUnit && DEFENDERS[inspectedUnit] && r.order.includes(inspectedUnit)) {
    const c = DEFENDERS[inspectedUnit];
    const card = el('div', 'race-unit-card');
    const head = el('div', 'race-unit-head');
    head.append(el('b', '', c.name), el('span', 'race-unit-cost', `${c.cost}g`));
    const stats = el('div', 'race-unit-stats',
      c.fly?.roosts
        ? `HP ${c.hp} · One-shot swoop · Sleeps ${c.fly.sleep}s`
        : `HP ${c.hp} · DMG ${c.dmg} · ${c.ranged ? `Range ${c.range}px` : 'Melee'} · ${c.atkDur.toFixed(2)}s`,
    );
    card.append(head, stats, el('p', '', c.blurb));
    parts.push(card);
  } else {
    parts.push(el('p', 'race-unit-hint', 'Tap any soldier above to inspect its role and stats.'));
  }

  const block = (label, text, accent = false) => {
    const b = el('div', `race-info-block${accent ? ' accent' : ''}`);
    b.append(el('div', 'race-info-lbl', label), el('p', '', text));
    return b;
  };

  parts.push(block('How they fight', r.desc));
  parts.push(block(
    'Commander aura',
    r.aura || 'Soldiers inside your golden aura strike 20% faster and earn 20% more gold.',
    true,
  ));
  parts.push(block(
    'Their castle',
    r.castle
      ? r.castle.says
      : 'Standard stone fortress: every wall, gate and watchtower can fall and be rebuilt by your Masons.',
  ));
  box.replaceChildren(...parts);
}

export function showGarrison(id) {
  const r = data.garrisons.find((x) => x.id === id);
  mark($('raceRow').children, id);
  const was = lookOf(holder);
  holder = id;
  inspectedUnit = null;
  if (shown && lookOf(id) !== was) showCastle(shown);
  $('raceName').textContent = r.name;
  showCastleRule(r);
  $('raceUnits').replaceChildren(...r.order.map((type) => {
    const c = DEFENDERS[type], u = el('button', 'race-unit');
    u.type = 'button';
    u.dataset.type = type;
    u.title = `${c.name}, ${c.cost} gold. ${c.blurb}`;
    u.append(figure(type, 30, 32, 'race-figure'), el('span', '', String(c.cost)));
    u.addEventListener('click', () => {
      u.blur();
      inspectedUnit = inspectedUnit === type ? null : type;
      for (const elU of $('raceUnits').children) elU.classList.toggle('selected', elU.dataset.type === inspectedUnit);
      renderRaceDetails(r);
    });
    return u;
  }));
  renderRaceDetails(r);
}

// ---------------------------------------------------------------- the difficulty
export function showDiff(id) {
  const list = data.difficulties, x = list.find((q) => q.id === id), base = list.find((q) => q.id === 'siege');
  const segs = $('diffRow').children;
  mark(segs, id);
  for (let i = 0; i < segs.length; i++) segs[i].classList.toggle('below', i < list.indexOf(x));
  const pct = (a, b) => `${Math.round((a / b) * 100)}%`;
  $('diffDesc').textContent = x.desc;
  $('diffFacts').replaceChildren(...[[pct(x.spawnMul, base.spawnMul), 'enemies'], [pct(x.hpMul, base.hpMul), 'their health'], [pct(x.goldMul, base.goldMul), 'gold per kill']]
    .map(([v, k]) => { const f = el('div', 'fact'); f.append(el('b', '', v), el('span', '', k)); return f; }));
}

// ---------------------------------------------------------------- the warlord
function syncWarlordPicker(w, id) {
  const bar = $('warlordPickBar');
  const row = $('directorRow');
  if (!bar || !row) return;
  row.classList.toggle('mob-collapsed', !warlordPickerOpen);

  const info = el('div', 'wpb-who');
  if (WARLORD_FACE[id]) info.appendChild(face(WARLORD_FACE[id], 56, 'wpb-face'));
  else info.insertAdjacentHTML('beforeend', emblemSvg('random', 'emblem wpb-face'));
  const txt = el('div', 'wpb-txt');
  txt.append(
    el('span', 'wpb-name', w.name),
    el('span', 'wpb-tag', id === 'random' ? 'Could be anyone' : w.tag.replace(/^.*· /, '')),
  );
  info.appendChild(txt);

  const toggle = el('button', 'btn-ghost wpb-btn', warlordPickerOpen ? 'Done' : 'Change');
  toggle.type = 'button';
  toggle.setAttribute('aria-expanded', String(warlordPickerOpen));
  toggle.addEventListener('click', () => {
    toggle.blur();
    warlordPickerOpen = !warlordPickerOpen;
    if (warlordPickerOpen) while (lazyFigures.length) lazyFigures.shift()();
    syncWarlordPicker(w, id);
  });

  bar.replaceChildren(info, toggle);
}

export function showDirector(id) {
  const w = data.directors.find((x) => x.id === id), army = armyOf(w);
  mark($('directorRow').querySelectorAll('.warlord-tile'), id);
  $('titleScreen').dataset.army = army;
  syncWarlordPicker(w, id);

  const head = el('div', 'dossier-head');
  if (WARLORD_FACE[id]) head.appendChild(face(WARLORD_FACE[id], 72, 'dossier-face'));
  else head.insertAdjacentHTML('beforeend', emblemSvg('random', 'emblem dossier-face'));
  const t = el('div');
  t.append(el('h3', 'dossier-name', w.name), el('div', 'dossier-tag', id === 'random' ? 'Could be anyone' : w.tag.replace(/^.*· /, '')));
  head.appendChild(t);
  const parts = [head, el('p', 'dossier-desc', w.desc)];
  if (w.lore) {
    const ul = el('ul', 'dossier-lore');
    for (const l of w.lore) ul.appendChild(el('li', '', l));
    parts.push(ul);
  }
  $('dossier').replaceChildren(...parts);
  $('dossier').scrollTop = 0;

  const a = data.armies[army], box = $('troops');
  if (!a) {
    $('troopsTitle').textContent = 'What he brings';
    box.replaceChildren(el('p', 'troops-none', `Nobody knows. ${data.directors.length - 1} warlords from ${Object.keys(data.armies).length} armies are on the road, and any of them may be yours.`));
    $('engines').textContent = '';
    return;
  }
  $('troopsTitle').textContent = `What ${w.name} brings, by share of the gold they pay`;
  const { troops, engines } = WARLORD_TROOPS[id], top = troops[0][2] || 1;
  box.replaceChildren(...troops.map(([type, n, share]) => {
    const c = INVADERS[type], u = el('div', 'troop');
    u.title = c.fly?.pass ? `${c.name}: nothing hurts him` : `${c.name}: about ${n} of them on Siege. ${c.hp} health, ${c.dmg} damage, pays ${c.bounty} gold`;
    const bar = el('div', 'troop-bar');
    bar.style.setProperty('--share', `${Math.max(4, share / top * 100).toFixed(0)}%`);
    u.append(figure(type, 52, 44, 'troop-figure'), bar, el('b', '', share < 1 ? '<1%' : `${share}%`), el('span', '', c.name));
    return u;
  }));
  $('engines').textContent = engines.length ? `Siege engines: ${engines.map(([k]) => a[k]).join(', ')}` : 'No siege engines';
}
