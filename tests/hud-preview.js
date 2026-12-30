// tests/hud-preview.js
// Every army's HUD over a real battle, the art-only armies' too: the game itself runs in the frame, a playable
// army stands in for one that is not, and the panels are dressed (names, faces, cards) as that army's.
// ?army=rat&castle=stonekeep opens on that one.

import { ARMY_NAMES } from '../js/hudThemes.js';
import { CASTLES } from '../js/castles.js';

/** Those nobody plays yet: who leads them, what he shouts and counts, and who would be for hire. */
const ART_ONLY = {
  rat: { leader: 'rat_piper', name: 'MORLO', bark: 'You feed us or we feed ourselves. Pick a tune.', meter: 'TUNE', surge: 'The Second Verse',
    men: [['rat_gutter', 'Gutter'], ['rat_guard', 'Guard'], ['rat_slinger', 'Slinger'], ['rat_climber', 'Thief'], ['rat_bellows', 'Bellows'], ['rat_gnawer', 'Gnawer'], ['rat_glider', 'Glider'], ['rat_tangle', 'Tangle']] },
  sunless: { leader: 'sunless_queen', name: 'HRAVNA', bark: 'It is getting dark. You will not need the windows.', meter: 'DARK', surge: 'The Long Night',
    men: [['sunless_reaver', 'Reaver'], ['sunless_harpooner', 'Harpoon'], ['sunless_sworn', 'Sworn'], ['sunless_halfbear', 'Half-Bear'], ['sunless_elk', 'Elk'], ['sunless_raven', 'Raven'], ['sunless_mammoth', 'Mammoth']] },
  drowned: { leader: 'drowned_prince', name: 'NERION', bark: 'Our city went under. We thought we would share.', meter: 'TIDE', surge: 'High Water',
    men: [['drowned_blade', 'Blade'], ['drowned_spiner', 'Barb Bow'], ['drowned_dancer', 'Dancer'], ['drowned_netter', 'Netman'], ['drowned_drake', 'Drake'], ['drowned_dragon', 'Dragon'], ['drowned_sisters', 'Sisters']] },
  grove: { leader: 'grove_lady', name: 'ROWAN', bark: 'There was an oak where your kitchen is. It remembers.', meter: 'ROOTS', surge: 'First Leaves',
    men: [['grove_guard', 'Guard'], ['grove_archer', 'Far Bow'], ['grove_twigling', 'Twigling'], ['grove_gardener', 'Gardener'], ['grove_fox', 'Fox'], ['grove_owl', 'Owl'], ['grove_birch', 'Birch']] },
  noon: { leader: 'noon_king', name: 'HESSAK', bark: 'Such warm walls. You are only standing on them.', meter: 'HEAT', surge: 'The Tenth Hour',
    men: [['noon_basker', 'Basker'], ['noon_stalker', 'Stalker'], ['noon_chameleon', 'Dart'], ['noon_frill', 'Frill'], ['noon_sprinter', 'Sprinter'], ['noon_kite', 'Dropper'], ['noon_hammertail', 'Hammer']] },
  pit: { leader: 'pit_duke', name: 'ASMOREL', bark: 'We are quite full below. Yours has a view.', meter: 'FURNACE', surge: 'The Doors Open',
    men: [['pit_imp', 'Imp'], ['pit_guard', 'Guard'], ['pit_thrower', 'Thrower'], ['pit_hound', 'Hound'], ['pit_gaoler', 'Gaoler'], ['pit_lord', 'Pit Lord'], ['pit_mason', 'Mason']] },
  lantern: { leader: 'lantern_general', name: 'ASAGIRI', bark: 'There is a plum tree in the painting. Kindly move.', meter: 'BELL', surge: 'First Blossom',
    men: [['lantern_spear', 'Spear'], ['lantern_blade', 'Blade'], ['lantern_bow', 'Tall Bow'], ['lantern_monk', 'Monk'], ['lantern_rider', 'Rider'], ['lantern_dragon', 'Dragon'], ['lantern_joiner', 'Joiner']] },
};
/** The playable ones: a warlord of each. */
const LED_BY = { human: 'ironmaw', ork: 'gorgrak', undead: 'vaelith', dwarf: 'hargrim', lily: 'valmont', tomb: 'nebamun' };

const frame = document.getElementById('game'), row = document.getElementById('armies'), pickCastle = document.getElementById('castle');
const q = new URLSearchParams(location.search);
let army = ARMY_NAMES[q.get('army')] ? q.get('army') : 'tomb', timer = 0;
for (const c of Object.values(CASTLES)) pickCastle.add(new Option(c.name, c.id));
pickCastle.value = CASTLES[q.get('castle')] ? q.get('castle') : 'stonekeep';
for (const id of Object.keys(ARMY_NAMES)) {
  const b = document.createElement('button');
  b.textContent = ARMY_NAMES[id];
  b.dataset.id = id;
  b.addEventListener('click', () => { army = id; show(); });
  row.append(b, ' ');
}
pickCastle.addEventListener('change', () => show());

async function show() {
  const win = frame.contentWindow, doc = frame.contentDocument;
  clearInterval(timer);
  for (const b of row.children) b.classList.toggle('on', b.dataset.id === army);
  const as = ART_ONLY[army];
  document.getElementById('note').textContent = as ? 'Art only so far: names, prices and words are samples.' : '';
  const load = (f) => win.eval(`import(new URL('js/${f}', document.baseURI).href)`); // (the frame's own copy)
  const [{ plateSvg }, { paintPortraitCanvas }] = await Promise.all([load('hudThemes.js'), load('hud.js')]);
  win.__KR_TEST__.start(pickCastle.value, 'siege', as ? 'gorgrak' : LED_BY[army], as ? 'dwarf' : army);
  if (!as) return;
  const g = win.__KR_TEST__.game, $ = (s) => doc.querySelector(s);
  g.directorMeta = { ...g.directorMeta, short: as.name };
  g.director.personaMeter = () => ({ label: as.meter, pct: 0.15 + (g.time % 60) / 75, hot: g.time % 60 > 55 });
  g.director.surges.forEach((s) => { s.name = as.surge; });
  const dressed = () => {
    if (g.bark) g.bark.text = as.bark;
    if ($('.hud-foe').dataset.race === army) return;
    for (const [id, size] of Object.entries({ foe: [322, 72], keep: [300, 72], muster: [474, 74], lord: [312, 62] })) {
      const p = $(`.hud-${id}`);
      p.dataset.race = army;
      p.toggleAttribute('data-host', true);
      p.querySelector('.plate-box').innerHTML = plateSvg(army, id, ...size);
    }
    const face = doc.createElement('canvas'); // (a new one: see dress() in js/hud.js)
    $('.foe-face canvas').replaceWith(face);
    paintPortraitCanvas(face, as.leader, 50);
    paintPortraitCanvas($('.lord-face canvas'), as.leader, 48);
    [...doc.querySelectorAll('.recruit-card')].forEach((c, i) => {
      c.style.display = as.men[i] ? '' : 'none';
      if (!as.men[i]) return;
      paintPortraitCanvas(c.querySelector('canvas'), as.men[i][0], 40);
      c.querySelector('.recruit-name').textContent = as.men[i][1];
    });
  };
  timer = win.setInterval(dressed, 30);
}
const ready = () => (frame.contentWindow.__KR_TEST__ ? show() : setTimeout(ready, 100));
ready();
