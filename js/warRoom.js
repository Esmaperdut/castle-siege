// js/warRoom.js
// The start screen: one table with everything a siege is made of. Left the fortresses and the
// difficulty, in the middle the chosen fortress from above with the ways the enemy comes in, right
// the warlords by army and what is known of the chosen one. It only shows and reports picks; what is
// chosen, and kept, is js/main.js's business.

import { WORLD_W, WORLD_H } from './castles.js';
import { bakeAnyCastleBase } from './artStyle.js';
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
const maps = {};   // castle id -> its picture at full size, baked when first looked at
let mapTimer = 0;

/**
 * data: { castles, difficulties, directors, thumbs, garrisons, armies: { [army]: { ladder, ram...: its name for each engine } } }
 * pick: { castle(id), diff(id), director(id), garrison(id) }
 */
export function initWarRoom(d, pick) {
  data = d;
  const castleRow = $('castleRow');
  castleRow.innerHTML = '';
  for (const c of d.castles) {
    const card = el('button', 'castle-card');
    card.type = 'button';
    card.dataset.id = c.id;
    const thumb = el('canvas', 'thumb');
    thumb.width = 192;
    thumb.height = 108;
    d.thumbs[c.id] = bakeAnyCastleBase(c, 0.5);
    const tx = thumb.getContext('2d');
    tx.imageSmoothingQuality = 'high';
    tx.drawImage(d.thumbs[c.id], 0, 0, 192, 108);
    const txt = el('span', 'card-text');
    txt.append(el('span', 'card-name', c.name), el('span', 'card-sub', c.subtitle.split('·')[0].trim()));
    card.append(thumb, txt);
    card.addEventListener('click', () => { card.blur(); pick.castle(c.id); });
    castleRow.appendChild(card);
  }

  $('raceRow').replaceChildren(...d.garrisons.map((r) => {
    const b = el('button', 'race-btn');
    b.type = 'button';
    b.dataset.id = r.id;
    b.title = `${r.name}. ${r.desc}`;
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
}

function warlordTile(w, pick) {
  const b = el('button', 'warlord-tile');
  b.type = 'button';
  b.dataset.id = w.id;
  b.title = `${w.name}: ${w.tag}`;
  b.setAttribute('aria-label', w.name);
  if (WARLORD_FACE[w.id]) b.appendChild(figure(WARLORD_FACE[w.id], 60, 30, 'tile-figure'));
  else b.innerHTML = emblemSvg('random', 'emblem tile-face');
  b.appendChild(el('span', 'tile-name', w.id === 'random' ? 'Random' : shortName(w)));
  b.addEventListener('click', () => { b.blur(); pick.director(w.id); });
  return b;
}
const shortName = (w) => {
  const s = w.short || w.name.split(' ').pop();
  return s[0].toUpperCase() + s.slice(1).toLowerCase();
};
const mark = (box, id) => { for (const b of box) { const on = b.dataset.id === id; b.classList.toggle('selected', on); b.setAttribute('aria-pressed', on); } };

// ---------------------------------------------------------------- the fortress
export function showCastle(id) {
  const c = data.castles.find((x) => x.id === id);
  mark($('castleRow').children, id);
  const cv = $('mapCanvas'), cx = cv.getContext('2d');
  cx.imageSmoothingQuality = 'high';
  cx.drawImage(maps[id] || data.thumbs[id], 0, 0, cv.width, cv.height);
  // the sharp picture takes a moment to paint: only for a fortress that is looked at, not passed over
  clearTimeout(mapTimer);
  if (!maps[id]) {
    mapTimer = setTimeout(() => {
      maps[id] = bakeAnyCastleBase(c, 1);
      cx.drawImage(maps[id], 0, 0, cv.width, cv.height);
    }, 180);
  }

  const edge = 20;
  $('mapWays').innerHTML = c.approachRoads.map((r) => {
    const w = r.waypoints, x = Math.min(WORLD_W - edge, Math.max(edge, w[0].x)), y = Math.min(WORLD_H - edge, Math.max(edge, w[0].y));
    const a = Math.atan2(w[1].y - y, w[1].x - x) * 180 / Math.PI;
    const path = [`${x},${y}`, ...w.slice(1).map((p) => `${p.x},${p.y}`)].join(' ');
    return `<polyline class="way" points="${path}"/><path class="way-in" transform="translate(${x} ${y}) rotate(${a.toFixed(0)})" d="M-14-19L20 0L-14 19L-6 0Z"/>`;
  }).join('');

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

// ---------------------------------------------------------------- who defends it
export function showGarrison(id) {
  const r = data.garrisons.find((x) => x.id === id);
  mark($('raceRow').children, id);
  $('raceName').textContent = r.name;
  $('raceUnits').replaceChildren(...r.order.map((type) => {
    const c = DEFENDERS[type], u = el('div', 'race-unit');
    u.title = `${c.name}, ${c.cost} gold. ${c.blurb}`;
    u.append(figure(type, 30, 32, 'race-figure'), el('span', '', String(c.cost)));
    return u;
  }));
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
export function showDirector(id) {
  // (one who needs no road comes from wherever the land lets him: no arrows on the map)
  const free = !!(data.directors.find((d) => d.id === id) || {}).free;
  $('mapWays').classList.toggle('hidden', free);
  document.querySelector('.map-key').textContent = free ? 'Enemy approaches: from anywhere' : 'Enemy approaches';
  const w = data.directors.find((x) => x.id === id), army = armyOf(w);
  mark($('directorRow').querySelectorAll('.warlord-tile'), id);
  $('titleScreen').dataset.army = army;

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
    u.title = `${c.name}: about ${n} of them on Siege. ${c.hp} health, ${c.dmg} damage, pays ${c.bounty} gold`;
    const bar = el('div', 'troop-bar');
    bar.style.setProperty('--share', `${Math.max(4, share / top * 100).toFixed(0)}%`);
    u.append(figure(type, 52, 44, 'troop-figure'), bar, el('b', '', share < 1 ? '<1%' : `${share}%`), el('span', '', c.name));
    return u;
  }));
  $('engines').textContent = engines.length ? `Siege engines: ${engines.map(([k]) => a[k]).join(', ')}` : 'No siege engines';
}
